import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { MythicHarnessTaskMeta } from "@mythic-harness/shared";

export const PROJECT_UPGRADE_ORDER_SPEC = "conversation-session-project-upgrade-order.test.ts";
export const SAVED_PROJECT_NAMES = ["MythicHarnessProject", "z-saved", "b-saved", "empty-saved"];
export const CURRENT_IMPORTED_TASK_ID = "e2e-current-imported";

export const SAVED_TASK_STATES = [
  { name: "a-history", archived: 0, deleted: 0 },
  { name: "archived-history", archived: 1, deleted: 0 },
  { name: "deleted-history", archived: 1, deleted: 1 },
] as const;

export async function seedProjectUpgradeOrderFixture(home: string) {
  const workspace = join(home, "MythicHarnessProject");
  const root = join(workspace, ".mythic-harness-e2e", "project-upgrade-order");
  const projectPaths = [
    workspace,
    ...SAVED_PROJECT_NAMES.slice(1).map((name) => join(root, name)),
  ];
  await Promise.all(
    [...projectPaths, ...SAVED_TASK_STATES.map(({ name }) => join(root, name))].map((path) =>
      mkdir(path, { recursive: true }),
    ),
  );

  const { TaskIndexRepo } = await import("../../../../services/src/session/taskIndexRepo.js");
  const repo = new TaskIndexRepo(undefined, undefined, join(home, ".mythic-harness", "v2", "tasks-index.sqlite"));
  const now = Date.now();
  const seedTask = (
    task: Pick<MythicHarnessTaskMeta, "taskId" | "workspacePath" | "title" | "migrationSource">,
  ) =>
    repo.applyCliFacts({
      meta: {
        ...task,
        traceId: `trace_${task.taskId}`,
        mode: "build",
        provider: "glm",
        createdAt: now,
        updatedAt: now,
      },
      lastOutcome: "completed",
    });

  try {
    const projects = await repo.getProjectRepository();
    // saveProject 在列表顶部插入，逆序保存以构造现行本地项目顺序。
    for (const path of projectPaths.toReversed()) {
      projects.saveProject({ roots: [path], primaryRoot: path });
    }
    for (const { name, archived, deleted } of SAVED_TASK_STATES) {
      const task = {
        workspacePath: join(root, name),
        taskId: `e2e-order-${name}`,
        title: `E2E_ORDER_${name}`,
      };
      await seedTask(task);
      if (archived) {
        await repo.updateTaskState({ ...task, patch: { archived: true } });
      }
      if (deleted) {
        await repo.applyCliDeletion(task);
      }
    }
    const imported = {
      workspacePath: join(root, "a-history"),
      taskId: CURRENT_IMPORTED_TASK_ID,
      title: "E2E_CURRENT_IMPORTED",
      migrationSource: "claudeCode" as const,
    };
    await seedTask(imported);
    await repo.updateTaskState({ ...imported, patch: { pinned: true } });
  } finally {
    repo.close({ throwOnError: true });
  }
}
