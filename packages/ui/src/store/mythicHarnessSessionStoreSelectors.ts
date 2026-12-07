/**
 * MythicHarness Session Store 选择器与内部辅助函数
 *
 * 从 mythicHarnessSessionStore.ts 拆分出来，包含 workspace 状态读取/更新辅助函数，
 * 以及所有按 task 粒度的只读访问器和独立选择器。
 */
import type {
  MythicHarnessTaskRuntimeStatus,
  MythicHarnessTaskMeta,
} from "@mythic-harness/shared";
import { mergeTaskWithOptimisticMeta } from "@/lib/mythicHarnessTaskMetaMerge.js";
import { DEFAULT_TASK_UI_STATE, DEFAULT_WORKSPACE_INIT_STATE, DEFAULT_TASK_RUNTIME_STATE, getDefaultWorkspaceState, type MythicHarnessSessionStoreState, type WorkspaceInitState, type TaskRuntimeState, type WorkspaceMythicHarnessUIState } from "./mythicHarnessSessionStoreTypes.js";

// ────────────────────────────────────────────
// Internal helpers（store 本体也需要使用）
// ────────────────────────────────────────────

export function resolveWorkspaceStateKey(
  workspacePath: string,
  _unused?: string,
): string {
  return workspacePath;
}

export function getWorkspaceState(
  state: MythicHarnessSessionStoreState,
  workspacePath: string,
  _unused?: string,
): WorkspaceMythicHarnessUIState {
  return state.workspaces[workspacePath] ?? getDefaultWorkspaceState();
}

export function updateWorkspaceState(
  state: MythicHarnessSessionStoreState,
  workspacePath: string,
  updater: (current: WorkspaceMythicHarnessUIState) => WorkspaceMythicHarnessUIState,
  _unused?: string,
): Pick<MythicHarnessSessionStoreState, "workspaces"> {
  const current = getWorkspaceState(state, workspacePath, undefined);
  const nextWorkspaceState = updater(current);
  if (nextWorkspaceState === current) return { workspaces: state.workspaces };
  return { workspaces: { ...state.workspaces, [workspacePath]: nextWorkspaceState } };
}


// Per-task accessor functions
// ────────────────────────────────────────────

export function getTaskRuntimeState(
  workspaceState: WorkspaceMythicHarnessUIState,
  taskId: string,
): TaskRuntimeState {
  return workspaceState.taskRuntimeByTaskId[taskId] ?? DEFAULT_TASK_RUNTIME_STATE;
}

interface WorkspaceDisplayedTaskState {
  taskStatus: MythicHarnessTaskRuntimeStatus;
  taskError: string | null;
}

export function getWorkspaceDisplayedTaskState(
  workspaceState: WorkspaceMythicHarnessUIState,
): WorkspaceDisplayedTaskState {
  if (!workspaceState.activeTaskId) {
    return {
      taskStatus: workspaceState.draftRuntime.status,
      taskError: workspaceState.draftRuntime.error,
    };
  }

  const runtimeState = getTaskRuntimeState(workspaceState, workspaceState.activeTaskId);
  return {
    taskStatus: runtimeState.status,
    taskError: runtimeState.error,
  };
}

export function getTaskUiState(workspaceState: WorkspaceMythicHarnessUIState, taskId: string) {
  return workspaceState.taskUiByTaskId[taskId] ?? DEFAULT_TASK_UI_STATE;
}

export function hasTaskPendingPermissionRequest(
  workspaceState: WorkspaceMythicHarnessUIState,
  taskId: string,
): boolean {
  const taskUiState = getTaskUiState(workspaceState, taskId);
  return taskUiState.permissionRequest != null ||
    (taskUiState.pendingPermissionRequests?.length ?? 0) > 0;
}

export function hasTaskPendingHumanInterventionRequest(
  workspaceState: WorkspaceMythicHarnessUIState,
  taskId: string,
): boolean {
  const taskUiState = getTaskUiState(workspaceState, taskId);
  return hasTaskPendingPermissionRequest(workspaceState, taskId) ||
    taskUiState.elicitationRequest != null ||
    (taskUiState.pendingElicitationRequests?.length ?? 0) > 0;
}



export function getTaskMeta(
  workspaceState:
    | WorkspaceMythicHarnessUIState
    | Partial<Pick<WorkspaceMythicHarnessUIState, "optimisticTaskListByTaskId" | "taskListCache">>,
  taskId: string,
): MythicHarnessTaskMeta | null {
  const optimisticTask = workspaceState.optimisticTaskListByTaskId?.[taskId];
  const cachedTask = workspaceState.taskListCache?.find((task) => task.taskId === taskId) ?? null;

  if (!optimisticTask) {
    return cachedTask;
  }

  if (!cachedTask) {
    return optimisticTask;
  }

  return mergeTaskWithOptimisticMeta(cachedTask, optimisticTask);
}

export function getVisibleTaskMetas(
  workspaceState:
    | WorkspaceMythicHarnessUIState
    | Partial<Pick<WorkspaceMythicHarnessUIState, "optimisticTaskListByTaskId" | "taskListCache">>,
): MythicHarnessTaskMeta[] {
  const taskById = new Map<string, MythicHarnessTaskMeta>();

  for (const task of workspaceState.taskListCache ?? []) {
    taskById.set(task.taskId, task);
  }

  for (const task of Object.values(workspaceState.optimisticTaskListByTaskId ?? {})) {
    taskById.set(task.taskId, getTaskMeta(workspaceState, task.taskId) ?? task);
  }

  return Array.from(taskById.values());
}

export function getTaskUnreadIndicator(
  workspaceState:
    | WorkspaceMythicHarnessUIState
    | Partial<
        Pick<
          WorkspaceMythicHarnessUIState,
          "optimisticTaskListByTaskId" | "taskListCache" | "taskUnreadByTaskId"
        >
      >,
  taskId: string,
  fallbackTask?: Pick<MythicHarnessTaskMeta, "unreadAt">,
): boolean {
  const storedTask = getTaskMeta(workspaceState, taskId);
  // IDE 升级或重启后，任务列表会先从 query cache 恢复，而 session store 尚未水合；
  // 此时持久化 unreadAt 只存在于列表 task。仅在 store 缺少该 task 时回退，避免旧列表覆盖 optimistic 已读状态。
  return (
    Boolean((storedTask ?? fallbackTask)?.unreadAt) ||
    workspaceState.taskUnreadByTaskId?.[taskId] === true
  );
}

// ────────────────────────────────────────────
// Standalone selector functions
// ────────────────────────────────────────────

export function selectWorkspaceMythicHarnessState(
  state: MythicHarnessSessionStoreState,
  workspacePath: string,
  _unused?: string,
) {
  return getWorkspaceState(state, workspacePath, undefined);
}

export function getWorkspaceInitState(
  workspaceState: Pick<WorkspaceMythicHarnessUIState, "workspaceInit">,
): WorkspaceInitState {
  return workspaceState.workspaceInit ?? DEFAULT_WORKSPACE_INIT_STATE;
}
