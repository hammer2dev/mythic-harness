import { z } from "zod";
import type { CommandAgentSource } from "./command-types.js";
import type { MythicHarnessProvider } from "./mythic-harness-task-types-core.js";

export const MYTHIC_HARNESS_AGENT_PROVIDER = "glm" satisfies MythicHarnessProvider;
export const MYTHIC_HARNESS_AGENT_PROVIDER_LABEL = "Mythic-Harness Agent";
export const MYTHIC_HARNESS_COMMAND_AGENT_SOURCE = "mythicHarnessAgent" satisfies CommandAgentSource;

/**
 * 解析持久化/relay 数据时的 provider 归一 schema：
 * 已移除的第三方 provider 历史值仅作为归一化输入保留，统一收敛为 glm；
 * 其它非法值保持拒绝，与收窄前的校验边界一致。
 */
export const legacyMythicHarnessProviderSchema = z
  .enum(["claude", "opencode", "gemini", "codex", "glm"])
  .transform((): typeof MYTHIC_HARNESS_AGENT_PROVIDER => MYTHIC_HARNESS_AGENT_PROVIDER);

export const MYTHIC_HARNESS_ENABLED_AGENT_PROVIDERS = [
  MYTHIC_HARNESS_AGENT_PROVIDER,
] as const satisfies readonly MythicHarnessProvider[];

export const MYTHIC_HARNESS_COMMAND_AGENT_SOURCES = [
  MYTHIC_HARNESS_COMMAND_AGENT_SOURCE,
] as const satisfies readonly CommandAgentSource[];

export function normalizeAgentProviderToMythicHarnessAgent(
  _provider?: MythicHarnessProvider | null,
): MythicHarnessProvider {
  return MYTHIC_HARNESS_AGENT_PROVIDER;
}

export function normalizeAgentProvidersToMythicHarnessAgent(
  _providers?: ReadonlyArray<MythicHarnessProvider> | null,
): MythicHarnessProvider[] {
  return [...MYTHIC_HARNESS_ENABLED_AGENT_PROVIDERS];
}

export function normalizeCommandAgentSourceToMythicHarnessAgent(
  _agentSource?: CommandAgentSource | null,
): CommandAgentSource {
  return MYTHIC_HARNESS_COMMAND_AGENT_SOURCE;
}

export function isMythicHarnessAgentProvider(
  provider: MythicHarnessProvider | null | undefined,
): provider is typeof MYTHIC_HARNESS_AGENT_PROVIDER {
  return provider === MYTHIC_HARNESS_AGENT_PROVIDER;
}
