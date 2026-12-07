import { ensureProjectExpanded, startDraftFromProject } from "#e2e/helpers/project-sidebar";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { TID_TASK_ITEM, testId } from "@mythic-harness/shared/test-ids";
import { releaseControlledReplay, waitForControlledReplay } from "#e2e/helpers/controlled-replay";
import {
  DEFAULT_WORKSPACE,
  clearAppData,
  getE2EAppDataPaths,
  seedSettings,
  waitForDefaultWorkspaceReady,
} from "#e2e/helpers/desktop-app";
import { reloadElectronSessionSafely } from "#e2e/helpers/e2e-electron-reload";
import {
  getV4PaneSnapshot,
  getV4QueueItems,
  prepareV4ConversationE2E,
  selectV4TaskById,
  sendV4Prompt,
  waitForV4ConversationState,
  waitForV4Pane,
  waitForV4QueueCount,
  waitForV4TimelineContaining,
  waitForLatestV4CommandAck,
} from "#e2e/helpers/v4-conversation";
import { waitForUpstreamNetworkCapture } from "#e2e/helpers/upstream-capture";

const CASE_TIMEOUT_MS = 180_000;
const SOURCE_FIXTURE_ID = "turn-error-history-activity-source-500";
const SOURCE_MARKER = "E2E_TURN_ERROR_HISTORY_ACTIVITY_SOURCE";
const QUEUED_MARKER = "E2E_TURN_ERROR_HISTORY_ACTIVITY_QUEUED";
const HISTORICAL_AGE_MS = 2 * 24 * 60 * 60 * 1000;

describe("turn error 后打开历史任务不刷新侧栏修改时间", () => {
  after(async () => {
    await browser.electron.restoreAllMocks();
    await clearAppData();
  });

  it("冷恢复清理 persisted queue 后，历史 task 不变成刚刚", async function () {
    this.timeout(CASE_TIMEOUT_MS);
    await waitForDefaultWorkspaceReady(30_000);
    await prepareV4ConversationE2E();

    await sendV4Prompt(`${SOURCE_MARKER}: trigger a recoverable provider error.`);
    await waitForControlledReplay(SOURCE_FIXTURE_ID);
    await sendV4Prompt(`${QUEUED_MARKER}: this accepted queue must be discarded on resume.`);
    await waitForV4QueueCount(1);
    expect((await getV4QueueItems())[0]?.text).toContain(QUEUED_MARKER);
    // Provider SDK 读完整错误正文后才结束主回合，等入队后再释放剩余响应。
    await releaseControlledReplay(SOURCE_FIXTURE_ID);

    const failedRequest = await waitForUpstreamNetworkCapture(SOURCE_MARKER);
    expect(failedRequest.statusCode).toBe(500);
    await waitForV4ConversationState(
      (snapshot) => snapshot.state !== "streaming" && snapshot.queueCount === 1,
      "turn error 后 queue 没有保留",
      30_000,
    );
    expect((await getV4QueueItems())[0]?.text).toContain(QUEUED_MARKER);

    const sessionId = (await getV4PaneSnapshot()).sessionId;
    if (!sessionId || sessionId === "draft") {
      throw new Error(`回归 case 缺少正式 sessionId: ${String(sessionId)}`);
    }
    await waitForTaskRow(sessionId);
    await waitForAdmittedQueueInput(sessionId);
    const paneSessionKey = `mythic-harness-v4-last-session:v1:${DEFAULT_WORKSPACE}`;
    const readPersistedPane = () =>
      browser.execute((key) => localStorage.getItem(key), paneSessionKey);
    await browser.waitUntil(async () => (await readPersistedPane()) === sessionId, {
      timeout: 15_000,
      timeoutMsg: "当前项目的会话选择没有写入恢复状态",
    });
    await startDraftFromProject(DEFAULT_WORKSPACE);
    await browser.waitUntil(async () => (await readPersistedPane()) === null, {
      timeout: 15_000,
      timeoutMsg: "当前项目切回草稿后没有清除会话恢复状态",
    });

    // 进程退出后再改时间，避免旧 Host/Agent 的迟到写回覆盖回归样本。
    await reloadElectronSessionSafely(browser, {
      afterElectronProcessExit: async () => {
        agePersistedTask(sessionId);
        await seedSettings({ mythicHarnessInteractionBehavior: "guide" });
      },
    });
    // 全局新任务是重启前最后打开的草稿。从侧栏历史行显式恢复原会话。
    await waitForV4Pane(
      (snapshot) => snapshot.sessionId === "draft",
      "重启后没有恢复到草稿",
      60_000,
    );
    await ensureProjectExpanded(DEFAULT_WORKSPACE);
    await waitForTaskRow(sessionId);
    await movePointerAwayFromTask(sessionId);
    expect(await readTaskRowText(sessionId)).toMatch(/\d+(天|d)/);
    // 只观察本次点击后的配置 ACK，避免启动草稿的同步让断言提前通过。
    await browser.execute(() => {
      (
        window as Window & { __mythicHarnessV4CommandAcksE2E?: unknown[] }
      ).__mythicHarnessV4CommandAcksE2E = [];
    });
    await selectV4TaskById(sessionId);
    await waitForV4TimelineContaining(SOURCE_MARKER, 60_000);
    await waitForV4ConversationState(
      (snapshot) => snapshot.sessionId === sessionId && snapshot.queueCount === 0,
      "冷恢复后 persisted queue 没有被清理",
      60_000,
    );
    // 修复原因：冷恢复后 runtime 初始化期间首发的 setFollowupMode 会被 guard.runtimeInitializing 拒绝，
    // 就绪后 UI 的 followupMode 同步 effect 按新 revision 重发（SessionPane.tsx followupModeSyncKeyRef），
    // 所以要等 accepted 的那一次，而不是读到第一条 ACK 就断言。
    await waitForLatestV4CommandAck("setFollowupMode", 30_000, "accepted");

    await movePointerAwayFromTask(sessionId);
    const rowText = await readTaskRowText(sessionId);
    // 恢复与追加模式配置事件都不能刷新活动时间；等配置 ACK 后再检查，覆盖自动同步路径。
    expect(rowText).not.toMatch(/刚刚|\bnow\b/);
    expect(rowText).toMatch(/\d+(天|d)/);
  });
});

async function waitForTaskRow(sessionId: string) {
  await browser.waitUntil(
    () =>
      browser.execute(
        (taskTestId) => Boolean(document.querySelector(`[data-testid="${taskTestId}"]`)),
        testId(TID_TASK_ITEM, sessionId),
      ),
    { timeout: 30_000, timeoutMsg: `侧栏没有出现 task 行: ${sessionId}` },
  );
}

async function readTaskRowText(sessionId: string): Promise<string> {
  return browser.execute(
    (taskTestId) =>
      document.querySelector<HTMLElement>(`[data-testid="${taskTestId}"]`)?.innerText ?? "",
    testId(TID_TASK_ITEM, sessionId),
  );
}

async function movePointerAwayFromTask(sessionId: string) {
  await browser.execute(
    (taskTestId) => {
      const row = document.querySelector<HTMLElement>(`[data-testid="${taskTestId}"]`);
      row?.dispatchEvent(new MouseEvent("mouseleave", { bubbles: false }));
      row?.blur();
    },
    testId(TID_TASK_ITEM, sessionId),
  );
}

async function waitForAdmittedQueueInput(sessionId: string) {
  await browser.waitUntil(() => readQueueInputStatus(sessionId) === "admitted", {
    timeout: 30_000,
    timeoutMsg: "错误后的 queued input 没有持久化为 admitted",
  });
}

function readQueueInputStatus(sessionId: string): string | null {
  const { storageRoot } = getE2EAppDataPaths();
  const database = new DatabaseSync(join(storageRoot, "cli", "db", "db.sqlite"), {
    readOnly: true,
  });
  try {
    const row = database
      .prepare(
        `select status
           from session_input
          where session_id = ? and payload like ?
          order by admitted_sequence desc
          limit 1`,
      )
      .get(sessionId, `%${QUEUED_MARKER}%`) as { status?: string } | undefined;
    return row?.status ?? null;
  } finally {
    database.close();
  }
}

function agePersistedTask(sessionId: string) {
  const historicalAt = Date.now() - HISTORICAL_AGE_MS;
  const { storageRoot } = getE2EAppDataPaths();
  const sessionDatabase = new DatabaseSync(join(storageRoot, "cli", "db", "db.sqlite"));
  try {
    sessionDatabase
      .prepare("update session set time_updated = ? where id = ?")
      .run(historicalAt, sessionId);
  } finally {
    sessionDatabase.close();
  }

  const taskDatabase = new DatabaseSync(join(storageRoot, "v2", "tasks-index.sqlite"));
  try {
    const row = taskDatabase
      .prepare("select meta_json from tasks where task_id = ?")
      .get(sessionId) as { meta_json?: string } | undefined;
    if (!row?.meta_json) {
      throw new Error(`缺少 task index meta_json: ${sessionId}`);
    }
    const meta = JSON.parse(row.meta_json) as Record<string, unknown>;
    taskDatabase
      .prepare(
        "update tasks set cli_updated_at = ?, updated_at = ?, meta_json = ? where task_id = ?",
      )
      .run(
        historicalAt,
        historicalAt,
        JSON.stringify({ ...meta, updatedAt: historicalAt }),
        sessionId,
      );
  } finally {
    taskDatabase.close();
  }
}
