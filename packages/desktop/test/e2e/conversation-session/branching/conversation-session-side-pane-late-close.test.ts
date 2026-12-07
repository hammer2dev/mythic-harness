import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { PlatformChannels } from "@mythic-harness/shared";
import { TID_VIRTUAL_PROJECT_ADD } from "@mythic-harness/shared/test-ids";
import {
  clearAppData,
  DEFAULT_WORKSPACE,
  getE2EAppDataPaths,
  waitForWorkspaceApp,
} from "#e2e/helpers/desktop-app";
import {
  prepareV4ConversationE2E,
  sendV4Prompt,
  waitForV4AssistantMessageContaining,
  getV4ConversationState,
  selectV4TaskById,
} from "#e2e/helpers/v4-conversation";
import {
  clickCloseButton,
  ensureSidePaneEntryVisible,
  openFirstBrowserTab,
  readBrowserTabIds,
} from "#e2e/helpers/browser-side-pane";
import { selectNativeProjectDirectories, startDraftFromProject } from "#e2e/helpers/project-sidebar";
import { buildTerminalProbeCommand } from "#e2e/helpers/web-remote-terminal-probe";

type CloseHandler = (...args: unknown[]) => Promise<unknown>;
declare global {
  var __sidePaneLateClose:
    | { held: boolean; completed: boolean; release(): void; restore(): void }
    | undefined;
}

async function returnToOriginalTask(taskId: string): Promise<void> {
  await selectV4TaskById(taskId);
  await waitForWorkspaceApp(DEFAULT_WORKSPACE, 30_000);
  await ensureSidePaneEntryVisible();
}

async function terminalText(): Promise<string> {
  return browser.execute(() =>
    [...document.querySelectorAll<HTMLElement>("[data-side-pane-content-slot] .xterm-rows")]
      .filter((row) => row.checkVisibility())
      .map((row) => row.textContent ?? "")
      .join("\n"),
  );
}

async function runTerminalProbe(label: string): Promise<string> {
  await browser.execute((command) => {
    const input = [
      ...document.querySelectorAll<HTMLTextAreaElement>(".xterm-helper-textarea"),
    ].find(
      (area) =>
        area.closest("[data-side-pane-content-slot]") && area.closest(".xterm")?.checkVisibility(),
    );
    if (!input) throw new Error("Side pane terminal input missing");
    input.focus();
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", command);
    input.dispatchEvent(
      new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }),
    );
  }, buildTerminalProbeCommand(label, "local"));
  await browser.waitUntil(async () => (await terminalText()).includes(`MRO04_${label}`));
  await browser.keys("Enter");
  await browser.waitUntil(async () => (await terminalText()).includes(`E2E_MRO04_${label}`), {
    timeout: 15_000,
  });
  return terminalText();
}

describe("侧栏迟到关闭与工作区切换", () => {
  after(async () => {
    await browser.electron.execute(() => globalThis.__sidePaneLateClose?.restore());
    await clearAppData();
  });

  it("离开原工作区后完成旧浏览器关闭，返回时保留新增终端标签、历史和 PID", async function () {
    this.timeout(120_000);
    await prepareV4ConversationE2E();
    await sendV4Prompt("E2E_SIDE_PANE_LATE_CLOSE_SESSION: 只回复固定回放内容。");
    await waitForV4AssistantMessageContaining("E2E_SIDE_PANE_LATE_CLOSE_READY", 60_000);
    const taskId = (await getV4ConversationState()).taskId;
    if (!taskId) throw new Error("Persisted task missing");

    const otherProjectName = "late-close-workspace";
    const otherWorkspace = join(getE2EAppDataPaths().homeDir, otherProjectName);
    await mkdir(otherWorkspace);
    await $('[data-testid="project-section"]').moveTo();
    await $(`[data-testid="${TID_VIRTUAL_PROJECT_ADD}"]`).click();
    await $('[data-testid="virtual-project-name"]').setValue(otherProjectName);
    await selectNativeProjectDirectories([otherWorkspace]);
    const saveProject = await $('[data-testid="virtual-project-save"]');
    await saveProject.click();
    const trustFolder = await $('[data-testid="project-folder-trust-confirm"]');
    await trustFolder.waitForDisplayed();
    await trustFolder.click();
    await saveProject.waitForExist({ reverse: true });
    await returnToOriginalTask(taskId);
    await openFirstBrowserTab();
    const [browserTab] = await readBrowserTabIds();
    if (!browserTab) throw new Error("Browser tab missing");
    // 只延迟真实关闭 IPC 的执行；主进程持久删除、UI 关闭和重挂均走原路径。
    await browser.electron.execute((electron, channel) => {
      const handlers = (
        electron.ipcMain as unknown as { _invokeHandlers: Map<string, CloseHandler> }
      )._invokeHandlers;
      const original = handlers.get(channel);
      if (!original) throw new Error("Browser close handler missing");
      let release!: () => void;
      const barrier = new Promise<void>((resolve) => {
        release = resolve;
      });
      const probe = {
        held: false,
        completed: false,
        release,
        restore() {
          release();
          handlers.set(channel, original);
          delete globalThis.__sidePaneLateClose;
        },
      };
      handlers.set(channel, async (...args) => {
        probe.held = true;
        await barrier;
        const result = await original(...args);
        probe.completed = true;
        return result;
      });
      globalThis.__sidePaneLateClose = probe;
    }, PlatformChannels.BrowserViewCloseTabFromRenderer);
    await clickCloseButton(browserTab);
    await browser.waitUntil(() =>
      browser.electron.execute(() => Boolean(globalThis.__sidePaneLateClose?.held)),
    );
    await startDraftFromProject(otherWorkspace);
    await waitForWorkspaceApp(otherWorkspace, 30_000);
    await returnToOriginalTask(taskId);
    const terminalEntry = await $('[data-side-pane-open-tab-item="terminal"]');
    if (!(await terminalEntry.isClickable())) {
      const addTab = await $("[data-side-pane-add-tab-trigger]");
      await addTab.waitForClickable({ timeout: 15000 });
      await addTab.click();
    }
    await terminalEntry.waitForClickable({ timeout: 15000 });
    await terminalEntry.click();
    await browser.waitUntil(async () => /[$#>%]\s*$/u.test(await terminalText()), {
      timeout: 30_000,
    });
    const terminalId = await $('[data-side-pane-tab-id^="terminal:"]').getAttribute(
      "data-side-pane-tab-id",
    );
    const before = await runTerminalProbe("LATE_CLOSE_BEFORE");
    const pid = before.match(/PTY_OWNER=(\d+)/u)?.[1];
    expect(pid).toBeTruthy();
    // Complete the old browser close while its workspace is inactive.
    await startDraftFromProject(otherWorkspace);
    await waitForWorkspaceApp(otherWorkspace, 30_000);
    await browser.electron.execute(() => globalThis.__sidePaneLateClose?.release());
    await browser.waitUntil(() =>
      browser.electron.execute(() => Boolean(globalThis.__sidePaneLateClose?.completed)),
    );
    await returnToOriginalTask(taskId);
    expect(await readBrowserTabIds()).not.toContain(browserTab);
    // 不对父版本已有的浏览器壳同步问题作断言；只验证新标签及其真实 PTY。
    await $(`[data-side-pane-tab-id="${terminalId}"]`).waitForDisplayed();
    await $(`[data-side-pane-tab-id="${terminalId}"]`).click();
    await browser.waitUntil(async () =>
      (await terminalText()).includes("E2E_MRO04_LATE_CLOSE_BEFORE"),
    );
    const after = await runTerminalProbe("LATE_CLOSE_AFTER");
    expect([...after.matchAll(/PTY_OWNER=(\d+)/gu)].at(-1)?.[1]).toBe(pid);
    if (process.env.MYTHIC_HARNESS_E2E_ARTIFACT_DIR) {
      await browser.saveScreenshot(
        join(process.env.MYTHIC_HARNESS_E2E_ARTIFACT_DIR, "side-pane-late-close.png"),
      );
    }
  });
});
