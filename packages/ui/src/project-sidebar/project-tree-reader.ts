import type { IProjectService, ProjectAvailability, ProjectTree } from "@/project-sidebar/contract.js";
import { mergeProjectTrees } from "@/project-sidebar/view.js";

/** 本地 Host 的项目快照；远程设备目录已下线，hosts/entries 恒为空。 */
export async function readProjectSidebarTree(input: { projectService: IProjectService }): Promise<{
  tree: ProjectTree;
  availability: Map<string, ProjectAvailability>;
  onlineHostIds: Set<string>;
  directory: { hosts: never[]; entries: never[] };
  errors: Map<string, string>;
}> {
  const tree = await input.projectService.readTree({
    includeDeleted: true,
    includeDeletedTasks: true,
  });
  const merged = mergeProjectTrees(tree);
  return {
    ...merged,
    directory: { hosts: [], entries: [] },
    errors: new Map(),
  };
}
