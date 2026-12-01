import type { ProjectTask as ZCodeTaskMeta } from "@/project-sidebar/contract.js";

import { buildTaskWorkspaceKey } from "@/lib/taskQueryCache.js";

function taskKey(
  task: Pick<ZCodeTaskMeta, "workspacePath" | "taskId">,
): string {
  return `${buildTaskWorkspaceKey(task.workspacePath, undefined)}\u0000${task.taskId}`;
}

export { taskKey };
