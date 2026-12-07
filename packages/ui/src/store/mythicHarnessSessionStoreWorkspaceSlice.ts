import type { DraftPluginUiOpenRequest } from "@/plugin-ui/contract.js";
import type { ManagedWorktreeCreation, SessionCreateSource } from "@mythic-harness/shared";
/* eslint-disable max-lines -- workspace 级状态动作集中在同一 slice，先保持收口便于维护。 */
import {
  buildNativeSupplierKey,
  normalizeAgentProviderToMythicHarnessAgent,
  type MythicHarnessConfigOption,
  type ModelSelectionResolution,
  type MythicHarnessProvider,
  type MythicHarnessSlashCommand,
  type MythicHarnessTaskMeta,
  type MythicHarnessTaskRuntimeStatus,
  type MythicHarnessWorkspaceInitStatus,
} from "@mythic-harness/shared";
import { persistLastSelectedAgentProvider } from "@/lib/mythicHarnessProviderPreference.js";
import { areConfigOptionsEquivalent } from "@/lib/configOptionsEquality.js";
import type { MythicHarnessUiError } from "@/lib/mythicHarnessUiError.js";
import { pushNavEntry } from "@/lib/taskNavigationHistory.js";
import { notifyTaskNavigationCommitted } from "@/store/mythicHarnessSessionStoreNavigation.js";
import { resolveTaskRestorePreloadConfigOptions } from "@/lib/taskModelRecovery.js";
import type {
  MythicHarnessSessionStoreState,
  ComposerInitialConfig,
  ComposerInitialization,
  ConfigOptionsStatus,
  ComposerMentionPrefill,
  ModelSwitchStage,
  WorkspaceMythicHarnessUIState,
} from "@/store/mythicHarnessSessionStoreTypes.js";
import {
  getTaskMeta,
  getWorkspaceState,
  getWorkspaceInitState,
  updateWorkspaceState,
} from "@/store/mythicHarnessSessionStoreSelectors.js";

type SetFn = (
  partial:
    | MythicHarnessSessionStoreState
    | Partial<MythicHarnessSessionStoreState>
    | ((state: MythicHarnessSessionStoreState) => MythicHarnessSessionStoreState | Partial<MythicHarnessSessionStoreState>),
) => void;

function normalizeThoughtLevelConfigOption(option: MythicHarnessConfigOption): MythicHarnessConfigOption {
  if (
    option.type !== "select" ||
    (option.id !== "thought_level" && option.category !== "thought_level")
  ) {
    return option;
  }
  const currentValue = typeof option.currentValue === "string" ? option.currentValue : "";
  if (option.options?.some((entry) => entry.value === currentValue)) {
    return option;
  }
  const fallbackValue = option.options?.[0]?.value;
  if (!fallbackValue) {
    return option;
  }
  // 模型切换竞态里 thought_level 可能短暂为空；store 统一归一，避免工具栏 Select 进入空选中态。
  return { ...option, currentValue: fallbackValue };
}

function normalizeConfigOptions(options: MythicHarnessConfigOption[]): MythicHarnessConfigOption[] {
  return options.map(normalizeThoughtLevelConfigOption);
}

function cloneConfigOptions(options: readonly MythicHarnessConfigOption[]): MythicHarnessConfigOption[] {
  return options.map((option) => ({
    ...option,
    options: option.options?.map((entry) => ({ ...entry })),
  }));
}

function isModeConfigOption(option: MythicHarnessConfigOption): boolean {
  return option.category === "mode" && option.type === "select";
}

function createFallbackModeOption(params: {
  currentModeId: string;
  options?: NonNullable<MythicHarnessConfigOption["options"]>;
}): MythicHarnessConfigOption {
  const options = params.options?.length
    ? params.options
    : [{ value: params.currentModeId, name: params.currentModeId }];
  return {
    id: "mode",
    name: "Mode",
    category: "mode",
    type: "select",
    currentValue: params.currentModeId,
    options,
  };
}

function replaceModeConfigOption(
  currentOptions: MythicHarnessConfigOption[] | null,
  nextModeOption: MythicHarnessConfigOption | null,
): MythicHarnessConfigOption[] | null {
  const options = currentOptions ?? [];
  const modeIndex = options.findIndex(isModeConfigOption);
  if (modeIndex === -1) {
    if (!nextModeOption) {
      return currentOptions;
    }
    return normalizeConfigOptions([...options, nextModeOption]);
  }

  if (!nextModeOption) {
    return normalizeConfigOptions([
      ...options.slice(0, modeIndex),
      ...options.slice(modeIndex + 1),
    ]);
  }

  return normalizeConfigOptions([
    ...options.slice(0, modeIndex),
    nextModeOption,
    ...options.slice(modeIndex + 1),
  ]);
}

function updateCurrentModeConfigOption(
  currentOptions: MythicHarnessConfigOption[] | null,
  modeId: string | null,
): MythicHarnessConfigOption[] | null {
  const options = currentOptions ?? [];
  const existingModeOption = options.find(isModeConfigOption);
  if (!modeId) {
    if (!existingModeOption) {
      return currentOptions;
    }
    if ((existingModeOption.options?.length ?? 0) === 0) {
      return replaceModeConfigOption(currentOptions, null);
    }
    return replaceModeConfigOption(currentOptions, {
      ...existingModeOption,
      currentValue: "",
    });
  }

  if (!existingModeOption) {
    return replaceModeConfigOption(
      currentOptions,
      createFallbackModeOption({ currentModeId: modeId }),
    );
  }

  return replaceModeConfigOption(currentOptions, {
    ...existingModeOption,
    currentValue: modeId,
  });
}

function updateActiveTaskConfigOptions(
  current: WorkspaceMythicHarnessUIState,
  updater: (options: MythicHarnessConfigOption[] | null) => MythicHarnessConfigOption[] | null,
): Pick<WorkspaceMythicHarnessUIState, "taskConfigOptionsByTaskId"> | null {
  const activeTaskId = current.activeTaskId;
  if (!activeTaskId) {
    return null;
  }

  const currentTaskOptions = current.taskConfigOptionsByTaskId[activeTaskId];
  if (!currentTaskOptions) {
    return null;
  }

  const nextTaskOptions = updater(currentTaskOptions);
  if (nextTaskOptions === currentTaskOptions || !nextTaskOptions) {
    return null;
  }

  return {
    taskConfigOptionsByTaskId: {
      ...current.taskConfigOptionsByTaskId,
      [activeTaskId]: nextTaskOptions,
    },
  };
}

function resolveActiveTaskConfigOptionsOnSwitch(
  current: WorkspaceMythicHarnessUIState,
  taskId: string,
): { configOptions: MythicHarnessConfigOption[]; status: ConfigOptionsStatus } | null {
  const cachedTaskConfigOptions = current.taskConfigOptionsByTaskId[taskId];
  if (cachedTaskConfigOptions) {
    return {
      configOptions: cachedTaskConfigOptions,
      status: current.taskConfigOptionsStatusByTaskId[taskId] ?? "ready",
    };
  }

  const taskMeta = getTaskMeta(current, taskId);
  // 切到历史 task 时，工具栏模型和 context 用量来自不同状态桶。
  // 没有 task 级 settings 缓存时先用 task meta 预热模型，并进入 loading 等待运行态 settings 回填，
  // 避免继续展示上一条任务的模型（例如 glm-0531[1m]）配上当前任务的 contextWindow。
  const preloadedOptions = normalizeConfigOptions(
    resolveTaskRestorePreloadConfigOptions({
      taskMeta: {
        provider: taskMeta?.provider ?? current.selectedProvider,
        model: taskMeta?.model,
        mode: taskMeta?.mode,
        thoughtLevel: taskMeta?.thoughtLevel,
      },
    }),
  );
  if (preloadedOptions.length === 0) {
    return null;
  }

  return {
    configOptions: preloadedOptions,
    status: "loading",
  };
}

export function createWorkspaceSlice(set: SetFn) {
  return {
    setActiveTaskId: (
      workspacePath: string,
      id: string | null,
      _unused?: string,
      composerConfig?: ComposerInitialConfig,
    ) => {
      set((state) => {
        const workspaceUpdate = updateWorkspaceState(
          state,
          workspacePath,
          (current) => {
            const { [id ?? ""]: _ignoredUnreadTask, ...restTaskUnreadByTaskId } =
              current.taskUnreadByTaskId;
            const optimisticTask = id ? current.optimisticTaskListByTaskId[id] : undefined;
            const nextOptimisticTaskListByTaskId =
              id && typeof optimisticTask?.unreadAt === "number"
                ? {
                    ...current.optimisticTaskListByTaskId,
                    [id]: {
                      ...optimisticTask,
                      // 右键标记未读会把 unreadAt 同时写进 optimistic task；
                      // 之前重复打开当前 task 只清旧 unread map，列表合并又从 optimistic task
                      // 把蓝点写回来。打开 task 时必须在同一个 workspace 事务里清掉这份投影。
                      unreadAt: undefined,
                    },
                  }
                : current.optimisticTaskListByTaskId;
            const activeTaskId = id;
            const activeTaskConfig = activeTaskId
              ? resolveActiveTaskConfigOptionsOnSwitch(current, activeTaskId)
              : null;
            const nextState = {
              ...current,
              taskUnreadByTaskId: restTaskUnreadByTaskId,
              optimisticTaskListByTaskId: nextOptimisticTaskListByTaskId,
              activeTaskId: id,
              // 导航和首发提升共用此入口；配置版本不变也必须取消原草稿的待打开请求。
              pluginUiOpenRequest: id ? null : current.pluginUiOpenRequest,
              composerInitialization:
                id && composerConfig
                  ? { taskId: id, config: composerConfig }
                  : current.activeTaskId === id
                    ? current.composerInitialization
                    : undefined,
            };
            return activeTaskId && activeTaskConfig
              ? {
                  ...nextState,
                  taskConfigOptionsByTaskId: {
                    ...current.taskConfigOptionsByTaskId,
                    [activeTaskId]: activeTaskConfig.configOptions,
                  },
                  taskConfigOptionsStatusByTaskId: {
                    ...current.taskConfigOptionsStatusByTaskId,
                    [activeTaskId]: activeTaskConfig.status,
                  },
                }
              : nextState;
          },
          undefined,
        );

        const navUpdate = id
          ? {
              taskNavHistory: pushNavEntry(
                state.taskNavHistory,
                workspacePath,
                id,
                undefined,
              ),
            }
          : {};

        return { ...workspaceUpdate, ...navUpdate };
      });
      if (id) notifyTaskNavigationCommitted({ workspacePath, taskId: id });
    },

    invalidateDraftRuntime: (workspacePath: string, _unused?: string) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            // 预热会话只存在于 V4 pane 内；递增版本让 owner 回收并重建能力快照。
            draftRuntimeInvalidationVersion: current.draftRuntimeInvalidationVersion + 1,
            pluginUiOpenRequest: null,
          }),
          undefined,
        ),
      );
    },

    requestPluginUiOpen: (request: DraftPluginUiOpenRequest) => {
      set((state) =>
        updateWorkspaceState(
          state,
          request.workspacePath,
          (current) => ({
            ...current,
            pluginUiOpenVersion: current.pluginUiOpenVersion + 1,
            pluginUiOpenRequest: {
              ...request,
              requestId: current.pluginUiOpenVersion + 1,
              invalidationVersion: current.draftRuntimeInvalidationVersion,
            },
          }),
          undefined,
        ),
      );
    },
    clearPluginUiOpenRequest: (
      workspacePath: string,
      requestId: number,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) =>
            current.pluginUiOpenRequest?.requestId === requestId
              ? { ...current, pluginUiOpenRequest: null }
              : current,
          undefined,
        ),
      );
    },
    requestComposerTextInsert: (
      workspacePath: string,
      text: string,
      _unused?: string,
      mention?: ComposerMentionPrefill,
      mode?: "replace" | "prepend-if-missing",
    ) => {
      let nextRequestId = 0;
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => {
            const requestId = current.composerTextInsertVersion + 1;
            nextRequestId = requestId;
            return {
              ...current,
              composerTextInsertVersion: requestId,
              composerTextInsertRequest: {
                requestId,
                text,
                ...(mention ? { mention } : {}),
                ...(mode ? { mode } : {}),
              },
            };
          },
          undefined,
        ),
      );
      return nextRequestId;
    },

    clearComposerTextInsertRequest: (
      workspacePath: string,
      requestId: number,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) =>
            current.composerTextInsertRequest?.requestId === requestId
              ? { ...current, composerTextInsertRequest: null }
              : current,
          undefined,
        ),
      );
    },

    consumeComposerInitialization: (
      workspacePath: string,
      initialization: ComposerInitialization,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) =>
            current.composerInitialization === initialization
              ? { ...current, composerInitialization: undefined }
              : current,
          undefined,
        ),
      );
    },

    setDraftWorktree: (
      workspacePath: string,
      worktree: { ref: string | null } | null,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({ ...current, draftWorktree: worktree }),
          undefined,
        ),
      );
    },

    beginWorktreeHandoff: (
      workspacePath: string,
      handoff: { sessionId: string; creation: ManagedWorktreeCreation },
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({ ...current, worktreeHandoff: handoff }),
          undefined,
        ),
      );
    },

    finishWorktreeHandoff: (
      workspacePath: string,
      sessionId: string,
      _unused?: string,
    ) => {
      // 没有属于该会话的交接时返回原 state，避免 SessionPane 的 effect 引起无效渲染。
      set((state) =>
        state.getWorkspaceState(workspacePath, undefined).worktreeHandoff?.sessionId !==
        sessionId
          ? state
          : updateWorkspaceState(
              state,
              workspacePath,
              (current) => ({ ...current, worktreeHandoff: null }),
              undefined,
            ),
      );
    },

    viewWorktreeCreation: (
      workspacePath: string,
      creationId: string | null,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            ...(creationId ? { activeTaskId: null, draftWorktree: null } : {}),
            draftWorktreeCreationId: creationId,
          }),
          undefined,
        ),
      );
    },

    setDraftTaskGroup: (
      workspacePath: string,
      taskGroupId: string | null | undefined,
      _unused?: string,
    ) => {
      // 只改组织意图；不能走 startDraft，否则会重置预热、worktree、焦点和未提交状态。
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) =>
            current.draftTaskGroupId === taskGroupId
              ? current
              : { ...current, draftTaskGroupId: taskGroupId },
          undefined,
        ),
      );
    },

    clearDraftTaskGroup: (workspacePath: string, _unused?: string) => {
      // 关闭分组行只撤销组织意图；调用 startDraft 会重置预热、配置和焦点。
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) =>
            current.draftTaskGroupId === undefined
              ? current
              : { ...current, draftTaskGroupId: undefined },
          undefined,
        ),
      );
    },

    startDraft: (
      workspacePath: string,
      provider?: MythicHarnessProvider,
      _unused?: string,
      options?: {
        projectId?: string | null;
        taskGroupId?: string | null;
        createSource?: SessionCreateSource;
      },
    ) => {
      const normalizedProvider = provider
        ? normalizeAgentProviderToMythicHarnessAgent(provider)
        : undefined;
      if (normalizedProvider) {
        persistLastSelectedAgentProvider(normalizedProvider);
      }

      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => {
            const nextSelectedProvider = normalizeAgentProviderToMythicHarnessAgent(
              normalizedProvider ?? current.selectedProvider,
            );
            const shouldResetSupplierForDraftProvider =
              Boolean(normalizedProvider) && nextSelectedProvider !== current.selectedProvider;
            const shouldClearSlashCommands =
              current.activeTaskId !== null || shouldResetSupplierForDraftProvider;
            const shouldInheritActiveTaskConfig =
              current.activeTaskId !== null && !shouldResetSupplierForDraftProvider;
            const activeTaskIdForInheritance = shouldInheritActiveTaskConfig
              ? current.activeTaskId
              : null;
            const cachedActiveTaskConfigOptions = activeTaskIdForInheritance
              ? current.taskConfigOptionsByTaskId[activeTaskIdForInheritance]
              : null;
            const inheritedConfigOptions = activeTaskIdForInheritance
              ? cachedActiveTaskConfigOptions && cachedActiveTaskConfigOptions.length > 0
                ? cachedActiveTaskConfigOptions
                : // Bug 原因：protocol-v4 当前任务的配置可能只完成了 workspace 投影，
                  // legacy task 缓存尚未写入或仍是首帧空数组。此时工具条已经显示
                  // current.configOptions，新草稿必须从当前投影继承，不能无种子预热。
                  current.configOptions
              : null;
            const inheritedDraftConfigOptions =
              inheritedConfigOptions && inheritedConfigOptions.length > 0
                ? cloneConfigOptions(inheritedConfigOptions)
                : null;
            const inheritedConfigOptionsStatus =
              current.activeTaskId && inheritedDraftConfigOptions
                ? (current.taskConfigOptionsStatusByTaskId[current.activeTaskId] ?? "ready")
                : current.configOptionsStatus;
            return {
              ...current,
              activeTaskId: null,
              // 同项目重入不会递增失效版本；新打开请求由调用方在进入草稿之后投递。
              pluginUiOpenRequest: null,
              composerInitialization: undefined,
              draftProjectId: options?.projectId,
              draftTaskGroupId: options?.taskGroupId,
              // 新草稿默认在本地运行，也不再展示之前的 worktree 创建记录（§3.2）。
              draftWorktree: null,
              draftWorktreeCreationId: null,
              // 同 cwd 可属于多个项目；换项目不能复用前一个项目的预热 runtime 目录范围。
              draftRuntimeInvalidationVersion:
                current.draftRuntimeInvalidationVersion +
                Number(current.draftProjectId !== options?.projectId),
              draftCreateSource: options?.createSource ?? "session",
              draftRuntime: { status: "idle", error: null },
              // 从已有 task 点 New Task 时，草稿输入框必须继承当前 task 的完整配置。
              // 否则后续 workspace prepare 会按 Team Plan / 默认模型重建草稿，把已选的其他模型回弹成 GLM。
              ...(inheritedDraftConfigOptions
                ? {
                    configOptions: inheritedDraftConfigOptions,
                    configOptionsStatus: inheritedConfigOptionsStatus,
                  }
                : {}),
              draftError: null,
              modelSwitchRequestId: null,
              modelSwitchPending: false,
              modelSwitchStage: "idle",
              // Cmd/Ctrl+N 或任务列表"新建任务"之前只切了 store 状态，没有显式把焦点交还给输入框。
              // Electron 菜单和按钮点击会先拿走焦点，导致用户看到草稿已打开，但光标要过一拍才回来。
              // 这里在每次进入草稿态时递增版本号，让 ChatView 能在状态切换完成后主动 focus 到 Lexical 输入框。
              draftFocusVersion: current.draftFocusVersion + 1,
              optimisticMessages: [],
              // 新建任务态（taskId=null）现在也有自己的未发送草稿。
              // 这里切到草稿态时只重置“本次创建任务的瞬时状态”，不主动清空 null 作用域草稿，
              // 这样用户从 taskA/B/C 切回“新建任务”时，才能继续编辑刚才没发出去的内容。
              // 新建草稿如果继续沿用上一条会话的 slashCommands，输入 `/` 时会看到旧任务遗留的命令。
              // 但以前这里每次“新建任务”都无条件清空，草稿态重复点击会把命令列表清空且不会触发回填。
              // 仅在“从 task 切到 draft”或“provider 真正切换”时清空，避免同草稿态重复点击误伤。
              ...(shouldClearSlashCommands ? { slashCommands: [] } : {}),
              ...(normalizedProvider ? { selectedProvider: nextSelectedProvider } : {}),
              ...(shouldResetSupplierForDraftProvider
                ? {
                    // 某些“新建任务”入口会把当前 selectedProvider 透传回 startDraft。
                    // 如果 provider 实际没变化却强制重置 supplier，会出现“显示 custom 模型但 custom 选项被锁”的撕裂态。
                    // 这里只在 provider 真正切换时才回到 native，避免同 provider 新建草稿误伤现有 supplier 上下文。
                    selectedSupplierKey: buildNativeSupplierKey(nextSelectedProvider),
                    isGhostSupplier: false,
                    supplierMismatchReason: null,
                  }
                : {}),
            };
          },
          undefined,
        ),
      );
    },

    bindRuntimeProvider: (
      workspacePath: string,
      provider: MythicHarnessProvider,
      _unused?: string,
    ) =>
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            selectedProvider: normalizeAgentProviderToMythicHarnessAgent(provider),
          }),
          undefined,
        ),
      ),

    setModelSelectionResolution: (
      workspacePath: string,
      resolution: Pick<
        ModelSelectionResolution,
        "selectedSupplierKey" | "isGhostSupplier" | "supplierMismatchReason"
      >,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            selectedSupplierKey: resolution.selectedSupplierKey,
            isGhostSupplier: resolution.isGhostSupplier,
            supplierMismatchReason: resolution.supplierMismatchReason,
          }),
          undefined,
        ),
      );
    },

    setWorkspaceInitState: (
      workspacePath: string,
      status: MythicHarnessWorkspaceInitStatus,
      error?: string | null,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            workspaceInit: {
              ...getWorkspaceInitState(current),
              status,
              error: error ?? null,
            },
          }),
          undefined,
        ),
      );
    },

    setWorkspaceInitAttempts: (
      workspacePath: string,
      attempts: number,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            workspaceInit: {
              ...getWorkspaceInitState(current),
              attempts,
            },
          }),
          undefined,
        ),
      );
    },

    setTaskState: (
      workspacePath: string,
      status: MythicHarnessTaskRuntimeStatus,
      error?: string | null,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            draftRuntime: {
              status,
              error: error ?? null,
            },
          }),
          undefined,
        ),
      );
    },

    setDraftError: (
      workspacePath: string,
      error: MythicHarnessUiError | null,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            // 草稿态首发失败时还没有 taskId，错误如果只留在组件内存里，
            // 切到别的页面再回来就看不到了。单独保存一份 workspace 级 draftError，
            // 保证"未建 task 的错误"也能在当前工作区里继续显示。
            draftError: error,
          }),
          undefined,
        ),
      );
    },

    startModelSwitch: (
      workspacePath: string,
      requestId: string,
      stage: ModelSwitchStage = "settingModel",
      _unused?: string,
      options?: { pending?: boolean },
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            modelSwitchRequestId: requestId,
            // 普通 session/setModel 已经先乐观更新 UI，只需要 requestId 防止旧回包覆盖新选择。
            // 只有 custom provider、runtime restart 等重路径才需要把 toolbar 置为 loading。
            modelSwitchPending: options?.pending ?? true,
            modelSwitchStage: stage,
          }),
          undefined,
        ),
      );
    },

    updateModelSwitchStage: (
      workspacePath: string,
      requestId: string,
      stage: ModelSwitchStage,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => {
            if (current.modelSwitchRequestId !== requestId) {
              return current;
            }

            return {
              ...current,
              modelSwitchStage: stage,
            };
          },
          undefined,
        ),
      );
    },

    finishModelSwitch: (workspacePath: string, requestId: string, _unused?: string) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => {
            if (current.modelSwitchRequestId !== requestId) {
              return current;
            }

            return {
              ...current,
              modelSwitchRequestId: null,
              modelSwitchPending: false,
              modelSwitchStage: "idle",
            };
          },
          undefined,
        ),
      );
    },

    setConfigOptions: (
      workspacePath: string,
      options: MythicHarnessConfigOption[],
      _unused?: string,
    ) => {
      set((state) => {
        const current = getWorkspaceState(state, workspacePath, undefined);
        const normalizedOptions = normalizeConfigOptions(options);
        const skipped = areConfigOptionsEquivalent(current.configOptions, normalizedOptions);
        if (skipped) {
          // 无 API key / 旧模型不可用时，工具栏 recovery effect 会多次提交同一份空模型配置。
          // 等价配置不应触发 workspace 级 store 通知，否则 ChatInputToolbar 会在 effect 中再次 setConfigOptions。
          return state;
        }

        return updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            // startDraft 先保存 active task 的预热种子，随后异步目录水合会走到这里。
            // 目录刷新不是草稿生命周期终点，不能清掉种子，否则 createSession 会回退全局默认模型。
            configOptions: normalizedOptions,
          }),
          undefined,
        );
      });
    },

    setConfigOptionsStatus: (
      workspacePath: string,
      status: "idle" | "loading" | "ready" | "error",
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            configOptionsStatus: status,
          }),
          undefined,
        ),
      );
    },

    setSlashCommands: (
      workspacePath: string,
      commands: MythicHarnessSlashCommand[],
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            slashCommands: commands,
          }),
          undefined,
        ),
      );
    },

    setCurrentModeId: (
      workspacePath: string,
      modeId: string | null,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => {
            const nextConfigOptions = updateCurrentModeConfigOption(current.configOptions, modeId);
            const activeTaskPatch = updateActiveTaskConfigOptions(current, (options) =>
              updateCurrentModeConfigOption(options, modeId),
            );
            if (nextConfigOptions === current.configOptions && !activeTaskPatch) {
              return current;
            }
            return {
              ...current,
              configOptions: nextConfigOptions,
              // active task 运行态会忽略 workspace_config_options_update，
              // first-send/restore 又可能先写入只含 model 的 task 配置。
              // mode_update 是 session 事实源，必须同步补到 task 配置桶，否则发送后模式入口会消失。
              ...activeTaskPatch,
            };
          },
          undefined,
        ),
      );
    },

    bumpTaskListVersion: (workspacePath: string, _unused?: string) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            taskListVersion: current.taskListVersion + 1,
          }),
          undefined,
        ),
      );
    },

    setTaskListCache: (
      workspacePath: string,
      tasks: MythicHarnessTaskMeta[],
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => ({
            ...current,
            taskListCache: tasks,
            // unread 的真实来源已经统一收敛到 task meta.unreadAt。
            // 这里不再把列表缓存重建成另一份“未读真相源”，避免 cache 刷新和局部 optimistic 更新互相打架。
            taskUnreadByTaskId: current.taskUnreadByTaskId,
          }),
          undefined,
        ),
      );
    },

    setTaskUnreadIndicator: (
      workspacePath: string,
      taskId: string,
      hasUnread: boolean,
      _unused?: string,
    ) => {
      set((state) =>
        updateWorkspaceState(
          state,
          workspacePath,
          (current) => {
            const optimisticTaskMeta = current.optimisticTaskListByTaskId[taskId];
            const cachedTaskMeta = current.taskListCache?.find((task) => task.taskId === taskId);
            const baseTaskMeta = optimisticTaskMeta ?? cachedTaskMeta;
            const currentHasUnread = current.taskUnreadByTaskId[taskId] === true;
            const currentUnreadAt = optimisticTaskMeta?.unreadAt ?? cachedTaskMeta?.unreadAt;

            if (hasUnread) {
              const nextUnreadAt = baseTaskMeta?.unreadAt ?? Date.now();
              if (currentHasUnread && currentUnreadAt === nextUnreadAt) {
                return current;
              }

              const nextOptimisticTaskListByTaskId = baseTaskMeta
                ? {
                    ...current.optimisticTaskListByTaskId,
                    [taskId]: {
                      ...baseTaskMeta,
                      unreadAt: nextUnreadAt,
                    },
                  }
                : current.optimisticTaskListByTaskId;

              return {
                ...current,
                optimisticTaskListByTaskId: nextOptimisticTaskListByTaskId,
                taskUnreadByTaskId: {
                  ...current.taskUnreadByTaskId,
                  [taskId]: true,
                },
              };
            }

            if (!currentHasUnread && currentUnreadAt === undefined) {
              // 权限确认后本地响应和 stream 响应都会清一次未读。
              // 已经是已读时直接复用 workspace state，避免任务列表和 ChatView 被无意义刷新。
              return current;
            }

            const { [taskId]: _removedTaskUnread, ...restTaskUnreadByTaskId } =
              current.taskUnreadByTaskId;
            const nextOptimisticTaskListByTaskId = baseTaskMeta
              ? {
                  ...current.optimisticTaskListByTaskId,
                  [taskId]: {
                    ...baseTaskMeta,
                    unreadAt: undefined,
                  },
                }
              : current.optimisticTaskListByTaskId;

            return {
              ...current,
              optimisticTaskListByTaskId: nextOptimisticTaskListByTaskId,
              taskUnreadByTaskId: restTaskUnreadByTaskId,
            };
          },
          undefined,
        ),
      );
    },
  };
}
