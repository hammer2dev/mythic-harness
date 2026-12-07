import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  clearHoistedPatchedDependencyTargets,
  resolvePatchedDependencyPackageName,
} from "../bootstrap-patched-dependencies.mjs";

test("解析 scoped 与普通 patched dependency key", () => {
  assert.equal(
    resolvePatchedDependencyPackageName("@arms/rum-electron@0.0.3"),
    "@arms/rum-electron",
  );
  assert.equal(resolvePatchedDependencyPackageName("vitest@4.1.7"), "vitest");
});

test("桌面打包收集同版本依赖时仍遍历后续节点展开的子树", async () => {
  const require = createRequire(import.meta.url);
  const { PnpmNodeModulesCollector } = require(
    "app-builder-lib/out/node-module-collector/pnpmNodeModulesCollector.js",
  );
  const collector = new PnpmNodeModulesCollector(".", {});
  const lookups = [];
  collector.locateFromDepOrRoot = async (name) => {
    lookups.push(name);
    return null;
  };
  const version = "1.0.0";
  const workspaceNode = (transitive) => ({
    version,
    dependencies: { shared: { version, dependencies: { transitive } } },
  });

  await collector.collectDepsRecursively({
    dependencies: {
      first: workspaceNode({ version, dedupedDependenciesCount: 1 }),
      second: workspaceNode({ version }),
    },
  });

  assert.ok(collector.allDependencies.has(`transitive@${version}`));
  assert.equal(lookups.filter((name) => name === "shared").length, 1);
});

test("bootstrap install 前只清理 hoisted patched dependency 目标", async () => {
  const rootDir = await mkdtemp(join(tmpdir(), "mythic-harness-bootstrap-patch-"));
  try {
    const packageJsonPath = join(rootDir, "package.json");
    await writeFile(
      packageJsonPath,
      JSON.stringify({
        pnpm: {
          patchedDependencies: {
            "@arms/rum-electron@0.0.3": "patches/arms.patch",
            "vitest@4.1.7": "patches/vitest.patch",
          },
        },
      }),
    );
    await mkdir(join(rootDir, "node_modules/@arms/rum-electron"), {
      recursive: true,
    });
    await mkdir(join(rootDir, "node_modules/vitest"), { recursive: true });
    await mkdir(join(rootDir, "node_modules/unrelated"), { recursive: true });

    const removed = await clearHoistedPatchedDependencyTargets({
      rootDir,
      packageJsonPath,
    });

    assert.deepEqual(removed.sort(), ["@arms/rum-electron", "vitest"]);
    await assert.rejects(access(join(rootDir, "node_modules/@arms/rum-electron")));
    await assert.rejects(access(join(rootDir, "node_modules/vitest")));
    await access(join(rootDir, "node_modules/unrelated"));
  } finally {
    await rm(rootDir, { recursive: true, force: true });
  }
});
