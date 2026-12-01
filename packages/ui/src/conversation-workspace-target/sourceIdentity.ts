import type { WorkspaceTabState } from "@/store/tabStore.js";

/** 远程 Source 已下线；本地 workspace 没有设备归属。 */
export function getWorkspaceSourceServerId(
  _tab: Pick<WorkspaceTabState, "workspacePath">,
  _options: { workspaceHistory?: readonly unknown[] } = {},
): string | null {
  return null;
}
