import { z } from "zod";
import type {
  ProjectNavigationPort,
  ProjectWorkspaceNavigation,
} from "#src/project-workspace-navigation/contract.js";
export type {
  ProjectNavigationRequest,
  ProjectNavigationResult,
  ProjectNavigationPort,
} from "#src/project-workspace-navigation/contract.js";

const requestSchema = z
  .object({
    projectId: z.string().min(1).nullable().optional(),
    hostId: z.string().min(1).optional(),
    draftId: z.string().uuid().optional(),
    reuseDraft: z.boolean().optional(),
    task: z
      .object({ taskId: z.string().min(1), workspaceKey: z.string().min(1) })
      .strict()
      .optional(),
  })
  .strict()
  .refine(
    (request) =>
      (!request.task || (request.projectId === undefined && request.draftId === undefined)) &&
      (!request.draftId || !request.projectId) &&
      (!request.reuseDraft || Boolean(request.draftId)),
    "Task navigation cannot prepare a draft",
  );

export function createProjectWorkspaceNavigation(
  port: ProjectNavigationPort,
): ProjectWorkspaceNavigation {
  return {
    async prepare(input) {
      const request = requestSchema.parse(input);
      const hostId = "local";
      const params = {
        hostId,
        ...(request.projectId ? { projectId: request.projectId } : {}),
        ...(request.draftId ? { draftId: request.draftId, reuseDraft: request.reuseDraft } : {}),
      };
      if (!request.task) {
        return { ...(await port.projectService.prepareSession(params)), hostId };
      }
      const tree = await port.projectService.readTree({ hostId, includeDeleted: true });
      const task = tree.tasks.find(
        (item) =>
          item.hostId === hostId &&
          item.taskId === request.task?.taskId &&
          (item.workspacePath) === request.task.workspaceKey,
      );
      if (!task) throw new Error("project.task-not-found");
      const directories = await port.projectService.resolveSessionDirectories(task, hostId);
      if (
        directories.workspacePath !== task.workspacePath
      )
        throw new Error("project.task-directory-mismatch");
      return { ...directories, hostId };
    },
  };
}
