import { useMemo } from "react";

export interface WorkspaceOpenInEditorScope {
  workspacePath?: string;
  workspaceAttachmentSessionId?: string;
}

/** 远程工作区下线后，所有文件都由本机 workspace 服务打开。 */
export function resolveWorkspaceOpenInEditorTarget(
  _tabs: readonly unknown[],
  _scope: WorkspaceOpenInEditorScope,
) {
  return { isRemoteWorkspace: false, remoteTarget: undefined };
}

export function useWorkspaceOpenInEditorTarget(scope: WorkspaceOpenInEditorScope) {
  return useMemo(
    () => resolveWorkspaceOpenInEditorTarget([], scope),
    [scope.workspacePath, scope.workspaceAttachmentSessionId],
  );
}
