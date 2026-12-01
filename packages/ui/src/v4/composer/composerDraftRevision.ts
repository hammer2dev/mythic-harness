// 推荐 Prompt 的延迟可信解析需要知道用户是否在等待期间编辑了 Composer。
// revision 只存在 renderer 内存中，不进入草稿持久化、协议或远程同步；
// 与 Zustand 草稿一样按 workspacePath 归属。
const revisionByWorkspaceKey = new Map<string, number>();

export function getComposerDraftRevision(workspacePath: string): number {
  return revisionByWorkspaceKey.get(workspacePath) ?? 0;
}

export function advanceComposerDraftRevision(workspacePath: string): number {
  const nextRevision = (revisionByWorkspaceKey.get(workspacePath) ?? 0) + 1;
  revisionByWorkspaceKey.set(workspacePath, nextRevision);
  return nextRevision;
}
