import type { DraftPluginUiOpenRequest } from "@/plugin-ui/contract.js";
/* oxlint-disable eslint(max-lines) -- MythicHarness Agent store 类型和默认状态集中导出，避免切片间重复定义共享结构。 */
/**
 * MythicHarness Session Store 类型定义、接口、常量与默认值工厂
 *
 * 从 mythicHarnessSessionStore.ts 拆分出来，供 store 本体和 selectors / navigation 等子模块共享。
 */
import {
  buildNativeSupplierKey,
  MYTHIC_HARNESS_AGENT_PROVIDER,
  type MythicHarnessApiRetryStatus,
  type ModelSelectionGhostReason,
  type ModelSelectionResolution,
  type MythicHarnessWorkspaceInitStatus,
  type MythicHarnessTaskRuntimeStatus,
  type MythicHarnessProvider,
  type MythicHarnessTaskMeta,
  type MythicHarnessContextCacheUsage,
  type MythicHarnessConfigOption,
  type MythicHarnessSlashCommand,
  type MythicHarnessPermissionRequest,
  type MythicHarnessElicitationRequest,
  type MythicHarnessBackgroundTaskControlItem,
  type MythicHarnessSessionActiveTurnKind,
  type MythicHarnessContextUsageBreakdownItem,
  type InputId,
  type SessionCreateSource,
  type ManagedWorktreeCreation,
} from "@mythic-harness/shared";
import type { SessionConfigState, SubmissionMode } from "@mythic-harness/shared/mythic-harness-protocol-v4";
import type { MythicHarnessUiError } from "@/lib/mythicHarnessUiError.js";
import type {
  AutomationsNavigationTab,
  TaskNavigationHistory,
  WorkspaceNavEntry,
} from "@/lib/taskNavigationHistory.js";
import type { MentionCategory, MentionItemData } from "@/mentions/mentionTypes.js";

// ────────────────────────────────────────────
// Interfaces
// ────────────────────────────────────────────

export interface WorkspaceInitState {
  status: MythicHarnessWorkspaceInitStatus;
  error: string | null;
  attempts: number;
}

export interface TaskRuntimeState {
  status: MythicHarnessTaskRuntimeStatus;
  error: string | null;
  /** 该 task 当前运行态绑定的 MythicHarness Agent 进程 provider，用于 workspace 级进程重建 busy lock。 */
  provider?: MythicHarnessProvider;
  /** 当前模型上下文窗口容量；模型状态事件只更新这里，不覆盖真实 usage.used。 */
  contextWindow: number | null;
  usage: TaskUsageState | null;
  apiRetry: MythicHarnessApiRetryStatus | null;
  /** Agent 明确上报的后台任务控制项；host 运行期状态，不落盘持久化。 */
  backgroundTaskControls: MythicHarnessBackgroundTaskControlItem[];
  /** 当前 session active turn 的类型；用于区分普通生成和 compact 维护态。 */
  activeTurnKind?: MythicHarnessSessionActiveTurnKind;
  activeInputId?: InputId;
  activeInputOwnerClientId?: string;
}

export interface DraftRuntimeState {
  status: MythicHarnessTaskRuntimeStatus;
  error: string | null;
}

export interface TaskUsageState {
  /** 当前上下文窗口已使用的 token 数 */
  used: number;
  /** 当前上下文窗口总 token 容量 */
  size: number;
  /** Agent 上报的累计费用 */
  cost?: { amount: number; currency: string } | null;
  /** Agent/app 协议返回的当前主轮缓存命中信息。 */
  cache?: MythicHarnessContextCacheUsage;
  /** Agent 按来源估算的上下文字符量，只用于 context usage 弹窗比例展示。 */
  breakdown?: MythicHarnessContextUsageBreakdownItem[];
}

export interface ElicitationAnswerDraft {
  selectedValues: string[];
  customAnswer: string;
}

export interface ElicitationFormDraft {
  questionIndex: number;
  drafts: Record<string, ElicitationAnswerDraft>;
}

/**
 * store 收尾：TaskUiState 收敛为「远端广播仍需回放的人工介入面」——
 * 权限/问答弹窗 pending 队列、renderer-local 问答草稿 + 错误横幅。plan/goal/token debug 等旧 ChatView
 * 展示态的写入方已随旧协议链路删除，读侧由 v4 conversation 投影承接。
 */
export interface TaskUiState {
  permissionRequest: MythicHarnessPermissionRequest | null;
  pendingPermissionRequests: MythicHarnessPermissionRequest[];
  elicitationRequest: MythicHarnessElicitationRequest | null;
  pendingElicitationRequests: MythicHarnessElicitationRequest[];
  elicitationFormDraftsByRequestId: Record<string, ElicitationFormDraft>;
  error: MythicHarnessUiError | null;
}

export type ModelSwitchStage =
  | "idle"
  | "settingModel"
  | "fallbackConfigOption"
  | "applyingCustomProvider"
  | "restartingRuntime"
  | "syncingSession"
  | "persistingWorkspace";

export type ConfigOptionsStatus = "idle" | "loading" | "ready" | "error";

export interface ComposerMentionPrefill {
  id: string;
  category: MentionCategory;
  label: string;
  value: string;
  markdown: string;
  description?: string;
  data?: MentionItemData;
}

export interface ComposerTextInsertRequest {
  requestId: number;
  text: string;
  mention?: ComposerMentionPrefill;
  mode?: "replace" | "prepend-if-missing";
}

export type ComposerInitialConfig = Pick<
  Partial<SessionConfigState>,
  "planEnabled" | "modelSelection"
> & { mode?: SubmissionMode };
export interface ComposerInitialization {
  taskId: string;
  config: ComposerInitialConfig;
}

export interface WorkspaceMythicHarnessUIState {
  /** 首次分享导入的导航参数；接收、换任务或新建后结束，不持久化。 */
  composerInitialization?: ComposerInitialization;
  /** 当前 workspace 激活中的 task */
  activeTaskId: string | null;
  /**
   * MythicHarness Agent 的 workspace 初始化状态。
   *
   * 单 MythicHarness Agent 迁移后继续按 provider 分桶会保留多份已经不会再被真实运行时更新的旧状态，
   * UI 在 task / draft / remote identity 切换时容易读到历史 provider 的 ready/failed。这里把状态收敛成
   * workspace 单一事实源，provider 参数只作为旧调用兼容输入。
   */
  workspaceInit: WorkspaceInitState;
  /** 草稿态尚未创建 taskId 前的短期运行状态；已有 task 的状态从 taskRuntimeByTaskId 派生。 */
  draftRuntime: DraftRuntimeState;
  /** 未提交草稿的项目选择；已提交归属只在 Host。 */
  draftProjectId?: string | null;
  /** 未提交任务的分组意图；无文字时仅保留在当前 Renderer 内存。 */
  draftTaskGroupId?: string | null;
  /**
   * 草稿开启了"在新 worktree 中运行"（docs/git/worktree.md §3.2）；ref 为 null 表示当前 HEAD。
   * 每次 startDraft 重置为关闭，不记住上次的选择。
   */
  draftWorktree?: { ref: string | null } | null;
  /** 当前 workspace 主区展示的 worktree 创建记录；记录本身只在 Host（§6.2）。 */
  draftWorktreeCreationId?: string | null;
  /**
   * worktree 创建成功后、会话首个快照到达前的交接（§3.3）：Host 已删除创建记录，这里保留最后一份
   * 用于在会话上方继续显示创建视图。会话时间线出现内容或订阅出错时由 SessionPane 清除。
   */
  worktreeHandoff?: { sessionId: string; creation: ManagedWorktreeCreation } | null;
  /**
   * 草稿运行时能力失效版本；插件、Skill 等能力变化时递增。
   * V4 pane 独占预热会话，配置界面只发布失效版本。
   */
  draftRuntimeInvalidationVersion: number;
  pluginUiOpenVersion: number;
  pluginUiOpenRequest:
    | (DraftPluginUiOpenRequest & { requestId: number; invalidationVersion: number })
    | null;
  composerTextInsertVersion: number;
  composerTextInsertRequest: ComposerTextInsertRequest | null;
  /** 草稿态错误需要跨页面保留，避免切走再回来后提示被本地 state 一起卸载 */
  draftError: MythicHarnessUiError | null;
  /** 模型切换中的并发保护 requestId；只允许最新请求落库 */
  modelSwitchRequestId: string | null;
  /** 模型切换是否进行中（用于禁发和工具栏 loading） */
  modelSwitchPending: boolean;
  /** 模型切换阶段（用于细分 loading 文案） */
  modelSwitchStage: ModelSwitchStage;
  /** 每个 task 各自的运行时状态，供任务列表和状态栏读取真实 task 状态 */
  taskRuntimeByTaskId: Record<string, TaskRuntimeState>;
  /** 每个 task 自己的临时 UI 态，避免切换任务后丢失计划面板和权限弹窗 */
  taskUiByTaskId: Record<string, TaskUiState>;
  taskConfigOptionsByTaskId: Record<string, MythicHarnessConfigOption[]>;
  taskConfigOptionsStatusByTaskId: Record<string, ConfigOptionsStatus>;
  /** task 未读状态的兼容缓存；真实未读状态以 task meta.unreadAt 为准 */
  taskUnreadByTaskId: Record<string, boolean>;
  /** 任务列表的乐观元数据，解决新 task 落盘前左侧列表显示慢半拍的问题 */
  optimisticTaskListByTaskId: Record<string, MythicHarnessTaskMeta>;
  draftCreateSource: SessionCreateSource;
  /** 当前 workspace 选中的 MythicHarness Agent provider */
  selectedProvider: MythicHarnessProvider;
  /** 当前模型供应商选中键（native/custom/ghost） */
  selectedSupplierKey: string;
  /** 当前供应商是否为 ghost 态 */
  isGhostSupplier: boolean;
  /** 当前 ghost 态来源 */
  supplierMismatchReason: ModelSelectionGhostReason | null;
  /** MythicHarness Agent configOptions（模型、模式、思考级别等） */
  configOptions: MythicHarnessConfigOption[] | null;
  /** configOptions 加载状态 */
  configOptionsStatus: ConfigOptionsStatus;
  /** 可用的 slash commands */
  slashCommands: MythicHarnessSlashCommand[];
  /** 任务列表版本号，每次创建/删除任务时自增，驱动 TaskList 刷新 */
  taskListVersion: number;
  /** 缓存已拉取的任务列表，避免组件 remount 时闪烁 */
  taskListCache: MythicHarnessTaskMeta[] | null;
  /** 新建草稿时递增，驱动输入框在切到草稿态后主动聚焦 */
  draftFocusVersion: number;
}

export interface MythicHarnessSessionStoreState {
  /** 按 workspace 维护聊天相关 UI 状态 */
  workspaces: Record<string, WorkspaceMythicHarnessUIState>;
  getWorkspaceState: (workspacePath: string, _unused?: string) => WorkspaceMythicHarnessUIState;

  setActiveTaskId: (
    workspacePath: string,
    id: string | null,
    _unused?: string,
    composerConfig?: ComposerInitialConfig,
  ) => void;
  consumeComposerInitialization: (
    workspacePath: string,
    initialization: ComposerInitialization,
    _unused?: string,
  ) => void;
  invalidateDraftRuntime: (workspacePath: string, _unused?: string) => void;
  requestPluginUiOpen: (request: DraftPluginUiOpenRequest) => void;
  clearPluginUiOpenRequest: (
    workspacePath: string,
    requestId: number,
    _unused?: string,
  ) => void;
  requestComposerTextInsert: (
    workspacePath: string,
    text: string,
    _unused?: string,
    mention?: ComposerMentionPrefill,
    mode?: "replace" | "prepend-if-missing",
  ) => number;
  clearComposerTextInsertRequest: (
    workspacePath: string,
    requestId: number,
    _unused?: string,
  ) => void;
  setDraftTaskGroup: (
    workspacePath: string,
    taskGroupId: string | null | undefined,
    _unused?: string,
  ) => void;
  clearDraftTaskGroup: (workspacePath: string, _unused?: string) => void;
  setDraftWorktree: (
    workspacePath: string,
    worktree: { ref: string | null } | null,
    _unused?: string,
  ) => void;
  /** 记录 worktree 创建成功后的交接（§3.3）。 */
  beginWorktreeHandoff: (
    workspacePath: string,
    handoff: { sessionId: string; creation: ManagedWorktreeCreation },
    _unused?: string,
  ) => void;
  /** 会话时间线已出现内容（或订阅出错）时结束交接；只清除属于该会话的交接。 */
  finishWorktreeHandoff: (
    workspacePath: string,
    sessionId: string,
    _unused?: string,
  ) => void;
  /** 主区切到某条 worktree 创建记录（进入草稿态后再设置，草稿开关同时关闭）。 */
  viewWorktreeCreation: (
    workspacePath: string,
    creationId: string | null,
    _unused?: string,
  ) => void;
  startDraft: (
    workspacePath: string,
    provider?: MythicHarnessProvider,
    _unused?: string,
    options?: {
      projectId?: string | null;
      taskGroupId?: string | null;
      createSource?: SessionCreateSource;
    },
  ) => void;
  bindRuntimeProvider: (
    workspacePath: string,
    provider: MythicHarnessProvider,
    _unused?: string,
  ) => void;
  setModelSelectionResolution: (
    workspacePath: string,
    resolution: Pick<
      ModelSelectionResolution,
      "selectedSupplierKey" | "isGhostSupplier" | "supplierMismatchReason"
    >,
    _unused?: string,
  ) => void;
  setWorkspaceInitState: (
    workspacePath: string,
    status: MythicHarnessWorkspaceInitStatus,
    error?: string | null,
    _unused?: string,
  ) => void;
  setWorkspaceInitAttempts: (
    workspacePath: string,
    attempts: number,
    _unused?: string,
  ) => void;
  setTaskState: (
    workspacePath: string,
    status: MythicHarnessTaskRuntimeStatus,
    error?: string | null,
    _unused?: string,
  ) => void;
  setTaskRuntimeState: (
    workspacePath: string,
    taskId: string,
    status: MythicHarnessTaskRuntimeStatus,
    error?: string | null,
    _unused?: string,
    provider?: MythicHarnessProvider,
  ) => void;
  setTaskUsage: (
    workspacePath: string,
    taskId: string,
    usage: TaskUsageState | null,
    _unused?: string,
  ) => void;
  setTaskContextWindow: (
    workspacePath: string,
    taskId: string,
    contextWindow: number | null,
    _unused?: string,
  ) => void;
  setTaskApiRetryStatus: (
    workspacePath: string,
    taskId: string,
    apiRetry: MythicHarnessApiRetryStatus | null,
    _unused?: string,
  ) => void;
  setTaskPermissionRequest: (
    workspacePath: string,
    taskId: string,
    request: MythicHarnessPermissionRequest | null,
    _unused?: string,
  ) => void;
  removeTaskPermissionRequest: (
    workspacePath: string,
    taskId: string,
    requestId: string,
    _unused?: string,
  ) => void;
  setTaskElicitationRequest: (
    workspacePath: string,
    taskId: string,
    request: MythicHarnessElicitationRequest | null,
    _unused?: string,
  ) => void;
  removeTaskElicitationRequest: (
    workspacePath: string,
    taskId: string,
    requestId: string,
    _unused?: string,
  ) => void;
  setTaskElicitationFormDraft: (
    workspacePath: string,
    taskId: string,
    requestId: string,
    draft: ElicitationFormDraft,
    _unused?: string,
  ) => void;
  removeTaskElicitationFormDraft: (
    workspacePath: string,
    taskId: string,
    requestId: string,
    _unused?: string,
  ) => void;
  setTaskError: (
    workspacePath: string,
    taskId: string,
    error: MythicHarnessUiError | null,
    _unused?: string,
  ) => void;
  setDraftError: (
    workspacePath: string,
    error: MythicHarnessUiError | null,
    _unused?: string,
  ) => void;
  startModelSwitch: (
    workspacePath: string,
    requestId: string,
    stage?: ModelSwitchStage,
    _unused?: string,
    options?: { pending?: boolean },
  ) => void;
  updateModelSwitchStage: (
    workspacePath: string,
    requestId: string,
    stage: ModelSwitchStage,
    _unused?: string,
  ) => void;
  finishModelSwitch: (workspacePath: string, requestId: string, _unused?: string) => void;
  setTaskConfigOptions: (
    workspacePath: string,
    taskId: string,
    options: MythicHarnessConfigOption[],
    _unused?: string,
    status?: ConfigOptionsStatus,
  ) => void;
  initializeBackgroundTaskRuntime: (
    workspacePath: string,
    params: {
      task: MythicHarnessTaskMeta;
      provider: MythicHarnessProvider;
      activeInputId: InputId;
    },
  ) => void;
  upsertOptimisticTaskListItem: (
    workspacePath: string,
    task: MythicHarnessTaskMeta,
    _unused?: string,
  ) => void;
  removeOptimisticTaskListItem: (
    workspacePath: string,
    taskId: string,
    _unused?: string,
  ) => void;
  /** 删除任务后同步回收选中态和乐观态，避免右侧继续展示已删除任务 */
  removeTaskState: (workspacePath: string, taskId: string, _unused?: string) => void;

  setConfigOptions: (
    workspacePath: string,
    options: MythicHarnessConfigOption[],
    _unused?: string,
  ) => void;
  setConfigOptionsStatus: (
    workspacePath: string,
    status: "idle" | "loading" | "ready" | "error",
    _unused?: string,
  ) => void;
  setSlashCommands: (
    workspacePath: string,
    commands: MythicHarnessSlashCommand[],
    _unused?: string,
  ) => void;
  setCurrentModeId: (
    workspacePath: string,
    modeId: string | null,
    _unused?: string,
  ) => void;
  /** 任务列表变更时调用（创建/删除任务），驱动 mythicHarnessTaskMetaMerge 重新拉取列表 */
  bumpTaskListVersion: (workspacePath: string, _unused?: string) => void;
  /** 更新已拉取的任务列表缓存 */
  setTaskListCache: (
    workspacePath: string,
    tasks: MythicHarnessTaskMeta[],
    _unused?: string,
  ) => void;
  /** 更新 task 的未读提示，控制左侧蓝点显示 */
  setTaskUnreadIndicator: (
    workspacePath: string,
    taskId: string,
    hasUnread: boolean,
    _unused?: string,
  ) => void;

  /** workspace 导航历史（全局、跨 workspace，包含 task 与 Automations） */
  taskNavHistory: TaskNavigationHistory;
  /** 记录 Automations 主视图或详情导航。 */
  taskNavPushAutomations: (
    workspacePath: string,
    _unused?: string,
    automationId?: string,
    automationTab?: AutomationsNavigationTab,
  ) => void;
  /** 记录插件市场主视图导航。 */
  taskNavPushPluginStore: (workspacePath: string, _unused?: string) => void;
  /** 后退，返回目标 entry；到头了返回 null */
  taskNavGoBack: () => WorkspaceNavEntry | null;
  /** 前进，返回目标 entry；到头了返回 null */
  taskNavGoForward: () => WorkspaceNavEntry | null;
  /** task 被删除时清理导航历史中的对应 task 条目 */
  removeTaskFromNavHistory: (taskId: string) => void;
}

// ────────────────────────────────────────────
// Constants
// ────────────────────────────────────────────

export const DEFAULT_WORKSPACE_INIT_STATE: WorkspaceInitState = {
  status: "idle",
  error: null,
  attempts: 0,
};

export const FALLBACK_PROVIDER: MythicHarnessProvider = MYTHIC_HARNESS_AGENT_PROVIDER;

export const DEFAULT_TASK_UI_STATE: TaskUiState = {
  permissionRequest: null,
  pendingPermissionRequests: [],
  elicitationRequest: null,
  pendingElicitationRequests: [],
  elicitationFormDraftsByRequestId: {},
  error: null,
};

export const DEFAULT_TASK_RUNTIME_STATE: TaskRuntimeState = {
  status: "notReady",
  error: null,
  provider: undefined,
  contextWindow: null,
  usage: null,
  apiRetry: null,
  backgroundTaskControls: [],
  activeTurnKind: undefined,
  activeInputId: undefined,
  activeInputOwnerClientId: undefined,
};

// ────────────────────────────────────────────
// Factory functions
// ────────────────────────────────────────────

export function createDefaultWorkspaceState(
  selectedProvider: MythicHarnessProvider,
): WorkspaceMythicHarnessUIState {
  return {
    activeTaskId: null,
    workspaceInit: { ...DEFAULT_WORKSPACE_INIT_STATE },
    draftRuntime: { status: "idle", error: null },
    draftRuntimeInvalidationVersion: 0,
    pluginUiOpenVersion: 0,
    pluginUiOpenRequest: null,
    composerTextInsertVersion: 0,
    composerTextInsertRequest: null,
    draftError: null,
    modelSwitchRequestId: null,
    modelSwitchPending: false,
    modelSwitchStage: "idle",
    taskRuntimeByTaskId: {},
    taskUiByTaskId: {},
    taskConfigOptionsByTaskId: {},
    taskConfigOptionsStatusByTaskId: {},
    taskUnreadByTaskId: {},
    optimisticTaskListByTaskId: {},
    draftCreateSource: "session",
    selectedProvider,
    selectedSupplierKey: buildNativeSupplierKey(selectedProvider),
    isGhostSupplier: false,
    supplierMismatchReason: null,
    configOptions: null,
    configOptionsStatus: "idle",
    slashCommands: [],
    taskListVersion: 0,
    taskListCache: null,
    draftFocusVersion: 0,
  };
}

const DEFAULT_WORKSPACE_STATE = createDefaultWorkspaceState(FALLBACK_PROVIDER);

export function getDefaultWorkspaceState(): WorkspaceMythicHarnessUIState {
  // 单 MythicHarness Agent 迁移后默认 provider 必须收敛到 glm。
  // 这里返回稳定引用，避免未写入 workspace bucket 的连续 selector 读取产生不同快照。
  return DEFAULT_WORKSPACE_STATE;
}
