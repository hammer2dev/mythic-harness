/** 激活目标工作区，返回是否需要补开本地标签。 */
export function ensureTaskNavigationWorkspace(params: {
  workspacePath: string;
  activateTabByPath: (workspacePath: string) => boolean;
  addLocalWorkspaceTab: (workspacePath: string) => void;
}): boolean {
  if (params.activateTabByPath(params.workspacePath)) return false;

  // 自动化历史和全局搜索可以指向尚未打开的本地工作区。
  params.addLocalWorkspaceTab(params.workspacePath);
  return true;
}
