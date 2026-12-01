/**
 * 身份/隔离语义统一使用 workspacePath；不包含 attachmentSessionId：
 * 它描述连接实例，不改变 workspace 身份。
 */
export function getWorkspaceKey(workspacePath: string): string {
  return workspacePath;
}
