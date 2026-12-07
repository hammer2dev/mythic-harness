import { createElement } from "react";
import { WorkspaceBotChannelsTrigger } from "./index.js";

export function desktopBotChannelsExample(isDesktop: boolean) {
  return isDesktop ? createElement(WorkspaceBotChannelsTrigger) : null;
}
