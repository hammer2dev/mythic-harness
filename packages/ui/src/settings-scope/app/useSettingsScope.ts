import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBaseWorkspaceServices } from "@/hooks/useWorkspaceServices.js";
import { getPathLeaf } from "@/lib/path.js";
import { getWorkspaceKey } from "@/lib/workspaceKey.js";
import { logger } from "@/logger.js";
import type { SettingsScopeState, SettingsUserScope } from "@/settings-scope/contract.js";
import {
  LOCAL_USER_SCOPE_KEY,
  buildSettingsScopeGroups,
  getPluginWorkspaceKey,
  resolveSettingsScope,
} from "@/settings-scope/domain/scope.js";
import {
  useConfigWorkspaceTargets,
  type ConfigWorkspaceTarget,
} from "@/workspace-config-catalog/index.js";

/** 本机「用户」没有 workspace 时需要 home 作为插件/技能接口的 cwd 锚点。 */
function useServicesHomeDir(
  services: ReturnType<typeof useBaseWorkspaceServices>,
): string | undefined {
  const [homedir, setHomedir] = useState<string>();
  useEffect(() => {
    const info = services?.systemService?.info;
    if (!services || !info) return;
    let current = true;
    void info.call(services.systemService).then(
      (result) => {
        if (current) setHomedir(result.homedir);
      },
      (error: unknown) => {
        if (current) logger.warn("[settings-scope] 读取本机 home 目录失败", error);
      },
    );
    return () => {
      current = false;
    };
  }, [services]);
  return homedir;
}

/**
 * 设置页 Scope 的唯一状态 owner（插件 / MCP / 技能 / 命令 / 子智能体 / 钩子共用）。
 *
 * 远程设备设置已下线：只有本机「用户」与「本机项目」两种 Scope。
 */
export function useSettingsScope(params: {
  workspacePath?: string | null;
  initialScopeKey?: string;
  /** 选中的项目已关闭、回退到本机「用户」时通知（插件页沿用原有提示）。 */
  onFallback?(): void;
}): SettingsScopeState {
  const { workspacePath, initialScopeKey, onFallback } = params;
  const base = useBaseWorkspaceServices();
  const { targets, loaded } = useConfigWorkspaceTargets();
  const requestedScopeKey = useMemo(() => {
    const initial = initialScopeKey?.trim();
    // "user" 是调用方显式选择的本机用户范围（如插件商店「管理已安装」），不能当作未设置。
    // 未指定时沿用基线语义：设置页默认本机「用户」；打开项目不改变默认范围，
    // 项目范围只在入口显式传入 scope key（如 Hook「去审核」）时作为初始选择。
    return initial || LOCAL_USER_SCOPE_KEY;
  }, [initialScopeKey]);
  const [selectedScopeKey, setSelectedScopeKeyState] = useState(requestedScopeKey);
  // 项目列表是异步到达的：挂载瞬间请求的项目还不在 targets 时会先回退「用户」。
  // 记录初始意图，等目标出现后自动回到它；用户手动切过范围后不再抢回。
  const autoReturnScopeKeyRef = useRef<string | null>(
    requestedScopeKey !== LOCAL_USER_SCOPE_KEY ? requestedScopeKey : null,
  );
  const scopeSelectedByUserRef = useRef(false);
  const setSelectedScopeKey = useCallback((scopeKey: string) => {
    scopeSelectedByUserRef.current = true;
    setSelectedScopeKeyState(scopeKey);
  }, []);
  const context = useMemo(() => ({ targets }), [targets]);
  const resolution = useMemo(
    () => resolveSettingsScope(selectedScopeKey, context),
    [context, selectedScopeKey],
  );
  const missingFallbackKey = resolution.status === "missing" ? resolution.fallbackKey : null;
  useEffect(() => {
    // 只有成功读取的目录才能确认项目缺失，避免在加载或失败时丢失显式导航目标。
    if (!loaded || !missingFallbackKey) return;
    // 菜单手选或显式项目导航目标失效时都要提示；只有默认范围静默回退。
    const explicitProjectIntent = Boolean(
      initialScopeKey?.trim() && initialScopeKey.trim() !== LOCAL_USER_SCOPE_KEY,
    );
    const notify = scopeSelectedByUserRef.current || explicitProjectIntent;
    setSelectedScopeKeyState(missingFallbackKey);
    if (notify) onFallback?.();
  }, [initialScopeKey, loaded, missingFallbackKey, onFallback]);
  useEffect(() => {
    const target = autoReturnScopeKeyRef.current;
    if (!target || scopeSelectedByUserRef.current) return;
    if (!targets.some((candidate) => getPluginWorkspaceKey(candidate) === target)) return;
    autoReturnScopeKeyRef.current = null;
    setSelectedScopeKeyState(target);
  }, [targets]);
  const localHomeDir = useServicesHomeDir(base);
  // 本机「用户」需要一个本机路径作为插件/技能接口的 cwd：优先当前 workspace，
  // 其次是已打开的本机项目，最后退回 home；都没有时保持 connecting（与基线一致），
  // 不能直接判成“本机离线”阻断设置页。
  const localAnchor = useMemo<ConfigWorkspaceTarget | null>(() => {
    if (workspacePath) {
      const key = getWorkspaceKey(workspacePath);
      return (
        targets.find((target) => getPluginWorkspaceKey(target) === key) ?? {
          workspacePath,
          label: getPathLeaf(workspacePath) || workspacePath,
        }
      );
    }
    if (targets[0]) return targets[0];
    return localHomeDir ? { workspacePath: localHomeDir, label: localHomeDir } : null;
  }, [localHomeDir, targets, workspacePath]);
  const user: SettingsUserScope = useMemo(
    () =>
      localAnchor
        ? { status: "ready", target: localAnchor, unscopedServices: base }
        : { status: "connecting" },
    [base, localAnchor],
  );
  const groups = useMemo(() => buildSettingsScopeGroups(context), [context]);
  return {
    groups,
    selectedScopeKey,
    setSelectedScopeKey,
    resolution,
    device: { kind: "local" },
    deviceTargets: targets,
    user,
  };
}
