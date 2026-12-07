import { materializeMythicHarnessBuiltinProviderConfig } from "@mythic-harness/services/node";

declare const __MYTHIC_HARNESS_BUILTIN_PROVIDER_CONFIG_JSON__: string | undefined;

export interface MaterializeBundledMythicHarnessBuiltinProviderConfigOptions {
  readonly environmentConfigRoot: string;
  readonly content: string;
}

/** 返回构建时嵌入远端 Server 的 MythicHarness Built-in Provider Config。 */
export function readBundledMythicHarnessBuiltinProviderConfig(): string {
  if (typeof __MYTHIC_HARNESS_BUILTIN_PROVIDER_CONFIG_JSON__ !== "string") {
    throw new Error("当前构建未嵌入 Mythic-Harness Built-in Provider Config");
  }
  return __MYTHIC_HARNESS_BUILTIN_PROVIDER_CONFIG_JSON__;
}

/**
 * 将 MythicHarness Built-in Config 原子物化到所属环境的固定资源副本。
 * 升级前退出旧进程；不保留按内容 hash 增长的历史文件。
 */
export async function materializeBundledMythicHarnessBuiltinProviderConfig(
  options: MaterializeBundledMythicHarnessBuiltinProviderConfigOptions,
): Promise<string> {
  return materializeMythicHarnessBuiltinProviderConfig(options);
}
