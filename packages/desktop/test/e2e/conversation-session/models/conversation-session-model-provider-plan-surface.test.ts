import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { encodeCustomModelValue } from "@mythic-harness/shared";
import {
  TID_AUTOMATION_CREATE_MANUALLY,
  TID_AUTOMATION_CREATE_MENU,
  TID_AUTOMATION_CARD,
  TID_AUTOMATION_FORM_PROMPT,
  TID_AUTOMATION_FORM_SUBMIT,
  TID_AUTOMATION_FORM_TITLE,
  TID_AUTOMATIONS_LIST,
  TID_AUTOMATIONS_OPEN,
  TID_AUTOMATION_SCHEDULE_ADD,
  TID_CHAT_MODEL_SELECT_GROUP,
  TID_CHAT_MODEL_SELECT_ITEM,
  TID_CHAT_MODEL_SELECT_TRIGGER,
  TID_AUTOMATION_FREQUENCY_OPTION,
  testId,
} from "@mythic-harness/shared/test-ids";
import {
  clearAppData,
  clickTestIdByDom,
  clickTestIdByWebDriver,
  getE2EAppDataPaths,
  setInputValueByTestIdDom,
  waitForTestIdByDom,
} from "#e2e/helpers/desktop-app";
import { restartIntoWorkspace, seedReplayProvider, waitForSelectedModel } from "#e2e/helpers/model-provider-restart";
import {
  UPSTREAM_ALTERNATE_PROVIDER_ID,
  UPSTREAM_ALTERNATE_PROVIDER_NAME,
  UPSTREAM_MODEL,
  UPSTREAM_PROVIDER_ID,
} from "#e2e/helpers/upstream-provider";
import { prepareV4ConversationE2E, startNewV4Draft } from "#e2e/helpers/v4-conversation";
import { sel } from "#e2e/helpers/selectors";

const FIRST_MODEL_VALUE = encodeCustomModelValue(UPSTREAM_ALTERNATE_PROVIDER_ID, UPSTREAM_MODEL);
const SECOND_MODEL_VALUE = encodeCustomModelValue(UPSTREAM_PROVIDER_ID, UPSTREAM_MODEL);

describe("定时任务独立保存模型 E2E", () => {
  after(async () => {
    await browser.electron.restoreAllMocks();
    await clearAppData();
  });

  it("F-AUTOMATION-004/F-AUTOMATION-006: 同名模型按供应商分别保存，编辑和默认值变化不覆盖记录", async function () {
    this.timeout(180000);
    await prepareV4ConversationE2E({ skipProvider: true });
    await seedReplayProvider({
      id: UPSTREAM_ALTERNATE_PROVIDER_ID,
      models: [{ id: UPSTREAM_MODEL, reasoningLevel: { values: ["high", "max"], map: "{}" } }],
      name: UPSTREAM_ALTERNATE_PROVIDER_NAME,
    });
    await restartIntoWorkspace();
    await prepareV4ConversationE2E();

    const firstTitle = "E2E_AUTOMATION_FIRST_" + Date.now();
    const firstModel = { providerId: UPSTREAM_ALTERNATE_PROVIDER_ID, modelId: UPSTREAM_MODEL };
    await createAutomation(firstTitle, "保存第一个供应商的模型", FIRST_MODEL_VALUE);
    expect(await waitForAutomationModel(firstTitle)).toEqual(firstModel);

    const editedPrompt = "只修改 prompt，保留所选模型";
    await editAutomationPrompt(firstTitle, editedPrompt);
    expect(await waitForAutomationModel(firstTitle, editedPrompt)).toEqual(firstModel);

    const secondTitle = "E2E_AUTOMATION_SECOND_" + Date.now();
    const secondModel = { providerId: UPSTREAM_PROVIDER_ID, modelId: UPSTREAM_MODEL };
    await createAutomation(secondTitle, "保存第二个供应商的模型", SECOND_MODEL_VALUE);
    expect(await waitForAutomationModel(secondTitle)).toEqual(secondModel);
    expect(await readAutomationModel(firstTitle)).toEqual(firstModel);

    await startNewV4Draft();
    await selectAutomationModel(FIRST_MODEL_VALUE);
    await waitForSelectedModel(UPSTREAM_ALTERNATE_PROVIDER_ID, UPSTREAM_MODEL);
    expect(await readAutomationModel(secondTitle)).toEqual(secondModel);
    await selectAutomationModel(SECOND_MODEL_VALUE);
    await waitForSelectedModel(UPSTREAM_PROVIDER_ID, UPSTREAM_MODEL);
    expect(await readAutomationModel(firstTitle)).toEqual(firstModel);
  });

  it.skip("F-PLAN-005: 第一方账号已退役，套餐目录临时不可用场景已下线");
  it.skip("F-PLAN-006: 第一方账号已退役，套餐部分目录场景已下线");
});

async function createAutomation(title: string, prompt: string, modelValue: string): Promise<void> {
  await clickTestIdByDom(TID_AUTOMATIONS_OPEN, { timeout: 15000 });
  await clickTestIdByWebDriver(TID_AUTOMATION_CREATE_MENU, { timeout: 15000 });
  await clickTestIdByDom(TID_AUTOMATION_CREATE_MANUALLY, { timeout: 15000 });
  await setInputValueByTestIdDom(TID_AUTOMATION_FORM_TITLE, title);
  await setInputValueByTestIdDom(TID_AUTOMATION_FORM_PROMPT, prompt);
  await clickTestIdByWebDriver(TID_AUTOMATION_SCHEDULE_ADD, { timeout: 15000 });
  await clickTestIdByDom(testId(TID_AUTOMATION_FREQUENCY_OPTION, "daily"), {
    timeout: 15000,
  });
  await selectAutomationModel(modelValue);
  await clickTestIdByDom(TID_AUTOMATION_FORM_SUBMIT, { timeout: 15000 });
  await finishAutomationSave();
}

async function finishAutomationSave(): Promise<void> {
  await waitForTestIdByDom(TID_AUTOMATIONS_LIST, {
    timeout: 30000,
    timeoutMsg: "Automation 保存后没有回到列表",
  });
}

async function selectAutomationModel(modelValue: string): Promise<void> {
  const decoded = decodeModelValue(modelValue);
  const trigger = $(sel(TID_CHAT_MODEL_SELECT_TRIGGER));
  await trigger.waitForClickable({ timeout: 15000 });
  // 当前模型不会重复出现在菜单项里；Automation 新建表单继承聊天默认模型时，
  // 已命中目标就是有效的用户态结果，不应把“菜单里没有当前项”误判成失败。
  if ((await trigger.getAttribute("data-model-current-value")) === modelValue) {
    return;
  }
  if ((await trigger.getAttribute("aria-expanded")) !== "true") {
    await clickTestIdByWebDriver(TID_CHAT_MODEL_SELECT_TRIGGER, {
      timeout: 15000,
      timeoutMsg: "Automation 表单没有模型选择器",
    });
  }
  // Composer 合并控件先显示当前供应商的模型；再打开供应商层才能切到另一计划。
  const providerTrigger = $('[data-testid="composer-provider-trigger"]');
  if (
    (await providerTrigger.isExisting()) &&
    (await providerTrigger.getAttribute("aria-expanded")) !== "true"
  ) {
    await providerTrigger.click();
  }
  const itemTestId = testId(TID_CHAT_MODEL_SELECT_ITEM, modelValue);
  const groupTestIds = [testId(TID_CHAT_MODEL_SELECT_GROUP, "registry-provider:" + decoded.providerId)];
  let visibleGroup: string | undefined;
  try {
    await browser.waitUntil(
      async () => {
        if ((await trigger.getAttribute("data-model-current-value")) === modelValue) return true;
        const visibleIds = await browser.execute(
          (itemId, groupIds) =>
            Array.from(document.querySelectorAll<HTMLElement>("[data-testid]"))
              .filter(
                (element) =>
                  element.getClientRects().length > 0 &&
                  (element.dataset.testid === itemId ||
                    groupIds.includes(element.dataset.testid ?? "")),
              )
              .map((element) => element.dataset.testid),
          itemTestId,
          groupTestIds,
        );
        visibleGroup = groupTestIds.find((id) => visibleIds.includes(id));
        return visibleIds.length > 0;
      },
      { timeout: 30000, timeoutMsg: `模型菜单没有出现 ${modelValue}` },
    );
  } catch (error) {
    const menu = await browser.execute(() =>
      Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="chat-model-select-"]'))
        .filter((element) => element.getClientRects().length > 0)
        .map((element) => ({
          id: element.dataset.testid,
          text: element.innerText,
          value: element.getAttribute("data-model-current-value"),
        })),
    );
    throw new Error(`模型菜单没有出现 ${modelValue}; menu=${JSON.stringify(menu)}`, {
      cause: error,
    });
  }
  // 水合可能在菜单打开后完成；当前项被移出候选列表时不重复选择。
  if ((await trigger.getAttribute("data-model-current-value")) === modelValue) {
    await closeComposerModelPanelByEscape();
    return;
  }
  if (!(await $(sel(itemTestId)).isDisplayed()) && visibleGroup) {
    await clickTestIdByDom(visibleGroup);
    await $(sel(itemTestId)).waitForDisplayed({ timeout: 15000 });
  }
  await $(sel(itemTestId)).click();
  await browser.waitUntil(
    async () =>
      (await $(sel(TID_CHAT_MODEL_SELECT_TRIGGER)).getAttribute("data-model-current-value")) ===
      modelValue,
    { timeout: 15000, timeoutMsg: `Automation 模型没有切换到 ${modelValue}` },
  );
  // Composer 选模型后保留弹层以继续选档位；下一次独立选择前显式结束这一交互。
  await closeComposerModelPanelByEscape();
  await browser.waitUntil(async () => (await trigger.getAttribute("aria-expanded")) !== "true", {
    timeout: 15000,
    timeoutMsg: "模型选择结束后弹层未关闭",
  });
}

async function closeComposerModelPanelByEscape(): Promise<void> {
  // 失败原因：供应商层是模型面板里嵌套的 Popover，选中供应商后它关闭但有约 100ms 退场动画，
  // 退场期间节点仍挂载，Radix 的 Escape 只交给最上层 DismissableLayer（即这个退场中的供应商层），
  // 模型面板收不到按键，aria-expanded 一直为 true（日志里选中模型项到 Escape 只隔 33ms，
  // 之后 15s 轮询都是 true）。先等供应商层卸载，再按 Escape。
  await $('[data-testid="composer-provider-panel"]').waitForExist({
    reverse: true,
    timeoutMsg: "供应商层没有卸载，Escape 会被它吞掉",
  });
  await browser.keys("Escape");
}

function decodeModelValue(value: string): { providerId: string } {
  const encoded = value.slice("custom:".length);
  const separator = encoded.indexOf(":");
  return { providerId: decodeURIComponent(separator < 0 ? encoded : encoded.slice(0, separator)) };
}

async function editAutomationPrompt(title: string, prompt: string): Promise<void> {
  await browser.waitUntil(
    async () =>
      browser.execute(
        (cardTestId, expectedTitle) => {
          const card = Array.from(document.querySelectorAll<HTMLElement>("[data-testid]")).find(
            (element) =>
              element.dataset.testid === cardTestId && element.textContent?.includes(expectedTitle),
          );
          if (!card) return false;
          card.click();
          return true;
        },
        TID_AUTOMATION_CARD,
        title,
      ),
    { timeout: 30000, timeoutMsg: `没有打开 Automation 详情：${title}` },
  );
  await waitForTestIdByDom(TID_AUTOMATION_FORM_PROMPT, {
    timeout: 15000,
    timeoutMsg: "Automation 详情没有 prompt 输入框",
  });
  await setInputValueByTestIdDom(TID_AUTOMATION_FORM_PROMPT, prompt);
  await clickTestIdByDom(TID_AUTOMATION_FORM_SUBMIT, { timeout: 15000 });
  await finishAutomationSave();
}

async function waitForAutomationModel(title: string, prompt?: string) {
  await browser.waitUntil(async () => (await readAutomationModel(title, prompt)) !== null, {
    timeout: 15000,
    timeoutMsg: "未在数据库找到保存的模型和预期 prompt: " + title,
  });
  const model = await readAutomationModel(title, prompt);
  if (!model) throw new Error(`任务索引中的模型配置为空：${title}`);
  return model;
}

async function readAutomationModel(title: string, prompt?: string) {
  const database = new DatabaseSync(join(getE2EAppDataPaths().appDataDir, "tasks-index.sqlite"), {
    readOnly: true,
  });
  try {
    const row = database
      .prepare("SELECT prompt, model_selection FROM automations WHERE title = ?")
      .get(title) as { prompt: string; model_selection: string | null } | undefined;
    if (!row?.model_selection || (prompt !== undefined && row.prompt !== prompt)) return null;
    const selection = JSON.parse(row.model_selection) as {
      modelId?: string;
      providerId?: string;
    };
    return selection.providerId && selection.modelId
      ? { modelId: selection.modelId, providerId: selection.providerId }
      : null;
  } finally {
    database.close();
  }
}
