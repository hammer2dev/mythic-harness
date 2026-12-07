import type { IServiceAccessor } from "@mythic-harness/services";
import { useMemo } from "react";
import { useOptionalServices, useServices } from "@/hooks/useServices.js";

export interface WorkspaceServicesResolution {
  services: IServiceAccessor;
  attachmentSessionId: null;
  isRemoteTarget: false;
  connectionKind: "local-ready";
  rpcReady: true;
}

/**
 * 工作区服务解析。
 *
 * 远程工作区下线后，所有 workspace 都由当前窗口的本地 Host 提供；保留解析结果
 * 结构可以让调用方在同一处处理启动等待与 RPC 就绪语义，但不再存在远端分支。
 */
export function useWorkspaceServicesResolution(
  _workspacePath: string | null | undefined,
  _preferredAttachmentSessionId?: string | null,
  _unusedIdentity?: string | null,
  _remoteTarget?: unknown,
  _options?: { unscopedServices?: IServiceAccessor; forceUnscoped?: boolean },
): WorkspaceServicesResolution {
  const services = useServices();
  return useMemo(
    () => ({
      services,
      attachmentSessionId: null,
      isRemoteTarget: false,
      connectionKind: "local-ready",
      rpcReady: true,
    }),
    [services],
  );
}

export function useWorkspaceServices(
  workspacePath: string | null | undefined,
  preferredAttachmentSessionId?: string | null,
  _unused?: string | null,
  remoteTarget?: unknown,
  options?: { unscopedServices?: IServiceAccessor; forceUnscoped?: boolean },
): IServiceAccessor {
  return useWorkspaceServicesResolution(
    workspacePath,
    preferredAttachmentSessionId,
    undefined,
    remoteTarget,
    options,
  ).services;
}

export function useBaseWorkspaceServices(): IServiceAccessor {
  return useServices();
}

export function useOptionalBaseWorkspaceServices(): IServiceAccessor | null {
  return useOptionalServices();
}
