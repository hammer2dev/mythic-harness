import { useEffect, useMemo, useState } from "react";
import { type ConfigCatalogSnapshot } from "@/workspace-config-catalog/contract.js";
import { readConfigCatalog, projectConfigTargets } from "@/workspace-config-catalog/catalog.js";
import { useBaseWorkspaceServices } from "@/hooks/useWorkspaceServices.js";
import { logger } from "@/logger.js";
const EMPTY: ConfigCatalogSnapshot = { projects: [] };

export function useConfigWorkspaceTargets() {
  const services = useBaseWorkspaceServices();
  const [loaded, setLoaded] = useState<{
    services: typeof services;
    snapshot: ConfigCatalogSnapshot;
  } | null>(null);
  const current = loaded?.services === services ? loaded : null;
  const snapshot = current?.snapshot ?? EMPTY;
  useEffect(() => {
    let serial = 0;
    const refresh = async () => {
      const request = ++serial;
      try {
        if (!services.projectService) throw new Error("project.service-unavailable");
        const result = await readConfigCatalog({
          projectService: services.projectService,
        });
        if (serial === request) setLoaded({ services, snapshot: result });
      } catch (error) {
        if (serial !== request) return;
        // 一次读取失败不能证明选中的项目已被移除。保留当前服务上次成功的目录。
        logger.error("[workspace-config-catalog] 读取配置目录失败", error);
      }
    };
    void refresh();
    const listener = services.broadcastService.onMessage((event) => {
      if (event.channel === "state:projects") void refresh();
    });
    return () => {
      ++serial;
      listener.dispose();
    };
  }, [services]);
  const targets = useMemo(() => {
    return projectConfigTargets(snapshot);
  }, [snapshot]);
  return { targets, loaded: current !== null };
}
