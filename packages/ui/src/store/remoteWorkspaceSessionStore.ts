import type { IServiceAccessor } from "@mythic-harness/services";

/**
 * 手机 Web 远控 bridge 的会话服务注册表。
 *
 * 桌面远程工作区已下线；这个 store 只服务 Web 远控 relay 连上 desktop attachment 后
 * 把 bridge 服务暴露给渲染层，供 bridge 生命周期与断连判断使用。
 */
export interface RemoteWorkspaceSession {
  sessionId: string;
  workspacePath?: string;
  services: IServiceAccessor;
}

const sessionsById = new Map<string, RemoteWorkspaceSession>();
const sessionIdByWorkspacePath = new Map<string, string>();

export function registerRemoteWorkspaceSession(session: RemoteWorkspaceSession): void {
  sessionsById.set(session.sessionId, session);
}

export function getRemoteWorkspaceSession(
  sessionId: string | null | undefined,
): RemoteWorkspaceSession | undefined {
  return sessionId ? sessionsById.get(sessionId) : undefined;
}

export function unregisterRemoteWorkspaceSession(sessionId: string): void {
  const session = sessionsById.get(sessionId);
  sessionsById.delete(sessionId);

  if (session?.workspacePath) {
    if (sessionIdByWorkspacePath.get(session.workspacePath) === sessionId) {
      sessionIdByWorkspacePath.delete(session.workspacePath);
    }
  }
}

export function bindRemoteWorkspacePath(workspacePath: string, sessionId: string): void {
  if (!workspacePath.trim()) return;
  sessionIdByWorkspacePath.set(workspacePath, sessionId);
  const session = sessionsById.get(sessionId);
  if (session) session.workspacePath = workspacePath;
}

export function getRemoteWorkspaceSessionIdForPath(
  workspacePath: string | null | undefined,
): string | undefined {
  const trimmed = workspacePath?.trim();
  return trimmed ? sessionIdByWorkspacePath.get(trimmed) : undefined;
}
