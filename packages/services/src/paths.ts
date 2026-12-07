/* path 规则集中维护：旧 task 快照与 provider 配置路径仍在这里收口。 */
import { lstatSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, rmdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { basename, join, win32 } from "node:path";
import { homedir } from "node:os";
import { readAssignedCredentialsFile } from "@mythic-harness/shared/credential-security";
import {
  DATA_BASE_DIR_FORBIDDEN_WINDOWS_INSTALL_DIR_ERROR_CODE,
  DATA_BASE_DIR_TARGET_HAS_APP_DATA_ERROR_CODE,
} from "@mythic-harness/shared";
import { withAtomicFileLock } from "#src/fs/atomicFileUtils.js";

let _dataBaseDir: string | null = null;
export const MYTHIC_HARNESS_WINDOWS_APP_INSTALL_DIR_ENV = "MYTHIC_HARNESS_WINDOWS_APP_INSTALL_DIR";
const defaultDataBaseDir =
  process.env.MYTHIC_HARNESS_DATA_BASE_DIR?.trim() || process.env.HOME?.trim() || homedir();

export interface DataBaseDirTargetValidationOptions {
  platform?: NodeJS.Platform | string;
  env?: Record<string, string | undefined>;
  appInstallDir?: string | null;
}

export type DataBaseDirTargetValidationResult =
  | { ok: true }
  | {
      ok: false;
      code: typeof DATA_BASE_DIR_FORBIDDEN_WINDOWS_INSTALL_DIR_ERROR_CODE;
      forbiddenDir: string;
    };

/** Set the base directory for app data (replaces homedir() prefix). */
export function setDataBaseDir(dir: string | null): void {
  _dataBaseDir = dir?.trim() || null;
}

/** 依次使用 bootstrap 选定值、环境变量、进程 HOME 和系统 home。 */
export function getDataBaseDir(): string {
  // 服务实例会启动后台刷新任务；若每次调用都动态读取 HOME，
  // 测试或宿主切换环境变量后，旧实例可能把数据写到新实例目录。
  return _dataBaseDir ?? defaultDataBaseDir;
}

/** {dataBaseDir}/.mythic-harness */
export function getMythicHarnessDataRootDir(): string {
  return join(getDataBaseDir(), ".mythic-harness");
}

/** 启动预热使用的工作目录；实际对话通过项目服务分配目录。 */
export function getConversationWorkspaceDir(): string {
  return join(getMythicHarnessDataRootDir(), "workspace", "default");
}

/** {dataBaseDir}/.mythic-harness/v2 */
export function getAppConfigDir(): string {
  return join(getMythicHarnessDataRootDir(), "v2");
}

export function getBootstrapSettingsFilePath(): string {
  // Main 启动读取与设置服务写入使用同一 home，避免独立实例启动时读错设置。
  const home =
    process.env.MYTHIC_HARNESS_DESKTOP_HOME_DIR?.trim() ||
    process.env.HOME?.trim() ||
    process.env.USERPROFILE?.trim() ||
    homedir();
  return join(home, ".mythic-harness", "v2", "setting.json");
}

/**
 * 本进程读写的凭据文件，所有凭据读写方的唯一解析入口。
 * 进程装配的 MYTHIC_HARNESS_CREDENTIALS_FILE 优先（只有使用自有凭据库的 Source Server Core 设置，
 * 其 Agent 继承）；否则为 {appConfigDir}/credentials.json。调用时读取，不在模块加载时缓存。
 */
export function getCredentialsFilePath(): string {
  return readAssignedCredentialsFile(process.env) ?? join(getAppConfigDir(), "credentials.json");
}

/**
 * Agent 侧用户级默认指令（个性化）文件的 home 解析。
 * 必须与 CLI adapter（apps/mythic-harness-cli/packages/adapters/src/context/index.ts 的
 * resolveUserHomeDir）保持完全一致：只认 HOME/USERPROFILE。不能改用
 * MYTHIC_HARNESS_DATA_BASE_DIR（CLI 读该文件时忽略它）或 MYTHIC_HARNESS_DESKTOP_HOME_DIR
 * （agent 子进程不认），否则 App 写的文件和 Agent 读的文件会分叉。
 */
export function resolveAgentUserInstructionsHomeDir(env: NodeJS.ProcessEnv = process.env): string {
  const envHome = env.HOME?.trim() || env.USERPROFILE?.trim();
  return envHome && envHome.length > 0 ? envHome : homedir();
}

/** `{home}/.mythic-harness/AGENTS.md`：用户自定义指令（个性化）的唯一事实源文件。 */
export function getAgentUserInstructionsFilePath(env: NodeJS.ProcessEnv = process.env): string {
  return join(resolveAgentUserInstructionsHomeDir(env), ".mythic-harness", "AGENTS.md");
}

export async function readUserCliStorageDir(home: string): Promise<string | undefined> {
  try {
    const userConfigFile = join(home, ".mythic-harness", "cli", "config.json");
    const config = JSON.parse(await readFile(userConfigFile, "utf8")) as {
      storage?: { dir?: unknown };
    } | null;
    const dir = config?.storage?.dir;
    return typeof dir === "string" ? dir : undefined;
  } catch {
    return undefined;
  }
}

function readEnvValue(env: Record<string, string | undefined>, key: string): string | undefined {
  const direct = env[key]?.trim();
  if (direct) {
    return direct;
  }

  const lowerKey = key.toLowerCase();
  for (const [candidateKey, value] of Object.entries(env)) {
    if (candidateKey.toLowerCase() !== lowerKey) {
      continue;
    }
    const trimmed = value?.trim();
    if (trimmed) {
      return trimmed;
    }
  }

  return undefined;
}

function normalizeWindowsComparablePath(pathValue: string): string | null {
  const trimmed = pathValue.trim();
  if (!trimmed) {
    return null;
  }

  const normalized = win32.normalize(trimmed).replace(/[\\/]+$/, "");
  if (!normalized) {
    return null;
  }

  return win32
    .resolve(normalized)
    .replace(/[\\/]+$/, "")
    .toLowerCase();
}

function isWindowsPathEqualOrInside(pathValue: string, rootValue: string): boolean {
  const normalizedPath = normalizeWindowsComparablePath(pathValue);
  const normalizedRoot = normalizeWindowsComparablePath(rootValue);
  if (!normalizedPath || !normalizedRoot) {
    return false;
  }

  return normalizedPath === normalizedRoot || normalizedPath.startsWith(`${normalizedRoot}\\`);
}

function collectWindowsForbiddenAppInstallDirs(
  options: Required<Pick<DataBaseDirTargetValidationOptions, "env">> &
    Pick<DataBaseDirTargetValidationOptions, "appInstallDir">,
): string[] {
  const env = options.env;
  const programFiles = readEnvValue(env, "ProgramFiles");
  const programFilesX86 = readEnvValue(env, "ProgramFiles(x86)");
  const programW6432 = readEnvValue(env, "ProgramW6432");
  const localAppData = readEnvValue(env, "LOCALAPPDATA");
  const candidates = [
    options.appInstallDir,
    readEnvValue(env, MYTHIC_HARNESS_WINDOWS_APP_INSTALL_DIR_ENV),
    programFiles ? win32.join(programFiles, "Mythic-Harness") : null,
    programFilesX86 ? win32.join(programFilesX86, "Mythic-Harness") : null,
    programW6432 ? win32.join(programW6432, "Mythic-Harness") : null,
    localAppData ? win32.join(localAppData, "Programs", "Mythic-Harness") : null,
  ];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const candidate of candidates) {
    const normalized =
      typeof candidate === "string" ? normalizeWindowsComparablePath(candidate) : null;
    if (!candidate || !normalized || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    result.push(candidate);
  }

  return result;
}

export function validateDataBaseDirTarget(
  targetBaseDir: string,
  options: DataBaseDirTargetValidationOptions = {},
): DataBaseDirTargetValidationResult {
  if ((options.platform ?? process.platform) !== "win32") {
    return { ok: true };
  }

  for (const forbiddenDir of collectWindowsForbiddenAppInstallDirs({
    env: options.env ?? process.env,
    appInstallDir: options.appInstallDir ?? null,
  })) {
    if (isWindowsPathEqualOrInside(targetBaseDir, forbiddenDir)) {
      return {
        ok: false,
        code: DATA_BASE_DIR_FORBIDDEN_WINDOWS_INSTALL_DIR_ERROR_CODE,
        forbiddenDir,
      };
    }
  }

  return { ok: true };
}

export function getExportLogStageDir(): string {
  return join(getMythicHarnessDataRootDir(), "export-log-stage");
}

export function getExportLogDir(): string {
  return join(getMythicHarnessDataRootDir(), "export-log");
}

export function getFeedbackRootDir(): string {
  return join(getMythicHarnessDataRootDir(), "feedback");
}

export function getFeedbackAttachmentDir(): string {
  return join(getFeedbackRootDir(), "attachments");
}

export function getFeedbackLogArchiveDir(): string {
  return join(getFeedbackRootDir(), "logs");
}

export function getGitCheckpointIndexRootDir(): string {
  return join(getMythicHarnessDataRootDir(), "git-checkpoint-index");
}

/** ~/.mythic-harness/v2/tasks-index.sqlite */
export function getTasksIndexDatabasePath(): string {
  return join(getAppConfigDir(), "tasks-index.sqlite");
}

/** workspace 级身份键：远程优先使用 workspacePath，本地回退 workspacePath。 */
function getWorkspaceKey(workspacePath: string): string {
  return workspacePath;
}

/** 与 MythicHarness session 持久化一致：使用 workspaceKey 的 SHA-256 前 12 位 */
export function getWorkspaceHash(workspacePath: string): string {
  return createHash("sha256")
    .update(getWorkspaceKey(workspacePath))
    .digest("hex")
    .slice(0, 12);
}

/** ~/.mythic-harness/v2/sessions/{workspaceHash} */
function getTaskSessionDir(workspacePath: string): string {
  return join(getAppConfigDir(), "sessions", getWorkspaceHash(workspacePath));
}

/** ~/.mythic-harness/v2/sessions/{workspaceHash}/{taskId}.json */
export function getLegacyTaskSessionSnapshotPath(
  workspacePath: string,
  taskId: string,
): string {
  return join(getTaskSessionDir(workspacePath), `${taskId}.json`);
}

/** ~/.mythic-harness/v2/sessions/{workspaceHash}/{taskId}.deleted.json */
export function getLegacyDeletedTaskSessionSnapshotPath(
  workspacePath: string,
  taskId: string,
): string {
  return join(getTaskSessionDir(workspacePath), `${taskId}.deleted.json`);
}

function isBootstrapSettingsEntry(name: string): boolean {
  return name === "setting.json" || name.startsWith("setting.json.");
}

async function hasDirectoryContent(
  path: string,
  ignore: (name: string) => boolean = () => false,
): Promise<boolean> {
  try {
    return (await readdir(path)).some((name) => !ignore(name));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return false;
    if (code === "ENOTDIR") return true;
    throw error;
  }
}

/** 复制 App v2 并提交路径。凭据登记或提交失败时撤回本次复制，允许重试。 */
export async function copyDataDirectory(
  oldBaseDir: string,
  newBaseDir: string,
  commit: () => Promise<void>,
): Promise<void> {
  const oldDir = join(oldBaseDir, ".mythic-harness", "v2");
  const targetRoot = join(newBaseDir, ".mythic-harness");
  const newDir = join(targetRoot, "v2");
  await mkdir(targetRoot, { recursive: true });
  await withAtomicFileLock(join(targetRoot, "v2-migration"), async () => {
    // 逐文件跳过同名项会保留目标 SQLite 主文件，却可能把源 WAL 复制过去。
    if (
      (await hasDirectoryContent(newDir, isBootstrapSettingsEntry)) ||
      (await hasDirectoryContent(join(targetRoot, "workspace")))
    ) {
      throw Object.assign(new Error(DATA_BASE_DIR_TARGET_HAS_APP_DATA_ERROR_CODE), {
        code: DATA_BASE_DIR_TARGET_HAS_APP_DATA_ERROR_CODE,
      });
    }

    const staging = await mkdtemp(join(targetRoot, ".v2-copy-"));
    const published: string[] = [];
    try {
      await cp(oldDir, staging, {
        recursive: true,
        filter: (source) => {
          // 引导设置及原子写入的临时文件留在应用 home。
          if (isBootstrapSettingsEntry(basename(source))) return false;
          // 非提权 Windows 无法复制符号链接。消失的源文件交给 cp 报错并回滚。
          try {
            return !lstatSync(source).isSymbolicLink();
          } catch {
            return true;
          }
        },
      });
      await mkdir(newDir, { recursive: true });
      for (const entry of await readdir(staging)) {
        const destination = join(newDir, entry);
        await rename(join(staging, entry), destination);
        published.push(destination);
      }
      await rmdir(staging);
      await commit();
    } catch (error) {
      // 只撤回本次发布的文件，不删除目标原有的引导设置或 CLI 数据。
      await Promise.all(
        [staging, ...published].map((path) => rm(path, { recursive: true, force: true })),
      );
      throw error;
    }
  });
}
