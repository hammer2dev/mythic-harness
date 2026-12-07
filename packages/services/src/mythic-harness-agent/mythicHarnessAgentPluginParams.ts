import type {
  ModelSelection,
  MythicHarnessAgentMcpServer,
  MythicHarnessAutomationScheduleRule,
  MythicHarnessMcpListMode,
} from "@mythic-harness/shared";
import type { McpAppsAppToolCallResult, McpAppsAppToolDescriptor } from "@mythic-harness/shared/mcp-apps";

export interface MythicHarnessAgentWorkspaceTarget {
  workspacePath: string;
  /** 远程 workspace 的运行时会话身份；只用于隔离/路由，不能替代 workspacePath。 */
  attachmentSessionId?: string;
}

export interface MythicHarnessAgentPluginMutationTarget extends MythicHarnessAgentWorkspaceTarget {
  /** 仅 Host 观测使用；不会传给 CLI。 */
  telemetry?: {
    entry?:
      | "store_list"
      | "store_detail"
      | "side_pane_market"
      | "recommended_prompt"
      | "recommended_ui"
      | "component_settings";
    client_kind?: "desktop" | "mobile";
    trigger?: "user" | "automatic" | "dependency" | "restore" | "sync";
  };
}

export interface MythicHarnessAgentPluginViewParams extends MythicHarnessAgentWorkspaceTarget {
  configScope?: "user" | "workspace";
}

export interface MythicHarnessAgentListMcpServerStatusesParams extends MythicHarnessAgentWorkspaceTarget {
  mcpServers?: MythicHarnessAgentMcpServer[];
  mode?: MythicHarnessMcpListMode;
}

export interface MythicHarnessAgentAddPluginMarketplaceParams extends MythicHarnessAgentPluginMutationTarget {
  dryRun?: boolean;
  operationId?: string;
  source: string;
}

export interface MythicHarnessAgentRemovePluginMarketplaceParams extends MythicHarnessAgentPluginMutationTarget {
  marketplace: string;
}

export interface MythicHarnessAgentUpdatePluginMarketplaceParams extends MythicHarnessAgentPluginMutationTarget {
  marketplace?: string;
  operationId?: string;
}

export interface MythicHarnessAgentInstallPluginParams extends MythicHarnessAgentPluginMutationTarget {
  dryRun?: boolean;
  marketplace: string;
  operationId?: string;
  pluginName: string;
  scope?: "user" | "workspace";
}

export interface MythicHarnessAgentCancelPluginOperationParams {
  operationId: string;
}

export interface MythicHarnessAgentUninstallPluginParams extends MythicHarnessAgentPluginMutationTarget {
  marketplace?: string;
  pluginId?: string;
  pluginName?: string;
  removeCache?: boolean;
}

export interface MythicHarnessAgentUpdatePluginParams extends MythicHarnessAgentPluginMutationTarget {
  pluginId?: string;
  marketplace?: string;
}

export interface MythicHarnessAgentRestoreBuiltinPluginParams extends MythicHarnessAgentPluginMutationTarget {
  pluginId: string;
}

export interface MythicHarnessAgentConfigurePluginParams extends MythicHarnessAgentPluginMutationTarget {
  clearOptionKeys?: string[];
  dryRun?: boolean;
  options: Record<string, unknown>;
  pluginId: string;
  scope?: "user" | "workspace";
}

export interface MythicHarnessAgentResetPluginConfigParams extends MythicHarnessAgentPluginMutationTarget {
  pluginId: string;
  scope?: "user" | "workspace";
}

export interface MythicHarnessAgentValidatePluginParams extends MythicHarnessAgentWorkspaceTarget {
  marketplace?: string;
  pluginName?: string;
  source?: string;
}

export interface MythicHarnessAgentDescribePluginParams extends MythicHarnessAgentWorkspaceTarget {
  marketplace: string;
  pluginName: string;
}

export interface MythicHarnessAgentSetPluginEnabledParams extends MythicHarnessAgentPluginMutationTarget {
  enabled: boolean;
  operationId?: string;
  pluginId: string;
  scope?: "user" | "workspace";
}

/** 信任或撤销项目 `plugins.dirs` 声明的目录插件（docs/plugins/workspace-plugin-dir-trust.md）。 */
export interface MythicHarnessAgentSetWorkspacePluginTrustParams extends MythicHarnessAgentWorkspaceTarget {
  pluginRoot: string;
  declarationDigest: string;
  trusted: boolean;
}

// Plugin 对话引用 catalog：
// 带 sessionId → session-owned 冻结 catalog（必须路由到持有该 session 的 workspace client）；
// 不带 → workspace 当前 catalog（新建草稿 Picker）。
export interface MythicHarnessAgentPluginReferenceCatalogParams extends MythicHarnessAgentWorkspaceTarget {
  sessionId?: string;
}

// Composer Skill catalog：与 Plugin 引用相同，以 sessionId 区分 workspace 当前目录和
// resident Session runtime 快照；不参与 Settings 管理目录。
export interface MythicHarnessAgentSkillReferenceCatalogParams extends MythicHarnessAgentWorkspaceTarget {
  sessionId?: string;
}

/** 插件 UI：UI 发起的 `ui://` 资源读取。 */
export interface MythicHarnessAgentReadMcpResourceParams extends MythicHarnessAgentWorkspaceTarget {
  instance: import("@mythic-harness/shared/mcp-apps").McpAppInstance;
  sessionId: string;
  pluginId: string;
  serverName: string;
  uri: string;
}

/** 插件 UI 页面发起的 `resources/read`；参数与 readMcpResource 同形，结果受 8 MiB 与 mimeType 白名单约束。 */
export type MythicHarnessAgentReadMcpResourceForUiParams = MythicHarnessAgentReadMcpResourceParams;

/** 插件 UI：UI 回调本插件工具；不进审批流，归属由 agent 侧 catalog fail closed。 */
export interface MythicHarnessAgentCallMcpToolForUiParams extends MythicHarnessAgentWorkspaceTarget {
  instance: import("@mythic-harness/shared/mcp-apps").McpAppInstance;
  sessionId: string;
  pluginId: string;
  serverName: string;
  toolName: string;
  arguments?: Record<string, unknown>;
  /** 宿主生成的调用 id，配合 cancelMcpToolCallForUi。 */
  callId: string;
}
/** 插件 UI 页面发起的 resources/list、resources/templates/list、subscribe、unsubscribe。 */
export interface MythicHarnessAgentListMcpResourcesForUiParams extends MythicHarnessAgentWorkspaceTarget {
  instance: import("@mythic-harness/shared/mcp-apps").McpAppInstance;
  sessionId: string;
  pluginId: string;
  serverName: string;
  cursor?: string;
}
/** App-Provided Tools：实例身份 = 会话 + 沙箱作用域 + 代际。 */
export interface MythicHarnessAgentAppToolInstanceForUiParams extends MythicHarnessAgentWorkspaceTarget {
  instance: import("@mythic-harness/shared/mcp-apps").McpAppInstance;
  sessionId: string;
  pluginId: string;
  serverName: string;
  scopeId: string;
  generation: number;
}
export interface MythicHarnessAgentRegisterAppToolsForUiParams extends MythicHarnessAgentAppToolInstanceForUiParams {
  tools: McpAppsAppToolDescriptor[];
}
export interface MythicHarnessAgentAppToolCallForUiParams extends MythicHarnessAgentAppToolInstanceForUiParams {
  callId: string;
}
export interface MythicHarnessAgentResolveAppToolCallForUiParams extends MythicHarnessAgentAppToolCallForUiParams {
  result?: McpAppsAppToolCallResult;
  error?: { message: string };
}
export interface MythicHarnessAgentMcpResourceSubscriptionForUiParams extends MythicHarnessAgentWorkspaceTarget {
  instance: import("@mythic-harness/shared/mcp-apps").McpAppInstance;
  sessionId: string;
  pluginId: string;
  serverName: string;
  scopeId: string;
  generation: number;
  uri: string;
}
export interface MythicHarnessAgentCancelMcpToolCallForUiParams extends MythicHarnessAgentWorkspaceTarget {
  instance: import("@mythic-harness/shared/mcp-apps").McpAppInstance;
  sessionId: string;
  pluginId: string;
  serverName: string;
  callId: string;
}
export interface MythicHarnessAgentResolveSuggestedPluginReferenceParams extends MythicHarnessAgentWorkspaceTarget {
  stableId: string;
  operationId: string;
  clientMode: "desktop-continuous" | "web-remote-replayable";
  deliveryKind: "desktop-continuous" | "web-remote-replayable";
}

// ---- 定时任务(automation)管理参数 ----

export interface MythicHarnessAgentCreateAutomationParams extends MythicHarnessAgentWorkspaceTarget {
  projectId?: string | null;
  title: string;
  cronExpr: string;
  relativeDelayMinutes?: number;
  prompt: string;
  modelSelection?: ModelSelection;
  mode?: string;
  recurring?: boolean;
  maxRuns?: number;
  endAt?: number;
  scheduleRule?: MythicHarnessAutomationScheduleRule;
}

export interface MythicHarnessAgentUpdateAutomationParams extends MythicHarnessAgentWorkspaceTarget {
  automationId: string;
  title?: string;
  cronExpr?: string;
  prompt?: string;
  modelSelection?: ModelSelection | null;
  mode?: string | null;
  recurring?: boolean;
  maxRuns?: number | null;
  endAt?: number | null;
  scheduleRule?: MythicHarnessAutomationScheduleRule | null;
  scheduleEditedByUser?: boolean;
}

export interface MythicHarnessAgentAutomationIdParams extends MythicHarnessAgentWorkspaceTarget {
  automationId: string;
}

export interface MythicHarnessAgentSetAutomationEnabledParams extends MythicHarnessAgentWorkspaceTarget {
  automationId: string;
  enabled: boolean;
}

export interface MythicHarnessAgentDeleteAutomationRunParams extends MythicHarnessAgentWorkspaceTarget {
  runId: string;
}
