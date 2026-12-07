import { create } from "zustand";
import type { ISubagentsService } from "@mythic-harness/services";
import {
  normalizeAgentProviderToMythicHarnessAgent,
  type AgentSummary,
  type AgentsCapability,
  type MythicHarnessProvider,
} from "@mythic-harness/shared";
import { logger } from "@/logger.js";
import { getServiceAuthorityId } from "@/store/serviceAuthorityKey.js";

export interface SubagentsContextSnapshot {
  workspacePath: string;
  provider: MythicHarnessProvider;
  agents: AgentSummary[];
  capability: AgentsCapability | null;
  loading: boolean;
  loaded: boolean;
  error: string | null;
}

interface SubagentsContextStoreState {
  contexts: Record<string, SubagentsContextSnapshot>;
  initialize: (
    workspacePath: string,
    provider: MythicHarnessProvider,
    subagentsService: ISubagentsService,
    _unused?: string,
  ) => Promise<void>;
  refresh: (
    workspacePath: string,
    provider: MythicHarnessProvider,
    subagentsService: ISubagentsService,
    _unused?: string,
  ) => Promise<void>;
  setEnabled: (
    workspacePath: string,
    provider: MythicHarnessProvider,
    agentId: string,
    enabled: boolean,
    subagentsService: ISubagentsService,
    _unused?: string,
  ) => Promise<void>;
}

const inFlightLoads = new Map<string, ReturnType<ISubagentsService["list"]>>();
const latestRequestIds = new Map<string, number>();
let nextRequestId = 0;

export function getSubagentsContextKey(
  workspacePath: string,
  provider: MythicHarnessProvider,
  _unused: string | null | undefined,
  subagentsService: ISubagentsService,
): string {
  const authority = getServiceAuthorityId(subagentsService);
  return `${authority}::${workspacePath}::${normalizeAgentProviderToMythicHarnessAgent(provider)}`;
}

function updateContext(
  state: SubagentsContextStoreState,
  key: string,
  update: SubagentsContextSnapshot,
): Pick<SubagentsContextStoreState, "contexts"> {
  return { contexts: { ...state.contexts, [key]: update } };
}

function loadAgents(
  key: string,
  workspacePath: string,
  provider: MythicHarnessProvider,
  subagentsService: ISubagentsService,
  _unused?: string,
  bypassCache = false,
): ReturnType<ISubagentsService["list"]> {
  if (!bypassCache) {
    const current = inFlightLoads.get(key);
    if (current) return current;
  }
  const request = subagentsService
    .list({ workspacePath, provider })
    .finally(() => {
      if (inFlightLoads.get(key) === request) inFlightLoads.delete(key);
    });
  inFlightLoads.set(key, request);
  return request;
}

async function loadContext(
  params: {
    workspacePath: string;
    provider: MythicHarnessProvider;
    subagentsService: ISubagentsService;
    bypassCache: boolean;
  },
  set: (
    updater: (state: SubagentsContextStoreState) => Partial<SubagentsContextStoreState>,
  ) => void,
  get: () => SubagentsContextStoreState,
): Promise<void> {
  const provider = normalizeAgentProviderToMythicHarnessAgent(params.provider);
  const key = getSubagentsContextKey(
    params.workspacePath,
    provider,
    undefined,
    params.subagentsService,
  );
  const existing = get().contexts[key];
  const requestId = ++nextRequestId;
  latestRequestIds.set(key, requestId);
  set((state) =>
    updateContext(state, key, {
      workspacePath: params.workspacePath,
      provider,
      agents: existing?.agents ?? [],
      capability: existing?.capability ?? null,
      loading: existing?.loaded !== true,
      loaded: existing?.loaded ?? false,
      error: null,
    }),
  );
  try {
    const result = await loadAgents(
      key,
      params.workspacePath,
      provider,
      params.subagentsService,
      undefined,
      params.bypassCache,
    );
    if (latestRequestIds.get(key) !== requestId) return;
    set((state) =>
      updateContext(state, key, {
        workspacePath: params.workspacePath,
        provider,
        agents: result.agents,
        capability: result.capability,
        loading: false,
        loaded: true,
        error: null,
      }),
    );
  } catch (error) {
    if (latestRequestIds.get(key) !== requestId) return;
    const message = error instanceof Error ? error.message : String(error);
    logger.error("[subagents] workspace context load failed", {
      workspacePath: params.workspacePath,
      provider,
      error: message,
    });
    set((state) =>
      updateContext(state, key, {
        ...(state.contexts[key] ?? {
          workspacePath: params.workspacePath,
          provider,
          agents: [],
          capability: null,
          loaded: false,
        }),
        loading: false,
        error: message,
      }),
    );
  }
}

export const useSubagentsContextStore = create<SubagentsContextStoreState>((set, get) => ({
  contexts: {},
  async initialize(workspacePath, provider, subagentsService, _unused) {
    const key = getSubagentsContextKey(
      workspacePath,
      provider,
      undefined,
      subagentsService,
    );
    // Bugfix：多个可见 pane 会各自挂载 Subagents 消费者。旧单例把“当前 workspace”
    // 当成全局可变字段，跨 workspace pane 会互相触发 initialize；按 workspaceKey+provider
    // 分桶后，每个 effect 只订阅自己的稳定快照。
    if (get().contexts[key]) return;
    await loadContext(
      { workspacePath, provider, subagentsService, bypassCache: false },
      set,
      get,
    );
  },
  async refresh(workspacePath, provider, subagentsService, _unused) {
    await loadContext(
      { workspacePath, provider, subagentsService, bypassCache: true },
      set,
      get,
    );
  },
  async setEnabled(workspacePath, provider, agentId, enabled, subagentsService, _unused) {
    try {
      await subagentsService.setEnabled({ agentId, enabled });
      await get().refresh(workspacePath, provider, subagentsService, undefined);
    } catch (error) {
      const key = getSubagentsContextKey(
        workspacePath,
        provider,
        undefined,
        subagentsService,
      );
      const message = error instanceof Error ? error.message : String(error);
      set((state) => {
        const existing = state.contexts[key];
        return existing
          ? updateContext(state, key, { ...existing, loading: false, error: message })
          : {};
      });
    }
  },
}));
