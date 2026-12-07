/**
 * plugin-host-queries 标准调用示例：App 校验 plugins/readUserOptions 的结果，
 * 或把失败的 data 按稳定码分支（不读错误文本）。
 */
import {
  MYTHIC_HARNESS_PLUGIN_READ_USER_OPTIONS_ERROR_CODES,
  mythicHarnessPluginQueryErrorDataSchema,
  mythicHarnessPluginsReadUserOptionsResultSchema,
  type MythicHarnessPluginsReadUserOptionsResult,
} from "./contract.js";

export function exampleReadUserOptionsResult(raw: unknown): MythicHarnessPluginsReadUserOptionsResult {
  // 值里可能有敏感值：只交给本插件的扩展，不打日志。
  return mythicHarnessPluginsReadUserOptionsResultSchema.parse(raw);
}

export function exampleIsPluginNotFound(errorData: unknown): boolean {
  const parsed = mythicHarnessPluginQueryErrorDataSchema.safeParse(errorData);
  return (
    parsed.success && parsed.data.code === MYTHIC_HARNESS_PLUGIN_READ_USER_OPTIONS_ERROR_CODES.pluginNotFound
  );
}
