import { TID_CHAT_LOADING, TID_V4_SESSION_PANE, testId } from "@mythic-harness/shared/test-ids";
import { releaseControlledReplay } from "#e2e/helpers/controlled-replay";
import { clearAppData } from "#e2e/helpers/desktop-app";
import { getUpstreamRequestEvidence } from "#e2e/helpers/conversation-session-network";
import { waitForToolCallBlockByToolCallId } from "#e2e/helpers/conversation-session-tool";
import { openStatusCapsule } from "#e2e/helpers/status-capsule";
import {
  prepareV4ConversationE2E,
  sendV4Prompt,
  waitForV4AssistantMessageContaining,
  waitForV4Pane,
} from "#e2e/helpers/v4-conversation";

const PARENT_MARKER = "E2E_SUBAGENT_PROVIDER_RETRY_PARENT";
const PARENT_DONE = "E2E_SUBAGENT_PROVIDER_RETRY_PARENT_DONE";
const CHILD_MARKER = "E2E_SUBAGENT_PROVIDER_RETRY_CHILD";
const CHILD_DONE = "E2E_SUBAGENT_PROVIDER_RETRY_CHILD_DONE";
const CHILD_SUCCESS_FIXTURE = "subagent-provider-retry-child-success";
const TOOL_CALL_ID = "toolu_e2e_subagent_provider_retry_agent";
const MAIN_PANE_SELECTOR = `[data-testid="${testId(TID_V4_SESSION_PANE, "workspace-main")}"]`;

describe("Main/Subagent provider retry 时间线状态 E2E", () => {
  after(async () => {
    await browser.electron.restoreAllMocks();
    await clearAppData();
  });

  it("SAT25: 前两次 retry 保持 loading，第三次才显示计数并随进展消失", async function () {
    this.timeout(240000);
    await prepareV4ConversationE2E();

    await sendV4Prompt(
      `${PARENT_MARKER}: launch one background Agent and finish after its completed task notification with ${PARENT_DONE}.`,
    );
    const mainEarlyRetryState = await waitForVisiblePane(
      MAIN_PANE_SELECTOR,
      (state) => state.hasGenericLoading && !hasRetryText(state.liveTailText),
      "Main 前两次 retry 没有按 loading 展示且隐藏重连文案",
    );
    expect(mainEarlyRetryState.hasGenericLoading).toBe(true);

    const mainRetryState = await waitForVisiblePane(
      MAIN_PANE_SELECTOR,
      (state) => hasRetryAttemptText(state.liveTailText, 3) && !state.hasGenericLoading,
      "Main 第三次 retry 没有在当前 turn 用 3/10 状态替换通用 loading",
    );
    expect(mainRetryState.hasGenericLoading).toBe(false);

    await waitForToolCallBlockByToolCallId(TOOL_CALL_ID, 60000);
    await waitForVisiblePane(
      MAIN_PANE_SELECTOR,
      (state) => !hasRetryText(state.text),
      "Main 收到有效工具进展后 retry 状态没有清除",
    );
    await browser.waitUntil(
      async () =>
        (await getUpstreamRequestEvidence({ lastUserMessageIncludes: [CHILD_MARKER] })).some(
          (record) => record.status === "complete" && record.statusCode === 429,
        ),
      { timeout: 60000, interval: 100, timeoutMsg: "没有捕获到 child 首次限流响应 429" },
    );
    const childId = await openRunningChildSidePane();
    const childPaneSelector = `[data-session-id="${childId}"]`;

    const retryState = await waitForVisiblePane(
      childPaneSelector,
      (state) => state.hasGenericLoading && !hasRetryText(state.liveTailText),
      "child 前两次以内的 retry 没有按 loading 展示且隐藏重连文案",
    );
    expect(retryState.hasGenericLoading).toBe(true);
    await releaseControlledReplay(CHILD_SUCCESS_FIXTURE);

    await waitForVisiblePane(
      childPaneSelector,
      (state) => state.text.includes(CHILD_DONE) && !hasRetryText(state.text),
      "child 恢复正文进展后 retry 状态没有清除",
      60000,
    );
    // Bug 原因：完成 token 曾同时出现在 user prompt 与 provider reply，聚合 timeline
    // 查询会被输入行提前满足；只观察 assistant row 才能作为父轮完成屏障。
    await waitForV4AssistantMessageContaining(PARENT_DONE, 90000);
    await waitForV4Pane(
      (snapshot) => !snapshot.canStop,
      "subagent retry case 完成后父会话没有回到 idle",
      60000,
    );
  });
});

async function openRunningChildSidePane(): Promise<string> {
  await openStatusCapsule("activity");
  const trigger = $(
    '[data-status-capsule-content="activity"] [data-running-subagent-session-trigger="true"]',
  );
  await trigger.waitForClickable({ timeout: 15000, timeoutMsg: "运行中的子智能体没有右侧会话入口" });
  const childId = await trigger.getAttribute("data-child-session-id");
  if (!childId) throw new Error("运行中的子智能体入口缺少会话 ID");
  await trigger.click();
  return childId;
}

interface VisiblePaneState {
  hasGenericLoading: boolean;
  liveTailText: string;
  text: string;
}

function hasRetryAttemptText(text: string, attempt: number): boolean {
  return (
    text.includes(`重新连接中... ${attempt}/10`) || text.includes(`Reconnecting... ${attempt}/10`)
  );
}

function hasRetryText(text: string): boolean {
  return text.includes("重新连接中...") || text.includes("Reconnecting...");
}

async function waitForVisiblePane(
  paneSelector: string,
  predicate: (state: VisiblePaneState) => boolean,
  timeoutMsg: string,
  timeout = 30000,
): Promise<VisiblePaneState> {
  let latest: VisiblePaneState = {
    hasGenericLoading: false,
    liveTailText: "",
    text: "",
  };
  await browser.waitUntil(
    async () => {
      latest = await browser.execute(
        (selector, loadingTestId) => {
          const pane = Array.from(document.querySelectorAll<HTMLElement>(selector)).find(
            (candidate) => candidate.getClientRects().length > 0,
          );
          const liveTail = pane?.querySelector<HTMLElement>('[data-v4-running-live-tail="true"]');
          return {
            hasGenericLoading: Boolean(liveTail?.querySelector(`[data-testid="${loadingTestId}"]`)),
            liveTailText: liveTail?.innerText ?? "",
            text: pane?.innerText ?? "",
          };
        },
        paneSelector,
        TID_CHAT_LOADING,
      );
      return predicate(latest);
    },
    { timeout, interval: 100, timeoutMsg },
  );
  return latest;
}
