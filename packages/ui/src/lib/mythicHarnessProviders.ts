import {
  MYTHIC_HARNESS_AGENT_PROVIDER,
  MYTHIC_HARNESS_AGENT_PROVIDER_LABEL,
  type MythicHarnessProvider,
} from "@mythic-harness/shared";

export const MYTHIC_HARNESS_AGENT_PROVIDERS: MythicHarnessProvider[] = [MYTHIC_HARNESS_AGENT_PROVIDER];

export const MYTHIC_HARNESS_AGENT_PROVIDER_LABELS: Record<MythicHarnessProvider, string> = {
  glm: MYTHIC_HARNESS_AGENT_PROVIDER_LABEL,
};

export function supportsMythicHarnessSessionFork(provider: MythicHarnessProvider): boolean {
  void provider;
  // 功能开关：fork 入口恢复对所有 MythicHarness provider 开放；实际可操作性仍由 task 状态、
  // assistant 目标和运行中保护 guard 控制，避免把 active/failed 分支暴露为可 fork。
  return true;
}

export function shouldHideMythicHarnessSessionForkAction(provider: MythicHarnessProvider): boolean {
  return !supportsMythicHarnessSessionFork(provider);
}
