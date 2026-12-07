import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  TID_SETTINGS_BACK_BUTTON,
  TID_SETTINGS_DATA_BASE_DIR_BROWSE,
  TID_SETTINGS_DATA_BASE_DIR_INPUT,
  TID_SETTINGS_DATA_BASE_DIR_SAVE,
  TID_SETTINGS_DATA_BASE_DIR_STATUS,
  TID_SETTINGS_MEMORY_FILE,
  TID_SETTINGS_MEMORY_SWITCH,
  TID_SETTINGS_PAGE,
  TID_SETTINGS_SECTION_NAV,
  TID_TASK_SETTINGS_BUTTON,
  testId,
} from "@mythic-harness/shared/test-ids";
import {
  clearAppData,
  clickTestIdByDom,
  DEFAULT_WORKSPACE,
  getE2EAppDataPaths,
} from "#e2e/helpers/desktop-app";
import { restartIntoWorkspacePreservingProfile } from "#e2e/helpers/model-provider-restart";
import {
  prepareV4ConversationE2E,
  selectV4TaskById,
  sendV4Prompt,
  waitForV4Pane,
  waitForV4TimelineContaining,
} from "#e2e/helpers/v4-conversation";
import { ensureProjectExpanded } from "#e2e/helpers/project-sidebar";

const CASE_TIMEOUT_MS = 240_000;
const BEFORE_MARKER = "E2E_CDD01_BEFORE_MIGRATION";
const BEFORE_REPLY = "CDD01_BEFORE_MIGRATION_DONE";
const AFTER_MARKER = "E2E_CDD01_AFTER_MIGRATION";
const AFTER_REPLY = "CDD01_AFTER_MIGRATION_DONE";
const APP_CANARY_NAME = "e2e-cdd01-app-canary.txt";
const APP_CANARY_CONTENT = "CDD01_APP_DATA_CANARY\n";
const PROJECT_CANARY_CONTENT = "CDD01_PROJECT_DATA_CANARY\n";
const MEMORY_CANARY_NAME = "cdd01-memory-canary.md";
const paths = getE2EAppDataPaths();
const customDataBaseDir = join(paths.homeDir, "cdd01-custom-data-root");
const customAppDataDir = join(customDataBaseDir, ".mythic-harness", "v2");
const oldTasksIndex = join(paths.appDataDir, "tasks-index.sqlite");
const customTasksIndex = join(customAppDataDir, "tasks-index.sqlite");
const bootstrapSettingsFile = join(paths.appDataDir, "setting.json");
const cliRoot = join(paths.homeDir, ".mythic-harness", "cli");
const cliDatabase = join(cliRoot, "db", "db.sqlite");
const customCliRoot = join(customDataBaseDir, ".mythic-harness", "cli");
const projectCanary = join(paths.workspace, ".mythic-harness", "e2e-cdd01-project-canary.txt");
const memoryCanary = join(
  cliRoot,
  "memories",
  "projects",
  "cdd01-0123456789abcdef",
  "memory",
  MEMORY_CANARY_NAME,
);

describe("CDD01：修改数据存储路径后原任务仍可继续", () => {
  after(async () => {
    await clearAppData();
    // 定制目录和 canary 均在隔离 HOME 下，由 runner 等 Host 退出后统一清理。
  });

  it("idle + 空目标保存后立即冷重启，App 使用新根且 CLI/项目路径不变", async function () {
    this.timeout(CASE_TIMEOUT_MS);

    await prepareV4ConversationE2E({ resetDraftBeforeProvider: true });
    await sendV4Prompt(BEFORE_MARKER);
    await waitForV4TimelineContaining(BEFORE_REPLY, 60_000);
    const sessionId = await waitForCompletedSession();

    await mkdir(customDataBaseDir, { recursive: true });
    expect(await readdir(customDataBaseDir)).toEqual([]);
    await writeFile(join(paths.appDataDir, APP_CANARY_NAME), APP_CANARY_CONTENT, "utf8");
    await mkdir(dirname(projectCanary), { recursive: true });
    await writeFile(projectCanary, PROJECT_CANARY_CONTENT, "utf8");
    await mkdir(dirname(memoryCanary), { recursive: true });
    await writeFile(memoryCanary, "CDD01_CLI_MEMORY_CANARY\n", "utf8");
    expect(await pathExists(cliDatabase)).toBe(true);

    await openGeneralSettings();
    expect(await readDataBaseDirInput()).toBe(paths.homeDir);

    // CDD04：目标库已有自己的数据。拒绝复制也避免源 WAL/SHM 与目标主文件混用。
    const occupiedBase = join(paths.homeDir, "cdd04-occupied-data-root");
    const occupiedAppData = join(occupiedBase, ".mythic-harness", "v2");
    await mkdir(occupiedAppData, { recursive: true });
    const occupiedTaskIndex = join(occupiedAppData, "tasks-index.sqlite");
    const occupiedDb = new DatabaseSync(occupiedTaskIndex);
    try {
      occupiedDb.exec("CREATE TABLE tasks (title TEXT); INSERT INTO tasks VALUES ('CDD04 target')");
    } finally {
      occupiedDb.close();
    }
    const occupiedContents = await readFile(occupiedTaskIndex);
    const bootstrapBefore = await readBootstrapDataBaseDir();
    await selectAndSaveDataBaseDir(occupiedBase);
    await waitForOccupiedDataBaseDirRejection();
    expect(await readBootstrapDataBaseDir()).toBe(bootstrapBefore);
    expect(await readFile(occupiedTaskIndex)).toEqual(occupiedContents);
    expect(await readdir(occupiedAppData)).toEqual(["tasks-index.sqlite"]);
    expect(await readFile(join(paths.appDataDir, APP_CANARY_NAME), "utf8")).toBe(
      APP_CANARY_CONTENT,
    );

    await selectAndSaveDataBaseDir(customDataBaseDir);
    await waitForDataBaseDirSaved();

    expect(await readBootstrapDataBaseDir()).toBe(customDataBaseDir);
    expect(await readFile(join(customAppDataDir, APP_CANARY_NAME), "utf8")).toBe(
      APP_CANARY_CONTENT,
    );
    expect(await pathExists(customTasksIndex)).toBe(true);
    expect(await pathExists(join(customAppDataDir, "setting.json"))).toBe(false);
    expect(await pathExists(customCliRoot)).toBe(false);
    expect(await readFile(projectCanary, "utf8")).toBe(PROJECT_CANARY_CONTENT);

    // CDD01 的临时产品边界是保存后不再发起任何写操作并立即完整重启；
    // 这条测试约束不能冒充 busy guard 或 pending-restart write block 已实现。
    await restartIntoWorkspacePreservingProfile();
    await ensureProjectExpanded(DEFAULT_WORKSPACE);
    await selectV4TaskById(sessionId);
    await waitForV4TimelineContaining(BEFORE_MARKER, 60_000);
    await waitForV4TimelineContaining(BEFORE_REPLY, 60_000);
    await waitForV4Pane(
      (snapshot) => snapshot.sessionId === sessionId && !snapshot.canStop,
      "CDD01 冷重启后原任务没有恢复到 idle",
      60_000,
    );

    await openGeneralSettings();
    expect(await readDataBaseDirInput()).toBe(customDataBaseDir);
    await closeSettings(sessionId);

    const oldUpdatedAtBeforeFollowup = readTaskUpdatedAt(oldTasksIndex, sessionId);
    const customUpdatedAtBeforeFollowup = readTaskUpdatedAt(customTasksIndex, sessionId);
    expect(oldUpdatedAtBeforeFollowup).not.toBeNull();
    expect(customUpdatedAtBeforeFollowup).not.toBeNull();

    await sendV4Prompt(AFTER_MARKER);
    await waitForV4TimelineContaining(AFTER_REPLY, 60_000);
    await waitForV4Pane(
      (snapshot) => snapshot.sessionId === sessionId && !snapshot.canStop,
      "CDD01 新路径下的同任务 follow-up 没有完成",
      60_000,
    );
    await waitForTaskIndexAdvance(
      customTasksIndex,
      sessionId,
      customUpdatedAtBeforeFollowup as number,
    );

    expect(readTaskUpdatedAt(oldTasksIndex, sessionId)).toBe(oldUpdatedAtBeforeFollowup);
    expect(await pathExists(cliDatabase)).toBe(true);
    expect(await pathExists(customCliRoot)).toBe(false);
    expect(await readFile(projectCanary, "utf8")).toBe(PROJECT_CANARY_CONTENT);

    // 选回系统 home 是明确的目标，此处仍有源 App 数据，不能被转换为空路径并绕过检查。
    await openGeneralSettings();
    await selectAndSaveDataBaseDir(paths.homeDir);
    await waitForOccupiedDataBaseDirRejection();
    expect(await readBootstrapDataBaseDir()).toBe(customDataBaseDir);

    // App 已在新根运行，设置页仍应列出原 CLI 根的磁盘记忆文件。
    await clickTestIdByDom(testId(TID_SETTINGS_SECTION_NAV, "memory"), {
      timeout: 15_000,
      timeoutMsg: "CDD01 设置页没有 Memory 分区入口",
    });
    const memorySwitch = $(`[data-testid="${TID_SETTINGS_MEMORY_SWITCH}"]`);
    await memorySwitch.waitForDisplayed({ timeout: 15_000 });
    if ((await memorySwitch.getAttribute("aria-checked")) !== "true") {
      await clickTestIdByDom(TID_SETTINGS_MEMORY_SWITCH, {
        timeout: 15_000,
        timeoutMsg: "CDD01 无法开启项目记忆",
      });
    }
    await $(`[data-testid="${testId(TID_SETTINGS_MEMORY_FILE, MEMORY_CANARY_NAME)}"]`).waitForDisplayed({
      timeout: 15_000,
      timeoutMsg: "CDD01 设置页没有读到原 CLI 目录里的项目记忆",
    });
  });
});

async function waitForCompletedSession(): Promise<string> {
  const snapshot = await waitForV4Pane(
    (current) => Boolean(current.sessionId && current.sessionId !== "draft" && !current.canStop),
    "CDD01 迁移前任务没有完成",
    60_000,
  );
  if (!snapshot.sessionId || snapshot.sessionId === "draft") {
    throw new Error(`CDD01 缺少迁移前 sessionId: ${String(snapshot.sessionId)}`);
  }
  return snapshot.sessionId;
}

async function openGeneralSettings(): Promise<void> {
  await clickTestIdByDom(TID_TASK_SETTINGS_BUTTON, {
    timeout: 15_000,
    timeoutMsg: "CDD01 没有找到设置入口",
  });
  await browser.waitUntil(
    async () =>
      browser.execute(
        (settingsPageTestId) =>
          Boolean(document.querySelector(`[data-testid="${settingsPageTestId}"]`)),
        TID_SETTINGS_PAGE,
      ),
    { timeout: 15_000, timeoutMsg: "CDD01 设置页没有打开" },
  );
  await clickTestIdByDom(testId(TID_SETTINGS_SECTION_NAV, "general"), {
    timeout: 15_000,
    timeoutMsg: "CDD01 设置页没有常规分区入口",
  });
  await browser.waitUntil(async () => (await readDataBaseDirInput()) !== null, {
    timeout: 15_000,
    timeoutMsg: "CDD01 常规设置没有数据存储路径控件",
  });
}

async function closeSettings(expectedSessionId: string): Promise<void> {
  await clickTestIdByDom(TID_SETTINGS_BACK_BUTTON, {
    timeout: 15_000,
    timeoutMsg: "CDD01 设置页返回按钮没有出现",
  });
  await waitForV4Pane(
    (snapshot) => snapshot.sessionId === expectedSessionId,
    `CDD01 返回工作区后没有恢复 Session ${expectedSessionId}`,
    30_000,
  );
}

async function selectAndSaveDataBaseDir(target: string): Promise<void> {
  // 一次性替代当前 Electron 进程的系统弹窗，重启后重新安装，保留真实目录选择 IPC。
  await browser.electron.execute((electron, directory) => {
    const original = electron.dialog.showOpenDialog;
    electron.dialog.showOpenDialog = async () => {
      electron.dialog.showOpenDialog = original;
      return { canceled: false, filePaths: [directory] };
    };
  }, target);
  await clickTestIdByDom(TID_SETTINGS_DATA_BASE_DIR_BROWSE, {
    timeout: 15_000,
    timeoutMsg: "数据目录选择按钮不可点击",
  });
  await browser.waitUntil(async () => (await readDataBaseDirInput()) === target, {
    timeout: 15_000,
    timeoutMsg: "系统目录选择结果没有写入只读路径框",
  });
  await clickTestIdByDom(TID_SETTINGS_DATA_BASE_DIR_SAVE, {
    timeout: 15_000,
    timeoutMsg: "数据目录保存按钮不可点击",
  });
}

function readDataBaseDirInput(): Promise<string | null> {
  return browser.execute((inputTestId) => {
    const input = document.querySelector<HTMLInputElement>(`[data-testid="${inputTestId}"]`);
    return input?.value ?? null;
  }, TID_SETTINGS_DATA_BASE_DIR_INPUT);
}

async function waitForDataBaseDirSaved(): Promise<void> {
  await browser.waitUntil(
    async () =>
      browser.execute((statusTestId) => {
        const status = document.querySelector<HTMLElement>(`[data-testid="${statusTestId}"]`);
        return status?.dataset.state === "saved";
      }, TID_SETTINGS_DATA_BASE_DIR_STATUS),
    {
      timeout: 60_000,
      timeoutMsg: "CDD01 数据复制没有进入待重启状态",
    },
  );
}

async function waitForOccupiedDataBaseDirRejection(): Promise<void> {
  await browser.waitUntil(
    () =>
      browser.execute(
        (statusTestId) =>
          document.querySelector<HTMLElement>(`[data-testid="${statusTestId}"]`)?.dataset
            .errorId === "settings.dataBaseDirTargetHasAppData",
        TID_SETTINGS_DATA_BASE_DIR_STATUS,
      ),
    { timeout: 15_000, timeoutMsg: "CDD04 目标有数据时没有按预期拒绝保存" },
  );
}

async function readBootstrapDataBaseDir(): Promise<string | null> {
  const raw = await readFile(bootstrapSettingsFile, "utf8").catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return null;
      throw error;
    },
  );
  if (raw === null) return null;
  const settings = JSON.parse(raw) as {
    dataBaseDir?: unknown;
  };
  return typeof settings.dataBaseDir === "string" ? settings.dataBaseDir : null;
}

function readTaskUpdatedAt(databasePath: string, sessionId: string): number | null {
  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    database.exec("PRAGMA busy_timeout = 5000");
    const row = database
      .prepare("SELECT updated_at FROM tasks WHERE task_id = ? LIMIT 1")
      .get(sessionId) as { updated_at: number } | undefined;
    return row?.updated_at ?? null;
  } finally {
    database.close();
  }
}

async function waitForTaskIndexAdvance(
  databasePath: string,
  sessionId: string,
  previousUpdatedAt: number,
): Promise<void> {
  let latest: number | null = null;
  await browser.waitUntil(
    async () => {
      latest = readTaskUpdatedAt(databasePath, sessionId);
      return latest !== null && latest > previousUpdatedAt;
    },
    {
      timeout: 30_000,
      timeoutMsg: `CDD01 新 App 根 task-index 没有推进: previous=${previousUpdatedAt}; latest=${String(latest)}`,
    },
  );
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}
