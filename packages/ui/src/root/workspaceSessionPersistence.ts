import type { AppSettings, LocalWorkspaceSessionEntry } from "@mythic-harness/shared";
import { logger } from "@/logger.js";
import {
  isWorkspaceTab,
  type RestorableWorkspaceTab,
  type TabStore,
  type TabStoreState,
} from "@/store/tabStore.js";

function getRestorableWorkspaceKey(tab: string | RestorableWorkspaceTab): string {
  if (typeof tab === "string") {
    return tab;
  }
  return tab.workspacePath;
}

/**
 * 读取上次持久化的本地 workspace 会话。
 *
 * 新版只保存活动执行目录（lastActiveWorkspace）。
 */
export function readPersistedLocalWorkspaceSessionEntries(
  settings: Pick<AppSettings, "lastActiveWorkspace">,
): LocalWorkspaceSessionEntry[] {
  return settings.lastActiveWorkspace?.kind === "local" ? [settings.lastActiveWorkspace] : [];
}

/** 窗口只拥有活动选择；持久化只记录本地 workspace。 */
export function buildPersistedWorkspaceTabPatch(state: TabStoreState): Partial<AppSettings> {
  const activeKey = state.activeWorkspaceKey?.trim() || state.activeWorkspacePath;
  const tab = state.tabs
    .filter(isWorkspaceTab)
    .find(
      (candidate) =>
        candidate.workspacePath === activeKey,
    );
  if (!tab) return { lastActiveWorkspace: null };
  return {
    lastActiveWorkspace: {
      kind: "local",
      workspacePath: tab.workspacePath,
      ...(tab.workspacePurpose ? { workspacePurpose: tab.workspacePurpose } : {}),
    },
  };
}

export function restorePersistedWorkspaceSessions({
  settings,
  tabStoreApi,
  unavailableWorkspacePath,
  conversationWorkspacePath,
  restoreMode = "all",
}: {
  settings: AppSettings;
  tabStoreApi: TabStore;
  unavailableWorkspacePath?: string;
  conversationWorkspacePath?: string;
  restoreMode?: "all" | "active-first";
}): { deferredRestore?: () => void } | undefined {
  const persistedSessions = readPersistedLocalWorkspaceSessionEntries(settings);

  if (persistedSessions.length === 0 && !conversationWorkspacePath) {
    return;
  }

  const restoredTabs: Array<string | RestorableWorkspaceTab> = [];
  const seenLocalWorkspacePaths = new Set<string>();
  const activeSessionIndex = Math.min(
    Math.max(settings.lastActiveTabIndex ?? 0, 0),
    persistedSessions.length - 1,
  );
  let restoredActiveIndex = 0;
  let canonicalConversationRestoredIndex: number | null = null;
  let shouldActivateCanonicalConversation = false;

  for (const [index, persistedEntry] of persistedSessions.entries()) {
    const isStaleConversationWorkspace = Boolean(
      settings.lastActiveWorkspace === undefined &&
      conversationWorkspacePath &&
      persistedEntry.workspacePurpose === "conversation" &&
      persistedEntry.workspacePath !== conversationWorkspacePath,
    );
    if (isStaleConversationWorkspace) {
      // 测试数据根目录或旧 data root 可能把多个 conversation backing path
      // 持久化下来；它们是同一个逻辑“无项目会话”，恢复时必须以 service 给出的
      // canonical path 为准，否则侧栏和定时任务选择器都会出现多个 default。
      logger.warn("[Root] 跳过非 canonical conversation workspace 恢复", {
        workspacePath: persistedEntry.workspacePath,
        conversationWorkspacePath,
      });
      if (index === activeSessionIndex) {
        shouldActivateCanonicalConversation = true;
        if (canonicalConversationRestoredIndex !== null) {
          restoredActiveIndex = canonicalConversationRestoredIndex;
        }
      }
      continue;
    }

    if (seenLocalWorkspacePaths.has(persistedEntry.workspacePath)) {
      logger.warn("[Root] 跳过重复的本地 workspace 恢复", {
        workspacePath: persistedEntry.workspacePath,
      });
      continue;
    }

    const isConversationWorkspace =
      persistedEntry.workspacePath === conversationWorkspacePath ||
      persistedEntry.workspacePurpose === "conversation";
    const workspacePurpose = isConversationWorkspace
      ? "conversation"
      : persistedEntry.workspacePurpose;
    const availability =
      !isConversationWorkspace && persistedEntry.workspacePath === unavailableWorkspacePath
        ? "unavailable-local-directory"
        : undefined;
    if (availability && index === activeSessionIndex && conversationWorkspacePath) {
      // Bug 根因：只标记不可用仍会激活失效项目，WorkspaceShell 不挂载 composer。
      // 恢复时直接选择已解析的无项目 cwd，保留失效入口供用户查看历史。
      shouldActivateCanonicalConversation = true;
      logger.info("[Root] 默认项目不可用，恢复无项目草稿", {
        workspacePath: persistedEntry.workspacePath,
        conversationWorkspacePath,
      });
    }
    restoredTabs.push(
      workspacePurpose || availability
        ? {
            workspacePath: persistedEntry.workspacePath,
            workspacePurpose,
            availability,
          }
        : persistedEntry.workspacePath,
    );
    seenLocalWorkspacePaths.add(persistedEntry.workspacePath);
    const restoredIndex = restoredTabs.length - 1;
    if (isConversationWorkspace) {
      canonicalConversationRestoredIndex = restoredIndex;
    }
    if (index === activeSessionIndex || (isConversationWorkspace && shouldActivateCanonicalConversation)) {
      restoredActiveIndex = restoredIndex;
    }
  }

  if (
    (!settings.lastActiveWorkspace || shouldActivateCanonicalConversation) &&
    conversationWorkspacePath &&
    !seenLocalWorkspacePaths.has(conversationWorkspacePath)
  ) {
    // conversation backing workspace 是 app-owned cwd，旧设置里缺少它时，
    // 侧栏就不会订阅该 scope；若 purpose 丢失又会被当成项目。恢复阶段以 service
    // 解析出的 canonical path 为权威，非激活补建并强制标记 conversation。
    restoredTabs.push({
      workspacePath: conversationWorkspacePath,
      workspacePurpose: "conversation",
    });
    canonicalConversationRestoredIndex = restoredTabs.length - 1;
  }

  if (shouldActivateCanonicalConversation && canonicalConversationRestoredIndex !== null) {
    restoredActiveIndex = canonicalConversationRestoredIndex;
  }

  if (restoredTabs.length > 0) {
    if (restoreMode === "active-first" && restoredTabs.length > 1) {
      const activeTab = restoredTabs[restoredActiveIndex];
      if (activeTab) {
        const activeWorkspaceKey = getRestorableWorkspaceKey(activeTab);
        logger.info("[Root] 优先恢复 active workspace", {
          deferredCount: restoredTabs.length - 1,
        });
        tabStoreApi.getState().restoreTabs([activeTab], 0);
        return {
          deferredRestore: () => {
            const startupActiveStillOpen = tabStoreApi
              .getState()
              .tabs.filter(isWorkspaceTab)
              .some(
                (tab) =>
                  tab.workspacePath === activeWorkspaceKey,
              );
            // active-first 保存的是旧 settings 快照；idle callback 前用户若关闭 active tab，
            // 直接 complete 会把它从旧快照复活。关闭属于本窗口新意图，补齐时必须排除该 workspace。
            const tabsToComplete = startupActiveStillOpen
              ? restoredTabs
              : restoredTabs.filter(
                  (restoredTab) => getRestorableWorkspaceKey(restoredTab) !== activeWorkspaceKey,
                );
            logger.info("[Root] 首帧后补齐 inactive workspace", {
              count: tabsToComplete.length - (startupActiveStillOpen ? 1 : 0),
            });
            tabStoreApi.getState().completeTabRestore(tabsToComplete);
          },
        };
      }
    }
    logger.info("[Root] 恢复组合 workspace 会话", {
      count: restoredTabs.length,
      activeIndex: restoredActiveIndex,
    });
    tabStoreApi.getState().restoreTabs(restoredTabs, restoredActiveIndex);
  }
  return undefined;
}
