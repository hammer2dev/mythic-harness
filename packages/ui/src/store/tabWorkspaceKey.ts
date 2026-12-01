interface WorkspaceTabIdentityLike {
  workspacePath: string;
  attachmentSessionId?: string;
}

interface WorkspaceTabMatchOptions {
  attachmentSessionId?: string;
}

function hasAttachmentIdentity(tab: WorkspaceTabIdentityLike): boolean {
  return Boolean(tab.attachmentSessionId);
}

export function isSameWorkspaceTab(
  tab: WorkspaceTabIdentityLike,
  workspacePath: string,
  options?: WorkspaceTabMatchOptions,
): boolean {
  if (tab.workspacePath !== workspacePath) return false;
  if (options?.attachmentSessionId) {
    return tab.attachmentSessionId === options.attachmentSessionId;
  }
  return !hasAttachmentIdentity(tab);
}
