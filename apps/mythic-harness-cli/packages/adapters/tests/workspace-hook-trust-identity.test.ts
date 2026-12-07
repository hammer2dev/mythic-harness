// Hook Trust identity 的 CLI adapter（docs/specs/workspace-hook-trust.md D23）。
// 用真实 git 临时仓库 + 受管 worktree 布局 <dataBaseDir>/.mythic-harness/worktrees/<4hex>/<repo> 验证：
// - 受管 worktree 与其子目录归一为源仓库中的对应路径；
// - 源仓库、非受管路径及反向链接不匹配的 worktree 保留自身路径。
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { resolveWorkspaceHookTrustIdentityForWorkspace } from "../src/config/index.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];
const BUCKET = "3f2a";
const REPO = "repo";

afterEach(async () => {
  await Promise.all(roots.splice(0).map((path) => rm(path, { recursive: true, force: true })));
});

async function git(cwd: string, ...args: string[]): Promise<void> {
  await execFileAsync(
    "git",
    ["-c", "user.name=Mythic-Harness Test", "-c", "user.email=test@example.com", ...args],
    { cwd },
  );
}

/** 源仓库提交一条 workspace Hook，再按受管布局创建 detached worktree。 */
async function managedWorktreeFixture() {
  // macOS 临时目录 /var 是 /private/var 的软链；resolver 按 realpath 判定，fixture 也用 realpath。
  const root = await realpath(await mkdtemp(join(tmpdir(), "mythic-harness-hook-trust-identity-")));
  roots.push(root);
  const source = join(root, "projects", REPO);
  const dataBaseDir = join(root, "data");
  const worktree = join(dataBaseDir, ".mythic-harness", "worktrees", BUCKET, REPO);
  await mkdir(join(source, ".mythic-harness"), { recursive: true });
  await mkdir(join(source, "packages", "app"), { recursive: true });
  await writeFile(join(source, "packages", "app", "README.md"), "app\n");
  await writeFile(
    join(source, ".mythic-harness", "config.json"),
    JSON.stringify({
      hooks: {
        enabled: true,
        events: {
          SessionStart: [
            { matcher: "startup", hooks: [{ type: "command", command: "./start.sh" }] },
          ],
        },
      },
    }),
  );
  await git(source, "init", "-q");
  await git(source, "add", ".");
  await git(source, "commit", "-q", "-m", "init");
  await mkdir(join(dataBaseDir, ".mythic-harness", "worktrees", BUCKET), { recursive: true });
  await git(source, "worktree", "add", "-q", "--detach", worktree);
  return { dataBaseDir, env: { MYTHIC_HARNESS_DATA_BASE_DIR: dataBaseDir }, root, source, worktree };
}

describe("resolveWorkspaceHookTrustIdentityForWorkspace", () => {
  it("受管 worktree 及其子目录归一为源仓库中对应路径；源仓库与非受管目录保持自身路径", async () => {
    const value = await managedWorktreeFixture();
    await expect(
      resolveWorkspaceHookTrustIdentityForWorkspace({
        workspacePath: value.worktree,
        env: value.env,
      }),
    ).resolves.toBe(value.source);
    await expect(
      resolveWorkspaceHookTrustIdentityForWorkspace({
        workspacePath: join(value.worktree, "packages", "app"),
        env: value.env,
      }),
    ).resolves.toBe(join(value.source, "packages", "app"));
    await expect(
      resolveWorkspaceHookTrustIdentityForWorkspace({
        workspacePath: value.source,
        env: value.env,
      }),
    ).resolves.toBe(value.source);
    // MYTHIC_HARNESS_DATA_BASE_DIR 指向别处时，同一路径不在受管根目录下，不继承。
    await expect(
      resolveWorkspaceHookTrustIdentityForWorkspace({
        workspacePath: value.worktree,
        env: { MYTHIC_HARNESS_DATA_BASE_DIR: join(value.root, "other-data") },
      }),
    ).resolves.toBe(value.worktree);
  });

  it("伪造 gitdir 反向链接时不继承，退回 worktree 自身路径", async () => {
    const value = await managedWorktreeFixture();
    const adminDir = join(value.source, ".git", "worktrees", REPO);
    await writeFile(join(adminDir, "gitdir"), `${join(value.root, "elsewhere", ".git")}\n`);
    await expect(
      resolveWorkspaceHookTrustIdentityForWorkspace({
        workspacePath: value.worktree,
        env: value.env,
      }),
    ).resolves.toBe(value.worktree);
  });
});
