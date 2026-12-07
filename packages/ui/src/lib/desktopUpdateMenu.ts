import {
  MYTHIC_HARNESS_AUTO_UPDATE_ENABLED,
  MYTHIC_HARNESS_PRODUCT_FLAVOR,
  type MythicHarnessProductFlavor,
  type UpdateStatePayload,
} from "@mythic-harness/shared";

// 菜单与主进程使用同一个构建期能力。
export function shouldShowDesktopUpdateEntry(
  flavor: MythicHarnessProductFlavor = MYTHIC_HARNESS_PRODUCT_FLAVOR,
): boolean {
  return flavor === "production" && MYTHIC_HARNESS_AUTO_UPDATE_ENABLED;
}

export function getUpdateMenuLabelId(state: UpdateStatePayload | null) {
  switch (state?.kind) {
    case "checking":
      return "desktopMenu.help.checkingForUpdates";
    case "update-available":
      return "desktopMenu.help.updateAvailableVersion";
    case "download-progress":
      return "desktopMenu.help.downloadingUpdateProgress";
    case "update-downloaded":
      return "desktopMenu.help.restartToUpdate";
    case "idle":
    default:
      return "titleBar.menu.help.checkForUpdates";
  }
}

export function getUpdateMenuLabelValues(
  state: UpdateStatePayload | null,
): Record<string, string> | undefined {
  switch (state?.kind) {
    case "update-available":
    case "update-downloaded":
      return { version: state.version };
    case "download-progress":
      return { progress: state.progress };
    default:
      return undefined;
  }
}
