import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { TID_CHAT_CONTEXT_USAGE_TRIGGER } from "@mythic-harness/shared/test-ids";
import { getV4PaneSnapshot } from "./v4-conversation.js";
import { sel } from "./selectors.js";

type UsageCategory = { source: string; chars: number };

/** V4 不使用 legacy task store 的 usage；读取同一 session 的实际请求统计。 */
export async function readBackgroundContextUsage(): Promise<UsageCategory[]> {
  const { sessionId } = await getV4PaneSnapshot();
  const logDir = process.env.MYTHIC_HARNESS_LOG_DIR;
  if (!sessionId || sessionId === "draft" || !logDir) {
    throw new Error("BG36 缺少已绑定 session 或 worker 日志目录");
  }
  const records: Array<{ timestamp: string; context: { categories: UsageCategory[] } }> = [];
  for (const file of (await readdir(logDir)).filter((name) => name.endsWith(".jsonl"))) {
    const content = await readFile(join(logDir, file), "utf8");
    // 日志按行追加；只解析已完整写入的行，避免读取后台 child 正在写入的末行。
    for (const line of content.split("\n").slice(0, -1)) {
      if (!line.includes("context_usage_snapshot") || !line.includes(sessionId)) continue;
      const record = JSON.parse(line);
      if (
        record.event === "context_usage_snapshot" &&
        record.sessionId === sessionId &&
        record.context?.querySource === "main_turn"
      ) {
        records.push(record);
      }
    }
  }
  const latest = records
    .sort((left, right) => left.timestamp.localeCompare(right.timestamp))
    .at(-1);
  expect(latest).toBeDefined();
  return latest!.context.categories.map(({ source, chars }) => ({ source, chars }));
}

/** 用当前 V4 面板显示的占比核对 CLI 分类结果，不引入新的测试专用状态接口。 */
export async function assertBackgroundUsageInV4(categories: UsageCategory[]): Promise<void> {
  const messageChars = categories.find((item) => item.source === "messages")!.chars;
  const totalChars = categories.reduce((sum, item) => sum + item.chars, 0);
  const expectedPercent = Math.round((messageChars / totalChars) * 1000) / 10;
  const triggerSelector = sel(TID_CHAT_CONTEXT_USAGE_TRIGGER);
  const trigger = $(triggerSelector);
  await trigger.waitForDisplayed({ timeout: 10000 });
  // HoverCard 关闭后可能仍保留焦点。先移开鼠标，再移入按钮触发新的 pointerenter。
  await browser.action("pointer").move({ x: 4, y: 4 }).perform();
  await trigger.moveTo();
  let actualPercent: number | null = null;
  await browser
    .waitUntil(
      async () => {
        actualPercent = await browser.execute(() => {
          const panel = document.querySelector(
            '[data-slot="hover-card-content"][data-state="open"] :is([aria-label="Context sources"], [aria-label="上下文来源"])',
          );
          const row = Array.from(panel?.firstElementChild?.children ?? []).find((element) =>
            Array.from(element.children).some((label) =>
              ["Messages", "消息"].includes(label.textContent?.trim() ?? ""),
            ),
          );
          const text = row?.lastElementChild?.textContent?.trim();
          return text ? Number(text.replace("%", "")) : null;
        });
        return actualPercent === expectedPercent;
      },
      { timeout: 10000, timeoutMsg: `BG36 V4 Messages 占比应为 ${expectedPercent}%` },
    )
    .catch(async (cause) => {
      const observed = actualPercent === null ? "面板未显示消息占比" : `${actualPercent}%`;
      const triggerState = await browser
        .execute((selector) => {
          const button = document.querySelector(selector);
          return {
            state: button?.getAttribute("data-state"),
            hovered: button?.matches(":hover"),
            focused: document.activeElement === button,
          };
        }, triggerSelector)
        .catch(() => null);
      throw new Error(
        `BG36 V4 Messages 占比应为 ${expectedPercent}%，实际为 ${observed}，入口=${JSON.stringify(triggerState)}`,
        { cause },
      );
    });
  expect(actualPercent).toBe(expectedPercent);
}
