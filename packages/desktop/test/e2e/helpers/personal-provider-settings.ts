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
} from "@mythic-harness/shared/test-ids";
import type { ProviderApiType } from "@mythic-harness/provider";
import {
  clickTestIdByDom,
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
    await selectPersonalProviderApiFormat(apiFormat);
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

async function selectPersonalProviderApiFormat(apiFormat: ProviderApiType) {
  let submittedLabel: string | null = null;
  const itemId = testId(TID_MODEL_PROVIDER_API_FORMAT_ITEM, apiFormat);
  await browser.waitUntil(
    async () => {
      const result = await browser.execute(
        (triggerId, optionId, expectedLabel) => {
          const trigger = document.querySelector<HTMLButtonElement>(`[data-testid="${triggerId}"]`);
          if (!trigger || trigger.disabled) return { label: expectedLabel, confirmed: false };
          const expanded = trigger.getAttribute("aria-expanded") === "true";
          if (expectedLabel !== null) {
            return {
              label: expectedLabel,
              confirmed: !expanded && trigger.textContent?.trim() === expectedLabel,
            };
          }
          if (!expanded) {
            trigger.focus();
            trigger.dispatchEvent(
              new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
            );
            return { label: null, confirmed: false };
          }
          const option = document.querySelector<HTMLElement>(`[data-testid="${optionId}"]`);
          if (!option) return { label: null, confirmed: false };
          // 选中项可能继承自模板。关闭菜单可以保留继承状态。
          const key = option.dataset.state === "checked" ? "Escape" : "Enter";
          const label = option.textContent?.trim() || null;
          option.focus();
          option.dispatchEvent(
            new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
          );
          return { label, confirmed: false };
        },
        TID_MODEL_PROVIDER_API_FORMAT_TRIGGER,
        itemId,
        submittedLabel,
      );
      submittedLabel = result.label;
      return result.confirmed;
    },
    { timeout: 15_000, timeoutMsg: `新供应商 API 格式未在弹窗中生效: ${apiFormat}` },
  );
}
