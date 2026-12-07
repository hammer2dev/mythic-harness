import { useCallback, useLayoutEffect, useRef } from "react";
import type {
  ProjectSidebarProps,
  ProjectTaskNavigation,
  ProjectTaskNavigationResult,
} from "@/project-sidebar/contract.js";
import { logger } from "@/logger.js";
import { toast } from "@/components/ui/toast.js";
import { useMythicHarnessSessionStore } from "@/store/mythicHarnessSessionStore.js";
import { onTaskNavigationCommitted } from "@/store/mythicHarnessSessionStoreNavigation.js";
import { useTabStore, useTabStoreApi } from "@/store/TabStoreProvider.js";

/** 打开任务只做本地导航；列表 mutation 不借导航创建 scope。 */
export function useProjectTaskNavigation(
  props: ProjectSidebarProps,
): ProjectTaskNavigation {
  const activeWorkspaceKey = useTabStore((state) => state.activeWorkspaceKey);
  const tabStore = useTabStoreApi();
  const sequence = useRef(0);
  useLayoutEffect(
    () => () => {
      sequence.current++;
    },
    [],
  );
  const latest = useRef({ props, activeWorkspaceKey });
  useLayoutEffect(() => {
    latest.current = { props, activeWorkspaceKey };
  });
  return useCallback(
    (path, taskId, unreadAt, options) => {
      const request = ++sequence.current;
      const cancelled: ProjectTaskNavigationResult = {
        status: "unavailable",
        reason: "project.navigation-cancelled",
      };
      const { props, activeWorkspaceKey } = latest.current;
      const readFocus = () =>
        props.workspacePath
          ? useMythicHarnessSessionStore
              .getState()
              .getWorkspaceState(props.workspacePath, activeWorkspaceKey ?? undefined)
          : undefined;
      const originFocus = readFocus();
      let selecting = false;
      let supersededByNavigation = false;
      const navigationObserver = onTaskNavigationCommitted(() => {
        if (!selecting) supersededByNavigation = true;
      });
      const isCurrent = () =>
        !options?.signal?.aborted &&
        !supersededByNavigation &&
        sequence.current === request &&
        latest.current.activeWorkspaceKey === activeWorkspaceKey &&
        readFocus()?.activeTaskId === originFocus?.activeTaskId &&
        readFocus()?.draftFocusVersion === originFocus?.draftFocusVersion;
      const selectionResult = (): ProjectTaskNavigationResult => {
        const state = tabStore.getState();
        return (state.activeWorkspaceKey || state.activeWorkspacePath) ===
          path &&
          useMythicHarnessSessionStore.getState().getWorkspaceState(path).activeTaskId === taskId
          ? { status: "opened" }
          : { status: "unavailable", reason: "project.navigation-rejected" };
      };
      const open = async (): Promise<ProjectTaskNavigationResult> => {
        if (options?.signal?.aborted) return cancelled;
        if (!isCurrent()) return cancelled;
        let committed = false;
        const subscription = onTaskNavigationCommitted((target) => {
          if (
            sequence.current === request &&
            !options?.signal?.aborted &&
            target.taskId === taskId &&
            target.workspacePath === path
          )
            committed = true;
        });
        try {
          selecting = true;
          await props.onSelectTask(path, taskId, undefined, unreadAt);
          if (sequence.current !== request || options?.signal?.aborted) return cancelled;
          return committed
            ? selectionResult()
            : { status: "unavailable", reason: "project.navigation-rejected" };
        } finally {
          subscription.dispose();
        }
      };
      return open()
        .catch((error): ProjectTaskNavigationResult => {
          if (
            options?.signal?.aborted ||
            supersededByNavigation ||
            sequence.current !== request
          )
            return cancelled;
          logger.error("[project-sidebar] 打开任务失败", error);
          toast(String(error));
          return {
            status: "unavailable",
            reason: error instanceof Error ? error.message : String(error),
          };
        })
        .finally(() => navigationObserver.dispose());
    },
    [tabStore],
  );
}
