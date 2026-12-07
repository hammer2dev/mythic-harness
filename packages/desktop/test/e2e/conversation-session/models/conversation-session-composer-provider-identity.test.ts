import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NodePersonalProviderConfigRepository } from "@mythic-harness/provider-node";
import {
  TID_TASK_SETTINGS_BUTTON,
  TID_CHAT_MODEL_SELECT_TRIGGER,
} from "@mythic-harness/shared/test-ids";
import {
  clearAppData,
  DEFAULT_WORKSPACE,
  getE2EAppDataPaths,
  setCurrentElectronRendererContentSize,
  restoreElectronRendererContentSize,
} from "#e2e/helpers/desktop-app";
import {
  prepareV4ConversationE2E,
  switchV4Model,
  getV4ModelConfig,
} from "#e2e/helpers/v4-conversation";
import { restartIntoWorkspacePreservingProfile } from "#e2e/helpers/model-provider-restart-runtime";
import { seedReplayProvider } from "#e2e/helpers/model-provider-restart";

import { skipOccupationOnboardingIfPresent } from "#e2e/helpers/occupation-onboarding";

const CASE_NAME = "conversation-session-composer-provider-identity";
const evidence = join(
  process.env.MYTHIC_HARNESS_E2E_ARTIFACT_DIR ?? join(process.cwd(), ".e2e-artifacts"),
  CASE_NAME,
);
async function settledSnapshot() {
  return browser.execute((testId) => {
    const trigger = document.querySelector(`[data-testid="${testId}"]`)!;
    return {
      prefix: trigger.querySelector(".composer-provider-prefix")?.textContent ?? null,
      title: trigger.querySelector("[title]")?.getAttribute("title") ?? null,
    };
  }, TID_CHAT_MODEL_SELECT_TRIGGER);
}

describe("Composer provider 身份回归", () => {
  before(async () => {
    await browser.waitUntil(
      async () =>
        browser.execute(
          (settings) =>
            Boolean(
              document.querySelector(
                `[data-testid="${settings}"], [data-testid="onboarding-page"]`,
              ),
            ),
          TID_TASK_SETTINGS_BUTTON,
        ),
      { timeout: 30000 },
    );
    await skipOccupationOnboardingIfPresent();
  });
  after(async () => {
    await clearAppData();
  });

  it("CMP02: bigmodel-api 没有 providerName 时菜单显示 provider ID，按钮显示模型名", async function () {
    this.timeout(120000);
    await prepareV4ConversationE2E();
    await restartIntoWorkspacePreservingProfile(DEFAULT_WORKSPACE, {
      afterElectronProcessExit: async () => {
        await seedReplayProvider({ id: "bigmodel-api", name: "bigmodel-api", models: ["GLM-5.3"] });
        const repo = new NodePersonalProviderConfigRepository({
          filePath: getE2EAppDataPaths().configFile,
          pollingIntervalMs: false,
        });
        try {
          await repo.update((current) => {
            const rule = current.providers.getRule("bigmodel-api")!;
            return {
              ...current,
              providers: current.providers.setRule({ ...rule, providerName: null }),
            };
          });
        } finally {
          repo.dispose();
        }
      },
    });
    await switchV4Model("bigmodel-api", "GLM-5.3", "");
    assert.equal((await getV4ModelConfig()).provider, "bigmodel-api");
    const original = await setCurrentElectronRendererContentSize(1600, 760);
    try {
      const trigger = $(`[data-testid="${TID_CHAT_MODEL_SELECT_TRIGGER}"]`);
      const provider = $(
        '[data-testid="composer-model-panel"][data-state="open"] [data-testid="composer-provider-trigger"]',
      );
      // 重启后的工作区仍可能恢复会话并收起面板。只在收起时打开，直到读取到当前供应商入口。
      let expanded: string | null = null;
      let providerText = "";
      await browser
        .waitUntil(
          async () => {
            expanded = await trigger.getAttribute("aria-expanded");
            if (expanded !== "true") {
              if (await trigger.isClickable()) await trigger.click();
              return false;
            }
            providerText = (await provider.isDisplayed()) ? await provider.getText() : "";
            return providerText.includes("bigmodel-api");
          },
          { timeout: 15000, timeoutMsg: "模型菜单未显示无名称供应商的 ID" },
        )
        .catch((cause) => {
          throw new Error(`模型菜单未显示 bigmodel-api，展开=${expanded}，供应商=${providerText}`, {
            cause,
          });
        });
      await browser.keys("Escape");
      // rolling 动画短暂保留旧标签；等待实际展示收敛，避免读取退场节点。
      await browser.waitUntil(
        async () => {
          if ((await trigger.getAttribute("aria-expanded")) === "true") return false;
          const current = await settledSnapshot();
          return current.prefix === null && current.title === "GLM-5.3";
        },
        { timeout: 5000, timeoutMsg: "模型按钮未收敛到选中的 provider 身份" },
      );
      const state = await settledSnapshot();
      await mkdir(evidence, { recursive: true });
      await writeFile(join(evidence, "nameless-provider.json"), JSON.stringify(state, null, 2));
      await browser.saveScreenshot(join(evidence, "nameless-provider.png"));
      // 合并入口按当前规格只显示模型名；Provider 身份由菜单和实际配置共同验证。
      assert.equal(state.prefix, null);
      assert.equal(state.title, "GLM-5.3");
    } finally {
      await restoreElectronRendererContentSize(original);
    }
  });
});
