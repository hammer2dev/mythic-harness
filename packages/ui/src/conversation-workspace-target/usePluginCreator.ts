import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MYTHIC_HARNESS_AGENT_PROVIDER } from "@mythic-harness/shared";
import type { CreateTaskRequest } from "@/app-shell/types.js";
import { useServices } from "@/hooks/useServices.js";
import { useMythicHarnessIntl } from "@/i18n/IntlProvider.js";
import { toast } from "@/components/ui/toast.js";
import { logger } from "@/logger.js";
import { loadPluginCreatorPrefill } from "@/settings/pluginCreatorPrefill.js";
import { isWorkspaceReadOnly } from "@/store/tabStore.js";
import { useTabStore, useTabStoreApi } from "@/store/TabStoreProvider.js";
import { usePaneLayoutStore } from "@/v4/paneLayoutStore.js";
import { resolveWorkbenchNewTaskTarget } from "@/conversation-workspace-target/workbenchTarget.js";
import { useWorkbenchGroupStore } from "@/v4/workbenchGroupStore.js";

export function usePluginCreator(
  onCreateTask: ((request?: CreateTaskRequest) => void) | undefined,
) {
  const { intl } = useMythicHarnessIntl();
  const tabStore = useTabStoreApi();
  const activeWorkspacePath = useTabStore((state) => state.activeWorkspacePath);
  const activeWorkspaceKey = useTabStore((state) => state.activeWorkspaceKey);
  const paneLayout = usePaneLayoutStore((state) => state);
  const group = useWorkbenchGroupStore((state) =>
    state.activeGroupId ? (state.groups[state.activeGroupId] ?? null) : null,
  );
  const target = resolveWorkbenchNewTaskTarget({
    activeWorkspacePath,
    activeWorkspaceKey,
    activeGroup: group,
    paneLayout,
  });
  const targetKey = target?.workspacePath || "";
  const services = useServices();
  const scope = useMemo(() => ({ active: true }), [targetKey, services, onCreateTask]);
  useEffect(() => {
    scope.active = true;
    return () => {
      scope.active = false;
    };
  }, [scope]);
  const pending = useRef<object | null>(null);
  const [busyScope, setBusyScope] = useState<object | null>(null);
  const create = useCallback(async () => {
    if (pending.current === scope || !target || !onCreateTask) return;
    const isCurrent = () => {
      const state = tabStore.getState();
      const groups = useWorkbenchGroupStore.getState();
      const current = resolveWorkbenchNewTaskTarget({
        activeWorkspacePath: state.activeWorkspacePath,
        activeWorkspaceKey: state.activeWorkspaceKey,
        activeGroup:
          groups.activeGroupId ? (groups.groups[groups.activeGroupId] ?? null) : null,
        paneLayout: usePaneLayoutStore.getState(),
      });
      return (
        scope.active &&
        (current?.workspacePath || "") === targetKey &&
        !isWorkspaceReadOnly(state, target.workspacePath)
      );
    };
    pending.current = scope;
    setBusyScope(scope);
    try {
      const prefill = await loadPluginCreatorPrefill(
        () =>
          services.skillsService.list({
            workspacePath: target.workspacePath,
            provider: MYTHIC_HARNESS_AGENT_PROVIDER,
          }),
        isCurrent,
      );
      if (prefill) {
        logger.info("[PluginCreator] 已解析创建技能", { workspaceKey: targetKey });
        onCreateTask({ ...prefill, expectedWorkspaceKey: targetKey });
      }
    } catch (error) {
      if (isCurrent()) {
        logger.warn("[PluginCreator] 创建技能不可用", {
          error: error instanceof Error ? error.message : String(error),
          workspaceKey: targetKey,
        });
        toast(intl.formatMessage({ id: "pluginCreator.unavailable" }), { variant: "warning" });
      }
    } finally {
      if (pending.current === scope) pending.current = null;
      if (scope.active) setBusyScope(null);
    }
  }, [intl, onCreateTask, services, scope, tabStore, target, targetKey]);
  return { create, busy: busyScope === scope, available: Boolean(target && onCreateTask) };
}
