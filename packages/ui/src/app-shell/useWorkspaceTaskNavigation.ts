/* eslint-disable max-lines -- workspace 的 task、自动化与插件市场共享浏览器式历史，集中处理才能保证前进/后退目标一致。 */
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { useBaseWorkspaceServices } from "@/hooks/useWorkspaceServices.js";
import {
  canGoBack as navCanGoBack,
  canGoForward as navCanGoForward,
  goBack,
  goForward,
  isAutomationsNavEntry,
  isPluginStoreNavEntry,
  type AutomationsNavigationTab,
} from "@/lib/taskNavigationHistory.js";
import { shouldBlockTaskSelectionDuringModelRestart } from "@/lib/taskSwitchGuard.js";
import { logger } from "@/logger.js";
import { toast } from "@/components/ui/toast.js";
import { useMythicHarnessSessionStore } from "@/store/mythicHarnessSessionStore.js";
import { buildTaskEntityKey, buildTaskWorkspaceKey } from "@/lib/taskQueryCache.js";
import {
  markTaskQueryCacheScopesStale,
  reconcileTaskQueryCacheUnread,
  rollbackTaskQueryCacheUnread,
  setTaskQueryCacheUnreadOverlay,
  useTaskQueryCacheStore,
} from "@/store/taskQueryCacheStore.js";
import { useTabStoreApi } from "@/store/TabStoreProvider.js";
import { isWorkspaceTab } from "@/store/tabStore.js";
import { bumpTaskListMembershipVersion } from "@/v4/taskListMembershipVersion.js";
import {
  onTaskNavigationCommitted,
  onTaskNavigationRequested,
} from "@/store/mythicHarnessSessionStoreNavigation.js";
import { ensureTaskNavigationWorkspace } from "@/app-shell/taskNavigationWorkspace.js";
import { selectWorkbenchSession } from "@/v4/workbenchSessionPlacement.js";

export interface AutomationsNavigationTarget {
  workspacePath: string;
  automationId?: string;
  automationTab?: AutomationsNavigationTab;
}

export function useWorkspaceTaskNavigation({
  intl,
  workspaceAbsPath,
  activateTabByPath,
  onNavigateToTask,
  onNavigateToAutomations,
  onNavigateToPluginStore,
}: {
  intl: { formatMessage: (descriptor: { id: string }) => string };
  workspaceAbsPath: string;
  activateTabByPath: (workspacePath: string, options?: { }) => boolean;
  onNavigateToTask?: () => void;
  onNavigateToAutomations?: (target: AutomationsNavigationTarget) => void;
  onNavigateToPluginStore?: (target: Omit<AutomationsNavigationTarget, "automationId">) => void;
}) {
  // 跨 workspace 选择会先同步切换 tab，但本次 React render 捕获的 ambient
  // services 仍可能属于旧 remote attachment。local 目标必须固定从 window base attachment
  // 发起，再由 Host Controller 路由，不能把本地路径送进旧 remote scope。
  const baseServices = useBaseWorkspaceServices();
  const tabStoreApi = useTabStoreApi();
  const setActiveTaskId = useMythicHarnessSessionStore((s) => s.setActiveTaskId);
  const taskNavHistory = useMythicHarnessSessionStore((s) => s.taskNavHistory);
  const taskNavPushAutomations = useMythicHarnessSessionStore((s) => s.taskNavPushAutomations);
  const taskNavPushPluginStore = useMythicHarnessSessionStore((s) => s.taskNavPushPluginStore);
  const navigationVersion = useRef(0);
  useEffect(() => {
    const subscription = onTaskNavigationCommitted(() => {
      navigationVersion.current += 1;
    });
    return () => {
      navigationVersion.current += 1;
      subscription.dispose();
    };
  }, []);

  const handleSelectTask = useCallback(
    (
      targetWorkspacePath: string,
      taskId: string,
      targetWorkspaceKeyHint?: string,
      selectedRowUnreadAt?: number,
    ) => {
      const targetWorkspaceState = useMythicHarnessSessionStore
        .getState()
        .getWorkspaceState(targetWorkspacePath, targetWorkspaceKeyHint);
      if (
        shouldBlockTaskSelectionDuringModelRestart(
          targetWorkspaceState.modelSwitchPending,
          targetWorkspaceState.modelSwitchStage,
        )
      ) {
        // 模型供应商切换触发 runtime 重建时，当前 provider-workspace 的 task handle 会被短暂回收。
        // 若此时切到其他 task，会并发触发 resumeTask 与重建流程，容易把切换失败误判成任务恢复失败。
        // 这里在 task 切换入口统一拦截，等重建完成后再允许切换，避免 UI 进入 notReady/error 的假失败态。
        logger.info(
          `[App] 模型运行时重建中，忽略 task 切换 workspace=${targetWorkspacePath} taskId=${taskId} stage=${targetWorkspaceState.modelSwitchStage}`,
        );
        toast(intl.formatMessage({ id: "taskList.switchBlockedByModelRestart" }));
        return;
      }

      ensureTaskNavigationWorkspace({
        workspacePath: targetWorkspacePath,
        activateTabByPath,
        addLocalWorkspaceTab: (path) => {
          tabStoreApi.getState().addTab(path);
        },
      });
      const activeTab = tabStoreApi
        .getState()
        .tabs.find((tab) => tab.id === tabStoreApi.getState().activeTabId);
      const targetWorkspaceKey = buildTaskWorkspaceKey(
        targetWorkspacePath,
        targetWorkspaceKeyHint,
      );
      const activeWorkspaceTabMatchesTarget = Boolean(
        activeTab &&
        isWorkspaceTab(activeTab) &&
        buildTaskWorkspaceKey(activeTab.workspacePath, undefined) ===
          targetWorkspaceKey,
      );
      const targetTask = {
        taskId,
        workspacePath: targetWorkspacePath,
      };
      const taskEntityKey = buildTaskEntityKey(targetTask);
      const cachedTaskMeta = useTaskQueryCacheStore.getState().taskMetaByEntityKey[taskEntityKey];
      const previousUnreadAt = cachedTaskMeta?.unreadAt;
      // 「任务」时间线由 Window Controller 直接提供行数据，不会像项目列表一样
      // 把后台创建的 task 写入 query cache。点击事务若只查 cache，会把已显示蓝点的行误判为已读。
      // 被点击行是本次用户实际看到的快照，优先用它的 unreadAt 做 compare-and-clear；
      // 未传行快照的旧入口继续回退 query cache，保持兼容。
      const expectedUnreadAt =
        typeof selectedRowUnreadAt === "number" ? selectedRowUnreadAt : previousUnreadAt;
      const shouldClearUnread = typeof expectedUnreadAt === "number";

      if (shouldClearUnread) {
        // unread 之前只在 useTaskRestore 的 resumeTask 后持久化清除。
        // 当用户再次点击当前 task 时，不会重新走 restore，磁盘里的 unreadAt 就会残留，
        // 表现成“已经点开看过了，但重启 app 后又回到未读”。
        // 这里把显式选择 task 也视为已读入口，保证同一条 task 重复进入时也能清掉持久化未读状态。
        // v4 任务行已由 query cache 渲染，只更新旧 Zustand unread map
        // 不会让蓝点重渲染。先对精确 entity key 加字段级 overlay，服务端回包
        // 后再 reconcile；期间的旧 membership 刷新也不能把蓝点写回来。
        setTaskQueryCacheUnreadOverlay(targetTask, undefined);
        const targetServices = baseServices;
        void targetServices.mythicHarnessTaskService
          .setTaskUnread({
            ...targetTask,
            unread: false,
            expectedUnreadAt,
          })
          .then((meta) => {
            reconcileTaskQueryCacheUnread(targetTask, meta.unreadAt);
            bumpTaskListMembershipVersion();
          })
          .catch((error: unknown) => {
            rollbackTaskQueryCacheUnread(targetTask, previousUnreadAt);
            markTaskQueryCacheScopesStale([targetTask]);
            bumpTaskListMembershipVersion();
            logger.warn(
              `[App] 选择 task 时清除未读状态失败 workspace=${targetWorkspacePath} taskId=${taskId}:`,
              error instanceof Error ? error.message : String(error),
            );
          });
      }

      // slashCommands 是 workspace identity 级目录，不是 task projection。
      // 选择已有 task 时先清空的话，随后却只有 conversation projection 恢复，
      // composer 读取的 workspace 目录永远得不到回填。这里保留同一 identity 桶；
      // 冷恢复确实为空时由 workspace catalog 水合独立补齐。
      setActiveTaskId(targetWorkspacePath, taskId, targetWorkspaceKey);
      onNavigateToTask?.();
    },
    [activateTabByPath, intl, onNavigateToTask, baseServices, tabStoreApi, setActiveTaskId],
  );

  const handleOpenAutomations = useCallback(
    (automationId?: string, automationTab?: AutomationsNavigationTab) => {
      const normalizedAutomationId = automationId?.trim() || undefined;
      // Automations 过去只切换 WorkspaceShellLayout 的本地视图，完全绕过
      // 浏览器式导航历史，导致顶部前进/后退无法返回或恢复该页面。这里把它作为
      // workspace 身份隔离的正式导航目标入栈；历史回放只消费条目，不会再次入栈。
      taskNavPushAutomations(
        workspaceAbsPath,
        undefined,
        normalizedAutomationId,
        automationTab,
      );
      onNavigateToAutomations?.({
        workspacePath: workspaceAbsPath,
        ...(normalizedAutomationId ? { automationId: normalizedAutomationId } : {}),
        ...(automationTab ? { automationTab } : {}),
      });
    },
    [onNavigateToAutomations, taskNavPushAutomations, workspaceAbsPath],
  );

  const handleOpenPluginStore = useCallback(() => {
    taskNavPushPluginStore(workspaceAbsPath, undefined);
    onNavigateToPluginStore?.({ workspacePath: workspaceAbsPath});
  }, [onNavigateToPluginStore, taskNavPushPluginStore, workspaceAbsPath]);

  const navigateHistory = useCallback(
    async (direction: "back" | "forward") => {
      const sessionStore = useMythicHarnessSessionStore.getState();
      const origin = sessionStore.getWorkspaceState(workspaceAbsPath, undefined);
      if (
        shouldBlockTaskSelectionDuringModelRestart(
          origin.modelSwitchPending,
          origin.modelSwitchStage,
        )
      ) {
        toast(intl.formatMessage({ id: "taskList.switchBlockedByModelRestart" }));
        return;
      }
      const request = ++navigationVersion.current;
      const originalHistory = sessionStore.taskNavHistory;
      const originalTabId = tabStoreApi.getState().activeTabId;
      const isCurrent = () => {
        const state = useMythicHarnessSessionStore.getState();
        const current = state.getWorkspaceState(workspaceAbsPath, undefined);
        return (
          request === navigationVersion.current &&
          state.taskNavHistory === originalHistory &&
          tabStoreApi.getState().activeTabId === originalTabId &&
          current.activeTaskId === origin.activeTaskId &&
          current.draftFocusVersion === origin.draftFocusVersion
        );
      };
      const step = direction === "back" ? goBack : goForward;
      let history = originalHistory;
      try {
        for (let next = step(history); next; next = step(history)) {
          const { entry } = next;
          if (isAutomationsNavEntry(entry) || isPluginStoreNavEntry(entry)) {
            if (!isCurrent()) return;
            useMythicHarnessSessionStore.setState({ taskNavHistory: next.history });
            activateTabByPath(entry.workspacePath, { });
            if (isAutomationsNavEntry(entry)) onNavigateToAutomations?.(entry);
            else onNavigateToPluginStore?.(entry);
            return;
          }
          const targetTab = tabStoreApi
            .getState()
            .tabs.find(
              (tab) =>
                isWorkspaceTab(tab) &&
                buildTaskWorkspaceKey(tab.workspacePath, undefined) ===
                  buildTaskWorkspaceKey(entry.workspacePath, undefined),
            );
          const services = baseServices;
          // 侧栏已迁到项目树，旧缓存未命中不代表删除；只信 Host 索引的明确空结果。
          // 查询期间不移动真实游标，新选择、草稿或连接换代会使迟到结果失效。
          const meta = await services.mythicHarnessTaskService.getTaskMeta({
            workspacePath: entry.workspacePath,
            taskId: entry.taskId,
          });
          if (!isCurrent()) return;
          if (!meta) {
            // 只删除本次查询的精确条目，保持当前位置；批量删除重复 task 会跳过相邻目标。
            history = {
              entries: history.entries.filter((_, index) => index !== next.history.cursor),
              cursor: history.cursor - (next.history.cursor < history.cursor ? 1 : 0),
            };
            continue;
          }
          const targetState = useMythicHarnessSessionStore
            .getState()
            .getWorkspaceState(entry.workspacePath, undefined);
          if (
            shouldBlockTaskSelectionDuringModelRestart(
              targetState.modelSwitchPending,
              targetState.modelSwitchStage,
            )
          ) {
            toast(intl.formatMessage({ id: "taskList.switchBlockedByModelRestart" }));
            return;
          }
          ensureTaskNavigationWorkspace({
            workspacePath: entry.workspacePath,
            activateTabByPath,
            addLocalWorkspaceTab: (path) => {
              tabStoreApi.getState().addTab(path);
            },
          });
          // 与侧栏选择共用工作台 owner，避免只改 shell activeTaskId 而分屏仍显示原会话。
          selectWorkbenchSession(
            origin.activeTaskId
              ? {
                  sessionId: origin.activeTaskId,
                  workspaceScope: { workspacePath: workspaceAbsPath},
                }
              : null,
            {
              workspacePath: entry.workspacePath,
              attachmentSessionId: undefined,
              sessionId: entry.taskId,
            },
          );
          useMythicHarnessSessionStore.setState({ taskNavHistory: next.history });
          handleSelectTask(
            entry.workspacePath,
            entry.taskId,
            undefined,
            meta.unreadAt,
          );
          return;
        }
        if (isCurrent()) {
          useMythicHarnessSessionStore.setState({ taskNavHistory: history });
          toast(
            intl.formatMessage({
              id: direction === "back" ? "taskNav.noMoreBack" : "taskNav.noMoreForward",
            }),
          );
        }
      } catch (error) {
        if (!isCurrent()) return;
        logger.warn("[task-navigation] 历史目标查询或打开失败，保留当前选择和历史", {
          direction,
          error,
        });
        toast(intl.formatMessage({ id: "automations.runs.openSessionFailed" }));
      }
    },
    [
      activateTabByPath,
      baseServices,
      handleSelectTask,
      intl,
      onNavigateToAutomations,
      onNavigateToPluginStore,
      tabStoreApi,
      workspaceAbsPath,
    ],
  );
  const handleTaskNavBack = useCallback(() => {
    void navigateHistory("back");
  }, [navigateHistory]);
  const handleTaskNavForward = useCallback(() => {
    void navigateHistory("forward");
  }, [navigateHistory]);

  const canGoBack = navCanGoBack(taskNavHistory);
  const canGoForward = navCanGoForward(taskNavHistory);
  // 深层组件的跳转请求（规格 0.13）在这里落地：本 hook 是 handleSelectTask 的唯一持有者，
  // 订阅放在它这儿才不会出现第二条导航路径。App 只挂一次，所以订阅者唯一。
  const selectTaskRef = useRef(handleSelectTask);
  useLayoutEffect(() => {
    selectTaskRef.current = handleSelectTask;
  });
  useEffect(() => {
    const subscription = onTaskNavigationRequested((request) => {
      selectTaskRef.current(request.workspacePath, request.taskId, undefined);
    });
    return () => subscription.dispose();
  }, []);

  const currentWorkspaceState = useMythicHarnessSessionStore.getState().getWorkspaceState(workspaceAbsPath);
  const isTaskSwitchLockedByModelRestart = shouldBlockTaskSelectionDuringModelRestart(
    currentWorkspaceState.modelSwitchPending,
    currentWorkspaceState.modelSwitchStage,
  );
  const canTaskNavBack = canGoBack && !isTaskSwitchLockedByModelRestart;
  const canTaskNavForward = canGoForward && !isTaskSwitchLockedByModelRestart;

  return {
    handleSelectTask,
    handleOpenAutomations,
    handleOpenPluginStore,
    handleTaskNavBack,
    handleTaskNavForward,
    canGoBack,
    canGoForward,
    canTaskNavBack,
    canTaskNavForward,
  };
}
