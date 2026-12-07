import { createHash, randomBytes } from "node:crypto";
import { constants, existsSync, readdirSync, statSync } from "node:fs";
import { copyFile, mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

import { stageE2EAppOutput } from "./e2e-app-output-stage.js";

/*
 * 复用构建时的共享只读快照（docs/testing/conversation-session-automatic-e2e-ci.md「复用构建时的共享快照」）。
 *
 * renderer 和官方插件模板按构建签名准备并复用。renderer 从共享快照复制到运行目录，
 * 官方插件模板用于各运行 HOME 的缓存准备。
 */

const COMPLETE_MARKER = ".mythic-harness-e2e-snapshot-complete";
const KEEP_SNAPSHOTS = 3;

/** 目录内容签名：相对路径 + 大小 + 修改时间。不读文件内容，Windows 上 6700 个文件约 0.3s */
export function directorySignature(dir: string): string {
  const hash = createHash("sha256");
  const walk = (current: string) => {
    const entries = readdirSync(current, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entry of entries) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        hash.update(`d:${relative(dir, full)}\n`);
        walk(full);
      } else {
        const info = statSync(full);
        hash.update(`f:${relative(dir, full)}:${info.size}:${Math.trunc(info.mtimeMs)}\n`);
      }
    }
  };
  walk(dir);
  return hash.digest("hex").slice(0, 16);
}

/** 单个文件的签名（大小 + 修改时间）。CLI 入口用它：同一轮里 CLI 不会重建 */
export function fileSignature(file: string): string | null {
  if (!existsSync(file)) return null;
  const info = statSync(file);
  return createHash("sha256")
    .update(`${file}:${info.size}:${Math.trunc(info.mtimeMs)}`)
    .digest("hex")
    .slice(0, 16);
}

/**
 * 取 cacheRoot/key 下的快照；没有就用 build 在临时目录里建好，再原子改名过去。
 * 多个进程同时建时只有一个改名成功，其余丢掉自己的临时目录、用已有的那份。
 * 建好后顺手清掉最旧的快照，只留最近几份；正在被别的运行使用而删不掉的跳过。
 */
export async function ensureSharedSnapshot(input: {
  cacheRoot: string;
  key: string;
  build: (dir: string) => Promise<void>;
  keep?: number;
}): Promise<string> {
  const finalDir = join(input.cacheRoot, input.key);
  if (existsSync(join(finalDir, COMPLETE_MARKER))) return finalDir;
  await mkdir(input.cacheRoot, { recursive: true });
  const tmp = join(input.cacheRoot, `.tmp-${process.pid}-${randomBytes(4).toString("hex")}`);
  try {
    await input.build(tmp);
    await writeFile(join(tmp, COMPLETE_MARKER), new Date().toISOString());
    if (existsSync(finalDir) && !existsSync(join(finalDir, COMPLETE_MARKER))) {
      // 上次建到一半就被打断的残留：没有完成标记，不能用
      await rm(finalDir, { force: true, recursive: true, maxRetries: 3 });
    }
    try {
      await rename(tmp, finalDir);
    } catch (error) {
      if (!existsSync(join(finalDir, COMPLETE_MARKER))) throw error;
    }
  } finally {
    await rm(tmp, { force: true, recursive: true, maxRetries: 3 }).catch(() => undefined);
  }
  await pruneSnapshots(input.cacheRoot, input.key, input.keep ?? KEEP_SNAPSHOTS);
  return finalDir;
}

async function pruneSnapshots(cacheRoot: string, current: string, keep: number) {
  const entries = (await readdir(cacheRoot, { withFileTypes: true })).filter(
    (e) => e.isDirectory() && !e.name.startsWith(".tmp-"),
  );
  const aged = await Promise.all(
    entries.map(async (e) => ({
      name: e.name,
      mtime: (await stat(join(cacheRoot, e.name))).mtimeMs,
    })),
  );
  aged.sort((a, b) => b.mtime - a.mtime);
  for (const old of aged.slice(keep)) {
    if (old.name === current) continue;
    await rm(join(cacheRoot, old.name), { force: true, recursive: true }).catch(() => undefined);
  }
}

/**
 * 按 runId 准备应用目录，调用方的构建锁保护共享 renderer 快照的创建和复制。
 * 每个运行拿到自己的 renderer 文件，之后共享快照被回收也可继续启动和加载资源。
 */
export async function stageE2EAppOutputWithSharedRenderer(input: {
  sourceDir: string;
  destinationDir: string;
  cacheRoot: string;
}): Promise<{ renderer: string; reused: boolean }> {
  await mkdir(input.destinationDir, { recursive: true });
  const entries = await readdir(input.sourceDir, { withFileTypes: true });
  await Promise.all(
    entries
      .filter((entry) => entry.name !== "renderer")
      .map(async (entry) => {
        const from = join(input.sourceDir, entry.name);
        const to = join(input.destinationDir, entry.name);
        if (entry.isDirectory()) return stageE2EAppOutput(from, to);
        if (!entry.isFile()) throw new Error(`Unsupported E2E app output entry: ${from}`);
        return copyFile(from, to, constants.COPYFILE_FICLONE);
      }),
  );
  const rendererSource = join(input.sourceDir, "renderer");
  if (!existsSync(rendererSource)) return { renderer: "", reused: false };
  const key = directorySignature(rendererSource);
  const existed = existsSync(join(input.cacheRoot, key, COMPLETE_MARKER));
  const renderer = await ensureSharedSnapshot({
    cacheRoot: input.cacheRoot,
    key,
    build: (dir) => stageE2EAppOutput(rendererSource, dir),
  });
  const rendererDestination = join(input.destinationDir, "renderer");
  await rm(rendererDestination, { force: true, recursive: true });
  // 运行中会反复启动 Electron。共享快照被较新的构建回收后，副本仍需完整可读。
  await stageE2EAppOutput(renderer, rendererDestination);
  return { renderer, reused: existed };
}
