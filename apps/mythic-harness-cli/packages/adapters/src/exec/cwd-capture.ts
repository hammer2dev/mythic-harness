import { mkdirSync, readFileSync, realpathSync, statSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  gitBashPathToWindowsPath,
  type ExecutionCommand,
  type ExecutionRequest,
  type ExecutionShellDialect,
  windowsPathToGitBashPath,
} from "@mythic-harness/contracts";
import { decodeExecutionOutputBuffer } from "./outputEncoding.js";

export interface CwdCapturePlan {
  command: ExecutionCommand;
  cwdFilePath?: string;
}

export function createCwdCapturePlan(
  request: ExecutionRequest,
  options: {
    dialect: ExecutionShellDialect;
    platform: NodeJS.Platform;
  },
): CwdCapturePlan {
  if (request.captureCwdAfterSuccess !== true || request.command.mode !== "shell") {
    return { command: request.command };
  }

  const cwdCaptureDir = tmpdir();
  mkdirSync(cwdCaptureDir, { recursive: true });
  const cwdFilePath = join(cwdCaptureDir, `mythic-harness-${crypto.randomUUID()}-cwd`);

  // 每次 Bash 仍启动新 shell。成功后只把最终目录通过文件写回主进程。
  // 默认 shell、hooks、background command 不走这个分支，避免改变其它执行面。
  const wrappedCommand =
    options.dialect === "cmd"
      ? createWindowsCmdCwdCaptureCommand(request.command.command, cwdFilePath)
      : createPosixCwdCaptureCommand(
          request.command.command,
          options.dialect === "git-bash" ? windowsPathToGitBashPath(cwdFilePath) : cwdFilePath,
          options.dialect,
        );

  return {
    command: {
      ...request.command,
      command: wrappedCommand,
    },
    cwdFilePath,
  };
}

function createPosixCwdCaptureCommand(
  command: string,
  cwdFilePath: string,
  dialect: ExecutionShellDialect,
): string {
  // Git Bash mounts the Windows temp directory at /tmp, which has no drive prefix to translate.
  const pwd = dialect === "git-bash" ? "builtin pwd -P -W" : "pwd -P";
  return [
    command,
    "__mythicHarness_status=$?",
    `if [ "$__mythicHarness_status" -eq 0 ]; then ${pwd} > ${shellQuote(cwdFilePath)}; fi`,
    'exit "$__mythicHarness_status"',
  ].join("\n");
}

function createWindowsCmdCwdCaptureCommand(command: string, cwdFilePath: string): string {
  // cmd /c ignores the capture commands after a newline. An adjacent && preserves echo's output.
  return `${command}&&(cd >${cmdQuote(cwdFilePath)} & exit /b 0) 2>nul`;
}

export function readCapturedCwd(
  cwdFilePath: string | undefined,
  options: { dialect: ExecutionShellDialect; legacyOutputEncoding?: string | null },
): string | undefined {
  if (!cwdFilePath) return undefined;
  try {
    const value = decodeExecutionOutputBuffer(
      readFileSync(cwdFilePath),
      options.dialect === "cmd" ? options.legacyOutputEncoding : null,
    ).replace(/\r?\n$/u, "");
    if (!value) return undefined;
    const hostValue = normalizeCapturedCwdForHost(value, options.dialect);
    const stats = statSync(hostValue);
    if (!stats.isDirectory()) return undefined;
    return realpathSync.native(hostValue);
  } catch {
    return undefined;
  } finally {
    try {
      unlinkSync(cwdFilePath);
    } catch {
      // cwd 捕获只影响内部会话状态，清理失败不能影响工具结果。
    }
  }
}

export function normalizeCapturedCwdForHost(
  value: string,
  dialect: ExecutionShellDialect,
): string {
  return dialect === "git-bash" ? gitBashPathToWindowsPath(value) : value;
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function cmdQuote(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}
