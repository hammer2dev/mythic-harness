import { ServiceChannels } from "@mythic-harness/shared";
import type {
  TraceId,
  MythicHarnessAgentMcpServer,
  MythicHarnessDeliveryKind,
  MythicHarnessMessageWithParts,
  ModelSelection,
  MythicHarnessPermissionRequestParams,
  MythicHarnessProviderRuntimeHeadersRequestParams,
  MythicHarnessUserInputRequestParams,
  MythicHarnessUserInputResponse,
  MythicHarnessSessionInfo,
  MythicHarnessSessionImportHistory,
  MythicHarnessSessionEvent,
  MythicHarnessSessionMode,
  MythicHarnessSessionPersistence,
  MythicHarnessSessionStateSnapshot,
  MythicHarnessStateUpdatedNotification,
  MythicHarnessWorkspacePresentation,
} from "@mythic-harness/shared";
import { createServiceDescriptor } from "#src/descriptors.js";
import type { ProviderRuntimeHeadersUiResponse } from "#src/mythic-harness-agent/mythicHarnessAgent.js";

export interface MythicHarnessSessionWorkspaceTarget {
  workspacePath: string;
  attachmentSessionId?: string;
}

export type MythicHarnessSessionReadWorkspacePresentationParams = MythicHarnessSessionWorkspaceTarget;

export interface MythicHarnessTaskTarget extends MythicHarnessSessionWorkspaceTarget {
  sessionId: string;
}

export interface MythicHarnessSessionCreateParams extends MythicHarnessSessionWorkspaceTarget {
  /** 仅导入事务使用的预分配 ID；普通新会话继续由 Agent 分配。 */
  sessionId?: string;
  sessionTraceId?: TraceId;
  parentSessionId?: string;
  mode?: MythicHarnessSessionMode;
  model?: ModelSelection;
  persistence?: MythicHarnessSessionPersistence;
  thoughtLevel?: string;
  mcpServers?: MythicHarnessAgentMcpServer[];
  importedHistory?: MythicHarnessSessionImportHistory;
}

export interface MythicHarnessSessionResumeParams extends MythicHarnessTaskTarget {
  model?: ModelSelection;
  thoughtLevel?: string;
  mcpServers?: MythicHarnessAgentMcpServer[];
  /**
   * 默认广播 resume 得到的历史快照，并让 shadow 订阅请求初始 snapshot。
   * 续聊发送前的 runtime 预恢复会关闭它，避免旧终态快照覆盖本地已开始的新输入运行态。
   */
  broadcastSnapshot?: boolean;
}

export interface MythicHarnessSessionListParams extends MythicHarnessSessionWorkspaceTarget {
  limit?: number;
}

export interface MythicHarnessSessionReadParams extends MythicHarnessTaskTarget {
  deliveryKind?: MythicHarnessDeliveryKind;
  messageLimit?: number;
  afterSeq?: number;
}

export interface MythicHarnessSessionMessagesParams extends MythicHarnessTaskTarget {
  afterMessageId?: string;
  limit?: number;
}

export interface MythicHarnessSessionEventsParams extends MythicHarnessTaskTarget {
  afterSeq?: number;
  limit?: number;
}

export interface MythicHarnessSessionSetModelParams extends MythicHarnessTaskTarget {
  model: ModelSelection;
  expectedRevision?: number;
  persistAsWorkspaceLastUsed?: boolean;
}

export interface MythicHarnessSessionSetThoughtLevelParams extends MythicHarnessTaskTarget {
  thoughtLevel?: string;
  expectedRevision?: number;
  persistAsWorkspaceLastUsed?: boolean;
}

export interface MythicHarnessSessionSetModeParams extends MythicHarnessTaskTarget {
  mode: MythicHarnessSessionMode;
  expectedRevision?: number;
}

export interface MythicHarnessSessionRespondProviderRuntimeHeadersParams extends MythicHarnessTaskTarget {
  requestId: string;
  response: ProviderRuntimeHeadersUiResponse;
}

export interface MythicHarnessSessionSubscribeParams extends MythicHarnessTaskTarget {
  deliveryKind: MythicHarnessDeliveryKind;
  afterSeq?: number;
  includeSnapshot?: boolean;
  eventCoalescing?: {
    mode: "background-summary";
    intervalMs?: number;
  };
}

export type MythicHarnessSessionServiceEvent =
  | { type: "session.event"; event: MythicHarnessSessionEvent }
  | { type: "state.updated"; notification: MythicHarnessStateUpdatedNotification }
  | { type: "permission.request"; request: MythicHarnessPermissionRequestParams }
  | { type: "userInput.request"; request: MythicHarnessUserInputRequestParams }
  | {
      type: "userInput.response";
      requestId: string;
      response: MythicHarnessUserInputResponse;
    }
  | { type: "providerRuntimeHeaders.request"; request: MythicHarnessProviderRuntimeHeadersRequestParams }
  | { type: "snapshot"; snapshot: MythicHarnessSessionStateSnapshot };

export interface MythicHarnessSessionInitializeResult {
  available: boolean;
  workspaceKey: string;
  protocolName?: string;
  protocolVersion?: number;
  transportKind?: "stdio" | "websocket";
  reason?: string;
  reasonCode?: "provider_not_ready";
}

export interface MythicHarnessSessionWorkspaceRuntimeIdentity {
  generation: number;
  identity: string;
  processId?: number;
  workspaceKey: string;
}

export interface IMythicHarnessSessionService {
  initializeWorkspace(params: MythicHarnessSessionWorkspaceTarget): Promise<MythicHarnessSessionInitializeResult>;
  getWorkspaceRuntimeIdentity(
    params: MythicHarnessSessionWorkspaceTarget,
  ): Promise<MythicHarnessSessionWorkspaceRuntimeIdentity>;
  readWorkspacePresentation(
    params: MythicHarnessSessionReadWorkspacePresentationParams,
  ): Promise<MythicHarnessWorkspacePresentation>;
  createSession(params: MythicHarnessSessionCreateParams): Promise<MythicHarnessSessionStateSnapshot>;
  resumeSession(params: MythicHarnessSessionResumeParams): Promise<MythicHarnessSessionStateSnapshot>;
  listSessions(params: MythicHarnessSessionListParams): Promise<MythicHarnessSessionInfo[]>;
  readSession(params: MythicHarnessSessionReadParams): Promise<MythicHarnessSessionStateSnapshot>;
  readSessionMessages(params: MythicHarnessSessionMessagesParams): Promise<MythicHarnessMessageWithParts[]>;
  readSessionEvents(params: MythicHarnessSessionEventsParams): Promise<MythicHarnessSessionEvent[]>;
  promoteDeferredDraftSession(params: MythicHarnessTaskTarget): Promise<void>;
  closeSession(params: MythicHarnessTaskTarget): Promise<void>;
  closeDeferredDraftSession(params: MythicHarnessTaskTarget): Promise<boolean>;
  setModel(params: MythicHarnessSessionSetModelParams): Promise<MythicHarnessSessionStateSnapshot>;
  setThoughtLevel(params: MythicHarnessSessionSetThoughtLevelParams): Promise<MythicHarnessSessionStateSnapshot>;
  setMode(params: MythicHarnessSessionSetModeParams): Promise<MythicHarnessSessionStateSnapshot>;
  respondProviderRuntimeHeaders(
    params: MythicHarnessSessionRespondProviderRuntimeHeadersParams,
  ): Promise<void>;
  // M5 删波次 2：onDynamicSessionEvent（旧 session/subscribe 词表的 renderer 订阅面）
  // 已删除——v4 UI 走 agentService 的 conversation/sessions-index 帧通道，
  // 该方法在 renderer 侧已无任何调用者（grep packages/ui packages/desktop 为零）。
}

export const IMythicHarnessSessionService = createServiceDescriptor<IMythicHarnessSessionService>(
  ServiceChannels.MythicHarnessSession,
);
