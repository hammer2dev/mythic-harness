import type { ReactElement } from "react";
import type { MythicHarnessTaskMeta } from "@mythic-harness/shared";

/**
 * 会话行悬浮卡片的输入契约。
 *
 * 卡片只读，不修改任务、workspace 或 Git 状态；调用方提供任务事实和行内显示名，
 * 卡片自己按 task cwd 查询一次性 Git 快照。
 */
export interface TaskRowIdentityHoverCardProps {
  /** 会话行对应的任务事实；worktree 标签、路径、最近活动都从它派生。 */
  task: MythicHarnessTaskMeta;
  /** 会话行当前显示的工作区名；worktree 任务在卡片里会被 `<仓库名> · <bucket>` 覆盖。 */
  workspaceLabel: string;
  /** 触发器必须是一个元素，Radix HoverCardTrigger 会合并到该元素上。 */
  children: ReactElement;
}
