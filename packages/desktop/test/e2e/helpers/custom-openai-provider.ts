import { TID_MODEL_PROVIDER_ADD_MODEL_BUTTON } from "@mythic-harness/shared/test-ids";
import {
  DEFAULT_WORKSPACE,
  clickTestIdByDom,
  readModelProviders,
  resolveE2EProviderRuntimeBaseUrl,
  waitForWorkspaceApp,
  type E2EModelProviderSnapshot,
} from "./desktop-app.js";
import {
  resolveSeededReplayBaseUrl,
  seedCustomOpenAIChatCompletionsProvider,
  seedCustomAnthropicMessagesProvider,
  type SeedCustomOpenAIProviderOptions,
} from "./custom-openai-provider-store.js";
import { getUpstreamApiKey } from "./upstream-provider.js";
import { reloadElectronSessionSafely } from "./e2e-electron-reload.js";
import { createAndConfigurePersonalProvider } from "./personal-provider-settings.js";
import {
  addModelThroughCatalog,
  saveProviderModelMetadataDialog,
} from "./provider-model-metadata-dialog.js";
import {
  leaveModelProviderSettings,
  openModelProviderSettings,
} from "./settings-model-provider-boundary.js";

export { seedCustomOpenAIChatCompletionsProvider, saveProviderModelMetadataDialog };
export { seedCustomAnthropicMessagesProvider };

interface CreateCustomOpenAIProviderOptions {
  apiFormat?: "openai-chat-completions" | "anthropic-messages";
  baseURL?: string;
  modelId: string;
  providerName: string;
}

export async function restartWithSeededOpenAIProviders(
  providers: readonly SeedCustomOpenAIProviderOptions[],
) {
  const seededProviders: E2EModelProviderSnapshot[] = [];
  await reloadElectronSessionSafely(browser, {
    afterElectronProcessExit: async () => {
      // Bug 根因：运行中的 Host 可能在测试写入期间刷新 Personal Config。
      // 每个 spec 已有独立 HOME，但同一 HOME 内仍必须等旧 Electron/Host/Agent 全退出，
      // 再原子地建立下一次启动读取的唯一 Personal Provider Config。
      for (const provider of providers) {
        seededProviders.push(await seedCustomOpenAIChatCompletionsProvider(provider));
      }
    },
  });
  await waitForWorkspaceApp(DEFAULT_WORKSPACE, 30_000);
  return seededProviders;
}

export async function createCustomOpenAIChatCompletionsProvider({
  apiFormat: explicitApiFormat,
  baseURL: explicitBaseURL,
  modelId,
  providerName,
}: CreateCustomOpenAIProviderOptions) {
  const baseURL = explicitBaseURL?.trim() || (await resolveSeededReplayBaseUrl());
  if (!baseURL) {
    throw new Error(
      "没有找到已 seed 的 replay provider Base URL，无法新增 OpenAI-compatible provider",
    );
  }

  await openModelProviderSettings();
  await createAndConfigurePersonalProvider({
    apiFormat: explicitApiFormat ?? "openai-chat-completions",
    apiKey: getUpstreamApiKey(),
    baseURL,
    providerName,
  });

  await clickTestIdByDom(TID_MODEL_PROVIDER_ADD_MODEL_BUTTON, {
    timeout: 15000,
    timeoutMsg: "新增 provider 添加模型按钮没有出现",
  });
  await addModelThroughMetadataDialog(modelId);

  return waitForCreatedOpenAIProvider(providerName, baseURL, modelId, explicitApiFormat);
}

export async function refreshSeededOpenAIProvidersThroughSettings(
  providerNames: readonly string[],
  options: { workspacePath?: string | null } = {},
) {
  // 根因：全局草稿可处于未分类目录，设置返回不会跳到固定 MythicHarnessProject；旧 helper 因此白等 30 秒。
  // 记录调用时的导航 owner，显式指定返回目标的调用仍保持原语义。
  const workspacePath =
    options.workspacePath ||
    (await browser.execute(
      () =>
        (
          window as Window & {
            __mythicHarnessTabStoreE2E?: { getState?: () => { activeWorkspacePath?: string | null } };
          }
        ).__mythicHarnessTabStoreE2E?.getState?.().activeWorkspacePath ?? null,
    )) ||
    DEFAULT_WORKSPACE;
  await openModelProviderSettings();
  try {
    await browser.waitUntil(
      async () =>
        browser.execute(() => {
          const button = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
            (candidate) => {
              const aria = candidate.getAttribute("aria-label")?.trim() ?? "";
              const text = candidate.innerText.trim();
              const label = aria || text;
              return (
                (label === "Refresh" || label === "刷新") &&
                candidate.offsetParent !== null &&
                !candidate.disabled &&
                candidate.getAttribute("aria-busy") !== "true"
              );
            },
          );
          if (!button) {
            return false;
          }
          button.click();
          return true;
        }),
      {
        timeout: 30000,
        timeoutMsg: "设置页模型供应商刷新按钮没有进入可点击状态",
      },
    );
  } catch (error) {
    const debug = await browser.execute(() => ({
      buttons: Array.from(document.querySelectorAll<HTMLButtonElement>("button"))
        .map((button) => ({
          aria: button.getAttribute("aria-label"),
          busy: button.getAttribute("aria-busy"),
          disabled: button.disabled,
          visible: button.offsetParent !== null,
        }))
        .filter((button) => /refresh|刷新/i.test(button.aria ?? "")),
      text: document.body.innerText.replace(/\s+/g, " ").slice(0, 500),
    }));
    throw new Error(`${String(error)}; debug=${JSON.stringify(debug)}`);
  }
  await browser.waitUntil(
    async () =>
      browser.execute((expectedNames) => {
        const bodyText = document.body?.innerText ?? "";
        return expectedNames.every((name) => bodyText.includes(name));
      }, providerNames),
    {
      timeout: 30000,
      timeoutMsg: `设置页没有刷新出 direct seed 的 provider: ${providerNames.join(", ")}`,
    },
  );
  // 修复原因：direct seed 修改的是 Personal Config 文件；进程 Registry 已经水合后，
  // 单纯进入设置页只会复用当前 View。必须走真实刷新按钮触发 Config/Registry 重读，
  // 不能依赖页面挂载时机碰运气。
  await leaveModelProviderSettings();
  await waitForWorkspaceApp(workspacePath, 30000);
}

async function addModelThroughMetadataDialog(modelId: string) {
  // 当前产品先打开 catalog 选择/手动输入弹窗，添加即持久化；不再有“直接填模型 ID”的 metadata 弹窗。
  await addModelThroughCatalog(modelId);
}

async function waitForCreatedOpenAIProvider(
  providerName: string,
  baseURL: string,
  modelId: string,
  apiFormat: CreateCustomOpenAIProviderOptions["apiFormat"] = "openai-chat-completions",
) {
  let latestProviders: E2EModelProviderSnapshot[] = [];
  await browser.waitUntil(
    async () => {
      latestProviders = await readModelProviders();
      const provider = latestProviders.find((candidate) => candidate.name === providerName);
      return Boolean(
        provider &&
        provider.apiFormat === apiFormat &&
        provider.defaultKind ===
          (apiFormat === "anthropic-messages" ? "anthropic" : "openai-compatible") &&
        provider.apiKey.trim() === getUpstreamApiKey() &&
        hasEndpoint(provider, baseURL) &&
        resolveE2EProviderRuntimeBaseUrl(provider) === baseURL &&
        hasModel(provider, modelId),
      );
    },
    {
      timeout: 30000,
      timeoutMsg: `新增 provider 没有保存到本地配置: ${providerName}`,
    },
  );

  const provider = latestProviders.find((candidate) => candidate.name === providerName);
  if (!provider) {
    throw new Error(`新增 provider 等待后仍不存在: ${providerName}`);
  }
  return provider;
}

function hasEndpoint(provider: E2EModelProviderSnapshot, baseURL: string) {
  return Object.values(provider.endpoints ?? {}).some((value) => {
    if (typeof value !== "string") {
      return false;
    }
    return value.trim() === baseURL;
  });
}

function hasModel(provider: E2EModelProviderSnapshot, modelId: string) {
  return provider.models.some((model) =>
    typeof model === "string" ? model === modelId : model.id === modelId,
  );
}
