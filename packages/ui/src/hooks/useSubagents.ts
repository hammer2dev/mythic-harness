import type { MythicHarnessProvider } from "@mythic-harness/shared";
import { useCallback, useEffect, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { useServices } from "./useServices.js";
import { getSubagentsContextKey, useSubagentsContextStore } from "@/store/subagentsContextStore.js";
import { useSubagentsStore } from "@/store/subagentsStore.js";

export function useSubagents(workspacePath: string | null, provider: MythicHarnessProvider) {
  const { subagentsService } = useServices();
  const contextKey = workspacePath
    ? getSubagentsContextKey(workspacePath, provider, undefined, subagentsService)
    : null;
  const context = useSubagentsContextStore((state) =>
    contextKey ? state.contexts[contextKey] : undefined,
  );
  const initialize = useSubagentsContextStore((state) => state.initialize);
  const refreshStore = useSubagentsContextStore((state) => state.refresh);
  const setEnabledStore = useSubagentsContextStore((state) => state.setEnabled);
  const legacyContext = useSubagentsStore(
    useShallow((state) => ({
      workspacePath: state.loadedWorkspacePath,
      provider: state.loadedProvider,
      agents: state.agents,
      capability: state.capability,
      loading: state.loading,
      error: state.error,
    })),
  );
  const useLegacyContext =
    workspacePath !== null &&
    legacyContext.workspacePath === workspacePath &&
    legacyContext.provider === provider;

  useEffect(() => {
    if (!workspacePath) return;
    if (context) return;
    void initialize(workspacePath, provider, subagentsService, undefined);
  }, [
    context,
    initialize,
    provider,
    subagentsService,
    workspacePath,
  ]);

  const refresh = useCallback(async () => {
    if (!workspacePath) return;
    await refreshStore(workspacePath, provider, subagentsService, undefined);
  }, [
    provider,
    refreshStore,
    subagentsService,
    workspacePath,
  ]);

  const setEnabled = useCallback(
    async (agentId: string, enabled: boolean) => {
      if (!workspacePath) return;
      await setEnabledStore(
        workspacePath,
        provider,
        agentId,
        enabled,
        subagentsService,
        undefined,
      );
    },
    [
      provider,
      setEnabledStore,
      subagentsService,
      workspacePath,
    ],
  );

  return useMemo(
    () => ({
      agents: useLegacyContext ? legacyContext.agents : (context?.agents ?? []),
      capability: useLegacyContext ? legacyContext.capability : (context?.capability ?? null),
      loading:
        workspacePath !== null
          ? useLegacyContext
            ? legacyContext.loading
            : !context || context.loading
          : false,
      error: useLegacyContext ? legacyContext.error : (context?.error ?? null),
      refresh,
      setEnabled,
    }),
    [
      context,
      legacyContext,
      refresh,
      setEnabled,
      useLegacyContext,
      workspacePath,
    ],
  );
}
