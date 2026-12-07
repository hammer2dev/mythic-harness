/**
 * settings-scope 合同：设置页 Scope 菜单只覆盖本机「用户」与本机项目。
 * 远程设备设置已下线；保留 Scope key 形状以兼容插件商店与既有调用。
 */
import type { IServiceAccessor } from "@mythic-harness/services";
import type { ConfigWorkspaceTarget } from "@/workspace-config-catalog/index.js";

export type { ConfigWorkspaceTarget, IServiceAccessor };

export type SettingsScopeDevice = { kind: "local" };

export interface SettingsScopeOption {
  key: string;
  kind: "user" | "workspace";
  target?: ConfigWorkspaceTarget;
}

export interface SettingsScopeGroup {
  device: SettingsScopeDevice;
  options: SettingsScopeOption[];
}

export interface SettingsScopeContext {
  targets: readonly ConfigWorkspaceTarget[];
}

export type SettingsScopeResolution =
  | {
      status: "ready";
      key: string;
      kind: "user";
      device: SettingsScopeDevice;
    }
  | {
      status: "ready";
      key: string;
      kind: "workspace";
      device: SettingsScopeDevice;
      target: ConfigWorkspaceTarget;
    }
  /** 选中的项目已关闭：回退到本机「用户」。 */
  | { status: "missing"; key: string; fallbackKey: string };

/** 选中设备的「用户」目标：ready 时分区用这组服务和锚点路径读写用户级配置。 */
export type SettingsUserScope =
  | {
      status: "ready";
      target: ConfigWorkspaceTarget;
      unscopedServices: IServiceAccessor;
      cacheAuthorityKey?: string;
    }
  | { status: "connecting" }
  | { status: "unavailable" };

export interface SettingsScopeState {
  groups: SettingsScopeGroup[];
  selectedScopeKey: string;
  setSelectedScopeKey(key: string): void;
  resolution: SettingsScopeResolution;
  device: SettingsScopeDevice;
  deviceTargets: ConfigWorkspaceTarget[];
  user: SettingsUserScope;
}
