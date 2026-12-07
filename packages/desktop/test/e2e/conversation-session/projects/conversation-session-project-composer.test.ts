import { join } from "node:path";
import { ServiceChannels } from "@mythic-harness/shared";
import type { VirtualProject } from "@mythic-harness/services";
import { DEFAULT_WORKSPACE, waitForWorkspaceApp } from "#e2e/helpers/desktop-app";
import {
  callHandoffHost,
  installHandoffRpcProbe,
  restoreHandoffProbes,
} from "#e2e/helpers/remote-project-handoff-probe";

describe("输入框项目选择器", () => {
  after(async () => {
    await restoreHandoffProbes();
  });

  it("VP30：未打开项目与侧栏一致、搜索项目、零 root 选择与改名同步", async function () {
    this.timeout(120_000);
    await waitForWorkspaceApp(DEFAULT_WORKSPACE, 45_000);
    await browser.execute(() => {
      (
        window as Window & { __testActions?: { setLocale(locale: "zh-CN"): void } }
      ).__testActions!.setLocale("zh-CN");
    });
    const names = Array.from({ length: 7 }, (_, i) => `E2E_PROJECT_PICKER_${i}`);
    // 当前编辑器要求主目录。通过真实 Host 创建空根目录项目，保留 Composer 的这一覆盖分支。
    await installHandoffRpcProbe();
    for (const name of names) {
      const project = await callHandoffHost<VirtualProject>(ServiceChannels.Project, "saveProject", [
        { name, roots: [] },
      ]);
      expect(project.roots).toEqual([]);
      await $(`[data-project-name="${name}"]`).waitForDisplayed();
    }
    const sidebarNames = await browser.execute(() =>
      [...document.querySelectorAll("aside [data-project-name]")].map((n) =>
        n.getAttribute("data-project-name"),
      ),
    );
    const trigger = $('[data-testid="composer-workspace-trigger"]');
    const menu = $('[data-testid="composer-project-menu"]');
    const openMenu = async () => {
      await trigger.waitForClickable();
      await trigger.$('[data-testid="composer-project-menu-indicator"]').click();
      await menu.waitForDisplayed();
    };
    await openMenu();
    expect(await menu.$('input[placeholder="搜索项目"]').isExisting()).toBe(true);
    // 原生拖拽命中不受 DOM 层级影响；CDP 点击可绕过它，必须同时检查菜单的 no-drag。
    expect(
      await browser.execute(() =>
        getComputedStyle(
          document.querySelector('[data-testid="composer-project-menu"]')!,
        ).getPropertyValue("-webkit-app-region"),
      ),
    ).toBe("no-drag");
    await menu.$("input").click();
    expect(
      await browser.execute(
        () =>
          document.activeElement ===
          document.querySelector('[data-testid="composer-project-menu"] input'),
      ),
    ).toBe(true);
    const menuNames = () =>
      browser.execute(() =>
        [
          ...document.querySelectorAll('[data-testid="composer-project-menu"] [data-project-id]'),
        ].map((n) => n.getAttribute("data-project-name")),
      );
    expect(await menuNames()).toEqual(sidebarNames);
    const search = menu.$("input");
    await search.setValue(names[6]!);
    expect(await search.getValue()).toBe(names[6]);
    await browser.waitUntil(async () => (await menuNames()).length === 1, {
      timeoutMsg: "项目菜单没有按实际输入收窄列表",
    });
    expect(await menuNames()).toEqual([names[6]]);
    await browser.saveScreenshot(
      join(process.env.MYTHIC_HARNESS_E2E_ARTIFACT_DIR!, "project-composer-search.png"),
    );
    await menu.$("[data-project-id]").click();
    await browser.waitUntil(async () => (await trigger.getText()).includes(names[6]!));
    const projectId = await $(`[data-project-name="${names[6]}"]`).getAttribute("data-project-id");
    if (!projectId) throw new Error("VP30: selected project id missing");
    const projects = await callHandoffHost<VirtualProject[]>(ServiceChannels.Project, "readProjects");
    const selected = projects.find((project) => project.id === projectId);
    expect(selected?.roots).toEqual([
      expect.objectContaining({ isPrimary: true, rootPath: expect.stringContaining(projectId) }),
    ]);
    const renamed = await callHandoffHost<VirtualProject>(ServiceChannels.Project, "saveProject", [
      { id: projectId, name: "E2E_PROJECT_PICKER_RENAMED" },
    ]);
    expect(renamed.roots).toEqual(selected?.roots);
    await browser.waitUntil(async () =>
      (await trigger.getText()).includes("E2E_PROJECT_PICKER_RENAMED"),
    );
    await openMenu();
    // WebDriver clearValue 不保证触发 React input；用真实键盘清空受控搜索框。
    await menu.$("input").click();
    await browser.keys([process.platform === "darwin" ? "Meta" : "Control", "a"]);
    await browser.keys("Backspace");
    await browser.waitUntil(async () => (await menuNames()).length === sidebarNames.length);
    const selectedRow = menu.$(`[data-project-id="${projectId}"]`);
    await expect(selectedRow).toHaveAttribute("aria-checked", "true");
    await expect(selectedRow).toHaveAttribute("data-project-name", "E2E_PROJECT_PICKER_RENAMED");
    expect((await menuNames()).includes(names[6]!)).toBe(false);
    await browser.saveScreenshot(
      join(process.env.MYTHIC_HARNESS_E2E_ARTIFACT_DIR!, "project-composer-directory.png"),
    );
    await browser.keys("Escape");
    await $(
      '[data-project-name="E2E_PROJECT_PICKER_RENAMED"] [data-testid="virtual-project-row"]',
    ).click({ button: "right" });
    await $('[data-testid="virtual-project-delete"]').click();
    await $('[data-project-name="E2E_PROJECT_PICKER_RENAMED"]').waitForExist({ reverse: true });
    await openMenu();
    expect(await menuNames()).not.toContain("E2E_PROJECT_PICKER_RENAMED");
    await captureMenuLayouts();
    await browser.keys("Escape");
  });
});

async function captureMenuLayouts() {
  const originalTheme = await browser.execute(() =>
    (window as typeof window & { __testActions: { getTheme(): string } }).__testActions.getTheme(),
  );
  const emulate = (width?: number) =>
    browser.electron.execute(async (electron, width) => {
      const window = electron.BrowserWindow.getAllWindows().find(
        (w) => !w.isDestroyed() && w.isVisible(),
      )!;
      if (!window.webContents.debugger.isAttached()) window.webContents.debugger.attach("1.3");
      await window.webContents.debugger.sendCommand(
        width ? "Emulation.setDeviceMetricsOverride" : "Emulation.clearDeviceMetricsOverride",
        width ? { width, height: 844, deviceScaleFactor: 1, mobile: false } : {},
      );
    }, width);
  const theme = (value: string) =>
    browser.execute(
      (value) =>
        (
          window as typeof window & { __testActions: { setTheme(value: string): void } }
        ).__testActions.setTheme(value),
      value,
    );
  try {
    for (const width of [1200, 390]) {
      await emulate(width);
      await browser.waitUntil(() => browser.execute((expected) => innerWidth === expected, width));
      for (const value of ["zai-light", "zai-dark"]) {
        await theme(value);
        await browser.waitUntil(() =>
          browser.execute(
            (value) => document.documentElement.classList.contains(`theme-${value}`),
            value,
          ),
        );
        // 只验证共享菜单窄屏布局，不把设备模拟当成手机 shared-host 验证。
        const bounds = await browser.execute(() => {
          const menu = document.querySelector('[data-testid="composer-project-menu"]')!;
          const footer = menu.querySelector('[data-testid="composer-work-outside-project"]')!;
          const list = menu.querySelector("[data-project-id]")!.closest(".overflow-y-auto")!;
          const box = menu.getBoundingClientRect();
          return {
            left: box.left,
            right: box.right,
            top: box.top,
            bottom: box.bottom,
            width: innerWidth,
            height: innerHeight,
            footerBottom: footer.getBoundingClientRect().bottom,
            scrolls: getComputedStyle(list).overflowY === "auto",
          };
        });
        expect(bounds.left).toBeGreaterThanOrEqual(0);
        expect(bounds.right).toBeLessThanOrEqual(bounds.width);
        expect(bounds.top).toBeGreaterThanOrEqual(0);
        expect(bounds.bottom).toBeLessThanOrEqual(bounds.height);
        expect(bounds.footerBottom).toBeLessThanOrEqual(bounds.bottom);
        expect(bounds.scrolls).toBe(true);
        await browser.saveScreenshot(
          join(process.env.MYTHIC_HARNESS_E2E_ARTIFACT_DIR!, `project-composer-${width}-${value}.png`),
        );
      }
    }
  } finally {
    await emulate();
    await theme(originalTheme);
  }
}
