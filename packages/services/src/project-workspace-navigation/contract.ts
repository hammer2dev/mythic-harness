import type { IProjectService, ProjectDirectories } from "#src/project/contract.js";
export type { ProjectDirectories };
export interface ProjectNavigationRequest {
  projectId?: string | null;
  hostId?: string;
  draftId?: string;
  reuseDraft?: boolean;
  task?: { taskId: string; workspaceKey: string };
}
export interface ProjectNavigationResult extends ProjectDirectories {
  hostId: string;
}
export interface ProjectNavigationPort {
  projectService: Pick<
    IProjectService,
    "readProjects" | "readTree" | "prepareSession" | "resolveSessionDirectories"
  >;
}
/** Window Host 负责目录解析；mobile 只提供项目/草稿意图。 */
export interface ProjectWorkspaceNavigation {
  prepare(request: ProjectNavigationRequest): Promise<ProjectNavigationResult>;
}
