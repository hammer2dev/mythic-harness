import { recordArmsCustomEventForE2E } from "@mythic-harness/ui";
import {
  DesktopCommandIds,
  buildLocalMediaPreviewUrl,
  resolveLocaleFromLanguageTag,
  type IPlatformService,
} from "@mythic-harness/shared";

import { desktopBrowserPlatformBridge } from "./desktopBrowserPlatformBridge.js";
import { registerAppControlNavigationHandler } from "#src/app-control-navigation/renderer.js";
import { createDesktopPluginSandboxPlatform } from "./plugin-sandbox/desktopPluginSandboxPlatform.js";

export function createDesktopPlatform(options: {
  isLocalDevelopmentRuntime: boolean;
}): IPlatformService {
  return {
    onAppControlNavigation: (handler) =>
      registerAppControlNavigationHandler(
        {
          subscribe: (listener) => window.mythicHarness.onAppControlNavigationMessage(listener),
          register: (generation) =>
            window.mythicHarness.sendAppControlNavigation({ type: "register", generation }),
          unregister: (generation) =>
            window.mythicHarness.sendAppControlNavigation({ type: "unregister", generation }),
          reply: (message) => window.mythicHarness.sendAppControlNavigation({ type: "result", ...message }),
        },
        handler,
        crypto.randomUUID(),
      ),
    canSelectFilePath: true,
    canOpenLocalFiles: true,
    pluginSandbox: createDesktopPluginSandboxPlatform(),
    createLocalMediaPreviewUrl: buildLocalMediaPreviewUrl,
    isLocalDevelopmentRuntime: options.isLocalDevelopmentRuntime,
    selectDirectory: () => window.mythicHarness.selectDirectory(),
    selectDirectories: () => window.mythicHarness.selectDirectories(),
    selectFile: () => window.mythicHarness.selectFile(),
    selectFiles: () => window.mythicHarness.selectFiles?.() ?? Promise.resolve([]),
    createTempTextAttachment: (payload) => window.mythicHarness.createTempTextAttachment(payload),
    materializeWorkflowArtifactFile: (payload) =>
      window.mythicHarness.materializeWorkflowArtifactFile(payload),
    activateOrSetWorkspace: (path) =>
      window.mythicHarness.activateOrSetWorkspace?.(path) ?? Promise.resolve({ activated: false }),
    loadMcpFromUserDirectory: (payload) => window.mythicHarness.loadMcpFromUserDirectory(payload),
    saveMcpToUserDirectory: (payload) => window.mythicHarness.saveMcpToUserDirectory(payload),
    openExternal: (url) => window.mythicHarness.openExternal(url),
    openFeedback: () => window.mythicHarness.executeDesktopCommand(DesktopCommandIds.OpenFeedback),
    openCommunity: () => window.mythicHarness.executeDesktopCommand(DesktopCommandIds.OpenCommunity),
    canOpenCommunity: (locale) => window.mythicHarness.canOpenCommunity(locale),
    openInFileManager: (path) => window.mythicHarness.openInFileManager(path),
    openExternalFile: (path) => window.mythicHarness.openExternalFile(path),
    openCuaPermissionOnboarding: window.mythicHarness.openCuaPermissionOnboarding
      ? (permissionOptions) =>
          window.mythicHarness.openCuaPermissionOnboarding?.(permissionOptions) ??
          Promise.resolve({ success: false, error: "not_supported" })
      : undefined,
    prepareCuaHelperPermissionDrag: window.mythicHarness.prepareCuaHelperPermissionDrag
      ? () =>
          window.mythicHarness.prepareCuaHelperPermissionDrag?.() ??
          Promise.resolve({ success: false, error: "not_supported" })
      : undefined,
    startCuaHelperPermissionDrag: window.mythicHarness.startCuaHelperPermissionDrag
      ? () => window.mythicHarness.startCuaHelperPermissionDrag?.()
      : undefined,
    registerOAuthState: (payload) => window.mythicHarness.registerOAuthState(payload),
    onOAuthCallback: (callback) => window.mythicHarness.onOAuthCallback(callback),
    onPaymentCallback: (callback) => window.mythicHarness.onPaymentCallback(callback),
    notifyRendererReady: () => window.mythicHarness.notifyRendererReady(),
    syncTelemetryContext: (context) => window.mythicHarness.syncTelemetryContext(context),
    reportTelemetryEvent: (payload) => window.mythicHarness.reportTelemetryEvent(payload),
    reportArmsCustomEvent: (payload) => {
      recordArmsCustomEventForE2E(payload);
      return window.mythicHarness.reportArmsCustomEvent(payload);
    },
    getRendererActionTraceConfig: window.mythicHarness.getRendererActionTraceConfig
      ? () => window.mythicHarness.getRendererActionTraceConfig!()
      : undefined,
    onRendererActionTraceConfigChanged: window.mythicHarness.onRendererActionTraceConfigChanged
      ? (callback) => window.mythicHarness.onRendererActionTraceConfigChanged!(callback)
      : undefined,
    reportLocalTtftBatch: (batch) => window.mythicHarness.reportLocalTtftBatch(batch),
    reportRendererActionTraceBatch: window.mythicHarness.reportRendererActionTraceBatch
      ? (batch) => window.mythicHarness.reportRendererActionTraceBatch!(batch)
      : undefined,
    reportRendererHeapSample: window.mythicHarness.reportRendererHeapSample
      ? (sample) => window.mythicHarness.reportRendererHeapSample!(sample)
      : undefined,
    showTaskNotification: (payload) => window.mythicHarness.showTaskNotification(payload),
    // 扩展的系统通知（§18.1 H8）：只有桌面实现；Web 与手机远控没有这两个方法，Renderer 按 unsupported 处理。
    showExtensionNotification: (payload) => window.mythicHarness.showExtensionNotification(payload),
    onExtensionNotificationClick: (handler) => window.mythicHarness.onExtensionNotificationClick(handler),
    syncWindowTabs: (paths) => window.mythicHarness.syncWindowTabs(paths),
    syncWindowUnreadCount: (count) => window.mythicHarness.syncWindowUnreadCount(count),
    syncActiveTaskSession: (sessionId) => window.mythicHarness.syncActiveTaskSession(sessionId),
    syncAppSettings: (patch) => window.mythicHarness.syncAppSettings?.(patch),
    // 桥缺失（旧 preload 升级窗口）时按 supported 兜底，与 Windows 现状一致，设置开关可用。
    getCloseToTrayCapability: () =>
      window.mythicHarness.getCloseToTrayCapability?.() ??
      Promise.resolve({ supported: true, gnomeLikeWithoutTray: false }),
    setShortcutRecordingActive: (active) => window.mythicHarness.setShortcutRecordingActive?.(active),
    onFocusTab: (handler) => window.mythicHarness.onFocusTab(handler),
    onNewTab: (handler) => window.mythicHarness.onNewTab(handler),
    onCloseActiveContextRequest: (handler) =>
      window.mythicHarness.onCloseActiveContextRequest?.(handler) ?? (() => {}),
    onOpenBrowserUrl: (handler) => window.mythicHarness.onOpenBrowserUrl?.(handler) ?? (() => {}),
    onEmbeddedBrowserPermissionPrompt: (handler) =>
      window.mythicHarness.onEmbeddedBrowserPermissionPrompt?.(handler) ?? (() => {}),
    resolveEmbeddedBrowserPermissionPrompt: (request) =>
      window.mythicHarness.resolveEmbeddedBrowserPermissionPrompt?.(request),
    getEmbeddedBrowserSitePermissions: () =>
      window.mythicHarness.getEmbeddedBrowserSitePermissions?.() ?? Promise.resolve({}),
    setEmbeddedBrowserSitePermission: (request) =>
      window.mythicHarness.setEmbeddedBrowserSitePermission?.(request) ?? Promise.resolve({}),
    clearEmbeddedBrowserSitePermissions: () =>
      window.mythicHarness.clearEmbeddedBrowserSitePermissions?.() ?? Promise.resolve({}),
    resetEmbeddedBrowserSitePermission: (request) =>
      window.mythicHarness.resetEmbeddedBrowserSitePermission?.(request) ?? Promise.resolve({}),
    onBrowserViewScreenshotSurfacePrepare: (handler) =>
      window.mythicHarness.onBrowserViewScreenshotSurfacePrepare?.(handler) ?? (() => {}),
    onBrowserViewScreenshotSurfaceRelease: (handler) =>
      window.mythicHarness.onBrowserViewScreenshotSurfaceRelease?.(handler) ?? (() => {}),
    browserViewScreenshotSurfaceReady: (payload) =>
      window.mythicHarness.browserViewScreenshotSurfaceReady?.(payload),
    ...desktopBrowserPlatformBridge,
    onNewTask: (handler) => window.mythicHarness.onNewTask(handler),
    onOpenWorkspace: (handler) => {
      // 开发态或升级后的旧窗口可能仍运行未暴露 onOpenWorkspace 的 preload，
      // renderer 直接调用会在启动时崩溃。这里和 activateOrSetWorkspace 一样做兼容兜底，
      // 缺少该 bridge 时只禁用原生菜单回调，不影响应用继续打开。
      return window.mythicHarness.onOpenWorkspace?.(handler) ?? (() => {});
    },
    onOpenWorkspacePath: (handler) => window.mythicHarness.onOpenWorkspacePath?.(handler) ?? (() => {}),
    onOpenFeedbackDialog: (handler) => window.mythicHarness.onOpenFeedbackDialog?.(handler) ?? (() => {}),
    onOpenTicketsPanel: (handler) => window.mythicHarness.onOpenTicketsPanel?.(handler) ?? (() => {}),
    onWindowFullscreenChanged: (handler) => window.mythicHarness.onWindowFullscreenChanged(handler),
    getDesktopWindowChromeState: window.mythicHarness.getDesktopWindowChromeState
      ? () => window.mythicHarness.getDesktopWindowChromeState!()
      : undefined,
    onDesktopWindowChromeStateChanged: window.mythicHarness.onDesktopWindowChromeStateChanged
      ? (handler) => window.mythicHarness.onDesktopWindowChromeStateChanged!(handler)
      : undefined,
    getWindowControlsOverlayMetrics: () => window.mythicHarness.getWindowControlsOverlayMetrics?.() ?? null,
    onWindowControlsOverlayChanged: (handler) =>
      window.mythicHarness.onWindowControlsOverlayChanged?.(handler) ?? (() => {}),
    getDesktopZoomLevel: () =>
      window.mythicHarness.getDesktopZoomLevel?.() ?? Promise.resolve({ zoomLevel: 0 }),
    onDesktopZoomLevelChanged: (handler) =>
      window.mythicHarness.onDesktopZoomLevelChanged?.(handler) ?? (() => {}),
    onTaskNotificationClick: (handler) => window.mythicHarness.onTaskNotificationClick(handler),
    exportLogs: () => window.mythicHarness.exportLogs(),
    captureWindowScreenshot: () =>
      window.mythicHarness.captureWindowScreenshot?.() ?? Promise.resolve(null),
    onUpdateReady: (callback) => window.mythicHarness.onUpdateReady(callback),
    onUpdateCheckResult: (callback) => window.mythicHarness.onUpdateCheckResult(callback),
    onUpdateStateChanged: (callback) => window.mythicHarness.onUpdateStateChanged?.(callback) ?? (() => {}),
    getUpdateState: () =>
      window.mythicHarness.getUpdateState?.() ?? Promise.resolve({ kind: "idle", enabled: true }),
    downloadUpdate: () => window.mythicHarness.downloadUpdate?.() ?? Promise.resolve(),
    cancelUpdateDownload: () => window.mythicHarness.cancelUpdateDownload?.() ?? Promise.resolve(),
    openUpdateStatusWindow: () => window.mythicHarness.openUpdateStatusWindow?.() ?? Promise.resolve(),
    getAutoUpdatePreferences: () =>
      window.mythicHarness.getAutoUpdatePreferences?.() ??
      Promise.resolve({ autoDownloadAndInstallUpdates: false }),
    setAutoDownloadAndInstallUpdates: (enabled) =>
      window.mythicHarness.setAutoDownloadAndInstallUpdates?.(enabled) ?? Promise.resolve(),
    getDesktopSessionActivity: () =>
      window.mythicHarness.getDesktopSessionActivity?.() ??
      Promise.resolve({ runningAgentSessionCount: 0 }),
    getMythicHarnessStdioTapDevState: () =>
      window.mythicHarness.getMythicHarnessStdioTapDevState?.() ??
      Promise.resolve({ enabled: false, visible: false, logDir: "", statePath: "" }),
    executePreinstalledToolsCommand: (command) =>
      window.mythicHarness.executePreinstalledToolsCommand!(command),
    getPreinstalledToolsState: () => window.mythicHarness.getPreinstalledToolsState!(),
    onPreinstalledToolsState: (callback) =>
      window.mythicHarness.onPreinstalledToolsState?.(callback) ?? (() => {}),
    onSettingsChanged: (callback) => window.mythicHarness.onSettingsChanged?.(callback) ?? (() => {}),
    onApplicationLocaleChanged: (callback) =>
      window.mythicHarness.onApplicationLocaleChanged?.(callback) ?? (() => {}),
    onPostUpdateReleaseNotes: (callback) => window.mythicHarness.onPostUpdateReleaseNotes(callback),
    acknowledgePostUpdateReleaseNotes: (version) =>
      window.mythicHarness.acknowledgePostUpdateReleaseNotes(version),
    skipUpdateVersion: (version) => window.mythicHarness.skipUpdateVersion?.(version) ?? Promise.resolve(),
    quitAndInstallUpdate: () => window.mythicHarness.quitAndInstallUpdate(),
    getInstalledEditors: (filePath) => window.mythicHarness.getInstalledEditors(filePath),
    getFileApplications: (target) => window.mythicHarness.getFileApplications(target),
    openFileWithApplication: (applicationId, target) =>
      window.mythicHarness.openFileWithApplication(applicationId, target),
    getApplicationIcon: (bundleId) =>
      window.mythicHarness.getApplicationIcon?.(bundleId) ?? Promise.resolve(null),
    openInEditor: (editorId, path, editorOptions) =>
      window.mythicHarness.openInEditor(editorId, path, editorOptions),
    executeDesktopCommand: (command) => window.mythicHarness.executeDesktopCommand(command),
    setApplicationLocale: (locale) => window.mythicHarness.setApplicationLocale(locale),
    setReplyLanguage: (language) => window.mythicHarness.setReplyLanguage(language),
    getSystemLocale: () =>
      window.mythicHarness.getSystemLocale?.() ??
      Promise.resolve(resolveLocaleFromLanguageTag(navigator.language)),
    setTitleBarTheme: (theme) => window.mythicHarness.setTitleBarTheme(theme),
    getDeviceId: () =>
      (window as Window & { __MYTHIC_HARNESS_DEVICE_ID__?: string }).__MYTHIC_HARNESS_DEVICE_ID__ ?? "",
  };
}
