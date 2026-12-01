import { clearAppData } from "#e2e/helpers/desktop-app";
import { waitForControlledReplay } from "#e2e/helpers/controlled-replay";
import {
  E2E_REPLY_TOKEN,
  assertVisibleV4UserMessagesNotContaining,
  clickV4Stop,
  prepareV4ConversationE2E,
  sendV4Prompt,
  sendV4PromptAndWaitAccepted,
  waitForV4ConversationState,
  waitForV4ComposerText,
} from "#e2e/helpers/v4-conversation";
import { expectNoUpstreamRequestForTextWithin } from "#e2e/helpers/conversation-session-network";
import { waitForQueueContaining, waitForQueueCount } from "#e2e/helpers/conversation-session-queue";

const FIRST_EVENT_GATE = "upstream-prewarming-queue-first-event-gate";

describe("会话区 Prewarming Queue E2E", () => {
  after(async () => {
    await browser.electron.restoreAllMocks();
    await clearAppData();
  });

  it("A02: prewarming 中继续发普通文本应进入 queue 且不打断首轮", async function () {
    this.timeout(90000);

    await prepareV4ConversationE2E();

    const runId = Date.now();
    const firstMarker = `E2E_PREWARMING_FIRST_${runId}`;
    const queuedMarker = `E2E_PREWARMING_QUEUED_${runId}`;
    const firstPrompt = `E2E_PREWARMING_DELAY ${firstMarker}: Reply with exactly "${E2E_REPLY_TOKEN}" and no other text.`;
    const queuedPrompt = `${queuedMarker}: Reply with exactly "${E2E_REPLY_TOKEN}" and no other text.`;

    await sendV4PromptAndWaitAccepted(firstPrompt, firstPrompt, "prewarming 首轮没有被接纳");
    // 回放此时只写过 SSE 注释，首个模型事件仍停在 gate 后。
    await waitForControlledReplay(FIRST_EVENT_GATE);
    await waitForQueueCount(0);

    await sendV4Prompt(queuedPrompt);
    await waitForV4ComposerText("", "prewarming 中第二条发送后输入框没有清空");
    await waitForQueueContaining(queuedMarker);
    const queue = await waitForQueueCount(1);
    expect(queue[0]?.kind).toBe("text");
    expect(queue[0]?.content).toContain(queuedMarker);
    await assertVisibleV4UserMessagesNotContaining(queuedPrompt);
    await expectNoUpstreamRequestForTextWithin(queuedMarker, 750);

    await clickV4Stop();
    await waitForV4ConversationState(
      (snapshot) => snapshot.state === "idle" && snapshot.queueCount === 1,
      "停止 prewarming 首轮后没有保留 queued prompt",
      30000,
    );
  });
});
