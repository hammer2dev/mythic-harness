import {
  TID_SETTINGS_PAGE,
  TID_SETTINGS_SECTION_NAV,
  TID_V4_COMPOSER_INPUT,
  testId,
} from "@mythic-harness/shared/test-ids";
import { clickTestIdByDom } from "#e2e/helpers/desktop-app";

export async function openModelProviderSettings() {
  // 设置页/工作区壳各有一份导航；WebDriver 点击可能被覆盖层拦截，按可见且非 inert 的节点做 DOM 点击。
  const clicked = await browser.execute(() => {
    const entries = Array.from(
      document.querySelectorAll<HTMLButtonElement>('[data-testid="workspace-primary-environment"]'),
    ).filter((entry) => entry.getClientRects().length > 0 && !entry.closest("[inert]"));
    const entry =
      entries.find((candidate) => candidate.getAttribute("aria-pressed") === "true") ?? entries[0];
    entry?.click();
    return Boolean(entry);
  });
  if (!clicked) throw new Error("设置页没有可用的「环境」入口");
  await clickTestIdByDom(testId(TID_SETTINGS_SECTION_NAV, "modelProvider"), {
    timeout: 15000,
    timeoutMsg: "环境菜单没有出现模型设置入口",
  });
  // 不用 WDIO 全局 expect：该 helper 也被 vitest 工程测试以 stub 形式调用。
  await browser.waitUntil(
    () =>
      browser.execute(
        (id) =>
          document
            .querySelector<HTMLElement>(`[data-testid="${id}"]`)
            ?.getAttribute("data-active-section") === "modelProvider",
        TID_SETTINGS_PAGE,
      ),
    { timeout: 15000, timeoutMsg: "模型供应商设置页没有激活" },
  );
}

/**
 * 模型供应商属于 gatewaySection：桌面端作为工作区「环境」主视图呈现，设置页一级导航里不渲染
 * 其他 section。离开时统一点击可见且非 inert 的聊天入口回到工作区；设置页/环境视图两种外壳都可复用。
 */
export async function leaveModelProviderSettings() {
  // 编辑供应商是在弹窗里进行的；弹窗打开时一级导航被遮挡，先按产品 Escape 语义关闭。
  if (
    await browser.execute(() =>
      Boolean(document.querySelector('[data-testid="model-provider-dialog"]')),
    )
  ) {
    await browser.keys("Escape");
    await browser.waitUntil(
      () => browser.execute(() => !document.querySelector('[data-testid="model-provider-dialog"]')),
      { timeout: 10000, timeoutMsg: "模型设置弹窗没有关闭" },
    );
  }
  const clicked = await browser.execute(() => {
    const entries = Array.from(
      document.querySelectorAll<HTMLButtonElement>('[data-testid="workspace-primary-chat"]'),
    ).filter((entry) => entry.getClientRects().length > 0 && !entry.closest("[inert]"));
    const entry =
      entries.find((candidate) => candidate.getAttribute("aria-pressed") !== "true") ?? entries[0];
    entry?.click();
    return Boolean(entry);
  });
  if (!clicked) throw new Error("模型设置没有可用的返回工作区入口");
  await browser.waitUntil(
    () =>
      browser.execute((id) => {
        const composerVisible = Boolean(
          document.querySelector(`[data-testid="${id}"]`)?.getClientRects().length,
        );
        // 设置视图可能仍挂在 DOM；必须确认它已不可见，避免“composer 常驻但仍在设置页”的假通过。
        const settingsVisible = Array.from(
          document.querySelectorAll<HTMLElement>('[data-testid="settings-page"]'),
        ).some((element) => element.getClientRects().length > 0);
        return composerVisible && !settingsVisible;
      }, TID_V4_COMPOSER_INPUT),
    { timeout: 15000, timeoutMsg: "离开模型设置后没有回到工作区" },
  );
}

export async function assertNoRemoteModelProviderSyncAction() {
  const remoteSyncActionVisible = await browser.execute(() =>
    Array.from(document.querySelectorAll<HTMLElement>("button"))
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      })
      .some((element) => /同步到远端|Sync to remote/u.test(element.innerText.trim())),
  );

  expect(remoteSyncActionVisible).toBe(false);
}
