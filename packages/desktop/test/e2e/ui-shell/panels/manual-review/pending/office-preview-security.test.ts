import { copyFile, mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  TID_BROWSER_ADDRESS_INPUT,
  TID_SIDE_PANE_FULL_VIEW_TOGGLE,
  TID_SIDE_PANE_FULL_VIEW_MINIMIZE,
  TID_V4_COMPOSER_INPUT,
  TID_WORKSPACE_FILE_TREE_ROW,
  testId,
} from "@mythic-harness/shared/test-ids";
import {
  clearAppData,
  DEFAULT_WORKSPACE,
  waitForDefaultWorkspaceReady,
} from "#e2e/helpers/desktop-app";
import { evaluateInViewPage } from "#e2e/helpers/extension-host-views";
import { openProjectFileTree } from "#e2e/helpers/project-sidebar";
import { approveV4Permission, waitForV4PermissionDialog } from "#e2e/helpers/v4-conversation";

const ROOT = join(DEFAULT_WORKSPACE, "E2E_OFFICE_SECURITY");
const FIXTURES = fileURLToPath(
  new URL("../../../../fixtures/fs/office-preview-security/", import.meta.url),
);

// 只打开合成文档；标记脚本不读取文件、执行命令或向外传输数据。
describe("内置 Office 预览安全边界", () => {
  before(async () => {
    await mkdir(ROOT, { recursive: true });
    for (const name of ["tooltip.pptx", "links.xlsx"]) {
      await copyFile(join(FIXTURES, name), join(ROOT, name));
    }
    await waitForDefaultWorkspaceReady();
    await openProjectFileTree(DEFAULT_WORKSPACE);
    await clickFile(ROOT);
    await $(`[data-testid="${TID_SIDE_PANE_FULL_VIEW_TOGGLE}"]`).click();
    // 完整视图的操作栏只在输入框聚焦时出现，收起浮窗后再操作文档工具栏。
    await $(`[data-testid="${TID_V4_COMPOSER_INPUT}"]`).click();
    await $(`[data-testid="${TID_SIDE_PANE_FULL_VIEW_MINIMIZE}"]`).waitForClickable();
    await $(`[data-testid="${TID_SIDE_PANE_FULL_VIEW_MINIMIZE}"]`).click();
  });

  after(async () => {
    await browser.electron.restoreAllMocks();
    await clearAppData();
    await rm(ROOT, { recursive: true, force: true });
  });

  afterEach(async function () {
    if (this.currentTest?.state !== "failed") return;
    await browser.saveScreenshot(
      join(
        process.env.MYTHIC_HARNESS_E2E_ARTIFACT_DIR ?? ROOT,
        `${this.currentTest.title.slice(0, 5)}-failure.png`,
      ),
    );
    console.info(
      "[office-preview DOM]",
      await browser.execute(() => ({
        text: document.body.innerText,
        tabs: [...document.querySelectorAll<HTMLElement>("[data-side-pane-tab-id]")].map((el) => ({
          id: el.dataset.sidePaneTabId,
          state: el.dataset.state,
        })),
      })),
    );
  });

  it("OPS01：PPTX 气泡 tooltip 把 HTML 系列名显示为文本", async () => {
    await clickFile(join(ROOT, "tooltip.pptx"));
    const chart = $(
      '[data-mythic-harness-pptx-render-surface="true"].pointer-events-auto [_echarts_instance_]',
    );
    await chart.waitForDisplayed({ timeout: 30000 });
    // 夹具只有一个蓝色气泡；从真实 Canvas 像素定位，避免 fit 缩放后固定坐标漏掉气泡。
    let bubble: { x: number; y: number } | null = null;
    await browser.waitUntil(
      async () => {
        bubble = await browser.execute(() => {
          const canvas = document.querySelector<HTMLCanvasElement>(
            '[data-mythic-harness-pptx-render-surface="true"].pointer-events-auto [_echarts_instance_] canvas',
          );
          if (!canvas) return null;
          const pixels = canvas
            .getContext("2d")!
            .getImageData(0, 0, canvas.width, canvas.height).data;
          let x = 0,
            y = 0,
            count = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            if (
              pixels[i + 3]! > 100 &&
              pixels[i + 2]! > pixels[i]! + 40 &&
              pixels[i + 2]! > pixels[i + 1]! + 20
            ) {
              x += (i / 4) % canvas.width;
              y += Math.floor(i / 4 / canvas.width);
              count++;
            }
          }
          if (count < 100) return null;
          const rect = canvas.getBoundingClientRect();
          return {
            x: rect.left + (x / count / canvas.width) * rect.width,
            y: rect.top + (y / count / canvas.height) * rect.height,
          };
        });
        return bubble !== null;
      },
      { timeout: 10000, timeoutMsg: "气泡未完成绘制" },
    );
    const point = bubble! as { x: number; y: number };
    await browser.performActions([
      {
        type: "pointer",
        id: "office-pointer",
        parameters: { pointerType: "mouse" },
        actions: [
          { type: "pointerMove", x: Math.round(point.x), y: Math.round(point.y), duration: 0 },
        ],
      },
    ]);
    await browser.waitUntil(
      () =>
        browser.execute(() => document.body.innerText.includes('<img src="office-preview-probe"')),
      { timeout: 5000, timeoutMsg: "未出现字面文本 tooltip，不能把未触发当作通过" },
    );
    expect(
      await browser.execute(() => ({
        injected: Boolean(document.querySelector('img[src="office-preview-probe"]')),
        executed: (window as Window & { __officePreviewXss?: number }).__officePreviewXss ?? 0,
      })),
    ).toEqual({ injected: false, executed: 0 });
    // 仅替代系统路径选择；真实执行打印和文件写入，覆盖同一渲染器的导出入口。
    const exportedPath = join(
      process.env.MYTHIC_HARNESS_E2E_ARTIFACT_DIR ?? ROOT,
      "office-preview-export.pdf",
    );
    const saveDialog = await browser.electron.mock("dialog", "showSaveDialog");
    await saveDialog.mockResolvedValueOnce({ canceled: false, filePath: exportedPath });
    try {
      await $('button[aria-label="Export as PDF"], button[aria-label="导出为 PDF"]').click();
      await browser.waitUntil(
        async () => {
          try {
            const pdf = await readFile(exportedPath);
            return pdf.length > 1000 && pdf.subarray(0, 5).toString() === "%PDF-";
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
            throw error;
          }
        },
        { timeout: 20000, timeoutMsg: "PPTX 未导出有效 PDF" },
      );
    } finally {
      await saveDialog.mockRestore();
    }
    expect(
      await browser.execute(
        () => (window as Window & { __officePreviewXss?: number }).__officePreviewXss ?? 0,
      ),
    ).toBe(0);
  }).timeout(60000);

  it("OPS02：表格插件处理 XLSX 单元格、形状、图片和工作表链接", async () => {
    await clickFile(join(ROOT, "links.xlsx"));
    for (const tool of ["open_document", "load_document"]) {
      await waitForV4PermissionDialog(25000);
      const name = `mcp__plugin_spreadsheets_spreadsheets__${tool}`;
      await browser.waitUntil(
        () => browser.execute((toolName) => document.body.innerText.includes(toolName), name),
        { timeout: 5000, timeoutMsg: `未显示表格插件的 ${tool} 授权` },
      );
      expect(await approveV4Permission()).toBe(true);
    }
    const sandboxId = await waitForWorkbookSandbox();
    const fileTab = await $('[data-side-pane-tab-id][data-state="active"]').getAttribute(
      "data-side-pane-tab-id",
    );
    expect(fileTab).toContain("spreadsheets");
    const windowIds = await readNativeWindowIds();
    await installWorkbookLinkProbe(sandboxId);
    try {
      await clickWorkbookItem(sandboxId, 7);
      await browser.waitUntil(
        async () =>
          Boolean(
            await evaluateInViewPage<boolean>(
              sandboxId,
              `Boolean(document.querySelector('.sheet-tabs [role="tab"][title="Details"][aria-selected="true"]'))`,
            ),
          ),
        { timeout: 8000, timeoutMsg: "表内链接没有切换到 Details 工作表" },
      );
      await clickWorkbookItem(sandboxId, '.sheet-tabs [role="tab"][title="Links"]');
      expect(await waitForWorkbookSandbox()).toBe(sandboxId);

      const rejected: string[] = [];
      // 选区工具栏会覆盖相邻行，分开点击夹具中的单元格。
      const blockedLinks = [
        [0, "javascript:"],
        [2, "file:"],
        [4, "javascript:"],
        [1, "data:"],
        [3, "mythic-harness:"],
        ['[title="OPS_UNSAFE_SHAPE"]', "javascript:"],
        ['.xlsx-grid img[alt="OPS_UNSAFE_IMAGE"]', "javascript:"],
      ] as const;
      for (const [target, protocol] of blockedLinks) {
        rejected.push(protocol);
        await clickWorkbookItem(sandboxId, target);
        await browser.waitUntil(
          async () => {
            const observed = await readWorkbookLinkProbe(sandboxId);
            return Boolean(
              observed && (observed.rejected.length >= rejected.length || observed.popupAttempts),
            );
          },
          { timeout: 5000, timeoutMsg: `宿主没有收到并拒绝链接 ${target} (${protocol})` },
        );
        expect(await readWorkbookLinkProbe(sandboxId)).toEqual({ rejected, popupAttempts: 0 });
      }
      expect(await $(`[data-testid="${TID_BROWSER_ADDRESS_INPUT}"]`).isExisting()).toBe(false);
      await clickWorkbookItem(sandboxId, 6);
      await waitForBrowserUrl("127.0.0.1:9/office-preview");
      expect(await readNativeWindowIds()).toEqual(windowIds);
      expect(await readWorkbookLinkProbe(sandboxId)).toEqual({ rejected, popupAttempts: 0 });
      console.info(
        "[OPS02] workbook link assertions completed",
        JSON.stringify({
          rejected,
          browser: "127.0.0.1:9/office-preview",
          selectedSheet: "Details",
          popupAttempts: 0,
        }),
      );
    } finally {
      await evaluateInViewPage(sandboxId, "window.__ops02WorkbookLinkProbe?.restore()");
    }
  }).timeout(120000);

  it("OPS03：主窗口拒绝危险 popup，合法外链不创建原生窗口", async () => {
    const initialUrl = await browser.getUrl();
    const initialWindows = await readNativeWindowIds();
    for (const url of [
      "javascript:window.__officePreviewXss=1",
      "data:text/html,blocked",
      "file:///office-preview-blocked",
      "mythic-harness://office-preview-blocked",
    ]) {
      await browser.execute((target) => {
        window.open(target, "_blank");
      }, url);
    }
    await browser.execute(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    expect(await browser.getUrl()).toBe(initialUrl);
    expect(await readNativeWindowIds()).toEqual(initialWindows);
    await browser.execute(() => {
      window.open("http://127.0.0.1:9/office-popup", "_blank");
    });
    await waitForBrowserUrl("127.0.0.1:9/office-popup");
    expect(await readNativeWindowIds()).toEqual(initialWindows);
    expect(
      await browser.execute(
        () => (window as Window & { __officePreviewXss?: number }).__officePreviewXss ?? 0,
      ),
    ).toBe(0);
  }).timeout(30000);
});

function readNativeWindowIds() {
  return browser.electron.execute((electron) =>
    electron.BrowserWindow.getAllWindows().map((win) => win.id),
  );
}

async function waitForBrowserUrl(url: string) {
  await browser.waitUntil(
    async () => {
      for (const input of await $$(`[data-testid="${TID_BROWSER_ADDRESS_INPUT}"]`)) {
        if ((await input.isDisplayed()) && (await input.getValue()).includes(url)) return true;
      }
      return false;
    },
    { timeout: 10000, timeoutMsg: `未显示受控浏览器地址 ${url}` },
  );
}

async function clickFile(path: string) {
  await browser.waitUntil(
    () =>
      browser.execute(
        (id) => {
          const row = Array.from(document.querySelectorAll<HTMLElement>("[data-testid]")).find(
            (element) => element.dataset.testid === id,
          );
          row?.click();
          return Boolean(row);
        },
        testId(TID_WORKSPACE_FILE_TREE_ROW, path),
      ),
    { timeout: 15000, timeoutMsg: `文件树中找不到 ${path}` },
  );
}

function readWorkbookWebview(sandboxId?: string) {
  return browser.execute((requestedId) => {
    for (const view of document.querySelectorAll('webview[data-testid="plugin-ui-webview"]')) {
      const id = view.getAttribute("src")?.match(/\/instance\/([^/]+)\//u)?.[1];
      const rect = view.getBoundingClientRect();
      if (
        id &&
        (!requestedId || id === requestedId) &&
        rect.width > 0 &&
        rect.height > 0 &&
        getComputedStyle(view).visibility === "visible"
      ) {
        return { id, x: rect.x, y: rect.y };
      }
    }
    return null;
  }, sandboxId ?? null);
}

async function waitForWorkbookSandbox(): Promise<string> {
  let sandboxId = "";
  await browser.waitUntil(
    async () => {
      const view = await readWorkbookWebview();
      if (!view) return false;
      sandboxId = view.id;
      return Boolean(
        await evaluateInViewPage<boolean>(
          sandboxId,
          `Boolean(document.querySelector('.xlsx-root .sheet-tabs [title="Links"][aria-selected="true"]')
          && document.querySelector('.xlsx-root .sheet-tabs [title="Details"]'))`,
        ),
      );
    },
    { timeout: 30000, timeoutMsg: "表格插件沙箱没有载入 Links 和 Details 工作表" },
  );
  return sandboxId;
}

type WorkbookLinkObservation = { rejected: string[]; popupAttempts: number };

async function installWorkbookLinkProbe(sandboxId: string) {
  expect(
    await evaluateInViewPage<boolean>(
      sandboxId,
      `(() => {
    const nativeOpen = window.open;
    const observation = {
      rejected: [],
      popupAttempts: 0,
      restore() {
        window.open = nativeOpen;
        window.removeEventListener("message", onReply);
        delete window.__ops02WorkbookLinkProbe;
      },
    };
    const prefix = "only http(s) links can be opened (";
    const onReply = (event) => {
      const error = event.data?.error;
      if (
        event.source === window.parent &&
        event.data?.jsonrpc === "2.0" &&
        error?.code === -32602 &&
        typeof error.message === "string" &&
        error.message.startsWith(prefix) &&
        error.message.endsWith(")")
      ) {
        observation.rejected.push(error.message.slice(prefix.length, -1));
      }
    };
    window.addEventListener("message", onReply);
    window.open = () => {
      observation.popupAttempts++;
      return null;
    };
    window.__ops02WorkbookLinkProbe = observation;
    return true;
  })()`,
    ),
  ).toBe(true);
}

function readWorkbookLinkProbe(sandboxId: string) {
  return evaluateInViewPage<WorkbookLinkObservation>(
    sandboxId,
    `(() => {
    const { rejected, popupAttempts } = window.__ops02WorkbookLinkProbe;
    return { rejected, popupAttempts };
  })()`,
  );
}

async function clickWorkbookItem(sandboxId: string, target: string | number) {
  const position = await evaluateInViewPage<{ x: number; y: number }>(
    sandboxId,
    `(() => {
    const target = ${JSON.stringify(target)};
    if (typeof target === "string") {
      const box = document.querySelector(target)?.getBoundingClientRect();
      return box?.width && box.height ?
        { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
    }
    let viewport = document.querySelector(".xlsx-grid canvas")?.parentElement;
    while (viewport && !["auto", "scroll"].includes(getComputedStyle(viewport).overflowY)) {
      viewport = viewport.parentElement;
    }
    const rect = viewport?.getBoundingClientRect();
    if (!rect) return null;
    // 夹具行高 30pt（40px），另有 1px 网格线。列头高度为 24px。
    return { x: rect.left + 85, y: rect.top + 24 + target * 41 + 20 };
  })()`,
  );
  const view = await readWorkbookWebview(sandboxId);
  if (!position || !view) throw new Error(`表格插件中找不到可点击的链接 ${target}`);
  await clickPoint(view.x + position.x, view.y + position.y);
}

async function clickPoint(x: number, y: number) {
  await browser.performActions([
    {
      type: "pointer",
      id: "office-pointer",
      parameters: { pointerType: "mouse" },
      actions: [
        { type: "pointerMove", x: Math.round(x), y: Math.round(y), duration: 0 },
        { type: "pointerDown", button: 0 },
        { type: "pointerUp", button: 0 },
      ],
    },
  ]);
  await browser.releaseActions();
}
