import type { ConfigCatalogSnapshot, ConfigWorkspaceTarget } from "@/workspace-config-catalog/contract.js";

export { readProjectCatalog as readConfigCatalog } from "@mythic-harness/services";

export function projectConfigTargets(
  snapshot: ConfigCatalogSnapshot,
): ConfigWorkspaceTarget[] {
  const targets = new Map<string, ConfigWorkspaceTarget>();
  for (const project of snapshot.projects) {
    if (project.deleted) continue;
    for (const root of project.roots) {
      if (targets.has(root.rootPath)) continue;
      const normalizedPath = root.rootPath.replace(/\\/g, "/").replace(/\/$/, "");
      targets.set(root.rootPath, {
        workspacePath: root.rootPath,
        hostId: project.hostId,
        label: normalizedPath.split("/").pop() || root.rootPath,
      });
    }
  }
  return [...targets.values()];
}
