import type { Event } from "@mythic-harness/rpc";
import type { ConversationTelemetryInput } from "@mythic-harness/shared/mythic-harness-protocol-v4";
import type { IMythicHarnessAgentService } from "#src/mythic-harness-agent/mythicHarnessAgent.js";

export interface ConversationTelemetryWorkspaceTarget {
  workspacePath: string;
}

/**
 * 对话埋点的 workspace 级只读服务面。它只包装已完成 clientMode 鉴权的 connection-scoped
 * agent service，不另开 RPC channel，也不让 Web/mobile 绕过 desktop-continuous 门禁。
 */
export interface IConversationTelemetryService {
  onFact(target: ConversationTelemetryWorkspaceTarget): Event<ConversationTelemetryInput>;
}

export function createConversationTelemetryService(
  mythicHarnessAgentService: Pick<IMythicHarnessAgentService, "onDynamicConversationTelemetryFact">,
): IConversationTelemetryService {
  return {
    onFact: (target) =>
      // 带 workspace 参数的 RPC Event 必须使用 onDynamic* 命名，
      // 否则 ProxyChannel 会把它当普通 Event，并把 target 误当 listener。
      mythicHarnessAgentService.onDynamicConversationTelemetryFact(target),
  };
}
