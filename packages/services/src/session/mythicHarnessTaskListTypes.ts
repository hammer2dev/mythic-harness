import type { WorkspacePurpose, MythicHarnessTaskMeta } from "@mythic-harness/shared";

export type MythicHarnessTaskListKind = "pinned" | "archived" | "timeline" | "active";
export type MythicHarnessTaskListSortBy = "created" | "updated";

export interface MythicHarnessTaskListWorkspaceScope {
  workspacePath: string;
  workspacePurpose?: WorkspacePurpose;
}

export interface MythicHarnessTaskListQuery {
  kind: MythicHarnessTaskListKind | "all";
  /** host 由存储 owner 确定全部范围，不接受 UI 已打开工作区作为历史目录。 */
  workspaceScopes: MythicHarnessTaskListWorkspaceScope[] | "host";
  sortBy: MythicHarnessTaskListSortBy;
  search?: string;
  limit?: number;
  /** 只返回这些会话（例如分享管理按来源会话 ID 解析跳转目标）；空数组返回空结果。 */
  taskIds?: readonly string[];
}

export type MythicHarnessTaskListItem = MythicHarnessTaskMeta & {
  searchSnippet?: string;
  searchSnippets?: string[];
};

export interface MythicHarnessTaskListResult {
  items: MythicHarnessTaskListItem[];
  total: number;
  hasMore: boolean;
}

export interface MythicHarnessWorkspaceEventSubscriptionParams {
  workspacePath: string;
}
