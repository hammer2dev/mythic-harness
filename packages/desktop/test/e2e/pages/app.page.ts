import type { ChainablePromiseArray, ChainablePromiseElement } from "webdriverio";
import {
  TID_APP_HEADER,
  TID_LOCALE_TOGGLE,
  TID_THEME_TOGGLE,
  TID_LOGOUT_BUTTON,
  TID_TERMINAL_TOGGLE,
  TID_BROWSER_TOGGLE,
  TID_BROWSER_CLOSE_BUTTON,
  TID_BROWSER_ADDRESS_INPUT,
  TID_BROWSER_BACK_BUTTON,
  TID_BROWSER_DEVTOOLS_BUTTON,
  TID_BROWSER_FORWARD_BUTTON,
  TID_BROWSER_PANE,
  TID_BROWSER_REFRESH_BUTTON,
  TID_PREVIEW_CLOSE_BUTTON,
  TID_PREVIEW_NEXT_BUTTON,
  TID_PREVIEW_PANE,
  TID_PREVIEW_PREV_BUTTON,
  TID_TERMINAL,
  TID_SIDEBAR,
  TID_CHAT_VIEW,
  TID_CHAT_MESSAGES,
  TID_CHAT_EMPTY,
  TID_CHAT_INPUT,
  TID_CHAT_SEND_BUTTON,
  TID_TASK_LIST,
  TID_TASK_NEW_BUTTON,
  TID_TASK_EMPTY,
  TID_WORKSPACE_HEADER,
  TID_WORKSPACE_TITLE,
  TID_WORKSPACE_PATH,
} from "@mythic-harness/shared/test-ids";
import { sel } from "../helpers/selectors.js";

class AppPage {
  // ── Header ──
  get header(): ChainablePromiseElement {
    return $(sel(TID_APP_HEADER));
  }
  get themeToggle(): ChainablePromiseElement {
    return $(sel(TID_THEME_TOGGLE));
  }
  get localeToggle(): ChainablePromiseElement {
    return $(sel(TID_LOCALE_TOGGLE));
  }
  get logoutButton(): ChainablePromiseElement {
    return $(sel(TID_LOGOUT_BUTTON));
  }

  // ── Sidebar ──
  get sidebar(): ChainablePromiseElement {
    return $(sel(TID_SIDEBAR));
  }
  // ── Workspace Header ──
  get workspaceHeader(): ChainablePromiseElement {
    return $(sel(TID_WORKSPACE_HEADER));
  }
  get workspaceTitle(): ChainablePromiseElement {
    return $(sel(TID_WORKSPACE_TITLE));
  }
  get workspacePath(): ChainablePromiseElement {
    return $(sel(TID_WORKSPACE_PATH));
  }
  get terminalToggle(): ChainablePromiseElement {
    return $(sel(TID_TERMINAL_TOGGLE));
  }
  get browserToggle(): ChainablePromiseElement {
    return $(sel(TID_BROWSER_TOGGLE));
  }
  get terminal(): ChainablePromiseElement {
    return $(sel(TID_TERMINAL));
  }

  // ── Chat View ──
  get chatView(): ChainablePromiseElement {
    return $(sel(TID_CHAT_VIEW));
  }
  get chatMessages(): ChainablePromiseElement {
    return $(sel(TID_CHAT_MESSAGES));
  }
  get userMessages(): ChainablePromiseArray {
    return $$(`${sel(TID_CHAT_MESSAGES)} .is-user`);
  }
  get assistantMessages(): ChainablePromiseArray {
    return $$(`${sel(TID_CHAT_MESSAGES)} .is-assistant`);
  }
  get chatEmpty(): ChainablePromiseElement {
    return $(sel(TID_CHAT_EMPTY));
  }
  get chatInput(): ChainablePromiseElement {
    return $(sel(TID_CHAT_INPUT));
  }
  get chatSendButton(): ChainablePromiseElement {
    return $(sel(TID_CHAT_SEND_BUTTON));
  }
  get scrollButton(): ChainablePromiseElement {
    return $(`${sel(TID_CHAT_MESSAGES)} button`);
  }

  // ── Task List ──
  get taskList(): ChainablePromiseElement {
    return $(sel(TID_TASK_LIST));
  }
  get taskNewButton(): ChainablePromiseElement {
    return $(sel(TID_TASK_NEW_BUTTON));
  }
  get taskEmpty(): ChainablePromiseElement {
    return $(sel(TID_TASK_EMPTY));
  }

  // ── Browser Pane ──
  get browserPane(): ChainablePromiseElement {
    return $(sel(TID_BROWSER_PANE));
  }
  get browserCloseButton(): ChainablePromiseElement {
    return $(sel(TID_BROWSER_CLOSE_BUTTON));
  }
  get browserAddressInput(): ChainablePromiseElement {
    return $(sel(TID_BROWSER_ADDRESS_INPUT));
  }
  get browserBackButton(): ChainablePromiseElement {
    return $(sel(TID_BROWSER_BACK_BUTTON));
  }
  get browserForwardButton(): ChainablePromiseElement {
    return $(sel(TID_BROWSER_FORWARD_BUTTON));
  }
  get browserRefreshButton(): ChainablePromiseElement {
    return $(sel(TID_BROWSER_REFRESH_BUTTON));
  }
  get browserDevtoolsButton(): ChainablePromiseElement {
    return $(sel(TID_BROWSER_DEVTOOLS_BUTTON));
  }
  get previewPane(): ChainablePromiseElement {
    return $(sel(TID_PREVIEW_PANE));
  }
  get previewCloseButton(): ChainablePromiseElement {
    return $(sel(TID_PREVIEW_CLOSE_BUTTON));
  }
  get previewPrevButton(): ChainablePromiseElement {
    return $(sel(TID_PREVIEW_PREV_BUTTON));
  }
  get previewNextButton(): ChainablePromiseElement {
    return $(sel(TID_PREVIEW_NEXT_BUTTON));
  }

  /** 切换主题 */
  async toggleTheme() {
    await this.themeToggle.click();
  }
}

export default new AppPage();
