import { useWorkspaceServicesResolution } from "@/hooks/useWorkspaceServices.js";

/** 配置目录与执行 workspace 使用同一本地 Host services。 */
export function useConfigWorkspaceServicesResolution(
  ...args: Parameters<typeof useWorkspaceServicesResolution>
) {
  return useWorkspaceServicesResolution(...args);
}

export function useConfigWorkspaceServices(
  ...args: Parameters<typeof useWorkspaceServicesResolution>
) {
  return useConfigWorkspaceServicesResolution(...args).services;
}
