// The Web bundle supports browsers without these newer array and object methods.
import "core-js/stable/array/to-sorted";
import "core-js/stable/array/to-reversed";
import "core-js/stable/object/group-by";
import { createRoot } from "react-dom/client";
import { connectViaWebSocket } from "@mythic-harness/client";
import {
  resolveLocaleFromLanguageTag,
  toZhOrEnLocale,
  type ServerRemoteInfo,
} from "@mythic-harness/shared";
import {
  AppErrorBoundary,
  generateMobileDeviceFingerprint,
  Root,
  setStreamClientId,
  MythicHarnessIntlProvider,
} from "@mythic-harness/ui";
import { createWebPlatform } from "#src/platform/index.js";
import { isConversationSharePath } from "./share/conversationShareRoute.js";
import "./styles.css";

const root = createRoot(document.getElementById("root")!);
setStreamClientId(generateMobileDeviceFingerprint());

async function resolveWebBootstrap(): Promise<{ wsUrl: string; initialWorkspaceAbsPath?: string }> {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const wsUrl = `${protocol}//${window.location.host}/ws`;
  try {
    const response = await fetch("/api/server-info", {
      cache: "no-store",
    });
    if (!response.ok) {
      return { wsUrl };
    }
    const serverInfo = (await response.json()) as Partial<ServerRemoteInfo>;
    const workspace = Array.isArray(serverInfo.workspaces) ? serverInfo.workspaces[0] : undefined;
    return {
      wsUrl,
      ...(workspace?.path ? { initialWorkspaceAbsPath: workspace.path } : {}),
    };
  } catch {
    return { wsUrl };
  }
}

function isRetiredMobileRemoteControlRoute(): boolean {
  const { BASE_URL, VITE_WEB_REMOTE_CONTROL_ROUTE_PATH } = import.meta.env;
  const rawPath = VITE_WEB_REMOTE_CONTROL_ROUTE_PATH?.trim() || BASE_URL.trim() || "/";
  let configuredPath: string;
  try {
    configuredPath = new URL(rawPath, "https://mythic-harness.invalid").pathname;
  } catch {
    configuredPath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  }
  const normalize = (path: string) => path.replace(/\/+$/, "") || "/";
  const pathname = normalize(window.location.pathname);
  const retiredPath = normalize(configuredPath);
  // 旧部署入口可带尾斜杠，仅精确匹配页面路径，避免把普通 Web 根路径判为远控。
  return (
    pathname === "/remote/v3" ||
    pathname === "/remote/v4" ||
    pathname === (retiredPath === "/" ? "/remote" : retiredPath)
  );
}

async function bootstrapWebApp() {
  const params = new URLSearchParams(window.location.search);
  const share = isConversationSharePath(window.location.pathname);
  const locale = toZhOrEnLocale(resolveLocaleFromLanguageTag(navigator.language));
  if (share || params.has("remote") || isRetiredMobileRemoteControlRoute()) {
    document.documentElement.lang = locale;
    const title =
      locale === "zh-CN"
        ? share
          ? "会话分享已下线"
          : "官方手机远控暂已下线"
        : share
          ? "Conversation sharing is unavailable"
          : "Mobile remote control is unavailable";
    document.title = `Mythic-Harness · ${title}`;
    root.render(
      <main className="grid min-h-screen place-items-center bg-background p-6 text-foreground">
        <h1 className="text-ui-lg font-medium">{title}</h1>
      </main>,
    );
    return;
  }

  try {
    const bootstrap = await resolveWebBootstrap();
    const services = await connectViaWebSocket(bootstrap.wsUrl, {
      onClose: () => {},
    });
    const platform = createWebPlatform();
    document.title = "Mythic-Harness - Web + Server";

    root.render(
      <AppErrorBoundary>
        <MythicHarnessIntlProvider
          settingService={services.settingService}
          broadcastService={services.broadcastService}
        >
          <Root
            services={services}
            platform={platform}
            initialWorkspaceAbsPath={bootstrap.initialWorkspaceAbsPath}
            preferDirectoryBrowser
            supportsEmbeddedBrowser={false}
          />
        </MythicHarnessIntlProvider>
      </AppErrorBoundary>,
    );
  } catch (error) {
    const title = locale === "zh-CN" ? "无法连接到 Mythic-Harness 服务" : "Could not connect to Mythic-Harness";
    document.documentElement.lang = locale;
    document.title = title;
    console.error("[web] Server connection failed", error);
    root.render(
      <main className="grid min-h-screen place-content-center gap-4 bg-background p-6 text-foreground">
        <h1 role="alert" className="text-ui-lg font-medium">{title}</h1>
        <button type="button" onClick={() => window.location.reload()}>
          {locale === "zh-CN" ? "重试" : "Retry"}
        </button>
      </main>,
    );
  }
}

void bootstrapWebApp();
