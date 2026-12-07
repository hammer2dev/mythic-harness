import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { MythicHarnessStdioTapDevState } from "@mythic-harness/shared";
import { getAppConfigDir } from "#src/paths.js";
import { isEffectiveDevelopmentNodeEnv } from "#src/runtime-tools/nodeEnv.js";

interface MythicHarnessStdioTapStateFile {
  enabled?: boolean;
}

export function isMythicHarnessStdioTapDevVisible(): boolean {
  return isEffectiveDevelopmentNodeEnv();
}

export function getMythicHarnessStdioTapDevDir(): string {
  return join(getAppConfigDir(), "dev");
}

export function getMythicHarnessStdioTapDevLogDir(): string {
  return join(getMythicHarnessStdioTapDevDir(), "stdio-traffic");
}

export function getMythicHarnessStdioTapDevStatePath(): string {
  return join(getMythicHarnessStdioTapDevDir(), "mythic-harness-stdio-tap.json");
}

function readStateFile(path: string): MythicHarnessStdioTapStateFile {
  if (!existsSync(path)) {
    return {};
  }

  try {
    const parsed = JSON.parse(readFileSync(path, "utf-8")) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as MythicHarnessStdioTapStateFile) : {};
  } catch {
    return {};
  }
}

export function readMythicHarnessStdioTapDevState(): MythicHarnessStdioTapDevState {
  const visible = isMythicHarnessStdioTapDevVisible();
  const statePath = getMythicHarnessStdioTapDevStatePath();
  const fileState = readStateFile(statePath);
  return {
    enabled: visible && fileState.enabled === true,
    visible,
    logDir: getMythicHarnessStdioTapDevLogDir(),
    statePath,
  };
}

export function setMythicHarnessStdioTapDevEnabled(enabled: boolean): MythicHarnessStdioTapDevState {
  const visible = isMythicHarnessStdioTapDevVisible();
  const statePath = getMythicHarnessStdioTapDevStatePath();
  mkdirSync(getMythicHarnessStdioTapDevDir(), { recursive: true });
  writeFileSync(
    statePath,
    `${JSON.stringify(
      {
        // 开发态 stdio 抓包是高频原始协议帧，只能通过显式开关写旁路文件，避免误进生产日志。
        enabled: visible && enabled,
        updatedAt: new Date().toISOString(),
      },
      null,
      2,
    )}\n`,
  );
  return readMythicHarnessStdioTapDevState();
}
