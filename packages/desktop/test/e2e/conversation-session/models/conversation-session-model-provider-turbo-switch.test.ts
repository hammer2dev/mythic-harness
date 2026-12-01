import { clearAppData, getE2EAppDataPaths, waitForWorkspaceApp } from "#e2e/helpers/desktop-app";
import { startConversationModelProviderReplayServer } from "#e2e/helpers/model-provider-replay";
import {
  restartIntoWorkspace,
  seedGlobalAgentReasoningLevel,
  seedPersistedModelSelection,
  seedReplayProvider,
  seedTurboAgentStartupModel,
  waitForDraftThoughtLevelState,
  waitForSelectedModel,
  waitForV4DraftModelConfig,
} from "#e2e/helpers/model-provider-restart";
import {
  selectUpstreamProviderModelById,
  selectUpstreamThoughtLevelValue,
} from "#e2e/helpers/upstream-provider";
import {
  prepareV4ConversationE2E,
  waitForV4WorkspacePresentationReady,
} from "#e2e/helpers/v4-conversation";

const CASE_NAME = "conversation-session-model-provider-turbo-switch";
const PROVIDER_ID = "e2e-turbo-switch-api-key";
const PROVIDER_NAME = "Turbo Switch API Key E2E";
const DEFAULT_MODEL = "GLM-5.2";
const TURBO_MODEL = "GLM-5-Turbo";
const DEFAULT_LEVELS = ["disabled", "high", "max"];
const TURBO_LEVELS = ["disabled", "enabled"];

type WorkspacePresentationGate = { held: number; release(): void };
type GateWindow = Window & { __turboWorkspacePresentationGate?: WorkspacePresentationGate };

describe("模型 Provider Turbo 思考档位切换 E2E", () => {
  let replay: Awaited<ReturnType<typeof startConversationModelProviderReplayServer>>;

  before(async () => {
    replay = await startConversationModelProviderReplayServer(CASE_NAME);
  });

  after(async () => {
    await browser.electron.restoreAllMocks();
    await clearAppData();
    await replay?.stop();
  });

  beforeEach(async () => {
    await prepareV4ConversationE2E({ skipProvider: true });
  });

  async function prepareDraft(modelId: string, thoughtLevel: "disabled" | "enabled" | "high") {
    await seedPersistedModelSelection({
      providerId: PROVIDER_ID,
      modelId,
      reasoningLevel: thoughtLevel,
    });
    await restartIntoWorkspace({
      afterElectronProcessExit: async () => {
        await seedReplayProvider({
          apiFormat: "anthropic-messages",
          baseURL: replay.baseUrl,
          id: PROVIDER_ID,
          name: PROVIDER_NAME,
          models: [
            { id: DEFAULT_MODEL, reasoningLevel: { values: DEFAULT_LEVELS } },
            { id: TURBO_MODEL, reasoningLevel: { values: TURBO_LEVELS } },
          ],
        });
        await seedTurboAgentStartupModel(PROVIDER_ID, modelId);
        await seedGlobalAgentReasoningLevel(thoughtLevel);
      },
    });
    await waitForSelectedModel(PROVIDER_ID, modelId);
    await waitForDraftThoughtLevelState({
      current: thoughtLevel,
      values: modelId === TURBO_MODEL ? TURBO_LEVELS : DEFAULT_LEVELS,
    });
  }

  it("I38/MP-T04: workspace 迟到回包不污染 Turbo draft 配置", async function () {
    this.timeout(180000);
    await prepareDraft(TURBO_MODEL, "disabled");
    const { workspace } = getE2EAppDataPaths();
    const stopHolding = await holdWorkspacePresentationOnReload(workspace);
    try {
      await browser.refresh();
      await waitForWorkspaceApp(workspace, 60000);
      await browser.waitUntil(
        () =>
          browser.execute(
            () => ((window as GateWindow).__turboWorkspacePresentationGate?.held ?? 0) > 0,
          ),
        { timeout: 30000, timeoutMsg: "Turbo draft did not request workspace presentation" },
      );
      await waitForSelectedModel(PROVIDER_ID, TURBO_MODEL);
      await waitForDraftThoughtLevelState({ current: "disabled", values: TURBO_LEVELS });
      await selectUpstreamThoughtLevelValue("enabled");
      await waitForDraftThoughtLevelState({ current: "enabled", values: TURBO_LEVELS });
      await browser.execute(() =>
        (window as GateWindow).__turboWorkspacePresentationGate?.release(),
      );
      await waitForV4WorkspacePresentationReady(workspace);
      await waitForSelectedModel(PROVIDER_ID, TURBO_MODEL);
      await waitForDraftThoughtLevelState({ current: "enabled", values: TURBO_LEVELS });
    } finally {
      await stopHolding();
    }
  });

  it("I39/MP-T05: GLM-5.2 到 Turbo 时原子更新思考档位", async function () {
    this.timeout(180000);
    await prepareDraft(DEFAULT_MODEL, "high");
    await selectModel(TURBO_MODEL);
    await waitForSelectedModel(PROVIDER_ID, TURBO_MODEL);
    await waitForV4DraftModelConfig({ model: TURBO_MODEL, thought: "enabled" });
    await waitForDraftThoughtLevelState({ current: "enabled", values: TURBO_LEVELS });
  });

  it("I42/MP-T06: Turbo 到 GLM-5.2 时不保留源模型 thought", async function () {
    this.timeout(180000);
    await prepareDraft(TURBO_MODEL, "enabled");
    await selectModel(DEFAULT_MODEL);
    await waitForSelectedModel(PROVIDER_ID, DEFAULT_MODEL);
    await waitForV4DraftModelConfig({ model: DEFAULT_MODEL, thought: "max" });
    await waitForDraftThoughtLevelState({ current: "max", values: DEFAULT_LEVELS });
  });
});

function selectModel(modelId: string) {
  return selectUpstreamProviderModelById(modelId, {
    providerId: PROVIDER_ID,
    providerName: PROVIDER_NAME,
    includePlainModelFallback: false,
  });
}

async function holdWorkspacePresentationOnReload(workspacePath: string) {
  // 拦住请求时序，放行后仍使用真实 Host 返回的 mode 和 slash 目录。
  const workspaceField = `"workspacePath":${JSON.stringify(workspacePath)}`.toLowerCase();
  const source = `(() => {
    const original = MessagePort.prototype.postMessage;
    const held = [];
    const workspaceWireField = ${JSON.stringify(workspaceField)};
    window.__turboWorkspacePresentationGate = {
      held: 0,
      release() {
        MessagePort.prototype.postMessage = original;
        for (const send of held.splice(0)) send();
      },
    };
    MessagePort.prototype.postMessage = function (...args) {
      const data = args[0];
      const bytes = data instanceof ArrayBuffer ? new Uint8Array(data)
        : ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : null;
      const wire = bytes ? new TextDecoder().decode(bytes).toLowerCase() : "";
      if (wire.includes("readworkspacepresentation") && wire.includes(workspaceWireField)) {
        window.__turboWorkspacePresentationGate.held += 1;
        held.push(() => Reflect.apply(original, this, args));
        return;
      }
      return Reflect.apply(original, this, args);
    };
  })();`;
  const gate = await browser.electron.execute(async (electron, source) => {
    const target = electron.BrowserWindow.getAllWindows().find((win) =>
      win.webContents.getURL().includes("/renderer/index.html"),
    );
    if (!target) throw new Error("I38 找不到 Desktop renderer");
    const debuggerSession = target.webContents.debugger;
    if (!debuggerSession.isAttached()) debuggerSession.attach("1.3");
    await debuggerSession.sendCommand("Page.enable");
    const result = await debuggerSession.sendCommand("Page.addScriptToEvaluateOnNewDocument", {
      source,
    });
    return { windowId: target.id, identifier: result.identifier as string };
  }, source);
  return async () => {
    try {
      await browser.execute(() =>
        (window as GateWindow).__turboWorkspacePresentationGate?.release(),
      );
    } finally {
      await browser.electron.execute(async (electron, { windowId, identifier }) => {
        await electron.BrowserWindow.fromId(windowId)?.webContents.debugger.sendCommand(
          "Page.removeScriptToEvaluateOnNewDocument",
          { identifier },
        );
      }, gate);
    }
  };
}
