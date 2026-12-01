import { getWorkspaceKey } from "@/lib/workspaceKey.js";
import type {
  ConfigWorkspaceTarget,
  SettingsScopeContext,
  SettingsScopeGroup,
  SettingsScopeResolution,
} from "@/settings-scope/contract.js";

/**
 * 设置页 Scope 的纯模型。远程设备分组已下线，只剩本机「用户」与本机项目。
 *
 * Scope key 是页面级的全局 key：
 * - `"user"`：本机「用户」（沿用旧值，E2E 与插件商店返回都依赖它）；
 * - 其他：项目 key（`getWorkspaceKey(path)`）。
 */
export const LOCAL_USER_SCOPE_KEY = "user";

export function isUserScopeKey(key: string): boolean {
  return key === LOCAL_USER_SCOPE_KEY;
}

export function getPluginWorkspaceKey(tab: ConfigWorkspaceTarget): string {
  return getWorkspaceKey(tab.workspacePath);
}

const LOCAL_DEVICE = { kind: "local" as const };

export function buildSettingsScopeGroups(context: SettingsScopeContext): SettingsScopeGroup[] {
  const options: SettingsScopeGroup["options"] = [
    { key: LOCAL_USER_SCOPE_KEY, kind: "user" },
    ...context.targets.map((target) => ({
      key: getPluginWorkspaceKey(target),
      kind: "workspace" as const,
      target,
    })),
  ];
  return [{ device: LOCAL_DEVICE, options }];
}

export function resolveSettingsScope(
  key: string,
  context: SettingsScopeContext,
): SettingsScopeResolution {
  if (isUserScopeKey(key)) {
    return { status: "ready", key: LOCAL_USER_SCOPE_KEY, kind: "user", device: LOCAL_DEVICE };
  }
  const target = context.targets.find((candidate) => getPluginWorkspaceKey(candidate) === key);
  return target
    ? { status: "ready", key, kind: "workspace", device: LOCAL_DEVICE, target }
    : { status: "missing", key, fallbackKey: LOCAL_USER_SCOPE_KEY };
}
