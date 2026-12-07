import type {
  V4SessionDeletionParams,
  V4SessionDeletionExecuteParams,
  V4SessionDeletionPreview,
  V4SessionDeletionPreviewBatchParams,
  V4SessionDeletionPreviewBatchResult,
  V4SessionDeletionResult,
} from "@mythic-harness/shared/mythic-harness-protocol-v4";
import type { PluginUiToolResultNotification } from "@mythic-harness/shared/mcp-apps";
import type {
  ContextComposition,
  ContextCompositionChangedEvent,
  ModelRequestMetricsFact,
} from "@mythic-harness/shared/mythic-harness-protocol-v4";
import type { MythicHarnessAgentContextCompositionParams } from "#src/mythic-harness-agent/contextCompositionClient.js";
import type {
  MythicHarnessAgentPluginMentionItemsParams,
  MythicHarnessAgentPluginMentionItemsResult,
} from "#src/mythic-harness-agent/pluginHostQueriesClient.js";
import type {
  BackgroundBashOutputResult,
  SessionDebugSnapshot,
  MythicHarnessSessionContentProfile,
} from "@mythic-harness/shared";
/* eslint-disable max-lines -- MythicHarness agent service 接口集中声明 protocol/session/workspace 方法，拆分会增加 service descriptor 迁移成本。 */
import type { Event, IDisposable } from "@mythic-harness/rpc";
import { ServiceChannels } from "@mythic-harness/shared";
import type { AppUsageRange, AppUsageSnapshot, MythicHarnessTaskTokenUsageResult } from "@mythic-harness/shared";
import type { DynamicWorkflowMode } from "@mythic-harness/shared";
import type { MythicHarnessAutomation, MythicHarnessAutomationRun } from "@mythic-harness/shared";
import type {
  MythicHarnessStorageStartupState,
  MythicHarnessDeliveryKind,
  MythicHarnessAgentMcpServer,
  MythicHarnessBackgroundTurnAttribution,
  TraceId,
  MythicHarnessSessionCompactResult,
  MythicHarnessSessionGoalAction,
  MythicHarnessSessionGoalResult,
  MythicHarnessMessageWithParts,
  ModelSelection,
  MythicHarnessSessionImportHistory,
  MythicHarnessPermissionRequestParams,
  AgentLaneResourceSample,
  MythicHarnessMcpTelemetryEvent,
  MythicHarnessMcpResourceSample,
  MythicHarnessToolExecResource,
  MythicHarnessProcessChildProcess,
  MythicHarnessMcpListResult,
  WorkspaceMcpTrustDecision,
  MythicHarnessWorkspaceMcpTrustResult,
  MythicHarnessPluginsListResult,
  MythicHarnessPluginsOverviewResult,
  MythicHarnessPluginsMarketplaceMutationResult,
  MythicHarnessPluginsInstallResult,
  MythicHarnessPluginsReferenceCatalogResult,
  MythicHarnessSkillsReferenceCatalogResult,
  MythicHarnessMcpReadResourceResult,
  MythicHarnessMcpUiCallToolResult,
  MythicHarnessMcpUiCancelCallResult,
  MythicHarnessMcpUiReadResourceResult,
  MythicHarnessMcpUiListResourcesResult,
  MythicHarnessMcpUiAppToolAcceptedResult,
  MythicHarnessMcpUiRegisterAppToolsResult,
  MythicHarnessMcpUiUnregisterAppToolsResult,
  MythicHarnessMcpUiListResourceTemplatesResult,
  MythicHarnessPluginsListUiSurfacesResult,
  MythicHarnessWorkflowsDeleteResult,
  MythicHarnessWorkflowsForRunResult,
  MythicHarnessWorkflowsGetResult,
  MythicHarnessWorkflowsListResult,
  MythicHarnessWorkflowsMoveResult,
  MythicHarnessWorkflowsRunsResult,
  MythicHarnessWorkflowsSaveResult,
  MythicHarnessWorkflowsUpdateMetaResult,
  MythicHarnessPluginsUninstallResult,
  MythicHarnessPluginsRestoreBuiltinResult,
  MythicHarnessPluginsConfigureResult,
  MythicHarnessPluginsDescribeResult,
  MythicHarnessPluginsValidateResult,
  MythicHarnessPluginsSetEnabledResult,
  MythicHarnessPluginsWorkspaceTrustResult,
  MythicHarnessPluginsCancelOperationResult,
  MythicHarnessPluginOperationProgressNotification,
  MythicHarnessProviderRuntimeHeadersRequestParams,
  RequestVerificationConfig,
  MythicHarnessProviderRuntimeHeadersCancelled,
  MythicHarnessProviderTestModelConnectivityParams,
  MythicHarnessProviderTestModelConnectivityResult,
  MythicHarnessUserInputRequestParams,
  MythicHarnessUserInputResponse,
  MythicHarnessSessionEvent,
  MythicHarnessSessionInfo,
  MythicHarnessSessionMode,
  MythicHarnessSessionPersistence,
  MythicHarnessSessionSendResult,
  MythicHarnessSessionRequestRuntimePreferencesParams,
  MythicHarnessSessionRuntimePreferencesResult,
  MythicHarnessSessionStateSnapshot,
  MythicHarnessSessionSubagentsResult,
  MythicHarnessStateUpdatedNotification,
  MythicHarnessTaskClientMode,
  MythicHarnessBrowserAmbientContext,
  MythicHarnessWorkspacePresentation,
  MythicHarnessWorkspaceGenerateTextResult,
  MythicHarnessWorkspaceGenerateTextParams,
  MythicHarnessWorkspaceHookTrustGrantResult,
  MythicHarnessAutomationBotDeliveryTarget,
} from "@mythic-harness/shared";
import type {
  ClientHello,
  CommandAck,
  CommandEnvelope,
  CommandKey,
  CommandsQueryResult,
  ConversationTopicWireCandidate,
  ConversationTelemetryInput,
  CuaPermissionObservation,
  ConversationRowTarget,
  HelloMessage,
  SessionsIndexTopicWireCandidate,
  SessionsIndexReconcileResult,
  V4AttachmentBeginResult,
  V4AttachmentChunkResult,
  V4AttachmentCommitResult,
  V4AttachmentPreviewSourceResult,
  V4AttachmentReadResult,
  V4ConversationAttachmentReadResult,
  V4ConversationAttachmentStatResult,
  V4ConnectionFlowState,
  V4ConversationFileChangesResult,
  V4ConversationFileRewindPreviewResult,
  V4ConversationInputPredictionResult,
  V4ConversationPlansResult,
  V4ConversationWorkflowRunEventsResult,
  V4ConversationWorkflowRunArtifactDataResult,
  V4ConversationWorkflowRunArtifactReadResult,
  V4ConversationWorkflowRunArtifactsResult,
  V4ConversationWorkflowRunNodeResultResult,
  V4ConversationWorkflowRunWorkspaceResult,
  V4ConversationWorkflowRunsResult,
  V4ConversationRowsRangeResult,
  V4ConversationResyncResult,
  V4ConversationSubscribeResult,
  V4SessionsIndexSubscribeResult,
  V4WorkspaceConfigSubscribeResult,
  WorkspaceConfigTopicWireCandidate,
} from "@mythic-harness/shared/mythic-harness-protocol-v4";
import { createServiceDescriptor } from "../descriptors.js";

export * from "./mythicHarnessAgentPluginParams.js";
export * from "./mythicHarnessAgentWorkflowParams.js";
export type { MythicHarnessAgentContextCompositionParams } from "#src/mythic-harness-agent/contextCompositionClient.js";
export type {
  MythicHarnessAgentPluginMentionItemsParams,
  MythicHarnessAgentPluginMentionItemsResult,
} from "#src/mythic-harness-agent/pluginHostQueriesClient.js";
import type {
  MythicHarnessAgentAddPluginMarketplaceParams,
  MythicHarnessAgentAutomationIdParams,
  MythicHarnessAgentCancelPluginOperationParams,
  MythicHarnessAgentConfigurePluginParams,
  MythicHarnessAgentResetPluginConfigParams,
  MythicHarnessAgentCreateAutomationParams,
  MythicHarnessAgentDeleteAutomationRunParams,
  MythicHarnessAgentDescribePluginParams,
  MythicHarnessAgentInstallPluginParams,
  MythicHarnessAgentListMcpServerStatusesParams,
  MythicHarnessAgentPluginViewParams,
  MythicHarnessAgentPluginReferenceCatalogParams,
  MythicHarnessAgentSkillReferenceCatalogParams,
  MythicHarnessAgentReadMcpResourceParams,
  MythicHarnessAgentReadMcpResourceForUiParams,
  MythicHarnessAgentListMcpResourcesForUiParams,
  MythicHarnessAgentAppToolCallForUiParams,
  MythicHarnessAgentAppToolInstanceForUiParams,
  MythicHarnessAgentRegisterAppToolsForUiParams,
  MythicHarnessAgentResolveAppToolCallForUiParams,
  MythicHarnessAgentMcpResourceSubscriptionForUiParams,
  MythicHarnessAgentCallMcpToolForUiParams,
  MythicHarnessAgentCancelMcpToolCallForUiParams,
  MythicHarnessAgentResolveSuggestedPluginReferenceParams,
  MythicHarnessAgentRemovePluginMarketplaceParams,
  MythicHarnessAgentRestoreBuiltinPluginParams,
  MythicHarnessAgentSetPluginEnabledParams,
  MythicHarnessAgentSetWorkspacePluginTrustParams,
  MythicHarnessAgentSetAutomationEnabledParams,
  MythicHarnessAgentUninstallPluginParams,
  MythicHarnessAgentUpdatePluginMarketplaceParams,
  MythicHarnessAgentUpdatePluginParams,
  MythicHarnessAgentUpdateAutomationParams,
  MythicHarnessAgentValidatePluginParams,
  MythicHarnessAgentWorkspaceTarget,
} from "./mythicHarnessAgentPluginParams.js";
import type {
  MythicHarnessAgentDeleteSavedWorkflowParams,
  MythicHarnessAgentFindSavedWorkflowForRunParams,
  MythicHarnessAgentGetSavedWorkflowParams,
  MythicHarnessAgentListSavedWorkflowRunsParams,
  MythicHarnessAgentListSavedWorkflowsParams,
  MythicHarnessAgentMoveSavedWorkflowParams,
  MythicHarnessAgentSaveSavedWorkflowFromRunParams,
  MythicHarnessAgentUpdateSavedWorkflowMetaParams,
} from "./mythicHarnessAgentWorkflowParams.js";

export interface MythicHarnessAgentSessionTarget extends MythicHarnessAgentWorkspaceTarget {
  sessionId: string;
}

export interface MythicHarnessAgentResumeSessionParams extends MythicHarnessAgentSessionTarget {
  additionalDirectories?: string[];
  model?: ModelSelection;
  thoughtLevel?: string;
  mcpServers?: MythicHarnessAgentMcpServer[];
  // 冷恢复会重建 runtime，工具面隔离必须和 create 保持同一安全边界（CUA 只放行 mythic-harness-cua 工具、
  // 禁 Bash 等）。否则 resume 后模型可见工具面/执行权限会比创建时更宽。
  toolAllowlist?: string[];
  toolDenylist?: string[];
}

export interface MythicHarnessAgentInitializeResult {
  available: boolean;
  workspaceKey: string;
  protocolName?: string;
  protocolVersion?: number;
  transportKind?: "stdio" | "websocket";
  reason?: string;
  reasonCode?: "provider_not_ready";
}

export interface MythicHarnessAgentRunAutomationNowResult {
  status: "queued" | "duplicate";
}

export interface MythicHarnessAgentWorkspaceRuntimeIdentity {
  generation: number;
  identity: string;
  processId?: number;
  workspaceKey: string;
}

export const MYTHIC_HARNESS_AGENT_RUNTIME_UNAVAILABLE_CODE = "MYTHIC_HARNESS_AGENT_RUNTIME_UNAVAILABLE";

export type MythicHarnessAgentRuntimePolicy = "start-if-needed" | "existing-only";

export interface MythicHarnessAgentRuntimeLifecycleEvent extends MythicHarnessAgentWorkspaceTarget {
  workspaceKey: string;
  runtimeIdentity: MythicHarnessAgentWorkspaceRuntimeIdentity;
  state: "available" | "unavailable";
}

/**
 * runtime 进程意外退出（晚于同一进程的 unavailable，退出码已知）。只用于向用户说明原因；
 * 回合、子代理的收口由 CLI 投影在重连后给出，界面不据此改写会话状态。
 */
export interface MythicHarnessAgentRuntimeExitedEvent extends MythicHarnessAgentWorkspaceTarget {
  workspaceKey: string;
  runtimeIdentity: MythicHarnessAgentWorkspaceRuntimeIdentity;
  exitCode: number | null;
  signal: string | null;
  /** `native_out_of_memory`：Windows 0xE0000008，系统可提交内存耗尽。 */
  cause?: "native_out_of_memory";
  exitedAt: number;
}

export type MythicHarnessAgentCuaPermissionObservation = CuaPermissionObservation &
  MythicHarnessAgentWorkspaceTarget;

export interface MythicHarnessAgentCreateSessionParams extends MythicHarnessAgentWorkspaceTarget {
  projectId?: string | null;
  additionalDirectories?: string[];
  sessionId?: string;
  sessionTraceId?: TraceId;
  parentSessionId?: string;
  mode?: MythicHarnessSessionMode;
  model?: ModelSelection;
  persistence?: MythicHarnessSessionPersistence;
  thoughtLevel?: string;
  /** automation 执行会话关闭模型二次命名，保持首条用户 query 作为稳定标题。 */
  titleGenerationEnabled?: boolean;
  mcpServers?: MythicHarnessAgentMcpServer[];
  toolAllowlist?: string[];
  toolDenylist?: string[];
  importedHistory?: MythicHarnessSessionImportHistory;
}

export interface MythicHarnessAgentListSessionsParams extends MythicHarnessAgentWorkspaceTarget {
  sessionIds?: string[];
  runtimePolicy?: MythicHarnessAgentRuntimePolicy;
  limit?: number;
}

export interface MythicHarnessAgentListSessionSubagentsParams extends MythicHarnessAgentSessionTarget {
  endedCursor?: string;
  endedLimit?: number;
  /** 远程 workspace 的宿主连接身份；只用于选择现有 Host，不进入 CLI wire query。 */
  attachmentSessionId?: string;
}

export interface MythicHarnessAgentAppUsageParams {
  range: AppUsageRange;
  timeZone?: string;
}

export interface MythicHarnessAgentTaskTokenUsageParams extends MythicHarnessAgentSessionTarget {}

export interface MythicHarnessAgentReadSessionParams extends MythicHarnessAgentSessionTarget {
  deliveryKind?: MythicHarnessDeliveryKind;
  messageLimit?: number;
  afterSeq?: number;
  /** 被动索引/观察者只能读取现有 runtime，禁止为了读快照拉起 session。 */
  runtimePolicy?: MythicHarnessAgentRuntimePolicy;
  /** "index" 仅供 task index：返回剥离大载荷的同结构 snapshot，禁止回写 UI 状态。 */
  contentProfile?: MythicHarnessSessionContentProfile;
}

export interface MythicHarnessAgentReadSessionMessagesParams extends MythicHarnessAgentSessionTarget {
  afterMessageId?: string;
  limit?: number;
  direction?: "forward" | "backward";
}

export interface MythicHarnessAgentReadSessionEventsParams extends MythicHarnessAgentSessionTarget {
  afterSeq?: number;
  limit?: number;
  /** App 后台状态读取只观察现有 CLI，不因 runtime 消失重启。 */
  runtimePolicy?: MythicHarnessAgentRuntimePolicy;
}

export type MythicHarnessAgentReadWorkspacePresentationParams = MythicHarnessAgentWorkspaceTarget;

export interface MythicHarnessAgentGrantWorkspaceHookTrustParams extends MythicHarnessAgentWorkspaceTarget {
  bundleDigest: string;
  hookDeclarationDigest: string;
}

export interface MythicHarnessAgentSendPromptParamsBase extends MythicHarnessAgentSessionTarget {
  modelSelection?: ModelSelection;
  modelSelectionBasis?: ModelSelection;
  modelExecution?: import("@mythic-harness/shared/mythic-harness-protocol-v4").CommandPayloadMap["sendText"]["modelExecution"];
  inputId?: string;
  queryId?: string;
  messageId?: string;
  sessionTraceId?: TraceId;
  content: string;
  attachments?: Record<string, unknown>[];
  /** provider-only 的当前 IAB 状态；UI/session persistence 仍使用 content 原文。 */
  browserAmbientContext?: MythicHarnessBrowserAmbientContext;
  clientMode?: MythicHarnessTaskClientMode;
  expectedRevision?: number;
  expectedProviderRevision?: string;
  runtimeProviderHeaders?: Record<string, string>;
  toolDenylist?: string[];
  /** Bot 来源 turn 的稳定回推地址；只在当前 turn 内供 CronCreate 读取。 */
  botDeliveryTarget?: MythicHarnessAutomationBotDeliveryTarget;
}

export type MythicHarnessAgentSendPromptParams = MythicHarnessAgentSendPromptParamsBase &
  MythicHarnessBackgroundTurnAttribution;

export interface MythicHarnessAgentCompactParams extends MythicHarnessAgentSessionTarget {
  inputId?: string;
  instructions?: string;
  expectedRevision?: number;
}

export interface MythicHarnessAgentGoalParams extends MythicHarnessAgentSessionTarget {
  inputId?: string;
  action: MythicHarnessSessionGoalAction;
  objective?: string;
  expectedRevision?: number;
}

export interface MythicHarnessAgentSetModelParams extends MythicHarnessAgentSessionTarget {
  model: ModelSelection;
  expectedRevision?: number;
  persistAsWorkspaceLastUsed?: boolean;
}

export interface MythicHarnessAgentSetThoughtLevelParams extends MythicHarnessAgentSessionTarget {
  thoughtLevel?: string;
  expectedRevision?: number;
  persistAsWorkspaceLastUsed?: boolean;
}

export interface MythicHarnessAgentSetModeParams extends MythicHarnessAgentSessionTarget {
  mode: MythicHarnessSessionMode;
  expectedRevision?: number;
}

export interface MythicHarnessAgentGenerateWorkspaceTextParams extends MythicHarnessAgentWorkspaceTarget {
  selection: MythicHarnessWorkspaceGenerateTextParams["selection"];
  prompt?: string;
  messages?: MythicHarnessWorkspaceGenerateTextParams["messages"];
  tools?: MythicHarnessWorkspaceGenerateTextParams["tools"];
  querySource: string;
  maxOutputTokens?: number;
  signal?: AbortSignal;
  /**
   * 协议层 RPC 超时。thinking 模型的长请求会超过协议 client 默认的
   * 3 分钟；调用方必须把自身 deadline 透传到这里，否则默认超时先触发、
   * 还会被 onRequestTimeout 误判 stale 杀进程。
   */
  requestTimeoutMs?: number;
}

export interface MythicHarnessAgentTestModelConnectivityParams extends MythicHarnessAgentWorkspaceTarget {
  selection: MythicHarnessProviderTestModelConnectivityParams["selection"];
  signal?: AbortSignal;
}

// 合并时曾混用 Agent 完整鉴权响应；UI 只能回传请求校验，账号鉴权必须由 Host 合成。
export type ProviderRuntimeHeadersUiResponse =
  | { headersApplied: true; runtimeProviderHeaders: Record<string, string>; errorMessage?: string }
  | { headersApplied: false; errorMessage?: string };

export interface MythicHarnessAgentRespondProviderRuntimeHeadersParams extends MythicHarnessAgentSessionTarget {
  requestId: string;
  response: ProviderRuntimeHeadersUiResponse;
}

export interface MythicHarnessAgentSessionRuntimePreferencesRequest extends MythicHarnessSessionRequestRuntimePreferencesParams {
  requestId: string;
}

export interface MythicHarnessAgentRespondSessionRuntimePreferencesParams {
  requestId: string;
  resolution:
    | { status: "resolved"; preferences: MythicHarnessSessionRuntimePreferencesResult }
    | { status: "failed"; message: string };
}

export interface MythicHarnessAgentSessionSubscribeParams extends MythicHarnessAgentSessionTarget {
  deliveryKind: MythicHarnessDeliveryKind;
  afterSeq?: number;
  includeSnapshot?: boolean;
  eventCoalescing?: {
    mode: "background-summary";
    intervalMs?: number;
  };
}

// ── v4 conversation 通道（竖切）──
// host 只做转发：subscribe/unsubscribe/command 透传给 CLI v4 gateway，
// v4/conversation/frame 通知按 workspace fan-out 给 renderer。

export interface MythicHarnessAgentConversationSubscribeParams extends MythicHarnessAgentSessionTarget {
  retryInitialization?: string;
  /** 水位不变量：仅当客户端真持有该时刻一致状态才允许带。 */
  base?: { logEpoch: string; seq: number };
  visibility?: "foreground" | "background";
}

export interface MythicHarnessAgentConversationUnsubscribeParams extends MythicHarnessAgentWorkspaceTarget {
  subscriptionId: string;
  runtimePolicy?: MythicHarnessAgentRuntimePolicy;
}

export interface MythicHarnessAgentConversationResyncParams extends MythicHarnessAgentWorkspaceTarget {
  subscriptionId: string;
  base: { logEpoch: string; seq: number } | null;
  forceSnapshot?: boolean;
  runtimePolicy?: MythicHarnessAgentRuntimePolicy;
}

/** 行分页 query（rows/range）：按游标向上取一窗历史行。 */
export interface MythicHarnessAgentConversationRowsRangeParams extends MythicHarnessAgentSessionTarget {
  /** 取 rowId < beforeRowId 的行；缺省 = 从当前尾部向前。 */
  beforeRowId?: number;
  /** 1..rowsRangeMaxLimit（200）。 */
  limit: number;
  /**
   * 手机预加载：只读热会话。工作区 CLI 未运行、执行端不支持、会话不在内存都报
   * proto.sessionNotResident，不拉起进程、不冷恢复。
   */
  residency?: "resident-only";
}

/** 当前有效分支里的终态 ExitPlanMode 目录。 */
export type MythicHarnessAgentConversationPlansParams = MythicHarnessAgentSessionTarget;

/** 手机远控输入预测（ghost hint）；线格式见 docs/web-remote-control/mobile-input-prediction.md。 */
export interface MythicHarnessAgentConversationInputPredictionParams extends MythicHarnessAgentSessionTarget {
  /** 手机当前看到的会话 revision；参与 CLI 侧缓存键，回包据此丢弃过期结果。 */
  revision: number;
  /** 当前草稿；缺省/空 = 预测下一条输入，非空 = 续写草稿。 */
  draft?: string;
  /** 手机侧请求 id，原样回声，用于丢弃过期回包。 */
  requestId?: string;
}

/** workflow run 的事件日志分页（详情页审计面）；cursor = journal sequence。 */
export interface MythicHarnessAgentConversationWorkflowRunEventsParams extends MythicHarnessAgentSessionTarget {
  runId: string;
  afterSequence?: number;
  limit?: number;
}

/** dwf run 的枚举（重启后的发现查询）。 */
export interface MythicHarnessAgentConversationWorkflowRunsParams extends MythicHarnessAgentSessionTarget {
  limit?: number;
}

// ── dwf 用户面产物──
// ⚠ 术语：artifact = 脚本经 `artifact.*` 发布给**用户**看的产出（文件 / markdown / 预置看板），
// 不是 run 的顶层返回值（引擎内部对后者的同名叫法）。

/** 产物清单；UI 冷恢复与中枢详情的 durable 读法。 */
export interface MythicHarnessAgentConversationWorkflowRunArtifactsParams extends MythicHarnessAgentSessionTarget {
  runId: string;
}

/** 预置看板的取数面；cursor = journal sequence（严格大于）。 */
export interface MythicHarnessAgentConversationWorkflowRunArtifactDataParams extends MythicHarnessAgentSessionTarget {
  runId: string;
  artifactId: string;
  afterSequence?: number;
  limit?: number;
}

/** 内容产物的字节，一次一块（≤ 512 KiB，形状逐字照 attachmentRead）。 */
export interface MythicHarnessAgentConversationWorkflowRunArtifactReadParams extends MythicHarnessAgentSessionTarget {
  runId: string;
  artifactId: string;
  version: number;
  offset: number;
  limit: number;
}

// ── dwf 工作区 transcript──
/** 轻行清单：一个 run 的 files.* / git.* / world.run 行，不带正文。 */
export interface MythicHarnessAgentConversationWorkflowRunWorkspaceParams extends MythicHarnessAgentSessionTarget {
  runId: string;
}

/** 一个工作区节点的正文，按 maxBytes 保形有界化（缺省与上限在 CLI 网关侧）。 */
export interface MythicHarnessAgentConversationWorkflowRunNodeResultParams extends MythicHarnessAgentSessionTarget {
  runId: string;
  siteId: string;
  ordinal: number;
  maxBytes?: number;
}

export interface MythicHarnessAgentBackgroundBashOutputParams extends MythicHarnessAgentSessionTarget {
  workId: string;
}

export interface MythicHarnessAgentConversationFileChangesParams extends MythicHarnessAgentSessionTarget {
  target: ConversationRowTarget;
  baseRevision: number;
  baseLogEpoch: string;
}

export interface MythicHarnessAgentConversationFileRewindPreviewParams extends MythicHarnessAgentSessionTarget {
  target: ConversationRowTarget;
  baseRevision: number;
  baseLogEpoch: string;
}

/**
 * Host 进程内的受管 worktree 服务发送命令时设置的标记。只有带此标记的命令可以携带
 * createSession.cwd / worktreeCreation 与 forkAssistant.targetCwd；Symbol 键无法经 RPC 序列化伪造。
 */
export const HOST_WORKTREE_COMMAND: unique symbol = Symbol("mythic-harness.hostWorktreeCommand");

export interface MythicHarnessAgentConversationCommandParams extends MythicHarnessAgentWorkspaceTarget {
  /** 仅 Host 消费；显式 NULL 表示全局任务，不向 CLI 发送项目概念。 */
  projectId?: string | null;
  envelope: CommandEnvelope;
  /** 只有 Host 进程内的受管 worktree 服务设置（见 HOST_WORKTREE_COMMAND）。 */
  [HOST_WORKTREE_COMMAND]?: true;
  /** 仅 host 内部用于 Browser Use runtime 边界，不进入 v4 wire envelope。 */
  clientMode?: MythicHarnessTaskClientMode;
}

export interface MythicHarnessAgentCommandsQueryParams extends MythicHarnessAgentWorkspaceTarget {
  clock?: true;
  commands: CommandKey[];
}

/** UI 不携带 connectionId；connection scope 以 trusted carrier 注入 wire identity。 */
export interface MythicHarnessAgentAttachmentBeginParams extends MythicHarnessAgentSessionTarget {
  uploadId: string;
  fileName: string;
  mime: string;
  totalBytes: number;
  totalChunks: number;
  checksum: string;
}

export interface MythicHarnessAgentAttachmentChunkParams extends MythicHarnessAgentSessionTarget {
  uploadId: string;
  chunkIndex: number;
  dataBase64: string;
}

export interface MythicHarnessAgentAttachmentTerminalParams extends MythicHarnessAgentSessionTarget {
  uploadId: string;
}

export interface MythicHarnessAgentAttachmentReadParams extends MythicHarnessAgentSessionTarget {
  ref: string;
  target?: ConversationRowTarget;
  attachmentIndex?: number;
  offset: number;
  limit: number;
}

export interface MythicHarnessAgentConversationAttachmentReadParams extends MythicHarnessAgentSessionTarget {
  ref: string;
  target: ConversationRowTarget;
  attachmentIndex: number;
  offset: number;
  limit: number;
}

export interface MythicHarnessAgentConversationAttachmentStatParams extends MythicHarnessAgentSessionTarget {
  ref: string;
  target: ConversationRowTarget;
  attachmentIndex: number;
}

export interface MythicHarnessAgentAttachmentPreviewSourceParams extends MythicHarnessAgentSessionTarget {
  ref: string;
  target?: ConversationRowTarget;
  attachmentIndex?: number;
}

/** host scope 内部 transport 控制面；connectionId 只能经 trusted carrier 注入。 */
export interface MythicHarnessAgentConnectionFlowParams extends MythicHarnessAgentWorkspaceTarget {
  state: V4ConnectionFlowState;
}

/** sessions-index：workspace 级列表订阅（无 sessionId 维度）。 */
export interface MythicHarnessAgentSessionsIndexSubscribeParams extends MythicHarnessAgentWorkspaceTarget {
  base?: { logEpoch: string; seq: number };
  visibility?: "foreground" | "background";
  /**
   * 订阅者作用域后缀：CLI 侧重订阅替换按 (connectionId, topic) 判定，
   * host 进程内多个独立消费者（renderer 侧栏 / task-index syncer）订阅同一 topic 时
   * 必须用不同 connectionId，否则互相替换对方的订阅代际。缺省共享 host 连接 id。
   */
  subscriberScope?: string;
  /**
   * task-list 等被动观察者必须使用 existing-only；runtime 不存在时返回稳定 unavailable，
   * 禁止为了建立列表订阅而启动 Agent。缺省保持显式会话入口的旧行为。
   */
  runtimePolicy?: MythicHarnessAgentRuntimePolicy;
}

/** workspace-config：workspace 级配置目录订阅（config options + slash 目录）。 */
export interface MythicHarnessAgentWorkspaceConfigSubscribeParams extends MythicHarnessAgentWorkspaceTarget {
  base?: { logEpoch: string; seq: number };
  visibility?: "foreground" | "background";
  subscriberScope?: string;
  runtimePolicy?: MythicHarnessAgentRuntimePolicy;
}

/** Host 为 App 应答方绑定的本次配置；不扩展 Agent wire 协议。 */
export type MythicHarnessAgentProviderRuntimeHeadersRequest = MythicHarnessProviderRuntimeHeadersRequestParams & {
  requestVerificationConfig?: RequestVerificationConfig;
};

export type MythicHarnessAgentServiceEvent =
  | { type: "session.event"; event: MythicHarnessSessionEvent }
  | { type: "state.updated"; notification: MythicHarnessStateUpdatedNotification }
  | { type: "permission.request"; request: MythicHarnessPermissionRequestParams }
  | { type: "userInput.request"; request: MythicHarnessUserInputRequestParams }
  | {
      type: "userInput.response";
      requestId: string;
      response: MythicHarnessUserInputResponse;
    }
  | { type: "providerRuntimeHeaders.request"; request: MythicHarnessAgentProviderRuntimeHeadersRequest }
  | { type: "snapshot"; snapshot: MythicHarnessSessionStateSnapshot };

export interface MythicHarnessAgentAppRuntimePreferences {
  askUserQuestionAutoResolutionEnabled: boolean;
  modelIoFullRetentionEnabled?: boolean;
  pluginAutoRecommendationEnabled?: boolean;
}

export interface MythicHarnessAgentLocalRuntimeChildProcesses {
  pid: number;
  provider: string;
  workspacePath: string;
  lane?: string;
  children: MythicHarnessProcessChildProcess[];
}

export interface MythicHarnessAgentStorageStartupSnapshot {
  generation: number;
  state: MythicHarnessStorageStartupState | null;
}

export interface IMythicHarnessAgentService {
  /** 控制面不需要账号或模型，且不发送普通协议请求。 */
  prepareStorage(params: MythicHarnessAgentWorkspaceTarget): Promise<void>;
  getStorageStartupState(
    params: MythicHarnessAgentWorkspaceTarget,
  ): Promise<MythicHarnessAgentStorageStartupSnapshot | null>;
  onDynamicStorageStartupState(
    params: MythicHarnessAgentWorkspaceTarget,
  ): Event<MythicHarnessAgentStorageStartupSnapshot>;
  initialize(params: MythicHarnessAgentWorkspaceTarget): Promise<MythicHarnessAgentInitializeResult>;
  /**
   * 同步 App 全局运行时偏好到所有已活动 workspace；不得为此启动空闲 Agent。
   */
  syncAppRuntimePreferences(preferences: MythicHarnessAgentAppRuntimePreferences): Promise<void>;
  /**
   * 动态工作流用户选择变化的信号（docs/dynamic-workflow/launch.md「The user's choice」）：Host 重新计算
   * 生效模式并串行重发 workspace/updateDynamicWorkflowPolicy。有本机设置权威的 Host 以设置文件为准；
   * desktop-attached remote Host 以传入值为准（缺席 = 跟随服务端）。不得为此启动空闲 Agent。
   * Host 记下选择即返回，不等 CLI 应答；返回后重读的可用性快照已是新模式。
   */
  syncDynamicWorkflowUserMode(params: { mode?: DynamicWorkflowMode }): Promise<void>;
  getWorkspaceRuntimeIdentity(
    params: MythicHarnessAgentWorkspaceTarget,
  ): Promise<MythicHarnessAgentWorkspaceRuntimeIdentity>;
  createSession(params: MythicHarnessAgentCreateSessionParams): Promise<MythicHarnessSessionStateSnapshot>;
  resumeSession(params: MythicHarnessAgentResumeSessionParams): Promise<MythicHarnessSessionStateSnapshot>;
  listSessions(params: MythicHarnessAgentListSessionsParams): Promise<MythicHarnessSessionInfo[]>;
  listSessionSubagents(
    params: MythicHarnessAgentListSessionSubagentsParams,
  ): Promise<MythicHarnessSessionSubagentsResult>;
  getAppUsageStats(params: MythicHarnessAgentAppUsageParams): Promise<AppUsageSnapshot>;
  previewSessionDeletion?(params: V4SessionDeletionParams): Promise<V4SessionDeletionPreview>;
  /** 批量预检：按 workspace 分组，每组整批一次 CLI 扫描；结果按 items 顺序逐项返回。 */
  previewSessionDeletions?(
    params: V4SessionDeletionPreviewBatchParams,
  ): Promise<V4SessionDeletionPreviewBatchResult>;
  executeSessionDeletion?(params: V4SessionDeletionExecuteParams): Promise<V4SessionDeletionResult>;
  /** 该 workspace 的 CLI 是否在 runtime/capabilities 中声明 worktreeCwd（只供 Host 进程内调用）。 */
  supportsWorktreeCwd?(target: MythicHarnessAgentWorkspaceTarget): Promise<boolean>;
  /**
   * 该 workspace 的 CLI 是否在 runtime/capabilities 中声明 extensionInputSource（只供 Host 进程内调用）。
   * 代扩展发消息前必须确认；false 时调用方报 unavailable，不去掉来源后发送
   * （apps/mythic-harness-cli/docs/design/v2/conversation-input-source.md §7）。
   */
  supportsExtensionInputSource?(target: MythicHarnessAgentWorkspaceTarget): Promise<boolean>;
  /**
   * 该 workspace 的 CLI 是否在 runtime/capabilities 中声明 conversationQuoteComment。
   * renderer 据此决定是否提供选区“批注”入口；未实现（旧 Host / 远端）按不支持处理。
   */
  supportsConversationQuoteComment?(target: MythicHarnessAgentWorkspaceTarget): Promise<boolean>;
  getTaskTokenUsage(params: MythicHarnessAgentTaskTokenUsageParams): Promise<MythicHarnessTaskTokenUsageResult>;
  readSession(params: MythicHarnessAgentReadSessionParams): Promise<MythicHarnessSessionStateSnapshot>;
  readSessionMessages(
    params: MythicHarnessAgentReadSessionMessagesParams,
  ): Promise<MythicHarnessMessageWithParts[]>;
  readSessionDebug(params: MythicHarnessAgentSessionTarget): Promise<SessionDebugSnapshot>;
  readSessionEvents(params: MythicHarnessAgentReadSessionEventsParams): Promise<MythicHarnessSessionEvent[]>;
  readWorkspacePresentation(
    params: MythicHarnessAgentReadWorkspacePresentationParams,
  ): Promise<MythicHarnessWorkspacePresentation>;
  /** 无 task/session 的 Settings 预信任；Agent 会重新发现并校验 canonical snapshot。 */
  grantWorkspaceHookTrust(
    params: MythicHarnessAgentGrantWorkspaceHookTrustParams,
  ): Promise<MythicHarnessWorkspaceHookTrustGrantResult>;
  setWorkspaceMcpTrust(params: WorkspaceMcpTrustDecision): Promise<MythicHarnessWorkspaceMcpTrustResult>;
  listMcpServerStatuses(params: MythicHarnessAgentListMcpServerStatusesParams): Promise<MythicHarnessMcpListResult>;
  listPlugins(params: MythicHarnessAgentPluginViewParams): Promise<MythicHarnessPluginsListResult>;
  /**
   * Plugin 对话引用 catalog：session-scoped 只读投影。
   * 走 workspace 级 agent client（session 记录只存在于该进程），不走独立插件管理进程。
   */
  getPluginReferenceCatalog(
    params: MythicHarnessAgentPluginReferenceCatalogParams,
  ): Promise<MythicHarnessPluginsReferenceCatalogResult>;
  /** Composer Skill 引用 catalog；带 sessionId 时读取该 runtime 的冻结快照。 */
  getSkillReferenceCatalog(
    params: MythicHarnessAgentSkillReferenceCatalogParams,
  ): Promise<MythicHarnessSkillsReferenceCatalogResult>;
  /** 插件 UI：读取插件 MCP 的 `ui://` 资源；走 session 所在 workspace agent 进程。 */
  openMcpUiInstance(
    params: import("../plugin-ui-bridge/contract.js").PluginUiPrepareSandboxParams & {
      accountContext?: string;
    },
  ): Promise<import("@mythic-harness/shared/mcp-apps").McpAppInstance>;
  validateMcpUiInstance(
    params: import("../plugin-ui-bridge/contract.js").PluginUiPluginScope,
  ): Promise<void>;
  recycleMcpUiInstance(
    params: import("../plugin-ui-bridge/contract.js").PluginUiPluginScope,
  ): Promise<boolean>;
  closeMcpUiInstance(
    params: import("../plugin-ui-bridge/contract.js").PluginUiPluginScope,
  ): Promise<void>;
  readMcpResource(params: MythicHarnessAgentReadMcpResourceParams): Promise<MythicHarnessMcpReadResourceResult>;
  /** 插件 UI：UI 发起的工具调用；复用既有权限审批，不产生 transcript row。 */
  sampleMcpApp(
    params: import("../plugin-ui-bridge/samplingContract.js").PluginUiSamplingParams,
  ): Promise<import("@mythic-harness/shared/mcp-apps").McpAppsSamplingResult>;
  cancelMcpAppSampling(
    params: import("../plugin-ui-bridge/samplingContract.js").PluginUiCancelSamplingParams,
  ): Promise<{ cancelled: boolean }>;
  callMcpToolForUi(params: MythicHarnessAgentCallMcpToolForUiParams): Promise<MythicHarnessMcpUiCallToolResult>;
  /** 插件 UI 取消带 callId 的进行中 UI 工具调用；agent 侧 abort 到 MCP client。 */
  cancelMcpToolCallForUi(
    params: MythicHarnessAgentCancelMcpToolCallForUiParams,
  ): Promise<MythicHarnessMcpUiCancelCallResult>;
  /** 插件 UI 页面发起的 `resources/read`，agent 侧限同插件服务器、8 MiB、mimeType 白名单。 */
  readMcpResourceForUi(
    params: MythicHarnessAgentReadMcpResourceForUiParams,
  ): Promise<MythicHarnessMcpUiReadResourceResult>;
  /** 插件 UI 页面发起的 resources/list、resources/templates/list、subscribe、unsubscribe 代理。 */
  listMcpResourcesForUi(
    params: MythicHarnessAgentListMcpResourcesForUiParams,
  ): Promise<MythicHarnessMcpUiListResourcesResult>;
  listMcpResourceTemplatesForUi(
    params: MythicHarnessAgentListMcpResourcesForUiParams,
  ): Promise<MythicHarnessMcpUiListResourceTemplatesResult>;
  subscribeMcpResourceForUi(params: MythicHarnessAgentMcpResourceSubscriptionForUiParams): Promise<void>;
  unsubscribeMcpResourceForUi(params: MythicHarnessAgentMcpResourceSubscriptionForUiParams): Promise<void>;
  /** App-Provided Tools：页面工具登记 / 注销与模型调用的认领 / 回传（信箱投递走 v4 live 增量）。 */
  registerAppToolsForUi(
    params: MythicHarnessAgentRegisterAppToolsForUiParams,
  ): Promise<MythicHarnessMcpUiRegisterAppToolsResult>;
  unregisterAppToolsForUi(
    params: MythicHarnessAgentAppToolInstanceForUiParams,
  ): Promise<MythicHarnessMcpUiUnregisterAppToolsResult>;
  claimAppToolCallForUi(
    params: MythicHarnessAgentAppToolCallForUiParams,
  ): Promise<MythicHarnessMcpUiAppToolAcceptedResult>;
  resolveAppToolCallForUi(
    params: MythicHarnessAgentResolveAppToolCallForUiParams,
  ): Promise<MythicHarnessMcpUiAppToolAcceptedResult>;
  /** 插件 UI 工作区级面板入口（已启用插件清单 `ui.surfaces[]`）。 */
  listPluginUiSurfaces(
    params: MythicHarnessAgentWorkspaceTarget,
  ): Promise<MythicHarnessPluginsListUiSurfacesResult>;
  // 已保存工作流的 GUI 中枢：workspace 级、无会话，每次调用现扫 `<cwd>/.mythic-harness/workflows/`。
  // 全局档传 `scope: "global"`：带 workspace 就用它当载体，不带则由 services 层自选本机载体运行时。
  listSavedWorkflows(params: MythicHarnessAgentListSavedWorkflowsParams): Promise<MythicHarnessWorkflowsListResult>;
  getSavedWorkflow(params: MythicHarnessAgentGetSavedWorkflowParams): Promise<MythicHarnessWorkflowsGetResult>;
  updateSavedWorkflowMeta(
    params: MythicHarnessAgentUpdateSavedWorkflowMetaParams,
  ): Promise<MythicHarnessWorkflowsUpdateMetaResult>;
  deleteSavedWorkflow(
    params: MythicHarnessAgentDeleteSavedWorkflowParams,
  ): Promise<MythicHarnessWorkflowsDeleteResult>;
  listSavedWorkflowRuns(
    params: MythicHarnessAgentListSavedWorkflowRunsParams,
  ): Promise<MythicHarnessWorkflowsRunsResult>;
  // 在项目档 / 全局档之间移动同名文件：
  // `workspace` 是载体（移到项目传目标项目、移到全局传源项目），`to` 是落点档；不覆盖已存在的目标。
  moveSavedWorkflow(params: MythicHarnessAgentMoveSavedWorkflowParams): Promise<MythicHarnessWorkflowsMoveResult>;
  // 完成卡的「直接保存」（docs/dynamic-workflow/transcript-and-notifications.md）：按 runId 从
  // journal 取这次 run 实际跑过的脚本落盘，不经模型回合。两者都必带 workspace（journal 在那里）。
  saveSavedWorkflowFromRun(
    params: MythicHarnessAgentSaveSavedWorkflowFromRunParams,
  ): Promise<MythicHarnessWorkflowsSaveResult>;
  /** 这次 run 对应哪个已保存工作流（推导，不记忆）；顺带回 run 的实参供「再次运行」预填。 */
  findSavedWorkflowForRun(
    params: MythicHarnessAgentFindSavedWorkflowForRunParams,
  ): Promise<MythicHarnessWorkflowsForRunResult>;
  resolveSuggestedPluginReference(
    params: MythicHarnessAgentResolveSuggestedPluginReferenceParams,
  ): Promise<import("@mythic-harness/shared").MythicHarnessPluginsResolveSuggestedReferenceResult>;
  /** 推荐项 Plugin 首次本地检查缺失后的 operation-scoped 刷新进度。 */
  onDynamicPluginOperationProgress(
    operationId: string,
  ): Event<MythicHarnessPluginOperationProgressNotification>;
  getPluginsOverview(params: MythicHarnessAgentPluginViewParams): Promise<MythicHarnessPluginsOverviewResult>;
  /**
   * 资源管理器：枚举本 Host 内全部本地 Agent 进程（含 plugin / mcp-status 泳道），
   * 并向每个存活 runtime 请求 `process/childProcesses`；单个 runtime 失败只让它的 children 为空。
   */
  collectLocalRuntimeChildProcesses(
    signal?: AbortSignal,
  ): Promise<MythicHarnessAgentLocalRuntimeChildProcesses[]>;
  addPluginMarketplace(
    params: MythicHarnessAgentAddPluginMarketplaceParams,
  ): Promise<MythicHarnessPluginsMarketplaceMutationResult>;
  removePluginMarketplace(
    params: MythicHarnessAgentRemovePluginMarketplaceParams,
  ): Promise<MythicHarnessPluginsMarketplaceMutationResult>;
  updatePluginMarketplace(
    params: MythicHarnessAgentUpdatePluginMarketplaceParams,
  ): Promise<MythicHarnessPluginsMarketplaceMutationResult>;
  installPlugin(params: MythicHarnessAgentInstallPluginParams): Promise<MythicHarnessPluginsInstallResult>;
  cancelPluginOperation(
    params: MythicHarnessAgentCancelPluginOperationParams,
  ): Promise<MythicHarnessPluginsCancelOperationResult>;
  uninstallPlugin(params: MythicHarnessAgentUninstallPluginParams): Promise<MythicHarnessPluginsUninstallResult>;
  updatePlugin(params: MythicHarnessAgentUpdatePluginParams): Promise<MythicHarnessPluginsInstallResult>;
  restoreBuiltinPlugin(
    params: MythicHarnessAgentRestoreBuiltinPluginParams,
  ): Promise<MythicHarnessPluginsRestoreBuiltinResult>;
  configurePlugin(params: MythicHarnessAgentConfigurePluginParams): Promise<MythicHarnessPluginsConfigureResult>;
  resetPluginConfig(
    params: MythicHarnessAgentResetPluginConfigParams,
  ): Promise<MythicHarnessPluginsConfigureResult>;
  validatePlugin(params: MythicHarnessAgentValidatePluginParams): Promise<MythicHarnessPluginsValidateResult>;
  describePlugin(params: MythicHarnessAgentDescribePluginParams): Promise<MythicHarnessPluginsDescribeResult>;
  setPluginEnabled(params: MythicHarnessAgentSetPluginEnabledParams): Promise<MythicHarnessPluginsSetEnabledResult>;
  setWorkspacePluginTrust(
    params: MythicHarnessAgentSetWorkspacePluginTrustParams,
  ): Promise<MythicHarnessPluginsWorkspaceTrustResult>;
  // ---- 定时任务(automation)管理 ----
  listAutomations(params: MythicHarnessAgentWorkspaceTarget): Promise<MythicHarnessAutomation[]>;
  listAllAutomations(): Promise<MythicHarnessAutomation[]>;
  createAutomation(params: MythicHarnessAgentCreateAutomationParams): Promise<MythicHarnessAutomation>;
  updateAutomation(params: MythicHarnessAgentUpdateAutomationParams): Promise<MythicHarnessAutomation | null>;
  deleteAutomation(params: MythicHarnessAgentAutomationIdParams): Promise<void>;
  setAutomationEnabled(params: MythicHarnessAgentSetAutomationEnabledParams): Promise<void>;
  restartAutomation(params: MythicHarnessAgentAutomationIdParams): Promise<void>;
  runAutomationNow(params: MythicHarnessAgentAutomationIdParams): Promise<MythicHarnessAgentRunAutomationNowResult>;
  listAutomationRuns(params: MythicHarnessAgentAutomationIdParams): Promise<MythicHarnessAutomationRun[]>;
  deleteAutomationRun(params: MythicHarnessAgentDeleteAutomationRunParams): Promise<void>;
  generateWorkspaceText(
    params: MythicHarnessAgentGenerateWorkspaceTextParams,
  ): Promise<MythicHarnessWorkspaceGenerateTextResult>;
  testModelConnectivity(
    params: MythicHarnessAgentTestModelConnectivityParams,
  ): Promise<MythicHarnessProviderTestModelConnectivityResult>;
  /**
   * @deprecated：send 主路径已收敛 v4 sendText 命令。仅剩两个消费点——
   * adapter 带附件输入回退（待附件命令面落地后移除）与 mythicHarnessSessionService
   * pass-through；新代码禁止回用。
   */
  sendPrompt(params: MythicHarnessAgentSendPromptParams): Promise<MythicHarnessSessionSendResult>;
  compactSession(params: MythicHarnessAgentCompactParams): Promise<MythicHarnessSessionCompactResult>;
  goalSession(params: MythicHarnessAgentGoalParams): Promise<MythicHarnessSessionGoalResult>;
  closeSession(
    params: MythicHarnessAgentSessionTarget & { expectedPersistence?: "deferred" | "immediate" },
  ): Promise<boolean>;
  /**
   * 卸载 cwd 位于 directory 内的全部驻留会话（session/releaseUnderDirectory，docs/git/worktree.md §8.3）。
   * 会话选择与忙闲由 CLI 判断，任一会话忙时全部不卸载。只使用已存在的进程；没有进程时没有驻留会话。
   */
  releaseSessionsUnderDirectory?(
    params: MythicHarnessAgentWorkspaceTarget & { directory: string },
  ): Promise<{ released: string[]; busy: string[] }>;
  /**
   * 按 commandId 查询 CLI 对一条命令的裁决（commands/query）；Host 内部用于确认失败的会话命令
   * 是否实际执行（docs/git/worktree.md §3.5）。CLI 没有记录时返回 "unknown"。
   */
  queryCommandResult?(
    params: MythicHarnessAgentWorkspaceTarget & { key: CommandKey },
  ): Promise<CommandAck | "unknown">;
  setModel(params: MythicHarnessAgentSetModelParams): Promise<MythicHarnessSessionStateSnapshot>;
  setThoughtLevel(params: MythicHarnessAgentSetThoughtLevelParams): Promise<MythicHarnessSessionStateSnapshot>;
  setMode(params: MythicHarnessAgentSetModeParams): Promise<MythicHarnessSessionStateSnapshot>;
  respondProviderRuntimeHeaders(
    params: MythicHarnessAgentRespondProviderRuntimeHeadersParams,
  ): Promise<void>;
  respondSessionRuntimePreferences(
    params: MythicHarnessAgentRespondSessionRuntimePreferencesParams,
  ): Promise<void>;
  /**
   * v4 UI 的 Start Plan runtime-auth bridge 只需要本地 pending request 事件，
   * 不能为此额外打开旧 `session/subscribe`，否则会把旧 replay/continuous 读路径
   * 重新带回 v4 pane。
   */
  onDynamicProviderRuntimeHeadersRequest(
    params: MythicHarnessAgentSessionTarget,
  ): Event<MythicHarnessAgentProviderRuntimeHeadersRequest>;
  /**
   * Start Plan runtime headers 的 workspace 级订阅入口（生产应答方使用）。
   * Bug 原因（2026-08-16 web 远控卡死）：session 级入口只随桌面 pane 挂载订阅，
   * web 远控新建会话在桌面没有 pane、web 端无应答方，请求校验请求滞留 pending，
   * 任务永久「工作中」。桌面窗口用本入口为每个打开的 workspace tab 维持常驻应答方；
   * 订阅时先注册 live listener 再按 workspaceKey 前缀补投 pending，与 session 级同语义。
   */
  onDynamicWorkspaceProviderRuntimeHeadersRequest(
    params: MythicHarnessAgentWorkspaceTarget,
  ): Event<MythicHarnessAgentProviderRuntimeHeadersRequest>;
  /** 只投递本 workspace 的校验取消，不属于 conversation stream。 */
  onDynamicWorkspaceProviderRuntimeHeadersCancelled(
    params: MythicHarnessAgentWorkspaceTarget,
  ): Event<MythicHarnessProviderRuntimeHeadersCancelled>;
  onDynamicSessionRuntimePreferencesRequest(): Event<MythicHarnessAgentSessionRuntimePreferencesRequest>;
  /**
   * CLI 进程级资源样本，带 services 打的 lane 标签（CLI 自己不知道 lane）。
   * 使用 dynamic event 避免 RPC 服务在无人订阅时缓冲周期事件；
   * 该事件不属于 session/conversation continuous 或 replayable 状态。
   */
  onDynamicProcessResourceSample(): Event<AgentLaneResourceSample>;
  /** 插件启动超时的工作区提示；订阅时补投当前进程的降级事实。 */
  onDynamicPluginStartupDegraded(params: MythicHarnessAgentWorkspaceTarget): Event<void>;
  /** MCP 进程生命周期与低频内存事件，仅供可信 Host relay 上报 ARMS。 */
  /** 仅 trusted Host relay 订阅；手机统计不依赖 renderer 生命周期。 */

  onDynamicMcpTelemetry(): Event<MythicHarnessMcpTelemetryEvent>;
  /** MCP 进程树资源事实，只供可信 Host 汇总上报。 */
  onDynamicMcpResourceSamples(): Event<MythicHarnessMcpResourceSample[]>;
  /** Bash 完成事实，仅可信 Host 资源旁路订阅。 */
  onDynamicToolExecResource(): Event<MythicHarnessToolExecResource>;
  /**
   * @deprecated 旧协议订阅面（session/subscribe + session/event + state.updated）。
   * task-index syncer 已迁 v4 sessions-index/workspace-config 帧；
   * 仅剩 mythicHarnessTaskServiceAdapter.onDynamicTaskEvent（replayable 读路径）消费。
   * 写路径已收敛 v4 命令面；本订阅是读路径投影源。
   */
  onDynamicSessionEvent(params: MythicHarnessAgentSessionSubscribeParams): Event<MythicHarnessAgentServiceEvent>;
  // ── v4 conversation 通道（竖切）──
  /** RPC attachment 建立后先读取 host 可信 hello。 */
  helloConversationV4(): Promise<HelloMessage>;
  /** hello 校验后回送 clientHello；metadata 不能覆盖 connection mode/profile。 */
  initializeConversationV4(clientHello: ClientHello): Promise<void>;
  /** 仅供 trusted host relay/facade；terminal RPC caller 必须被 connection scope 拒绝。 */
  setConnectionFlowStateV4(params: MythicHarnessAgentConnectionFlowParams): Promise<void>;
  subscribeConversationV4(
    params: MythicHarnessAgentConversationSubscribeParams,
  ): Promise<V4ConversationSubscribeResult>;
  resyncConversationV4(
    params: MythicHarnessAgentConversationResyncParams,
  ): Promise<V4ConversationResyncResult>;
  unsubscribeConversationV4(params: MythicHarnessAgentConversationUnsubscribeParams): Promise<void>;
  /** rows/range 行分页 query（loadOlder 游标向上补历史）。 */
  conversationRowsRangeV4(
    params: MythicHarnessAgentConversationRowsRangeParams,
  ): Promise<V4ConversationRowsRangeResult>;
  conversationPlansV4(
    params: MythicHarnessAgentConversationPlansParams,
  ): Promise<V4ConversationPlansResult>;
  /** 输入预测：只读、无状态；Host 开关关闭 / 无运行时 / 失败一律回空结果，不抛错。 */
  conversationInputPredictionV4(
    params: MythicHarnessAgentConversationInputPredictionParams,
  ): Promise<V4ConversationInputPredictionResult>;
  /** workflow run 事件日志分页；与 plans 同族（只读、无状态、超时重发安全）。 */
  conversationWorkflowRunEventsV4(
    params: MythicHarnessAgentConversationWorkflowRunEventsParams,
  ): Promise<V4ConversationWorkflowRunEventsResult>;
  /** workflow run 枚举；journal-backed 的重启后发现面。 */
  conversationWorkflowRunsV4(
    params: MythicHarnessAgentConversationWorkflowRunsParams,
  ): Promise<V4ConversationWorkflowRunsResult>;
  /** workflow run 的用户面产物清单；与 plans 同族（只读、无状态、超时重发安全）。 */
  conversationWorkflowRunArtifactsV4(
    params: MythicHarnessAgentConversationWorkflowRunArtifactsParams,
  ): Promise<V4ConversationWorkflowRunArtifactsResult>;
  /** 预置看板的条目分页；hook 以 itemCount 变化为信号增量拉取。 */
  conversationWorkflowRunArtifactDataV4(
    params: MythicHarnessAgentConversationWorkflowRunArtifactDataParams,
  ): Promise<V4ConversationWorkflowRunArtifactDataResult>;
  /** 内容产物的字节，一次一块；授权在 CLI 侧（journal 行才是取字节的依据）。 */
  conversationWorkflowRunArtifactReadV4(
    params: MythicHarnessAgentConversationWorkflowRunArtifactReadParams,
  ): Promise<V4ConversationWorkflowRunArtifactReadResult>;
  /** dwf 工作区 transcript 的清单。 */
  conversationWorkflowRunWorkspaceV4(
    params: MythicHarnessAgentConversationWorkflowRunWorkspaceParams,
  ): Promise<V4ConversationWorkflowRunWorkspaceResult>;
  /** 一个工作区节点的有界正文。 */
  conversationWorkflowRunNodeResultV4(
    params: MythicHarnessAgentConversationWorkflowRunNodeResultParams,
  ): Promise<V4ConversationWorkflowRunNodeResultResult>;
  backgroundBashOutputV4(
    params: MythicHarnessAgentBackgroundBashOutputParams,
  ): Promise<BackgroundBashOutputResult>;
  conversationFileChangesV4(
    params: MythicHarnessAgentConversationFileChangesParams,
  ): Promise<V4ConversationFileChangesResult>;
  conversationFileRewindPreviewV4(
    params: MythicHarnessAgentConversationFileRewindPreviewParams,
  ): Promise<V4ConversationFileRewindPreviewResult>;
  sendConversationCommandV4(params: MythicHarnessAgentConversationCommandParams): Promise<CommandAck>;
  queryConversationCommandsV4(params: MythicHarnessAgentCommandsQueryParams): Promise<CommandsQueryResult>;
  attachmentBeginV4(params: MythicHarnessAgentAttachmentBeginParams): Promise<V4AttachmentBeginResult>;
  attachmentChunkV4(params: MythicHarnessAgentAttachmentChunkParams): Promise<V4AttachmentChunkResult>;
  attachmentCommitV4(params: MythicHarnessAgentAttachmentTerminalParams): Promise<V4AttachmentCommitResult>;
  attachmentAbortV4(params: MythicHarnessAgentAttachmentTerminalParams): Promise<void>;
  /** Desktop local 已发送视频 source query；远端与 Web 返回 chunked。 */
  attachmentPreviewSourceV4(
    params: MythicHarnessAgentAttachmentPreviewSourceParams,
  ): Promise<V4AttachmentPreviewSourceResult>;
  /** 已发送 image/video 只读分块查询；connection scope 注入可信 workspace 连接。 */
  attachmentReadV4(params: MythicHarnessAgentAttachmentReadParams): Promise<V4AttachmentReadResult>;
  /** Share 读取 userInput 附件，允许 text/plain 等非媒体类型。 */
  conversationAttachmentReadV4(
    params: MythicHarnessAgentConversationAttachmentReadParams,
  ): Promise<V4ConversationAttachmentReadResult>;
  /** Share 选择阶段只读 userInput 附件元数据，不读取完整内容。 */
  conversationAttachmentStatV4(
    params: MythicHarnessAgentConversationAttachmentStatParams,
  ): Promise<V4ConversationAttachmentStatResult>;
  getSessionLifecycle(
    params: MythicHarnessAgentSessionTarget,
  ): Promise<import("@mythic-harness/shared").SessionLifecycleSnapshot | null>;
  ensureSessionReady(params: MythicHarnessAgentSessionTarget): Promise<void>;
  stopSessionRuntime(params: MythicHarnessAgentSessionTarget): Promise<void>;
  restartSessionRuntime(params: MythicHarnessAgentSessionTarget): Promise<void>;
  /** 独立于可被释放的 conversation publisher 的生命周期事实。 */
  onDynamicSessionLifecycle(
    params: MythicHarnessAgentWorkspaceTarget,
  ): Event<import("@mythic-harness/shared").SessionLifecycleSnapshot>;
  /** workspace 级下行帧流（v4/conversation/frame），renderer 侧按 topic 自行路由。 */
  onDynamicConversationFrame(
    params: MythicHarnessAgentWorkspaceTarget,
  ): Event<ConversationTopicWireCandidate>;
  /** workspace 级 live telemetry 事实；connection facade 仅向可信 desktop-continuous 下游暴露。 */
  onDynamicLocalTtftFacts(
    params: MythicHarnessAgentWorkspaceTarget,
  ): Event<import("@mythic-harness/shared").LocalTtftFacts>;
  onDynamicConversationTelemetryFact(
    params: MythicHarnessAgentWorkspaceTarget,
  ): Event<ConversationTelemetryInput>;
  /**
   * context 组成（apps/mythic-harness-cli/docs/design/v2/model/context-composition.md §3.6）。
   * existing-only：工作区没有运行中的 CLI、会话不在内存、旧 CLI（method-not-found）都返回 null，不启动 CLI。
   */
  getContextComposition?(
    params: MythicHarnessAgentContextCompositionParams,
  ): Promise<ContextComposition | null>;
  // 注意：读本插件 user 层设置（含敏感值）的 readPluginUserOptions 故意不在本接口上。本服务整个
  // MythicHarnessAgent 频道经 RPC 暴露（桌面 Renderer；手机远控 allowlist 也含它），挂在这里就会被任意客户端调到。
  // Window Host 经 node.ts 的 getPluginUserOptionsReader(services) 在进程内取得（见 pluginHostQueriesClient.ts）。
  /**
   * 输入框 `@` 面板 `tool` target 的候选项（docs/plugins/extension-host.md §16.6）。existing-only：
   * 没有运行中的 CLI 抛 runtime-unavailable；会话不在 CLI 内存抛 -32004；其他失败的 `data.code` 是
   * `plugin_mention_*`。工具调用走会话的 MCP App 授权链，首次可能在会话里等待用户审批。
   * 旧 CLI（method-not-found）→ `{ supported: false }`。不设计取消，调用方只采用最新一次结果。
   */
  getPluginMentionItems?(
    params: MythicHarnessAgentPluginMentionItemsParams,
  ): Promise<MythicHarnessAgentPluginMentionItemsResult>;
  /** context 组成变更：只带修订号，live-only；收到后按需调 getContextComposition。 */
  onDynamicContextCompositionChanged?(
    target: MythicHarnessAgentWorkspaceTarget,
  ): Event<ContextCompositionChangedEvent>;
  /**
   * 模型请求指标（docs/monitoring/conversation-telemetry-v4.md「模型请求指标」）：每个完成的请求一条，
   * 带 usage 与首内容时间；按 querySource 区分主轮与旁路。旧 CLI 不发。
   */
  onDynamicModelRequestMetrics?(target: MythicHarnessAgentWorkspaceTarget): Event<ModelRequestMetricsFact>;
  /** 当前窗口全部本地 live task 的 CUA 权限观察；历史、远程与 replayable 不在此事件面。 */
  onDynamicCuaPermissionObservation(): Event<MythicHarnessAgentCuaPermissionObservation>;
  /** 本地桌面窗口创建插件页面，不依赖 conversation 订阅。 */
  onDynamicPluginUiToolResult(): Event<
    PluginUiToolResultNotification & { workspacePath: string; }
  >;
  /** 只读 CLI 持久事实；不恢复会话运行实例。旧远端可以不提供此能力。 */
  reconcileSessionsIndexV4?(
    params: MythicHarnessAgentWorkspaceTarget & { sessionIds: string[] },
  ): Promise<SessionsIndexReconcileResult>;
  // ── M5 sessions-index 通道（列表活性）──
  subscribeSessionsIndexV4(
    params: MythicHarnessAgentSessionsIndexSubscribeParams,
  ): Promise<V4SessionsIndexSubscribeResult>;
  resyncSessionsIndexV4(
    params: MythicHarnessAgentConversationResyncParams,
  ): Promise<V4ConversationResyncResult>;
  unsubscribeSessionsIndexV4(params: MythicHarnessAgentConversationUnsubscribeParams): Promise<void>;
  /** workspace 级 sessions-index 下行帧流（与 conversation 同一通知，按 topic 前缀分流）。 */
  onDynamicSessionsIndexFrame(
    params: MythicHarnessAgentWorkspaceTarget,
  ): Event<SessionsIndexTopicWireCandidate>;
  // ── workspace-config 通道（配置目录活性；task-index syncer 消费）──
  subscribeWorkspaceConfigV4(
    params: MythicHarnessAgentWorkspaceConfigSubscribeParams,
  ): Promise<V4WorkspaceConfigSubscribeResult>;
  resyncWorkspaceConfigV4(
    params: MythicHarnessAgentConversationResyncParams,
  ): Promise<V4ConversationResyncResult>;
  unsubscribeWorkspaceConfigV4(params: MythicHarnessAgentConversationUnsubscribeParams): Promise<void>;
  /** workspace 级 workspace-config 下行帧流（与 conversation 同一通知，按 topic 前缀分流）。 */
  onDynamicWorkspaceConfigFrame(
    params: MythicHarnessAgentWorkspaceTarget,
  ): Event<WorkspaceConfigTopicWireCandidate>;
  /**
   * （CLI 重连重订）：agent 进程换代通知（超时回收/崩溃后重新拉起）。
   * v4 订阅活在 CLI 进程内存，进程换代即失效；订阅方（task-index syncer 等）
   * 收到后必须对该 workspaceKey 重发 subscribe，否则帧流静默中断。
   */
  onAgentRuntimeRestarted(listener: (event: { workspaceKey: string }) => void): IDisposable;
  /**
   * Agent client 在 service 内完成登记后发布 available，当前 client 关闭后发布 unavailable。
   * 这是被动 observer attach/detach 的唯一生命周期信号，不表达用户使用租约。
   */
  onAgentRuntimeLifecycle?: (
    listener: (event: MythicHarnessAgentRuntimeLifecycleEvent) => void,
  ) => IDisposable;
  /** 当前 runtime 进程意外退出；界面据此提示原因并提供重新连接。 */
  onAgentRuntimeExited?: (listener: (event: MythicHarnessAgentRuntimeExitedEvent) => void) => IDisposable;
  /** 当前 desktop-local CUA turn 是否仍在执行，用于 Helper recovery 避免中途回收 Agent。 */
  hasActiveCuaOperationTurn(): boolean;
  disposeWorkspace(
    params: MythicHarnessAgentWorkspaceTarget & { releasePreparation?: boolean },
  ): Promise<void>;
  disposeAll(): void;
}

export const IMythicHarnessAgentService = createServiceDescriptor<IMythicHarnessAgentService>(
  ServiceChannels.MythicHarnessAgent,
);
