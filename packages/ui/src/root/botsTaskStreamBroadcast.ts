import {
  BOT_TASK_STREAM_BROADCAST_CHANNEL,
  type MythicHarnessStreamEvent,
  type BotTaskStreamBroadcastPayload,
} from "@mythic-harness/shared";
import type { BroadcastMessage } from "@mythic-harness/services";
import { buildTaskWorkspaceKey } from "@/lib/taskQueryCache.js";
import type { WindowTabState } from "@/store/tabStore.js";
import { isWorkspaceTab } from "@/store/tabStore.js";

function isMythicHarnessStreamEvent(value: unknown): value is MythicHarnessStreamEvent {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const event = value as Partial<MythicHarnessStreamEvent>;
  return typeof event.type === "string" && typeof event.taskId === "string";
}

function isBotTaskStreamBroadcastPayload(
  payload: unknown,
): payload is BotTaskStreamBroadcastPayload {
  if (typeof payload !== "object" || payload === null) {
    return false;
  }
  const value = payload as Partial<BotTaskStreamBroadcastPayload>;
  return (
    typeof value.workspacePath === "string" &&
    typeof value.taskId === "string" &&
    typeof value.updatedAt === "number" &&
    isMythicHarnessStreamEvent(value.event) &&
    value.event.taskId === value.taskId
  );
}

export function resolveBotTaskStreamBroadcast(
  message: BroadcastMessage,
  tabs: WindowTabState[],
): BotTaskStreamBroadcastPayload | null {
  if (message.channel !== BOT_TASK_STREAM_BROADCAST_CHANNEL) {
    return null;
  }
  if (!isBotTaskStreamBroadcastPayload(message.payload)) {
    return null;
  }
  const targetWorkspaceKey = buildTaskWorkspaceKey(
    message.payload.workspacePath,
    undefined,
  );
  const hasOpenWorkspace = tabs.some(
    (tab) =>
      isWorkspaceTab(tab) &&
      buildTaskWorkspaceKey(tab.workspacePath, undefined) ===
        targetWorkspaceKey,
  );
  return hasOpenWorkspace ? message.payload : null;
}
