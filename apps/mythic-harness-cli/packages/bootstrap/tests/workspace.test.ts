import { describe, expect, it } from "vitest";
import {
  buildWorkspaceRef,
  resolveResumeWorkspaceRef,
  resolveWorkspaceRefFromId,
  workspaceRefWithCwd,
} from "../src/mythic-harness-protocol/workspace.js";

describe("resolveWorkspaceRefFromId", () => {
  it("V4 workspaceId 按本地路径还原", () => {
    const workspaceId = "remote:wsl:Ubuntu-24.04:dev:/home/dev/coding/DEMO-ERP-NEW";
    expect(resolveWorkspaceRefFromId(workspaceId)).toEqual({
      workspaceKey: workspaceId,
      workspacePath: workspaceId,
    });
  });

  it("本地 workspacePath 保持 fallback 语义", () => {
    expect(resolveWorkspaceRefFromId("/Users/dev/workspace")).toEqual({
      workspaceKey: "/Users/dev/workspace",
      workspacePath: "/Users/dev/workspace",
    });
  });
});

describe("workspaceRefWithCwd（受管 worktree：workspace key 不变，只换执行路径）", () => {
  const project = buildWorkspaceRef({ workspacePath: "/Users/dev/project" });
  const cwd = "/Users/dev/.mythic-harness/worktrees/3f2a/project";

  it("本地 workspace：key 保持项目，workspacePath 换成 cwd", () => {
    expect(workspaceRefWithCwd(project, cwd)).toEqual({
      workspaceKey: "/Users/dev/project",
      workspacePath: cwd,
    });
  });
});

describe("resolveResumeWorkspaceRef（冷恢复：身份取 Host，路径取存储 cwd）", () => {
  const stored = { directory: "/Users/dev/.mythic-harness/worktrees/3f2a/project" };

  it("Host 携带本地 workspace：key 取请求，路径取存储目录", () => {
    expect(
      resolveResumeWorkspaceRef(buildWorkspaceRef({ workspacePath: "/Users/dev/project" }), stored),
    ).toEqual({
      workspaceKey: "/Users/dev/project",
      workspacePath: stored.directory,
    });
  });

  it("没有请求 workspace：按存储重建", () => {
    expect(resolveResumeWorkspaceRef(undefined, stored)).toEqual(
      buildWorkspaceRef({ workspacePath: stored.directory }),
    );
  });

  it("请求路径与存储目录是同一目录：沿用当前 attachment 的路径表示", () => {
    const requested = buildWorkspaceRef({ workspacePath: "/Users/dev/project/" });
    expect(resolveResumeWorkspaceRef(requested, { directory: "/Users/dev/project" })).toBe(
      requested,
    );
  });
});
