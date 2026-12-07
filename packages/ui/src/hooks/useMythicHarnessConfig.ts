/**
 * MythicHarness Agent ConfigOptions 便捷 hooks
 *
 * 仅保留 V4ComposerToolbar 依赖的模型目录读取 hook；配置写路径统一走
 * v4 命令（switchModelConfig 等），本文件不含写路径 hooks。
 */
import { useShallow } from "zustand/react/shallow";
import { resolveTaskRestorePreloadConfigOptions } from "@/lib/taskModelRecovery.js";
import {
  getTaskMeta,
  useMythicHarnessSessionStore,
  selectWorkspaceMythicHarnessState,
} from "@/store/mythicHarnessSessionStore.js";
import type { ConfigOptionsStatus } from "@/store/mythicHarnessSessionStoreTypes.js";
import { useTabStore } from "@/store/TabStoreProvider.js";
import { isWorkspaceTab } from "@/store/tabStore.js";

function useActiveWorkspaceKey(workspacePath: string): string | undefined {
  return useTabStore((state) => {
    if (!state.activeTabId) {
      return undefined;
    }

    const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
    if (!activeTab || !isWorkspaceTab(activeTab) || activeTab.workspacePath !== workspacePath) {
      return undefined;
    }

    return undefined;
  });
}

/** 获取 toolbar 当前作用域的 configOptions：active task 读 task 快照，草稿态读 workspace 默认配置。 */
export function useToolbarConfigOptions(
  workspacePath: string,
  taskId: string | null,
  _unused?: string,
) {
  const activeWorkspaceKey = useActiveWorkspaceKey(workspacePath);
  const resolvedWorkspaceKey = activeWorkspaceKey;
  const { configOptions, configOptionsStatus } = useMythicHarnessSessionStore(
    useShallow((state) => {
      const workspaceState = selectWorkspaceMythicHarnessState(
        state,
        workspacePath,
        resolvedWorkspaceKey,
      );
      if (taskId && workspaceState.activeTaskId === taskId) {
        const taskConfigOptions = workspaceState.taskConfigOptionsByTaskId[taskId];
        const taskConfigOptionsStatus = workspaceState.taskConfigOptionsStatusByTaskId[taskId];
        if (taskConfigOptions) {
          return {
            configOptions: taskConfigOptions,
            configOptionsStatus: taskConfigOptionsStatus ?? "ready",
          };
        }

        const taskMeta = getTaskMeta(workspaceState, taskId);
        const preloadedConfigOptions = resolveTaskRestorePreloadConfigOptions({
          taskMeta: {
            provider: taskMeta?.provider ?? workspaceState.selectedProvider,
            model: taskMeta?.model,
          },
        });
        return {
          configOptions: preloadedConfigOptions,
          configOptionsStatus: preloadedConfigOptions.length > 0 ? "loading" : "idle",
        };
      }

      return {
        configOptions: workspaceState.configOptions,
        configOptionsStatus: workspaceState.configOptionsStatus,
      };
    }),
  );

  return {
    configOptions: configOptions ?? [],
    status: configOptionsStatus as ConfigOptionsStatus,
    loading: configOptionsStatus === "loading",
    error: configOptionsStatus === "error",
  };
}
