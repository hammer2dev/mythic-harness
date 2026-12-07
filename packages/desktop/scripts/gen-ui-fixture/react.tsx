import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { FileSummaryFixture } from "./file-summary.js";
import { GenUiMessageResponse } from "../../../ui/src/gen-ui/components/GenUiMessageResponse.js";
import { ServiceProvider } from "../../../ui/src/hooks/useServices.js";
import { PlatformProvider } from "../../../ui/src/hooks/usePlatform.js";
import { TabStoreProvider } from "../../../ui/src/store/TabStoreProvider.js";
import { MythicHarnessIntlProvider } from "../../../ui/src/i18n/IntlProvider.js";
import { registerPluginUiSessionActions } from "../../../ui/src/plugin-ui/hostPrimitives.js";
import type { IServiceAccessor } from "@mythic-harness/services";
import type { GenUiStateChange } from "@mythic-harness/shared/gen-ui";
import type { PluginSandboxPortsEvent } from "@mythic-harness/shared/mcp-apps";
const harness = (window as any).harness;
const ports = new Set<(event: PluginSandboxPortsEvent) => void>();
const states = new Set<(event: GenUiStateChange) => void>();
let reads = 0,
  preparations = 0;
const messages: unknown[] = [];
const opened: string[] = [];
let gestureGate: ReturnType<typeof Promise.withResolvers<void>> | undefined;
let gesturePending = false;
let rejectOpen = false;
const taskListeners = new Set<(event: unknown) => void>();
let activeSession = "fixture";
let documentGate: ReturnType<typeof Promise.withResolvers<void>> | undefined;
let viewTitle = "Gen UI test";
const deadlines = new Set<() => void>();
const nativeSetTimeout = window.setTimeout.bind(window);
window.setTimeout = ((run: () => void, ms?: number, ...args: unknown[]) => {
  if (ms === 300000) deadlines.add(run);
  return nativeSetTimeout(run, ms, ...args);
}) as typeof window.setTimeout;
window.addEventListener("message", (event) => {
  if (event.data?.type === "mythic-harness:plugin-sandbox-ports")
    for (const handler of ports) handler({ ...event.data, port: event.ports[0] });
  if (event.data?.type === "fixture-notification")
    for (const handler of states) handler(event.data.payload);
});
void (async () => {
  const config = await harness.config(true);
  const target = {
    workspacePath: config.root,
    sessionId: "fixture",
    path: config.path,
    instanceKey: "react:0",
  };
  const service = new Proxy(
    {},
    {
      get: (_, method) => {
        if (method === "onStateChanged")
          return (handler: (event: GenUiStateChange) => void) => {
            states.add(handler);
            return { dispose: () => states.delete(handler) };
          };
        return (input: unknown) => {
          if (method === "prepareSandbox") preparations++;
          return harness.bridge(method, input);
        };
      },
    },
  );
  const base = {
    genUiService: service,
    mythicHarnessTaskService: {
      onDynamicWorkspaceEvent: () => (listener: (event: unknown) => void) => {
        taskListeners.add(listener);
        return { dispose: () => taskListeners.delete(listener) };
      },
    },
  } as unknown as IServiceAccessor;
  const remoteServices = {
    fileService: {
      async checkFilesExist({ paths }: { paths: string[] }) {
        return paths.map((path) => ({ path, exists: true }));
      },
    },
    genUiService: {
      async readDocument(input: unknown) {
        reads++;
        await documentGate?.promise;
        return harness.remoteRead(input);
      },
    },
  } as unknown as IServiceAccessor;
  // 远程 workspace 已下线：gen-ui 夹具直接使用本地 base services，只把文件读取接到
  // harness 的受控读取上，保持 sandbox/bridge 的验证范围不变。
  const genUiService = new Proxy(base.genUiService as object, {
    get(target, method, receiver) {
      if (method === "readDocument")
        return (remoteServices.genUiService as { readDocument(input: unknown): unknown })
          .readDocument;
      return Reflect.get(target, method, receiver);
    },
  });
  const services = {
    ...base,
    fileService: remoteServices.fileService,
    genUiService,
  } as unknown as IServiceAccessor;
  const unregister = registerPluginUiSessionActions(target, {
    async sendFollowUp(message) {
      messages.push(message);
    },
  });
  const platform = {
    openExternal(url: string) {
      if (rejectOpen) throw new Error("Fixture opener failed");
      opened.push(url);
    },
    pluginSandbox: {
      supportsRetainedMove: window.mythicHarnessPluginSandbox?.supportsRetainedMove,
      copyImage: (request) => window.mythicHarnessPluginSandbox!.copyImage!(request),
      getOwnerWebContentsId: () => harness.owner(),
      disposeSandbox: (id: string, init: number) => harness.dispose(id, init),
      async consumeUserGesture(sandboxId: string) {
        const allowed = await window.mythicHarnessPluginSandbox!.consumeUserGesture(sandboxId);
        gesturePending = true;
        await gestureGate?.promise;
        gesturePending = false;
        return allowed;
      },
      onPorts(handler: (event: PluginSandboxPortsEvent) => void) {
        ports.add(handler);
        return () => {
          ports.delete(handler);
        };
      },
    },
  };
  const reactRoot = createRoot(document.getElementById("root")!);
  const mobilePlatform = { ...platform, pluginSandbox: undefined };
  let mobile = false;
  // 回归真实模型输出：从正文解析进入卡片，直接挂 GenUiCard 无法发现 directive 未识别。
  let mode: "normal" | "wide" = "wide";
  let summaryMode: "only" | "mixed" | "ordinary" | null = null;
  const renderReply = (phase: "streaming" | "complete" | "hidden") =>
    reactRoot.render(
      <MythicHarnessIntlProvider initialLocale="en-US">
        <TabStoreProvider>
          <ServiceProvider services={services}>
            <PlatformProvider platform={(mobile ? mobilePlatform : platform) as never}>
              <div id="gen-ui-scroll" style={{ height: 650, overflow: "auto" }}>
                <div className="w-full" style={{ padding: 5 }} data-conversation-selectable="true">
                  {phase !== "hidden" && (
                    <GenUiMessageResponse
                      completed={phase === "complete"}
                      streaming={phase === "streaming"}
                      messageKey="react"
                      workspacePath={target.workspacePath}
                      sessionId={activeSession}
                    >
                      {`Before view\n\n::visualize${JSON.stringify({ path: config.paths[activeSession], title: viewTitle, ...(mode === "wide" ? { mode } : {}) })}\n\nAfter view`}
                    </GenUiMessageResponse>
                  )}
                  {summaryMode && (
                    <FileSummaryFixture
                      key={summaryMode}
                      path={config.path}
                      root={config.root}
                      mode={summaryMode}
                    />
                  )}
                  <div style={{ height: 1000 }} />
                </div>
              </div>
            </PlatformProvider>
          </ServiceProvider>
        </TabStoreProvider>
      </MythicHarnessIntlProvider>,
    );
  flushSync(() => renderReply("streaming"));
  Object.assign(window, {
    showMobile: () => {
      mobile = true;
      flushSync(() => renderReply("complete"));
    },
    holdDocument: () => {
      documentGate = Promise.withResolvers<void>();
    },
    releaseDocument: () => {
      documentGate?.resolve();
      documentGate = undefined;
    },
    setViewTitle: (value: string) => {
      viewTitle = value;
      flushSync(() => renderReply("complete"));
    },
    showFileSummary: (value: typeof summaryMode) => {
      summaryMode = value;
      flushSync(() => renderReply("complete"));
    },
    holdGesture: () => {
      gestureGate = Promise.withResolvers<void>();
    },
    releaseGesture: () => {
      gestureGate?.resolve();
      gestureGate = undefined;
    },
    rejectExternalOpen: (value: boolean) => {
      rejectOpen = value;
    },
    setInlineMode: (value: "normal" | "wide") => {
      mode = value;
      flushSync(() => renderReply("complete"));
    },
    showReply: (phase: "streaming" | "complete" | "hidden") => flushSync(() => renderReply(phase)),
    disableSession: unregister,
    showTask: (session: string) => {
      activeSession = session;
      flushSync(() => renderReply("complete"));
    },
    expireOffscreen: () => {
      for (const run of deadlines) run();
      deadlines.clear();
    },
    deleteTask: (session: string) => {
      for (const listener of taskListeners)
        listener({ type: "workspace_task_list_changed", reason: "task_deleted", taskId: session });
    },
    inspectReact: () => ({
      reads,
      preparations,
      messages,
      opened,
      gesturePending,
      ports: ports.size,
      states: states.size,
      tasks: taskListeners.size,
    }),
  });
})();
