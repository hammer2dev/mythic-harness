import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MythicHarnessProvider } from "@mythic-harness/shared";
import { logger } from "@/logger.js";
import { useMythicHarnessTaskService } from "@/hooks/useMythicHarnessTaskService.js";
import { useServices } from "@/hooks/useServices.js";
import type { IMythicHarnessTaskService } from "@mythic-harness/services";

interface WorkspaceProviderConfigFileState {
  path: string | null;
  exists: boolean;
  loading: boolean;
  error: string | null;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message || error.name || String(error);
  }

  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }

  return String(error);
}

const INITIAL_STATE: WorkspaceProviderConfigFileState = {
  path: null,
  exists: false,
  loading: true,
  error: null,
};

type WorkspaceProviderConfigServiceScope = "workspace" | "base";

export function resolveWorkspaceProviderConfigMythicHarnessService(params: {
  configuredServiceScope: WorkspaceProviderConfigServiceScope;
  workspaceMythicHarnessService: IMythicHarnessTaskService;
  baseMythicHarnessService: IMythicHarnessTaskService | null;
}): IMythicHarnessTaskService | null {
  if (params.configuredServiceScope === "workspace") {
    return params.workspaceMythicHarnessService;
  }

  return params.baseMythicHarnessService ?? params.workspaceMythicHarnessService;
}

/**
 * 读取当前 workspace + provider 的主配置文件路径。
 *
 * 统一通过 mythicHarnessTaskService 获取路径规则，避免 UI 层拼接 provider 配置路径。
 */
export function useWorkspaceProviderConfigFile(
  workspacePath: string,
  provider: MythicHarnessProvider,
  preferredAttachmentSessionId?: string | null,
  _unused?: string,
  options?: {
    serviceScope?: "workspace" | "base";
    enabled?: boolean;
  },
) {
  const workspaceMythicHarnessService = useMythicHarnessTaskService(
    workspacePath,
    preferredAttachmentSessionId,
    undefined,
  );
  const configuredServiceScope = options?.serviceScope ?? "workspace";
  const enabled = options?.enabled ?? true;
  const baseServices = useServices();
  const baseMythicHarnessService = baseServices.mythicHarnessTaskService;
  const mythicHarnessTaskService = resolveWorkspaceProviderConfigMythicHarnessService({
    configuredServiceScope,
    workspaceMythicHarnessService,
    baseMythicHarnessService,
  });
  const mythicHarnessServiceScope = configuredServiceScope;
  const [state, setState] =
    useState<WorkspaceProviderConfigFileState>(INITIAL_STATE);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const requestVersionRef = useRef(0);

  const refresh = useCallback(() => {
    setRefreshVersion((current) => current + 1);
  }, []);

  useEffect(() => {
    let disposed = false;

    if (!workspacePath || !enabled) {
      requestVersionRef.current += 1;
      setState({
        path: null,
        exists: false,
        loading: false,
        error: null,
      });
      return () => {
        disposed = true;
      };
    }

    if (!mythicHarnessTaskService) {
      requestVersionRef.current += 1;
      setState({
        path: null,
        exists: false,
        loading: true,
        error: null,
      });
      return () => {
        disposed = true;
      };
    }

    const requestVersion = requestVersionRef.current + 1;
    requestVersionRef.current = requestVersion;

    // Bugfix: provider 切换时如果保留旧 path，用户会在新请求返回前误点到上一个 provider 的配置文件。
    // 这里在发起请求时立即清空 path/exists，配合 requestVersion 仅接受最新响应，避免旧结果回写。
    setState({
      path: null,
      exists: false,
      loading: true,
      error: null,
    });

    logger.info(
      `[useWorkspaceProviderConfigFile] 开始读取 provider 配置路径 workspace=${workspacePath} provider=${provider}`,
    );

    void mythicHarnessTaskService
      .getWorkspaceProviderConfigFile({
        workspacePath,
        provider,
      })
      .then((result) => {
        if (disposed || requestVersionRef.current !== requestVersion) {
          return;
        }

        logger.info(
          `[useWorkspaceProviderConfigFile] 读取 provider 配置路径成功 workspace=${workspacePath} provider=${provider} exists=${result.exists} path=${result.path}`,
        );

        setState({
          path: result.path,
          exists: result.exists,
          loading: false,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (disposed || requestVersionRef.current !== requestVersion) {
          return;
        }

        const message = getErrorMessage(error);
        logger.warn("[useWorkspaceProviderConfigFile] 读取 provider 配置路径失败", {
          workspacePath,
          provider,
          scope: mythicHarnessServiceScope,
          error: message,
        });
        setState({
          path: null,
          exists: false,
          loading: false,
          error: message,
        });
      });

    return () => {
      disposed = true;
    };
  }, [
    mythicHarnessTaskService,
    mythicHarnessServiceScope,
    enabled,
    provider,
    refreshVersion,
    workspacePath,
  ]);

  // Bugfix: provider 配置状态会继续作为 Shell/Header/Menu props 透传。
  // 字段未变时复用返回对象，避免父级无关重渲让下游 memo 组件误判配置状态变化。
  return useMemo(
    () => ({
      ...state,
      refresh,
    }),
    [refresh, state],
  );
}
