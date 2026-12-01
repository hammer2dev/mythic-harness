/**
 * settings-scope 标准调用示例：配置目录目录表 → 菜单分组；选中 key → 读写目标。
 */
import type { ConfigWorkspaceTarget } from "./contract.js";
import { buildSettingsScopeGroups, resolveSettingsScope } from "./index.js";

export function exampleSettingsScope(params: {
  targets: readonly ConfigWorkspaceTarget[];
  selectedScopeKey: string;
}) {
  return {
    groups: buildSettingsScopeGroups(params),
    resolution: resolveSettingsScope(params.selectedScopeKey, params),
  };
}
