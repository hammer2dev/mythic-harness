import { buildTaskWorkspaceKey } from "@/lib/taskQueryCache.js";

interface WorkspaceShellTargetTab {
  workspacePath: string;
  attachmentSessionId?: string;
}

export interface RootWorkspaceShellTarget {
  workspaceShellPath: string | null;
  workspaceAttachmentSessionId?: string;
}

function normalizeOptionalString(value?: string | null): string | undefined {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

export function resolveRootWorkspaceShellTarget({
  activeWorkspaceTab,
  activeWorkspacePath,
  workspaceTabs,
}: {
  activeWorkspaceTab: WorkspaceShellTargetTab | null;
  activeWorkspacePath: string | null;
  /** 当前窗口全部 workspace tab；Settings 等非 workspace tab 激活时用来找回被覆盖的那个 tab。 */
  workspaceTabs: readonly WorkspaceShellTargetTab[];
}): RootWorkspaceShellTarget {
  if (activeWorkspaceTab) {
    return {
      workspaceShellPath: activeWorkspaceTab.workspacePath,
      workspaceAttachmentSessionId: normalizeOptionalString(activeWorkspaceTab.attachmentSessionId),
    };
  }

  // 设置页遮住工作区时，从仍然打开的 tab 取回该工作区的 attachmentSessionId。
  const coveredWorkspaceTab =
    activeWorkspacePath === null
      ? undefined
      : workspaceTabs.find(
          (tab) =>
            buildTaskWorkspaceKey(tab.workspacePath) === buildTaskWorkspaceKey(activeWorkspacePath),
        );

  return {
    workspaceShellPath: activeWorkspacePath,
    workspaceAttachmentSessionId: normalizeOptionalString(coveredWorkspaceTab?.attachmentSessionId),
  };
}
