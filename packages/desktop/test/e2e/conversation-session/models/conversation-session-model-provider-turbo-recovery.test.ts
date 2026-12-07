import { skipOccupationOnboardingIfPresent } from "#e2e/helpers/occupation-onboarding";
import { ModelConfig } from "@mythic-harness/provider";
import { NodePersonalProviderConfigRepository } from "@mythic-harness/provider-node";
import { clearAppData, getE2EAppDataPaths } from "#e2e/helpers/desktop-app";
import {
  assertUpstreamRequestCapture,
  assertUpstreamThoughtLevelCapture,
  waitForUpstreamNetworkCapture,
} from "#e2e/helpers/upstream-capture";
import {
  UPSTREAM_MODEL,
  UPSTREAM_SECONDARY_MODEL,
  UPSTREAM_PROVIDER_ID,
  selectUpstreamProviderModelById,
  selectUpstreamThoughtLevelValue,
} from "#e2e/helpers/upstream-provider";
import {
  restartIntoWorkspace,
  restartIntoWorkspacePreservingProfile,
  seedGlobalAgentReasoningLevel,
  seedPersistedModelSelection,
  seedReplayProvider,
  waitForDraftThoughtLevelState,
  waitForSelectedModel,
} from "#e2e/helpers/model-provider-restart";
import {
  E2E_REPLY_TOKEN,
  prepareV4ConversationE2E,
  sendV4Prompt,
  setV4ComposerText,
  waitForV4ComposerText,
  waitForV4TimelineContaining,
} from "#e2e/helpers/v4-conversation";

const TURBO_PROVIDER_ID = "e2e-turbo-api-key";
const TURBO_PROVIDER_NAME = "Turbo API Key E2E";
const TURBO_MODEL = "GLM-5-Turbo";
const TURBO_DRAFT_TEXT = "E2E_TURBO_RESTART_DRAFT";

describe("模型 Provider Turbo 重启恢复 E2E", () => {
  after(async () => {
    await browser.electron.restoreAllMocks();
    await clearAppData();
  });

  before(async () => {
    await skipOccupationOnboardingIfPresent();
  });

  beforeEach(async () => {
    await prepareV4ConversationE2E({ skipProvider: true });
  });

  for (const binary of [false, true]) {
    it(`${binary ? "binary" : "sole enabled"} effort status presentation`, async function () {
      this.timeout(180000);
      await seedPersistedModelSelection({
        providerId: UPSTREAM_PROVIDER_ID,
        modelId: UPSTREAM_MODEL,
        reasoningLevel: "enabled",
      });
      await restartIntoWorkspace({
        afterElectronProcessExit: async () => {
          const repository = new NodePersonalProviderConfigRepository({
            filePath: getE2EAppDataPaths().configFile,
            pollingIntervalMs: false,
          });
          try {
            await repository.update((current) => ({
              ...current,
              models: current.models.setExact(
                UPSTREAM_PROVIDER_ID,
                UPSTREAM_MODEL,
                ModelConfig.fromData({
                  enabled: true,
                  optionSpecs: {
                    reasoningLevel: { values: binary ? ["disabled", "enabled"] : ["enabled"] },
                  },
                }),
              ),
            }));
          } finally {
            repository.dispose();
          }
          await seedGlobalAgentReasoningLevel("enabled");
        },
      });
      await selectUpstreamProviderModelById(UPSTREAM_SECONDARY_MODEL);
      await selectUpstreamProviderModelById(UPSTREAM_MODEL);
      await waitForSelectedModel(UPSTREAM_PROVIDER_ID, UPSTREAM_MODEL);
      const trigger = $('[data-testid="chat-model-select-trigger"]');
      await trigger.click();
      if (binary) {
        const slider = $('[data-testid="composer-thought-slider"]');
        await slider.waitForDisplayed();
        expect(await slider.getAttribute("max")).toBe("1");
        await slider.click();
        await browser.keys("Home");
        await browser.waitUntil(async () => (await slider.getValue()) === "0");
        expect(await slider.getAttribute("aria-valuetext")).toMatch(/Off|关闭/);
        await browser.keys("End");
        await browser.waitUntil(async () => (await slider.getValue()) === "1");
        expect(await slider.getAttribute("aria-valuetext")).toMatch(/On|开启/);
      } else {
        await $('[data-testid="composer-thought-value"]').waitForDisplayed();
        expect(await $('[data-testid="composer-thought-value"]').getText()).toMatch(/On|开启/);
        expect(await $('[data-testid="composer-thought-slider"]').isExisting()).toBe(false);
        expect(await $('[data-testid="composer-effort-shortcut"]').isExisting()).toBe(false);
      }
      expect(await $('[data-testid="composer-thought-switch"]').isExisting()).toBe(false);
      await browser.keys("Escape");
      await browser.waitUntil(
        async () => (await trigger.getAttribute("aria-expanded")) === "false",
      );
      await waitForSelectedModel(UPSTREAM_PROVIDER_ID, UPSTREAM_MODEL);
    });
  }

  it("I35/MP-T01: Turbo off 重启后保持二态思考能力", async function () {
    this.timeout(180000);
    await restartWithTurboProviderFixture();
    await selectTurboBeforeRestart("disabled");
    await restartIntoWorkspacePreservingProfile();
    await waitForV4ComposerText(TURBO_DRAFT_TEXT, "重启后未恢复 Turbo 草稿");
    await waitForSelectedModel(TURBO_PROVIDER_ID, TURBO_MODEL);
    await waitForDraftThoughtLevelState({ current: "disabled", values: ["disabled", "enabled"] });
  });

  it("I36/MP-T02: Turbo enabled 重启后首发保持模型和思考档位", async function () {
    this.timeout(180000);
    await restartWithTurboProviderFixture();
    await selectTurboBeforeRestart("enabled");
    await restartIntoWorkspacePreservingProfile();
    await waitForV4ComposerText(TURBO_DRAFT_TEXT, "重启后未恢复 Turbo 草稿");
    await waitForSelectedModel(TURBO_PROVIDER_ID, TURBO_MODEL);
    await waitForDraftThoughtLevelState({ current: "enabled", values: ["disabled", "enabled"] });
    const marker = "E2E_MODEL_PROVIDER_RESTART_T02";
    const prompt = `${marker}: Reply with exactly "${E2E_REPLY_TOKEN}" and no other text.`;
    await sendV4Prompt(prompt);
    await waitForV4TimelineContaining(E2E_REPLY_TOKEN);
    const capture = await waitForUpstreamNetworkCapture(marker);
    assertUpstreamRequestCapture(capture, { expectedText: prompt, model: TURBO_MODEL });
    assertUpstreamThoughtLevelCapture(capture, "enabled");
  });

  it("I37/MP-T03: Turbo 二态连续切换时模型保持稳定", async function () {
    this.timeout(180000);
    await prepareTurboDraft("disabled");
    for (const thoughtLevel of ["enabled", "disabled"] as const) {
      const trigger = $('[data-testid="chat-model-select-trigger"]');
      await trigger.click();
      const slider = $('[data-testid="composer-thought-slider"]');
      await slider.waitForDisplayed();
      expect(await $('[data-testid="composer-thought-switch"]').isExisting()).toBe(false);
      expect(await $('[data-testid="composer-thought-endpoints"]').isExisting()).toBe(false);
      await slider.click();
      await browser.keys(thoughtLevel === "enabled" ? "End" : "Home");
      await browser.waitUntil(
        async () => (await slider.getValue()) === (thoughtLevel === "enabled" ? "1" : "0"),
      );
      expect(await trigger.getAttribute("aria-expanded")).toBe("true");
      await waitForSelectedModel(TURBO_PROVIDER_ID, TURBO_MODEL);
      await waitForDraftThoughtLevelState({
        current: thoughtLevel,
        values: ["disabled", "enabled"],
      });
      await browser.performActions([
        {
          type: "pointer",
          id: "effort-outside",
          parameters: { pointerType: "mouse" },
          actions: [
            { type: "pointerMove", duration: 0, x: 4, y: 100 },
            { type: "pointerDown", button: 0 },
            { type: "pointerUp", button: 0 },
          ],
        },
      ]);
      await browser.releaseActions();
      await browser.waitUntil(
        async () => (await trigger.getAttribute("aria-expanded")) === "false",
      );
    }
  });
});

async function prepareTurboDraft(thoughtLevel: "disabled" | "enabled") {
  await restartWithTurboProviderFixture();
  await selectTurboDraft(thoughtLevel);
}

async function restartWithTurboProviderFixture() {
  await restartIntoWorkspace({
    afterElectronProcessExit: () =>
      seedReplayProvider({
        apiFormat: "anthropic-messages",
        id: TURBO_PROVIDER_ID,
        models: [{ id: TURBO_MODEL, reasoningLevel: { values: ["disabled", "enabled"] } }],
        name: TURBO_PROVIDER_NAME,
      }),
  });
}

async function selectTurboBeforeRestart(thoughtLevel: "disabled" | "enabled") {
  // 通过实际输入和选模保存草稿，重启前不写入预测的模型偏好。
  await setV4ComposerText(TURBO_DRAFT_TEXT);
  await selectTurboDraft(thoughtLevel);
}

async function selectTurboDraft(thoughtLevel: "disabled" | "enabled") {
  await selectUpstreamProviderModelById(TURBO_MODEL, {
    providerId: TURBO_PROVIDER_ID,
    providerName: TURBO_PROVIDER_NAME,
    includePlainModelFallback: false,
  });
  await selectUpstreamThoughtLevelValue(thoughtLevel === "enabled" ? "disabled" : "enabled");
  await selectUpstreamThoughtLevelValue(thoughtLevel);
  await waitForSelectedModel(TURBO_PROVIDER_ID, TURBO_MODEL);
  await waitForDraftThoughtLevelState({
    current: thoughtLevel,
    values: ["disabled", "enabled"],
  });
}
