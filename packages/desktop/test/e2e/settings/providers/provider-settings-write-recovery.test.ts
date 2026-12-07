import { ModelConfig, ModelPropertiesConfig } from "@mythic-harness/provider";
import { NodePersonalProviderConfigRepository } from "@mythic-harness/provider-node";
import { withFileLock } from "@mythic-harness/shared/node";
import {
  TID_MODEL_PROVIDER_API_KEY_INPUT,
  TID_MODEL_PROVIDER_NAV_ITEM,
  TID_MODEL_PROVIDER_ADD_MODEL_BUTTON,
  TID_TASK_SETTINGS_BUTTON,
  testId,
} from "@mythic-harness/shared/test-ids";
import {
  clearAppData,
  clickTestIdByDom,
  clickTestIdByWebDriver,
  getE2EAppDataPaths,
  readModelProviders,
} from "#e2e/helpers/desktop-app";
import { sel } from "#e2e/helpers/selectors";
import { restartIntoWorkspace, seedReplayProvider } from "#e2e/helpers/model-provider-restart";
import { prepareV4ConversationE2E } from "#e2e/helpers/v4-conversation";
import { openModelProviderSettings } from "#e2e/helpers/settings-model-provider-boundary";

describe("Todo89 Provider 配置修复入口", () => {
  after(async () => {
    await browser.electron.restoreAllMocks();
    await clearAppData();
  });

  it("W89-05 / W89-08：不完整个人模型可修复；添加失败保留草稿", async function () {
    this.timeout(120_000);
    const providerId = "todo89-repair";
    const modelId = "glm-todo89-repair";
    await prepareV4ConversationE2E({ skipProvider: true });
    const repository = new NodePersonalProviderConfigRepository({
      filePath: getE2EAppDataPaths().configFile,
      pollingIntervalMs: false,
    });
    try {
      await restartIntoWorkspace({
        afterElectronProcessExit: async () => {
          await seedReplayProvider({
            id: providerId,
            name: "Todo89 Repair",
            apiKey: "e2e-only",
            models: [modelId],
          });
          await repository.update((current) => ({
            ...current,
            models: current.models.setExact(
              providerId,
              modelId,
              (current.models.getExact(providerId, modelId) ?? new ModelConfig({})).overlay(
                new ModelConfig({ properties: new ModelPropertiesConfig({ contextWindow: null }) }),
              ),
            ),
          }));
        },
      });
      await clickTestIdByDom(TID_TASK_SETTINGS_BUTTON);
      await openModelProviderSettings();
      await clickTestIdByDom(testId(TID_MODEL_PROVIDER_NAV_ITEM, `custom:${providerId}`));
      const row = () => $(`[data-model-provider-model-id="${modelId}"]`);
      const edit = () => row().$("button:has(svg.lucide-pencil)");
      await edit().waitForClickable({ timeout: 15000 });
      await edit().click();
      const context = $('[data-model-settings-group="tokens"] input');
      await context.setValue("123456");
      await $('[data-model-settings-footer="true"]')
        .$('.//button[normalize-space(.)="Save" or normalize-space(.)="保存"]')
        .click();
      await browser.waitUntil(
        async () =>
          (await repository.read()).models.getExact(providerId, modelId)?.properties
            ?.contextWindow === 123456,
        { timeout: 15000 },
      );
      await $('[data-model-settings-footer="true"]').waitForExist({
        reverse: true,
        timeout: 15000,
      });
      await edit().click();
      expect(await context.getValue()).toBe("123456");
      await $('[data-model-settings-footer="true"]')
        .$('.//button[normalize-space(.)="Cancel" or normalize-space(.)="取消"]')
        .click();
      await row().$('[role="switch"]').click();
      await browser.waitUntil(
        async () =>
          (await repository.read()).models.getExact(providerId, modelId)?.enabled === false,
        { timeout: 15000 },
      );
      expect(
        (await repository.read()).models.getExact(providerId, modelId)?.properties?.contextWindow,
      ).toBe(123456);
      await clickTestIdByWebDriver(TID_MODEL_PROVIDER_ADD_MODEL_BUTTON);
      const addDialog = $(sel("model-catalog-add-dialog"));
      const manualId = addDialog.$("form > input:last-of-type");
      const save = addDialog.$('button[type="submit"]');
      await manualId.setValue(modelId);
      expect(await manualId.getValue()).toBe(modelId);
      expect(await save.isEnabled()).toBe(false);

      const pendingModelId = "glm-todo89-pending";
      await manualId.setValue(pendingModelId);
      await withFileLock(getE2EAppDataPaths().configFile, async () => {
        await save.click();
        const error = addDialog.$('[role="alert"]');
        await error.waitForDisplayed({ timeout: 15_000 });
        expect(await error.getText()).toMatch(/Some models could not be saved|模型保存失败/);
        expect(await manualId.getValue()).toBe(pendingModelId);
      });
      expect((await repository.read()).providers.get(providerId)?.personalModelIds).toEqual([
        modelId,
      ]);
      expect((await repository.read()).models.getExact(providerId, pendingModelId)).toBeUndefined();
      await addDialog.$('[data-slot="dialog-close"]').click();
      await addDialog.waitForExist({ reverse: true });
      await row().$("button:has(svg.lucide-trash-2)").click();
      await browser.waitUntil(
        async () =>
          !(await repository.read()).providers.get(providerId)?.personalModelIds?.includes(modelId),
        { timeout: 15000 },
      );
      expect((await repository.read()).models.getExact(providerId, modelId)).toBeUndefined();
      await browser.waitUntil(
        async () => /已删除|deleted/i.test(await browser.execute(() => document.body.innerText)),
        { timeout: 15000, timeoutMsg: "删除模型应显示删除成功而非保存成功" },
      );

      // 持有真实配置文件锁，确保失焦写入在点击「完成」时还没有完成。
      const apiKey = "e2e-after-save";
      const dialog = () => $(sel("model-provider-dialog"));
      await withFileLock(getE2EAppDataPaths().configFile, async () => {
        await dialog().$(sel(TID_MODEL_PROVIDER_API_KEY_INPUT)).setValue(apiKey);
        await clickTestIdByWebDriver("model-provider-dialog-done");
        await dialog().$(sel("model-provider-dialog-done")).waitForEnabled({
          reverse: true,
          timeout: 3_000,
        });
        expect(await dialog().isDisplayed()).toBe(true);
      });
      await dialog().waitForExist({ reverse: true, timeout: 15_000 });
      expect(
        (await readModelProviders()).find((provider) => provider.id === providerId)?.apiKey,
      ).toBe(apiKey);
    } finally {
      repository.dispose();
    }
  });
});
