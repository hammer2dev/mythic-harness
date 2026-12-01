interface AppWorkspaceRpcTarget {
  attachmentSessionId?: string;
  remoteTarget?: unknown;
}

function normalizeOptionalString(value?: string | null): string | undefined {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

export function resolveAppWorkspaceRpcTarget({
  activeTarget,
  explicitWorkspaceKey,
  explicitAttachmentSessionId,
}: {
  activeTarget: AppWorkspaceRpcTarget;
  explicitWorkspaceKey?: string;
  explicitAttachmentSessionId?: string;
}): AppWorkspaceRpcTarget {
  return {
    attachmentSessionId:
      normalizeOptionalString(activeTarget.attachmentSessionId) ??
      normalizeOptionalString(explicitAttachmentSessionId),
    remoteTarget: activeTarget.remoteTarget,
  };
}
