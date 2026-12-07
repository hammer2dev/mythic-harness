import { waitForControlledReplay } from "#e2e/helpers/controlled-replay";
// M4 门禁：sendGoalCommand（v4 composer slash `/goal <目标>`）。
// 证据层 L3：建立 session → composer `/goal E2E_V4_GOAL_OBJECTIVE …` → handleSlashCommand →
// dispatchCommand("sendGoalCommand") → v4-bridge goalSession(set) → TargetChanged 事件 →
// reducer 更新 goal 状态 → unified status-panel shell 投影 objective + active。
// 证明 goal slash 入口 + goal 状态投影 + 摘要 timer/pause/resume UI 全链路。
import { TID_V4_COMPOSER_INPUT } from "@mythic-harness/shared/test-ids";
import { clearAppData, setInputValueByTestIdDom } from "#e2e/helpers/desktop-app";
import { selectUpstreamThoughtLevelValue } from "#e2e/helpers/upstream-provider";
import {
  assertUpstreamThoughtLevelCapture,
  waitForUpstreamNetworkRequestStarted,
} from "#e2e/helpers/upstream-capture";
import {
  clickV4Send,
  getV4GoalProjection,
  prepareV4ConversationE2E,
  sendV4Prompt,
  waitForV4Pane,
  waitForV4TimelineContaining,
  waitForLatestV4CommandAck,
} from "#e2e/helpers/v4-conversation";

describe("v4 M4 门禁：sendGoalCommand（/goal slash）", () => {
  after(async () => {
    await browser.electron.restoreAllMocks();
    await clearAppData();
  });

  it("建立 session → /goal → status panel 投影 → 独立 pause/resume", async () => {
    await prepareV4ConversationE2E();

    await sendV4Prompt("E2E_V4_GOAL_SEED 建立会话");
    await waitForV4TimelineContaining("V4_GOAL_SEED_OK", 45000);
    await waitForV4Pane(
      (s) => s.sessionId !== "draft" && s.sessionId !== null,
      "会话没有建立",
      45000,
    );

    // composer 设目标（objective 含 fixture 匹配 sentinel）
    // 合并恢复：/goal 和普通发送应消费同一份提交档位，而不是重新读取或使用旧会话档位。
    await selectUpstreamThoughtLevelValue("low");
    await setInputValueByTestIdDom(
      TID_V4_COMPOSER_INPUT,
      "/goal E2E_V4_GOAL_OBJECTIVE 完成竖切目标",
      { timeout: 15000, timeoutMsg: "composer 输入框没有出现" },
    );
    await clickV4Send();

    // goal 横幅出现，objective 含 sentinel，状态为 active（continuation 慢流保持窗口）
    await browser.waitUntil(
      async () => {
        const banner = await getV4GoalProjection();
        return banner !== null && (banner.objective ?? "").includes("E2E_V4_GOAL_OBJECTIVE");
      },
      {
        timeout: 45000,
        timeoutMsg: "goal 状态面板投影没有出现或 objective 不含 sentinel",
      },
    );
    const banner = await getV4GoalProjection();
    expect(banner?.objective).toContain("E2E_V4_GOAL_OBJECTIVE");
    expect(["active", "verifying"]).toContain(banner?.status);
    const goalRequest = await waitForUpstreamNetworkRequestStarted("E2E_V4_GOAL_OBJECTIVE");
    assertUpstreamThoughtLevelCapture(goalRequest, "low");

    // 首个输出会新增消息行并递增 revision；只等请求开始就点击，会偶发收到
    // proto.staleRevision。先等真实输出投影，再由关卡保持运行态，不靠固定慢流窗口。
    await waitForControlledReplay("v4-goal-continuation-slow");
    await waitForV4TimelineContaining("V4_GOAL_STREAMING", 15000);

    await openGoalStatusCapsule();

    let activeElapsed = Number.NaN;
    await browser.waitUntil(
      async () => {
        // 在同一次读取中取样同一块弹层的计时，并点击当下可用的暂停按钮。
        const elapsed = await browser.execute((selector) => {
          const content = document.querySelector(`${selector}[data-state="open"]`);
          const metric = content?.querySelector("[data-goal-elapsed-seconds]");
          const value = metric?.getAttribute("data-goal-elapsed-seconds");
          const button = content?.querySelector<HTMLButtonElement>('[data-goal-action="pause"]');
          if (value == null || !button || button.disabled) return null;
          button.click();
          return value;
        }, GOAL_CAPSULE_CONTENT);
        if (elapsed === null) return false;
        activeElapsed = Number(elapsed);
        return true;
      },
      { timeout: 15000, timeoutMsg: "active goal 没有同时出现计时和可用的 pauseGoal 按钮" },
    );
    expect(activeElapsed).toBeGreaterThanOrEqual(0);
    // 点击成功不代表命令已接纳；保留 ACK，区分版本冲突与投影未更新。
    expect(await waitForLatestV4CommandAck("pauseGoal")).toMatchObject({ status: "accepted" });
    await browser.waitUntil(async () => (await getV4GoalProjection())?.status === "paused", {
      timeout: 15000,
      timeoutMsg: "pauseGoal 后目标没有进入 paused",
    });

    await browser.waitUntil(
      async () =>
        browser.execute(() => {
          const button = document.querySelector<HTMLButtonElement>('[data-goal-action="resume"]');
          return Boolean(button && !button.disabled);
        }),
      {
        timeout: 15000,
        timeoutMsg: "paused goal 没有可用的三角 resumeGoal 按钮",
      },
    );
    const resumed = await browser.execute(() => {
      const button = document.querySelector<HTMLButtonElement>('[data-goal-action="resume"]');
      if (!button || button.disabled) return false;
      button.click();
      return true;
    });
    expect(resumed).toBe(true);
    expect(await waitForLatestV4CommandAck("resumeGoal")).toMatchObject({ status: "accepted" });
    await browser.waitUntil(
      async () => {
        const status = (await getV4GoalProjection())?.status;
        return status === "active" || status === "verifying" || status === "verified";
      },
      { timeout: 45000, timeoutMsg: "resumeGoal 后目标没有恢复或完成" },
    );
  });
});

const GOAL_CAPSULE_PANE = '[data-testid="v4-session-pane-workspace-main"]';
const GOAL_CAPSULE_TRIGGER = '[data-status-capsule="goal"]';
const GOAL_CAPSULE_CONTENT = '[data-status-capsule-content="goal"]';

async function openGoalStatusCapsule() {
  const trigger = $(`${GOAL_CAPSULE_PANE} ${GOAL_CAPSULE_TRIGGER}`);
  const inspect = (phase: "start" | "read" | "stop") =>
    browser.execute(
      (currentPhase, paneSelector, triggerSelector, contentSelector) => {
        const targetDetails = (target: Element | null) =>
          target && {
            tag: target.tagName,
            testId: target.closest("[data-testid]")?.getAttribute("data-testid"),
            capsule: target.closest("[data-status-capsule]")?.getAttribute("data-status-capsule"),
            slot: target.closest("[data-slot]")?.getAttribute("data-slot"),
          };
        const host = window as Window & {
          __mythicHarnessGoalCapsuleClickE2E?: {
            controller: AbortController;
            event?: { target: ReturnType<typeof targetDetails>; trusted: boolean };
          };
        };
        if (currentPhase === "stop") {
          host.__mythicHarnessGoalCapsuleClickE2E?.controller.abort();
          delete host.__mythicHarnessGoalCapsuleClickE2E;
          return null;
        }
        if (currentPhase === "start") {
          const probe = (host.__mythicHarnessGoalCapsuleClickE2E = { controller: new AbortController() });
          document.addEventListener(
            "click",
            (event) => {
              host.__mythicHarnessGoalCapsuleClickE2E!.event = {
                target: targetDetails(event.target instanceof Element ? event.target : null),
                trusted: event.isTrusted,
              };
            },
            { capture: true, once: true, signal: probe.controller.signal },
          );
        }
        const pane = document.querySelector(paneSelector);
        const buttons = pane?.querySelectorAll<HTMLButtonElement>(triggerSelector);
        const button = buttons?.[0];
        const rect = button?.getBoundingClientRect();
        return {
          goalStatus: pane?.getAttribute("data-goal-status") ?? null,
          trigger: {
            count: buttons?.length ?? 0,
            state: button?.getAttribute("data-state"),
            expanded: button?.getAttribute("aria-expanded"),
            centerHit: rect
              ? targetDetails(
                  document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2),
                )
              : null,
          },
          click: host.__mythicHarnessGoalCapsuleClickE2E?.event ?? null,
          portals: Array.from(document.querySelectorAll(contentSelector), (portal) => ({
            state: portal.getAttribute("data-state"),
            visible: portal.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
            inPopperRoot: Boolean(portal.closest("[data-radix-popper-content-wrapper]")),
          })),
        };
      },
      phase,
      GOAL_CAPSULE_PANE,
      GOAL_CAPSULE_TRIGGER,
      GOAL_CAPSULE_CONTENT,
    );
  let before: unknown;
  let after: unknown;
  try {
    await trigger.waitForClickable({ timeout: 15000 });
    before = await inspect("start");
    await trigger.click();
    after = await inspect("read");
    await $(GOAL_CAPSULE_CONTENT).waitForDisplayed({ timeout: 15000 });
  } catch (cause) {
    const latest = await inspect("read").catch(() => null);
    throw new Error(
      `goal capsule did not open; inspection=${JSON.stringify({ before, after, latest })}`,
      { cause },
    );
  } finally {
    await inspect("stop").catch(() => null);
  }
}
