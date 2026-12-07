export const MYTHIC_HARNESS_BUILTIN_PROVIDER_CONFIG_FILE_ENV = "MYTHIC_HARNESS_BUILTIN_PROVIDER_CONFIG_FILE";
export const MYTHIC_HARNESS_BUILTIN_PROVIDER_BUNDLED_CONFIG_FILE_ENV =
  "MYTHIC_HARNESS_BUILTIN_PROVIDER_BUNDLED_CONFIG_FILE";
export const MYTHIC_HARNESS_PERSONAL_PROVIDER_CONFIG_FILE_ENV = "MYTHIC_HARNESS_PERSONAL_PROVIDER_CONFIG_FILE";
export const PERSONAL_PROVIDER_CONFIG_FILE_NAME = "provider_config.json";

export interface NodeProviderRuntimePaths {
  readonly mythicHarnessBuiltinFilePath: string;
  readonly personalFilePath: string;
}

export function createNodeProviderRuntimePathEnv(
  paths: NodeProviderRuntimePaths,
): Record<string, string> {
  return {
    [MYTHIC_HARNESS_BUILTIN_PROVIDER_CONFIG_FILE_ENV]: paths.mythicHarnessBuiltinFilePath,
    [MYTHIC_HARNESS_PERSONAL_PROVIDER_CONFIG_FILE_ENV]: paths.personalFilePath,
  };
}

export function resolveNodeProviderRuntimePaths(
  env: Readonly<Record<string, string | undefined>>,
): NodeProviderRuntimePaths | null {
  const mythicHarnessBuiltinFilePath = env[MYTHIC_HARNESS_BUILTIN_PROVIDER_CONFIG_FILE_ENV]?.trim();
  const personalFilePath = env[MYTHIC_HARNESS_PERSONAL_PROVIDER_CONFIG_FILE_ENV]?.trim();
  if (!mythicHarnessBuiltinFilePath && !personalFilePath) return null;
  if (!mythicHarnessBuiltinFilePath || !personalFilePath) {
    throw new Error("Mythic-Harness Built-in 与 Personal Provider Config 路径必须同时提供");
  }
  return Object.freeze({ mythicHarnessBuiltinFilePath, personalFilePath });
}
