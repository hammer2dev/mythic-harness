import {
  TID_MODEL_PROVIDER_API_FORMAT_ITEM,
  TID_MODEL_PROVIDER_API_FORMAT_TRIGGER,
  TID_MODEL_PROVIDER_API_KEY_INPUT,
  TID_MODEL_PROVIDER_ADD_PROVIDER_BUTTON,
  TID_MODEL_PROVIDER_BASE_URL_INPUT,
  TID_MODEL_PROVIDER_NAME_EDIT_BUTTON,
  TID_MODEL_PROVIDER_NAME_INPUT,
  TID_MODEL_PROVIDER_NAV_ITEM,
  TID_MODEL_PROVIDER_TEMPLATE_ITEM,
  testId,
} from "@zcode/shared/test-ids";
import type { ProviderApiType } from "@zcode/provider";
import {
  clickTestIdByDom,
  clickTestIdByWebDriver,
  readModelProviders,
  setInputValueByTestIdDom,
  waitForTestIdByDom,
} from "./desktop-app.js";

export async function createAndConfigurePersonalProvider({
  apiFormat,
  apiKey,
  baseURL,
  providerName,
  templateId,
}: {
  apiFormat?: ProviderApiType;
  apiKey: string;
  baseURL: string;
  providerName: string;
  templateId?: string;
}) {
  const providerIdsBeforeCreate = new Set(
    (await readModelProviders()).map((provider) => provider.id),
  );
  // 选择模板只生成创建草稿；持久化发生在创建弹窗的 Done（finishDialog）。旧 helper 把
  // 卡片点击当成原子创建，会一直等不到新 Provider。
  const addProviderClickOptions = {
    timeout: 30_000,
    timeoutMsg: templateId
      ? "设置页没有出现从模板添加供应商入口"
      : "设置页没有出现添加自定义模型供应商入口",
  };
  await clickTestIdByDom(TID_MODEL_PROVIDER_ADD_PROVIDER_BUTTON, addProviderClickOptions);
  await clickTestIdByDom(testId(TID_MODEL_PROVIDER_TEMPLATE_ITEM, templateId ?? "custom"), {
    timeout: 15_000,
    timeoutMsg: templateId
      ? `Provider Template 选择页没有出现 ${templateId}`
      : "Provider Template 选择页没有出现自定义供应商入口",
  });
  await waitForTestIdByDom("model-provider-actions-button", {
    timeout: 15_000,
    timeoutMsg: "选择模板后没有进入新供应商创建草稿",
  });

  await $('[data-testid="model-provider-actions-button"]').click();
  await clickTestIdByDom(TID_MODEL_PROVIDER_NAME_EDIT_BUTTON);
  await setInputValueByTestIdDom(TID_MODEL_PROVIDER_NAME_INPUT, providerName, {
    timeoutMsg: "新供应商名称输入框没有出现",
  });
  await browser.execute((testId) => {
    const input = document.querySelector<HTMLInputElement>(`[data-testid="${testId}"]`);
    input?.focus();
    input?.blur();
  }, TID_MODEL_PROVIDER_NAME_INPUT);

  await setInputValueByTestIdDom(TID_MODEL_PROVIDER_BASE_URL_INPUT, baseURL, {
    timeoutMsg: "新供应商 Base URL 输入框没有出现",
  });
  await setInputValueByTestIdDom(TID_MODEL_PROVIDER_API_KEY_INPUT, apiKey, {
    timeoutMsg: "新供应商 API Key 输入框没有出现",
  });
  await browser.execute((testId) => {
    document.querySelector<HTMLInputElement>(`[data-testid="${testId}"]`)?.blur();
  }, TID_MODEL_PROVIDER_API_KEY_INPUT);

  if (apiFormat) {
    await clickTestIdByWebDriver(TID_MODEL_PROVIDER_API_FORMAT_TRIGGER, {
      timeout: 15_000,
      timeoutMsg: "新供应商 API 格式下拉没有出现",
    });
    const itemId = testId(TID_MODEL_PROVIDER_API_FORMAT_ITEM, apiFormat);
    await waitForTestIdByDom(itemId, { timeout: 15_000 });
    // Personal overlay 未写 type 时继承 Template，旧 snapshot 的默认协议不是有效配置。
    // 从实际菜单读取选中状态，避免把继承的模板协议误判为目标协议。
    if ((await $(`[data-testid="${itemId}"]`).getAttribute("data-state")) === "checked") {
      await browser.keys("Escape");
    } else {
      await clickTestIdByWebDriver(itemId, {
        timeout: 15_000,
        timeoutMsg: `新供应商 API 格式选项没有出现: ${apiFormat}`,
      });
    }
  }

  await clickTestIdByDom("model-provider-dialog-done", {
    timeout: 20_000,
    timeoutMsg: "新供应商创建弹窗没有出现完成按钮",
  });
  await browser.waitUntil(
    () => browser.execute(() => !document.querySelector('[data-testid="model-provider-dialog"]')),
    { timeout: 20_000, timeoutMsg: "新供应商创建弹窗没有关闭" },
  );

  let createdProviderId: string | undefined;
  await browser.waitUntil(
    async () => {
      const created = (await readModelProviders()).find(
        (provider) => !providerIdsBeforeCreate.has(provider.id) && provider.name === providerName,
      );
      createdProviderId = created?.id;
      return Boolean(
        created &&
        created.apiKey.trim() === apiKey &&
        Object.values(created.endpoints ?? {}).some(
          (value) => typeof value === "string" && value.trim() === baseURL,
        ),
      );
    },
    { timeout: 30_000, timeoutMsg: `新供应商连接字段没有保存完成: ${providerName}` },
  );
  if (!createdProviderId) throw new Error(`新供应商没有创建成功: ${providerName}`);
  // 创建弹窗关闭后回到列表；后续模型编辑要求详情视图，重新选中刚创建的实例。
  await clickTestIdByDom(testId(TID_MODEL_PROVIDER_NAV_ITEM, `custom:${createdProviderId}`), {
    timeout: 15_000,
    timeoutMsg: `新建的 Provider 没有进入详情: ${createdProviderId}`,
  });
}
