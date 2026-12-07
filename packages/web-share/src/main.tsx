import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { LucideProvider } from "lucide-react";
import "../../share-ui/src/styles.css";
import { DEFAULT_LUCIDE_STROKE_WIDTH } from "../../ui/src/components/icons/windowIcons.js";
import { applyTheme, type Theme } from "../../ui/src/useTheme.js";
import {
  ConversationShareLandingLoader,
  ConversationShareLandingStatus,
} from "../../web/src/share/ConversationShareLandingPage.js";
import {
  ConversationSharePreviewClient,
  resolveConversationShareRouteLocale,
} from "../../web/src/share/conversationSharePreviewClient.js";
import {
  isConversationSharePath,
  resolveConversationShareCodeFromPath,
} from "../../web/src/share/conversationShareRoute.js";

const reactRoot = createRoot(document.getElementById("root")!);
// 问题：Share 是独立入口，不经过 App 的 Root，原来没有 LucideProvider，
// 共用组件里未显式传 strokeWidth 的图标（思考、工具摘要等）回退到 lucide 默认 2，比 App 的 1.5 更粗。
// 在独立站点的渲染入口统一注入默认线宽。
const root = {
  render(node: ReactNode): void {
    reactRoot.render(
      <LucideProvider strokeWidth={DEFAULT_LUCIDE_STROKE_WIDTH}>{node}</LucideProvider>,
    );
  },
};

function resolveThemePreference(): Theme {
  const saved = localStorage.getItem("mythic-harness-theme");
  if (saved === "system") return saved;
  return saved === "dark" || saved === "zai-dark" ? "zai-dark" : "zai-light";
}

// Share 是独立入口，不会经过完整 Web 的 bootstrap；必须在渲染前同步根主题 class，
// 否则页面外壳使用默认浅色 token，而 MessageResponse 会按 zai-dark 选择 github-dark，
// 最终产生浅色页面套深色 Markdown 代码块的混合样式。
const INITIAL_THEME = resolveThemePreference();
applyTheme(INITIAL_THEME);

const endpointOrigin =
  import.meta.env.VITE_MYTHIC_HARNESS_BASE_URL?.trim().replace(/\/+$/u, "") || window.location.origin;
const mockMode =
  import.meta.env.DEV && import.meta.env.VITE_CONVERSATION_SHARE_PREVIEW_MOCK === "true";

async function renderShare(): Promise<void> {
  const locale = resolveConversationShareRouteLocale(window.location.pathname);
  document.documentElement.lang = locale;
  document.title = locale === "zh-CN" ? "Mythic-Harness 会话分享" : "Mythic-Harness Conversation Share";

  const shareCode = resolveConversationShareCodeFromPath(window.location.pathname);
  if (!shareCode) {
    root.render(
      <ConversationShareLandingStatus
        state={{ kind: "error", error: "invalid_contract" }}
        locale={locale}
      />,
    );
    return;
  }

  const client = mockMode
    ? new (
        await import("../../web/src/share/mockConversationSharePreviewClient.js")
      ).MockConversationSharePreviewClient()
    : new ConversationSharePreviewClient({ baseUrl: `${endpointOrigin}/api/v1` });
  root.render(
    <ConversationShareLandingLoader
      shareCode={shareCode}
      client={client}
      locale={locale}
      theme={INITIAL_THEME}
    />,
  );
}

async function main(): Promise<void> {
  const { pathname } = window.location;
  if (/^\/(?:cn\/)?share\/(?:callback|manage)\/?$/u.test(pathname)) {
    const locale = resolveConversationShareRouteLocale(pathname);
    document.documentElement.lang = locale;
    root.render(
      <ConversationShareLandingStatus state={{ kind: "account_unavailable" }} locale={locale} />,
    );
    return;
  }
  if (isConversationSharePath(pathname)) {
    await renderShare();
    return;
  }
  root.render(
    <ConversationShareLandingStatus state={{ kind: "error", error: "invalid_contract" }} />,
  );
}

void main();
