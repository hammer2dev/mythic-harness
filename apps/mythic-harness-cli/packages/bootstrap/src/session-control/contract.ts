import type { AppSessionControl, AppSessionTrustedContext } from "@mythic-harness/session-control/contracts";
import type { MythicHarnessProtocolAgentServerContext } from "../mythic-harness-protocol/server-types.js";

export interface AppSessionControlBindingOptions {
  requestClient: MythicHarnessProtocolAgentServerContext["requestClient"];
  sessionId: string;
  workspacePath: string;
}
export interface AppSessionControlBinding {
  kind: "app";
  control: AppSessionControl;
  /** 模型工具是会话类调用方：上下文总带根会话。 */
  context(): AppSessionTrustedContext;
}
