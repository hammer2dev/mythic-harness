import { ApiKeyAccessConfig, ProviderConfig } from "@mythic-harness/provider";
import { NodePersonalProviderConfigRepository } from "@mythic-harness/provider-node";
import { TID_V4_COMPOSER_INPUT } from "@mythic-harness/shared/test-ids";
import {
  getE2EAppDataPaths,
  setInputValueByTestIdDom,
  waitForDefaultWorkspaceReady,
} from "./desktop-app.js";
import { restartIntoWorkspace } from "./model-provider-restart.js";
import {
  seedPersonalProviderConfig,
  type PersonalModelConfigSeed,
} from "./model-provider-restart-config.js";
import { skipOccupationOnboardingIfPresent } from "./occupation-onboarding.js";
import {
  clickV4Send,
  prepareV4ConversationE2E,
  sendV4Prompt,
  switchV4Model,
  waitForV4CompactMarker,
  waitForV4Pane,
} from "./v4-conversation.js";
import {
  readToolSearchRequests,
  toolSearchBlocks,
  TOOLSEARCH_DEFERRED_TOOL,
  TOOLSEARCH_NOTICE,
  TOOLSEARCH_REPLAY_HOST,
  type ToolSearchRecord,
} from "./toolsearch-provider.js";

export const TOOLSEARCH_KEY_PROVIDER = "toolsearch-coding-plan-key-e2e";
export const TOOLSEARCH_PLAIN_PROVIDER = "toolsearch-anthropic-e2e";
export const TOOLSEARCH_MODEL = "GLM-5.3";
export const TOOLSEARCH_PROVIDER_HEADER = "x-mythic-harness-e2e-toolsearch-provider";
// 官方地址会由 Agent 改写到网关；独占测试域让真实 Anthropic 请求停在回放代理。
const TOOLSEARCH_REPLAY_BASE_URL = `https://${TOOLSEARCH_REPLAY_HOST}/api/anthropic`;

export async function seedToolSearchCodingPlanKeyProvider(
  file: string,
  model: PersonalModelConfigSeed = { id: TOOLSEARCH_MODEL },
) {
  const apiKey = "e2e-toolsearch-coding-plan.test-secret";
  await seedPersonalProviderConfig(file, {
    id: TOOLSEARCH_KEY_PROVIDER,
    label: "ToolSearch Coding Plan API Key",
    apiFormat: "anthropic-messages",
    apiKey,
    baseURL: TOOLSEARCH_REPLAY_BASE_URL,
    headers: { [TOOLSEARCH_PROVIDER_HEADER]: TOOLSEARCH_KEY_PROVIDER },
    models: [model],
  });
  // Auto 的 Native 分支需要生产支持的手输套餐 Key 类型，通用 seed 默认写普通 Key。
  const repository = new NodePersonalProviderConfigRepository({
    filePath: file,
    pollingIntervalMs: false,
  });
  try {
    await repository.update((current) => {
      const rule = current.providers.getRule(TOOLSEARCH_KEY_PROVIDER)!;
      return {
        ...current,
        providers: current.providers.setRule({
          ...rule,
          config: rule.config.overlay(
            new ProviderConfig({
              access: new ApiKeyAccessConfig({ type: "zhipu-coding-plan-api-key", apiKey }),
            }),
          ),
        }),
      };
    });
  } finally {
    repository.dispose();
  }
}

export async function setupToolSearchDesktop() {
  // 新 profile 的职业引导仍需通过 UI 完成。
  await skipOccupationOnboardingIfPresent();
  // 首次启动还没有覆写供应商，等待 Agent 的 slash 目录会把播种和重启挡在就绪门外。
  await waitForDefaultWorkspaceReady(30_000);
  await restartIntoWorkspace({
    afterElectronProcessExit: async () => {
      const { configFile } = getE2EAppDataPaths();
      await seedToolSearchCodingPlanKeyProvider(configFile);
      await seedPersonalProviderConfig(configFile, {
        id: TOOLSEARCH_PLAIN_PROVIDER,
        label: "ToolSearch Plain Anthropic",
        apiFormat: "anthropic-messages",
        apiKey: "e2e-toolsearch.test-secret",
        baseURL: TOOLSEARCH_REPLAY_BASE_URL,
        headers: { [TOOLSEARCH_PROVIDER_HEADER]: TOOLSEARCH_PLAIN_PROVIDER },
        models: [{ id: TOOLSEARCH_MODEL }],
      });
    },
  });
}

export async function newToolSearchTask() {
  // 冷恢复按项目目录读取夹具；全局新建的独立 cwd 不属于该 fixture。
  await prepareV4ConversationE2E({ skipProvider: true });
  await switchV4Model(TOOLSEARCH_KEY_PROVIDER, TOOLSEARCH_MODEL, "");
}

export async function toolSearchTurn(
  prompt: string,
  expectedRequestCount = 1,
): Promise<ToolSearchRecord[]> {
  const before = (await readToolSearchRequests()).length;
  await sendV4Prompt(prompt);
  await browser.waitUntil(
    async () => (await readToolSearchRequests()).length >= before + expectedRequestCount,
    { timeout: 45_000, timeoutMsg: `${prompt} 的主请求捕获记录不足 ${expectedRequestCount} 条` },
  );
  await waitForV4Pane((s) => !s.canStop, "ToolSearch 轮未结束", 60_000);
  return (await readToolSearchRequests()).slice(before);
}

export async function compactToolSearchTask() {
  await setInputValueByTestIdDom(TID_V4_COMPOSER_INPUT, "/compact", { timeout: 15_000 });
  await clickV4Send();
  await waitForV4CompactMarker({ origin: "manual", status: "success" }, 90_000);
  await waitForV4Pane((s) => !s.canStop, "compact 未结束", 30_000);
}

export function expectToolSearchLoaded(record: ToolSearchRecord, name = TOOLSEARCH_DEFERRED_TOOL) {
  expect(record.requestJson.tools?.find((tool) => tool.name === name)?.defer_loading).toBe(true);
  expect(record.requestHeaders["anthropic-beta"]).toContain("advanced-tool-use-2025-11-20");
}

export function expectToolSearchUnloaded(
  record: ToolSearchRecord,
  name = TOOLSEARCH_DEFERRED_TOOL,
) {
  expect(record.requestJson.tools?.some((tool) => tool.name === name)).toBe(false);
  expect(record.requestJson.tools?.some((tool) => tool.name === "ToolSearch")).toBe(true);
  expect(JSON.stringify(record.requestJson.messages)).not.toContain(`"tool_name":"${name}"`);
}

export function expectToolSearchDisabled(record: ToolSearchRecord) {
  expect(
    record.requestJson.tools?.some(
      (tool) => tool.name === "ToolSearch" || tool.name === "LocalToolSearch",
    ),
  ).toBe(false);
  expect(record.requestJson.tools?.some((tool) => tool.name === TOOLSEARCH_DEFERRED_TOOL)).toBe(
    true,
  );
  expect(record.requestJson.tools?.some((tool) => "defer_loading" in tool)).toBe(false);
  expect(record.requestHeaders["anthropic-beta"] ?? "").not.toContain("advanced-tool-use");
  expect(JSON.stringify(record.requestJson.messages)).not.toContain('"type":"tool_reference"');
  expect(JSON.stringify(record.requestJson.messages)).not.toContain(TOOLSEARCH_NOTICE);
}

export function expectOneToolSearchAnnouncement(record: ToolSearchRecord) {
  expect(JSON.stringify(record.requestJson.messages).split(TOOLSEARCH_NOTICE)).toHaveLength(2);
}

export function expectToolResultPair(record: ToolSearchRecord, id: string) {
  const blocks = toolSearchBlocks(record.requestJson);
  expect(blocks.filter((block) => block.type === "tool_use" && block.id === id)).toHaveLength(1);
  expect(
    blocks.filter((block) => block.type === "tool_result" && block.tool_use_id === id),
  ).toHaveLength(1);
}
