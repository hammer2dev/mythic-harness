import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { IPlatformService } from "@mythic-harness/shared";
import type { IServiceAccessor, IBroadcastService } from "@mythic-harness/services";
import type { ConversationSnapshot } from "@mythic-harness/shared/mythic-harness-protocol-v4";
import { ConversationComposer } from "@/v4/ConversationComposer.js";
import { PlatformProvider } from "@/hooks/usePlatform.js";
import { ServiceProvider } from "@/hooks/useServices.js";
import { StoreContext } from "@/store/StoreProvider.js";
import { TabStoreProvider } from "@/store/TabStoreProvider.js";
import { createMythicHarnessStore } from "@/store/index.js";
import { MythicHarnessIntlProvider } from "@/i18n/IntlProvider.js";
import { TooltipProvider } from "@/components/ui/tooltip.js";
import "@/styles.css";

const params = new URLSearchParams(location.search);
document.documentElement.className = params.get("theme") ?? "light";
const noop = () => {};
const dispose = () => ({ dispose: noop });
const broadcast = { send: async () => {}, onMessage: dispose } as unknown as IBroadcastService;
const store = createMythicHarnessStore(broadcast);
const services = {
  broadcastService: broadcast,
  settingService: { get: async () => ({}), update: async () => {} },
  mythicHarnessAgentService: { onAgentRuntimeRestarted: dispose },
  subagentsService: { list: async () => ({ agents: [], capability: null }) },
  skillsService: { list: async () => ({ skills: [] }) },
  clientConfigService: { getSnapshot: async () => ({}) },
  pluginManagementService: { getPluginReferenceCatalog: async () => ({ plugins: [] }) },
} as unknown as IServiceAccessor;
const snapshots: WeakRef<ConversationSnapshot>[] = [];
const sent: Array<{ text: string; delivery?: string }> = [];
function makeSnapshot(sessionId: string, revision: number): ConversationSnapshot {
  const snapshot = {
    protocolVersion: 1,
    sessionId,
    logEpoch: "retention",
    revision,
    seq: revision,
    control: {
      phase: "running",
      canStop: true,
      activeWorks: [],
      stopState: "idle",
      lastError: null,
    },
    inputRouting: { mode: "queue" },
    config: { provider: "fixture", model: "fixture", followupMode: "queue", mode: "build" },
    usage: {
      contextWindow: null,
      cumulative: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
    },
    queue: { items: [], autoDrain: true },
    pendingInteractions: [],
    pendingCommands: [],
    backgroundWorks: [],
    workspaceHookAdmission: null,
    workspaceMcpAdmission: null,
    rows: {
      window: [
        { kind: "assistantText", rowId: revision, text: ("history-" + revision).repeat(100000) },
      ],
      totalCount: 1,
      firstRowId: revision,
    },
  } as unknown as ConversationSnapshot;
  snapshots.push(new WeakRef(snapshot));
  return snapshot;
}
const platform = {} as IPlatformService;
function Fixture() {
  const [scope, setScope] = useState({
    sessionId: "sess_probe_retention_0",
    token: Symbol("scope"),
    text: "restored-sess_probe_retention_0",
  });
  const content = useRef(scope.text);
  const [snapshot, setSnapshot] = useState(() => makeSnapshot("sess_probe_retention_0", 0));
  Object.assign(window, {
    retentionFixture: {
      liveSnapshots: () => snapshots.flatMap((ref, index) => (ref.deref() ? [index] : [])),
      advance: () => setSnapshot((current) => makeSnapshot(scope.sessionId, current.revision + 1)),
      switchScope: () => {
        const sessionId = scope.sessionId.endsWith("0")
          ? "sess_probe_retention_1"
          : "sess_probe_retention_0";
        setScope({ sessionId, token: Symbol("scope"), text: "restored-" + sessionId });
        setSnapshot((current) => makeSnapshot(sessionId, current.revision + 1));
      },
      promote: () =>
        setScope((current) => ({ ...current, sessionId: "promoted", text: content.current })),
      indicators: (count: number) =>
        setSnapshot(
          (current) =>
            ({
              ...current,
              workspaceHookAdmission: { pendingCount: count, bundleDigest: String(count) },
              workspaceMcpAdmission: { pendingCount: count, bundleDigest: String(count) },
              backgroundWorks: Array.from({ length: count }, (_, index) => ({
                id: String(index),
                kind: "bash",
                status: "running",
              })),
            }) as ConversationSnapshot,
        ),
      sent,
    },
  });
  return (
    <PlatformProvider platform={platform}>
      <ConversationComposer
        snapshot={snapshot}
        sessionId={scope.sessionId}
        composerDraftScopeToken={scope.token}
        composerDraft={{ text: scope.text, updatedAt: 1 }}
        workspacePath="/example"
        stageComposerContent={noop}
        captureComposerContentLifecycleCommit={() => noop}
        captureComposerSubmissionDraftTransaction={() => ({
          claim: () => true,
          restore: () => ({ current: true, applied: true }),
          finalize: () => ({ current: true, applied: true }),
          release: noop,
          matchesTarget: () => false,
        })}
        persistComposerContent={noop}
        updateComposerContent={noop}
        replaceComposerDraft={noop}
        attachmentPut={async () => {
          throw new Error("No attachments in this fixture");
        }}
        onTextChange={(text) => {
          content.current = text;
        }}
        onSendText={async (text, options) => {
          sent.push({ text, delivery: options?.requestedDelivery });
          return "blocked";
        }}
        onOpenRunningBackgroundWorks={noop}
        onStop={noop}
        onSelectModel={noop}
        onSelectThought={noop}
        onSwitchMode={noop}
      />
    </PlatformProvider>
  );
}
createRoot(document.getElementById("root")!).render(
  <ServiceProvider services={services}>
    <StoreContext.Provider value={store}>
      <MythicHarnessIntlProvider initialLocale={params.get("locale") === "zh-CN" ? "zh-CN" : "en-US"}>
        <TabStoreProvider>
          <TooltipProvider>
            <Fixture />
          </TooltipProvider>
        </TabStoreProvider>
      </MythicHarnessIntlProvider>
    </StoreContext.Provider>
  </ServiceProvider>,
);
