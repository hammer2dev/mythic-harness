import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ServiceChannels } from "@mythic-harness/shared";
import { DEFAULT_WORKSPACE, waitForWorkspaceApp } from "#e2e/helpers/desktop-app";
import { resolveE2ERuntimePath } from "#e2e/helpers/e2e-runtime-paths";
import { selectNativeProjectDirectories } from "#e2e/helpers/project-sidebar";
import { callHandoffHost, installHandoffRpcProbe } from "#e2e/helpers/remote-project-handoff-probe";

const PROJECTS = '[data-testid="project-section"] [data-project-id]';

function readProjectOrder() {
  return browser.execute(
    (selector) =>
      Array.from(document.querySelectorAll<HTMLElement>(selector)).map(
        (node) => node.dataset.projectId!,
      ),
    PROJECTS,
  );
}

async function createProject(name: string): Promise<string> {
  const directory = resolveE2ERuntimePath("project-new-order", name);
  await mkdir(directory, { recursive: true });
  await $('[data-testid="project-section"]').moveTo();
  await $('[data-testid="virtual-project-add"]').click();
  await $('[data-testid="virtual-project-name"]').setValue(name);
  // 项目编辑器需要真实的主目录。只替代系统目录选择结果，保留产品校验和信任确认。
  await selectNativeProjectDirectories([directory]);
  await $('[data-testid="virtual-project-save"]').click();
  const confirmTrust = $('[data-testid="project-folder-trust-confirm"]');
  await confirmTrust.waitForClickable();
  await confirmTrust.click();
  await $('[data-testid="virtual-project-name"]').waitForDisplayed({ reverse: true });
  await $('[data-slot="dialog-overlay"]').waitForExist({ reverse: true });
  const row = $(`[data-project-name="${name}"]`);
  await row.waitForDisplayed();
  const id = await row.getAttribute("data-project-id");
  if (!id) throw new Error(`PRO02: project id missing for ${name}`);
  return id;
}

/** 先用真实键盘拖拽改变顺序，再验证新项目置顶和刷新持久化。 */
export async function verifyNewProjectOrderOnDesktop(): Promise<void> {
  await waitForWorkspaceApp(DEFAULT_WORKSPACE, 45_000);
  const a = await createProject("E2E_PRO02_A");
  const b = await createProject("E2E_PRO02_B");
  // 创建顺序为 B/A，使用真实键盘拖拽改为 A/B，证明历史手动顺序未被 Host position 覆盖。
  await browser.execute((id) => {
    document
      .querySelector<HTMLElement>(
        `[data-project-id="${id}"] [data-testid="virtual-project-toggle"]`,
      )!
      .focus();
  }, a);
  await browser.keys("Space");
  await browser.keys("ArrowUp");
  await $(`[data-project-id="${b}"] [data-testid="project-drop-indicator"]`).waitForDisplayed();
  await browser.keys("Space");
  await browser.waitUntil(
    async () => {
      const order = await readProjectOrder();
      return order[0] === a && order[1] === b;
    },
    { timeoutMsg: "PRO02: desktop manual project order was not saved" },
  );
  const previousOrder = await readProjectOrder();

  const c = await createProject("E2E_PRO02_C");
  const first = [c, ...previousOrder];
  expect(await readProjectOrder()).toEqual(first);

  // 直接在当前 Window Host 创建 D，确认列表收到变更后也会置顶。
  await installHandoffRpcProbe();
  const d = await callHandoffHost<{ id: string }>(ServiceChannels.Project, "saveProject", [
    { name: "E2E_PRO02_D", roots: [] },
  ]);
  await $('[data-project-name="E2E_PRO02_D"]').waitForDisplayed();
  const expected = [d.id, ...first];
  const desktop = await readProjectOrder();
  expect(desktop).toEqual(expected);

  await browser.refresh();
  await $('[data-project-name="E2E_PRO02_D"]').waitForDisplayed({ timeout: 45_000 });
  const afterReload = await readProjectOrder();
  expect(afterReload).toEqual(expected);

  const artifactDir = process.env.MYTHIC_HARNESS_E2E_ARTIFACT_DIR!;
  await writeFile(
    join(artifactDir, "PRO02-new-project-order.json"),
    JSON.stringify({ expected, desktop, afterReload }, null, 2),
  );
  await browser.saveScreenshot(join(artifactDir, "PRO02-desktop.png"));
}
