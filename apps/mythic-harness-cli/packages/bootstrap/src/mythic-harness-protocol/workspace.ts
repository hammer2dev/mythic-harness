import { resolve } from "node:path";
import type { MythicHarnessWorkspaceRef } from "@mythic-harness/shared";

export function buildWorkspaceRef(input: {
  workspacePath: string;
}): MythicHarnessWorkspaceRef {
  return { workspaceKey: input.workspacePath, workspacePath: input.workspacePath };
}

/** 将 V4 workspaceId 还原为本地 workspace ref。 */
export function resolveWorkspaceRefFromId(workspaceId: string): MythicHarnessWorkspaceRef {
  return buildWorkspaceRef({ workspacePath: workspaceId });
}

// ── 会话 cwd 与 workspace 分离（受管 worktree，docs/git/worktree.md §1.1 / §9.3）──
// worktree 任务的 workspace key 属于项目，cwd 是 worktree。这里只做纯解析与校验，不碰存储。

/** workspace 身份（key）不变，执行路径换成 cwd。 */
export function workspaceRefWithCwd(workspace: MythicHarnessWorkspaceRef, cwd: string): MythicHarnessWorkspaceRef {
  return { workspaceKey: workspace.workspaceKey, workspacePath: cwd };
}

/**
 * 冷恢复的 workspace：Host 请求携带的本地 workspace 提供身份（key）。请求路径与持久化的
 * session 目录指向同一目录时沿用请求路径（保留当前 attachment 的路径表示，例如末尾 `/`）；
 * 指向不同目录时执行路径取持久化目录（cwd 创建后不变，I2）——worktree 任务的 Host workspace
 * 是项目主目录，沿用请求路径会让会话在主目录中恢复执行。
 */
export function resolveResumeWorkspaceRef(
  requested: MythicHarnessWorkspaceRef | undefined,
  stored: { workspaceID?: string; path?: string; directory: string },
): MythicHarnessWorkspaceRef {
  const storedPath = stored.path ?? stored.directory;
  if (!requested) {
    return buildWorkspaceRef({
      workspacePath: storedPath,
    });
  }
  if (resolve(requested.workspacePath) === resolve(storedPath)) return requested;
  return { ...requested, workspacePath: storedPath };
}
