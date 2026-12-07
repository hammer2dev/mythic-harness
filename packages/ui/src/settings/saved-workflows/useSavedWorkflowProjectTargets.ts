import { useMemo } from "react";
import type { MythicHarnessAgentWorkspaceTarget } from "@mythic-harness/services";
import type { AutomationWorkspaceOption } from "@/settings/automationWorkspaceOptions.js";
import type { SavedWorkflowProjectTarget } from "@/settings/saved-workflows/savedWorkflowContract.js";
import type { SavedWorkflowLaunchTarget } from "@/settings/saved-workflows/useSavedWorkflowLauncher.js";

interface SavedWorkflowProjectTargets {
  /** RPC target（含 attachmentSessionId），供 store / 服务方法调用。 */
  target: MythicHarnessAgentWorkspaceTarget;
  /** 发往对话或打开实例时使用的工作区路径和项目归属。 */
  projectTarget: SavedWorkflowProjectTarget;
  /** 直接启动的连接坐标：额外带 attachmentSessionId，决定 conversation 连接 endpoint 与导航目标。 */
  launchTarget: SavedWorkflowLaunchTarget;
}

/**
 * 一个项目组要用到的三套坐标（所有动作都带**本项目**的
 * target）。三者只在是否携带 attachmentSessionId 上不同；引用在依赖不变时保持稳定，供 memo / effect 依赖。
 */
export function useSavedWorkflowProjectTargets(
  project: Pick<AutomationWorkspaceOption, "workspacePath" | "projectId" | "hostId">,
  attachmentSessionId: string | null,
): SavedWorkflowProjectTargets {
  const target = useMemo<MythicHarnessAgentWorkspaceTarget>(
    () => ({
      projectId: project.projectId, hostId: project.hostId,
      workspacePath: project.workspacePath,
      ...(attachmentSessionId ? { attachmentSessionId } : {}),
    }),
    [project.projectId, project.hostId, project.workspacePath, attachmentSessionId],
  );
  const projectTarget = useMemo<SavedWorkflowProjectTarget>(
    () => ({
      projectId: project.projectId, hostId: project.hostId,
      workspacePath: project.workspacePath,
    }),
    [project.projectId, project.hostId, project.workspacePath],
  );
  const launchTarget = useMemo<SavedWorkflowLaunchTarget>(
    () => ({
      projectId: project.projectId, hostId: project.hostId,
      workspacePath: project.workspacePath,
      ...(attachmentSessionId ? { attachmentSessionId } : {}),
    }),
    [project.projectId, project.hostId, project.workspacePath, attachmentSessionId],
  );
  return { target, projectTarget, launchTarget };
}
