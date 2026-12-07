import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

export const PASSIVE_AGENT_STARTUP_WORKSPACE_COUNT = 9;

// 虚拟项目重构（spec 3.6 F13 / D42）后启动只预热上次活动的目录，不再从 recentProjects
// 额外挑选预热目标；期望集合因此只剩 active workspace。
export const PASSIVE_AGENT_STARTUP_SCENARIO = {
  workspaceCount: PASSIVE_AGENT_STARTUP_WORKSPACE_COUNT,
  activeWorkspaceIndex: 4,
  expectedWarmupWorkspaceIndexes: [4],
  explicitWorkspaceIndex: 2,
} as const;

export const SMALL_AGENT_WARMUP_SCENARIO = {
  workspaceCount: 2,
  activeWorkspaceIndex: 1,
  expectedWarmupWorkspaceIndexes: [1],
} as const;

export function getPassiveAgentStartupWorkspacePaths(
  e2eHomeDir: string,
  workspaceCount = PASSIVE_AGENT_STARTUP_WORKSPACE_COUNT,
): string[] {
  return Array.from({ length: workspaceCount }, (_, index) =>
    resolve(e2eHomeDir, `PassiveWorkspace-${String(index + 1).padStart(2, "0")}`),
  );
}

export async function seedPassiveAgentStartupWorkspaces(
  e2eHomeDir: string,
  workspaceCount = PASSIVE_AGENT_STARTUP_WORKSPACE_COUNT,
  additionalProjectPaths: string[] = [],
): Promise<string[]> {
  const workspacePaths = getPassiveAgentStartupWorkspacePaths(e2eHomeDir, workspaceCount);
  const projectPaths = [...additionalProjectPaths, ...workspacePaths];
  for (const workspacePath of projectPaths) {
    mkdirSync(workspacePath, { recursive: true });
  }

  // recentProjects 不再创建项目。用当前仓库写入已保存的项目，启动时仍只预热活跃目录。
  const { TaskIndexRepo } = await import("../../../../services/src/session/taskIndexRepo.js");
  const repo = new TaskIndexRepo(
    undefined,
    undefined,
    resolve(e2eHomeDir, ".mythic-harness", "v2", "tasks-index.sqlite"),
  );
  try {
    const projectRepo = await repo.getProjectRepository();
    // saveProject 把项目放到列表顶端，逆序保存以保留 fixture 的排列顺序。
    for (const root of projectPaths.toReversed()) {
      projectRepo.saveProject({ roots: [root], primaryRoot: root });
    }
  } finally {
    repo.close({ throwOnError: true });
  }
  return workspacePaths;
}
