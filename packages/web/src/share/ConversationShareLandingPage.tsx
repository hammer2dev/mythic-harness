/* eslint-disable max-lines -- Share preview and its states share the same public contract. */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { MoonIcon, SunIcon } from "lucide-react";
import type { ConversationSharePreview } from "@zcode/shared";
import { ConversationShareReadonlyTimeline } from "@zcode/ui/conversation-share-readonly";
import { applyTheme, resolveTheme, type Theme } from "@zcode/ui/useTheme";
import "./conversationShareLandingPage.css";
import {
  type ConversationSharePreviewClientError,
  type ConversationSharePreviewErrorKind,
} from "./conversationSharePreviewClient.js";
import { resolveShareHeaderView, type ShareHeaderView } from "./shareHeaderLayout.js";

export type ConversationShareLandingLocale = "zh-CN" | "en-US";
export type ConversationShareLandingState =
  | { kind: "loading" }
  | { kind: "account_unavailable" }
  | { kind: "ready"; preview: ConversationSharePreview }
  | {
      kind: "error";
      error: ConversationSharePreviewErrorKind;
      status?: number;
      code?: number;
      requestId?: string;
    };

function logPreviewLoadFailure(error: unknown, kind: ConversationSharePreviewErrorKind): void {
  const clientError = error as Partial<ConversationSharePreviewClientError> | null;
  console.warn("[conversation-share-web]", "preview_load_failed", {
    kind,
    errorName: error instanceof Error ? error.name : typeof error,
    status: typeof clientError?.status === "number" ? clientError.status : undefined,
    code: typeof clientError?.code === "number" ? clientError.code : undefined,
  });
}

interface Copy {
  brand: string;
  loading: string;
  loadingDescription: string;
  accountUnavailableTitle: string;
  accountUnavailableDescription: string;
  expiredTitle: string;
  expiredDescription: string;
  revokedTitle: string;
  revokedDescription: string;
  notFoundTitle: string;
  notFoundDescription: string;
  backToHome: string;
  rateLimitedTitle: string;
  rateLimitedDescription: string;
  serviceUnavailableTitle: string;
  serviceUnavailableDescription: string;
  featureDisabledTitle: string;
  featureDisabledDescription: string;
  errorDetails: string;
  requestId: string;
  errorCode: string;
  networkTitle: string;
  networkDescription: string;
  invalidTitle: string;
  invalidDescription: string;
  outdatedTitle: string;
  outdatedDescription: string;
  unavailableTitle: string;
  unavailableDescription: string;
  retry: string;
  switchToDarkTheme: string;
  switchToLightTheme: string;
  /** 结果物计数；{count} 占位。中文无复数，英文分单复数。 */
  artifactCountOne: string;
  artifactCountOther: string;
}

// 站点首页本身就是下载入口，没有 /download 这个 path（单独的下载链接会 404）。
const ZCODE_DOWNLOAD_URL = "https://zcode.z.ai";

const COPY: Record<ConversationShareLandingLocale, Copy> = {
  "zh-CN": {
    brand: "ZCode 会话分享",
    loading: "正在加载分享内容",
    loadingDescription: "请稍候，我们正在验证分享链接。",
    accountUnavailableTitle: "分享账号功能已停用",
    accountUnavailableDescription: "你仍可通过公开分享链接查看对话。",
    expiredTitle: "分享已过期",
    expiredDescription: "这个分享链接已经过期，请让分享者重新生成链接。",
    revokedTitle: "分享已撤销",
    revokedDescription: "分享者已撤销这个链接。如需查看，请让分享者重新分享。",
    notFoundTitle: "找不到分享内容",
    notFoundDescription: "链接可能无效、分享已被移除，或无法公开访问。",
    backToHome: "回到首页",
    rateLimitedTitle: "访问过于频繁",
    rateLimitedDescription: "请稍后重试。",
    serviceUnavailableTitle: "分享服务暂时异常",
    serviceUnavailableDescription: "请稍后重试；若仍失败，请提供错误详情。",
    featureDisabledTitle: "分享服务暂未开放",
    featureDisabledDescription: "请稍后再试。",
    errorDetails: "错误详情",
    requestId: "服务端请求 ID",
    errorCode: "错误码",
    networkTitle: "暂时无法加载分享",
    networkDescription: "请检查网络后重试。",
    invalidTitle: "无法读取分享内容",
    invalidDescription: "分享服务返回了无法识别的数据，请提供错误详情。",
    outdatedTitle: "需要更新 ZCode",
    outdatedDescription: "这个分享由更新版本的 ZCode 创建，请升级后再查看。",
    unavailableTitle: "分享不可访问",
    unavailableDescription: "此分享需要账号访问。请向分享者索取公开链接。",
    retry: "重试",
    switchToDarkTheme: "切换到深色主题",
    switchToLightTheme: "切换到浅色主题",
    artifactCountOne: "{count} 个结果物",
    artifactCountOther: "{count} 个结果物",
  },
  "en-US": {
    brand: "ZCode Conversation Share",
    loading: "Loading shared conversation",
    loadingDescription: "Please wait while we verify this share link.",
    accountUnavailableTitle: "Share account features are unavailable",
    accountUnavailableDescription: "Use a public share link to view a conversation.",
    expiredTitle: "Share expired",
    expiredDescription: "This share link has expired. Ask the author to create a new one.",
    revokedTitle: "Share revoked",
    revokedDescription: "The author revoked this link. Ask them to share it again.",
    notFoundTitle: "Share not found",
    notFoundDescription: "The link may be invalid, removed, or unavailable for public access.",
    backToHome: "Back to home",
    rateLimitedTitle: "Too many requests",
    rateLimitedDescription: "Try again later.",
    serviceUnavailableTitle: "Sharing service unavailable",
    serviceUnavailableDescription: "Try again later. If this persists, provide the error details.",
    featureDisabledTitle: "Sharing is currently unavailable",
    featureDisabledDescription: "Try again later.",
    errorDetails: "Error details",
    requestId: "Server request ID",
    errorCode: "Error code",
    networkTitle: "Unable to load share",
    networkDescription: "Check your network connection and try again.",
    invalidTitle: "Unable to read shared content",
    invalidDescription:
      "The sharing service returned unrecognized data. Provide the error details.",
    outdatedTitle: "Update ZCode to continue",
    outdatedDescription:
      "This share was created by a newer version of ZCode. Please update to view it.",
    unavailableTitle: "Share unavailable",
    unavailableDescription: "This share requires an account. Ask the author for a public link.",
    retry: "Try again",
    switchToDarkTheme: "Switch to dark theme",
    switchToLightTheme: "Switch to light theme",
    artifactCountOne: "{count} artifact",
    artifactCountOther: "{count} artifacts",
  },
};

function localeOf(locale?: ConversationShareLandingLocale): ConversationShareLandingLocale {
  if (locale) return locale;
  return /^zh(?:-|$)/iu.test(globalThis.navigator?.language ?? "") ? "zh-CN" : "en-US";
}

function formatDate(timestamp: number, locale: ConversationShareLandingLocale): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(timestamp),
  );
}

const SHARE_CONTENT_RAIL_CLASS =
  "@container/conversation mx-auto w-full max-w-4xl px-4 sm:px-8 xl:max-w-6xl";
const SHARE_THEME_TOGGLE_CLASS =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-foreground transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-input-border-focused";

export function ShareThemeToggle({
  theme,
  copy,
  onThemeChange,
}: {
  theme: Theme;
  copy: Pick<Copy, "switchToDarkTheme" | "switchToLightTheme">;
  onThemeChange?: (theme: Theme) => void;
}) {
  const resolvedTheme = resolveTheme(theme);
  const nextTheme = resolvedTheme === "dark" ? "zai-light" : "zai-dark";
  const label = resolvedTheme === "dark" ? copy.switchToLightTheme : copy.switchToDarkTheme;
  const Icon = resolvedTheme === "dark" ? SunIcon : MoonIcon;

  return (
    <button
      type="button"
      data-share-theme-toggle="true"
      className={SHARE_THEME_TOGGLE_CLASS}
      aria-label={label}
      title={label}
      onClick={() => onThemeChange?.(nextTheme)}
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  );
}

/** 应用图标 + 字标。分享落地页与分享管理页共用，定位由各自的外层容器决定。 */
export function ShareBrandMark() {
  return (
    <>
      <span data-share-brand-icon="true" aria-hidden="true">
        <svg viewBox="0 0 256 218" fill="currentColor" focusable="false">
          <path d="M134.4 0.130152L116.48 25.6022C113.665 29.5699 109.054 32.0019 104.064 32.0019H6.3999V0C6.3999 0.130149 134.4 0.130152 134.4 0.130152Z" />
          <path d="M256 0.130127L102.401 217.732H0L153.599 0.130127H256Z" />
          <path d="M121.601 217.732L139.65 192.134C142.465 188.166 147.076 185.734 152.067 185.734H249.604V217.736H121.601V217.732Z" />
        </svg>
      </span>
      <svg
        data-share-brand-wordmark="true"
        viewBox="0 0 81 18"
        aria-hidden="true"
        focusable="false"
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M40.1641 0C41.4598 3.7929e-05 42.6514 0.216541 43.7393 0.648438C44.8433 1.06444 45.8041 1.66424 46.6201 2.44824C47.436 3.23218 48.0677 4.16057 48.5156 5.23242C48.9635 6.30434 49.1875 7.48831 49.1875 8.78418C49.1875 10.0801 48.9636 11.2724 48.5156 12.3604C48.0836 13.4482 47.4595 14.3925 46.6436 15.1924C45.8436 15.9922 44.8919 16.6165 43.7881 17.0645C42.6842 17.4964 41.4759 17.7119 40.1641 17.7119C38.8361 17.7119 37.6196 17.4964 36.5156 17.0645C35.4117 16.6165 34.4517 15.9923 33.6357 15.1924C32.8358 14.3925 32.2117 13.4482 31.7637 12.3604C31.3317 11.2724 31.1162 10.0801 31.1162 8.78418C31.1162 7.48827 31.3402 6.30436 31.7881 5.23242C32.2521 4.16042 32.892 3.23224 33.708 2.44824C34.524 1.66425 35.4839 1.06443 36.5879 0.648438C37.6919 0.216437 38.8841 0 40.1641 0ZM40.1641 3.71973C39.2041 3.71973 38.3636 3.93616 37.6436 4.36816C36.9396 4.80016 36.3873 5.40004 35.9873 6.16797C35.6034 6.91994 35.4121 7.79224 35.4121 8.78418C35.4121 9.77597 35.6034 10.6559 35.9873 11.4238C36.3873 12.1758 36.9396 12.7682 37.6436 13.2002C38.3636 13.6322 39.2041 13.8477 40.1641 13.8477C41.1079 13.8476 41.9318 13.6321 42.6357 13.2002C43.3557 12.7682 43.908 12.1758 44.292 11.4238C44.6919 10.6559 44.8916 9.776 44.8916 8.78418C44.8916 7.79218 44.6994 6.91997 44.3154 6.16797C43.9314 5.40004 43.3875 4.80014 42.6836 4.36816C41.9797 3.93622 41.1399 3.71978 40.1641 3.71973Z"
          fill="currentColor"
        />
        <path
          d="M23.5039 0C24.7358 2.5413e-05 25.7518 0.15208 26.5518 0.456055C27.3517 0.760049 28.0878 1.17614 28.7598 1.7041V6.07227C28.3918 5.68827 27.9673 5.32819 27.4873 4.99219C27.0073 4.64022 26.4634 4.36777 25.8555 4.17578C25.2475 3.96782 24.5431 3.86426 23.7432 3.86426C22.8313 3.86432 21.9915 4.05649 21.2236 4.44043C20.4717 4.82443 19.8634 5.38417 19.3994 6.12012C18.9355 6.85608 18.7031 7.74426 18.7031 8.78418C18.7032 9.8081 18.9354 10.6963 19.3994 11.4482C19.8634 12.1842 20.4717 12.7439 21.2236 13.1279C21.9915 13.5119 22.8313 13.704 23.7432 13.7041C24.5432 13.7041 25.2475 13.5996 25.8555 13.3916C26.4633 13.1836 27.0074 12.9121 27.4873 12.5762C27.9673 12.2402 28.3918 11.8801 28.7598 11.4961V15.8643C28.0878 16.3922 27.3517 16.8083 26.5518 17.1123C25.7518 17.4163 24.7358 17.5683 23.5039 17.5684C22.1599 17.5684 20.9192 17.3603 19.7832 16.9443C18.6473 16.5283 17.6714 15.9275 16.8555 15.1436C16.0397 14.3597 15.4079 13.432 14.96 12.3604C14.512 11.2884 14.2881 10.0961 14.2881 8.78418C14.2881 7.47218 14.512 6.28001 14.96 5.20801C15.408 4.13606 16.0395 3.2078 16.8555 2.42383C17.6714 1.63992 18.6474 1.04002 19.7832 0.624023C20.9192 0.208024 22.1599 0 23.5039 0Z"
          fill="currentColor"
        />
        <path
          d="M6.38379 13.7041H13.4639V17.1836H0L7.82422 4.00781H1.15234V0.383789H14.3281L6.38379 13.7041Z"
          fill="currentColor"
        />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M57.7871 0.383789C59.6269 0.38385 61.2186 0.728107 62.5625 1.41602C63.9065 2.10402 64.9466 3.07231 65.6826 4.32031C66.4185 5.56827 66.7871 7.05628 66.7871 8.78418C66.7871 10.4961 66.4186 11.9841 65.6826 13.248C64.9466 14.496 63.9065 15.4644 62.5625 16.1523C61.2187 16.8402 59.6268 17.1835 57.7871 17.1836H51.7871V0.383789H57.7871ZM55.9629 13.584H57.6426C58.2825 13.584 58.8983 13.5037 59.4902 13.3438C60.0982 13.1838 60.6262 12.9197 61.0742 12.5518C61.5382 12.1838 61.9067 11.6959 62.1787 11.0879C62.4507 10.464 62.5869 9.69604 62.5869 8.78418C62.5869 7.87218 62.4507 7.11191 62.1787 6.50391C61.9067 5.87993 61.5382 5.38362 61.0742 5.01562C60.6263 4.64781 60.098 4.38358 59.4902 4.22363C58.8984 4.06371 58.2824 3.98438 57.6426 3.98438H55.9629V13.584Z"
          fill="currentColor"
        />
        <path
          d="M80.5479 3.71973H73.2764V6.71973H80.0684V9.98438H73.2764V13.8477H80.5479V17.1836H69.3887V0.383789H80.5479V3.71973Z"
          fill="currentColor"
        />
      </svg>
    </>
  );
}

function ShareContentRail({
  children,
  className = "",
  body = false,
}: {
  children: React.ReactNode;
  className?: string;
  body?: boolean;
}) {
  return (
    <div
      data-share-content-rail="true"
      data-share-body-rail={body ? "true" : undefined}
      className={`${SHARE_CONTENT_RAIL_CLASS} ${className}`}
    >
      {children}
    </div>
  );
}

function ShareContentInset({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      data-share-content-inset="true"
      className={`w-full px-4 @md/conversation:px-6 ${className}`}
    >
      {children}
    </div>
  );
}

export function ConversationShareLandingPage({
  preview,
  locale,
  theme,
  onThemeChange,
}: {
  preview: ConversationSharePreview;
  locale?: ConversationShareLandingLocale;
  theme?: Theme;
  onThemeChange?: (theme: Theme) => void;
}) {
  const resolvedLocale = localeOf(locale);
  const copy = COPY[resolvedLocale];
  const activeTheme = theme ?? "zai-light";
  // preview 到手后把会话标题写进浏览器标签；main.tsx 只能先给一个语言正确的兜底标题。
  const shareTitle = preview.share.title;
  useEffect(() => {
    document.title = `${shareTitle} · ${copy.brand}`;
  }, [copy.brand, shareTitle]);
  // 结果物数量只统计时间线实际展示的 artifact Row；preview.artifacts 还包含 userInput
  // 附件的下载 manifest，不能直接拿 manifest 数量当作结果物数量。
  const artifactCount = preview.rows.filter((row) => row.kind === "artifact").length;
  const artifactCountLabel = (
    artifactCount === 1 ? copy.artifactCountOne : copy.artifactCountOther
  ).replace("{count}", String(artifactCount));
  const artifactUrls = new Map(
    preview.artifacts.map((artifact) => [artifact.artifact_id, artifact.url]),
  );
  const artifactNames = new Map(
    preview.artifacts.map((artifact) => [artifact.artifact_id, artifact.display_name]),
  );
  const headerRowRef = useRef<HTMLDivElement>(null);
  const headerShellRef = useRef<HTMLDivElement>(null);
  const brandRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleMeasureRef = useRef<HTMLSpanElement>(null);
  const themeToggleRef = useRef<HTMLDivElement>(null);
  const [headerMeasured, setHeaderMeasured] = useState(false);
  const [headerView, setHeaderView] = useState<ShareHeaderView>({
    progress: 0,
    brandLeft: 0,
    titleLeft: 0,
    titleWidth: 0,
    themeRight: 0,
    titleTruncated: false,
  });

  useLayoutEffect(() => {
    const row = headerRowRef.current;
    if (!row) return;
    const updateLayout = () => {
      const rowRect = row.getBoundingClientRect();
      const shellRect = headerShellRef.current?.getBoundingClientRect();
      if (!shellRect) return;
      const nextView = resolveShareHeaderView({
        shellWidth: shellRect.width,
        railContentLeft: rowRect.left - shellRect.left,
        railContentRight: shellRect.right - rowRect.right,
        brandWidth: brandRef.current?.getBoundingClientRect().width ?? 50,
        titleContentWidth: titleMeasureRef.current?.getBoundingClientRect().width ?? 0,
        themeWidth: themeToggleRef.current?.getBoundingClientRect().width ?? 0,
      });
      setHeaderMeasured(true);
      setHeaderView((current) =>
        current.progress === nextView.progress &&
        current.brandLeft === nextView.brandLeft &&
        current.titleLeft === nextView.titleLeft &&
        current.titleWidth === nextView.titleWidth &&
        current.themeRight === nextView.themeRight &&
        current.titleTruncated === nextView.titleTruncated
          ? current
          : nextView,
      );
    };
    updateLayout();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateLayout);
    observer.observe(row);
    if (headerShellRef.current) observer.observe(headerShellRef.current);
    if (brandRef.current) observer.observe(brandRef.current);
    if (titleRef.current) observer.observe(titleRef.current);
    if (titleMeasureRef.current) observer.observe(titleMeasureRef.current);
    if (themeToggleRef.current) observer.observe(themeToggleRef.current);
    return () => observer.disconnect();
  }, [resolvedLocale]);

  const headerGeometryStyle = {
    "--share-brand-left": `${headerView.brandLeft}px`,
    "--share-title-left": `${headerView.titleLeft}px`,
    "--share-title-width": `${headerView.titleWidth}px`,
    "--share-theme-right": `${headerView.themeRight}px`,
  } as CSSProperties;

  return (
    <main
      className="h-full min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain bg-background text-foreground [scrollbar-gutter:stable]"
      data-markdown-table-layout-root="true"
      data-share-scroll-viewport="true"
    >
      <header
        data-share-header="true"
        className="sticky top-0 z-20 border-b border-border bg-background backdrop-blur"
      >
        <div
          ref={headerShellRef}
          data-share-header-shell="true"
          data-share-header-layout="continuous"
          data-share-header-ready={headerMeasured ? "true" : "false"}
          className="w-full"
          style={headerGeometryStyle}
        >
          <ShareContentRail className="flex h-16 items-center">
            <ShareContentInset>
              <div
                ref={headerRowRef}
                data-share-header-row="true"
                className="h-full w-full min-w-0"
              >
                <div
                  ref={brandRef}
                  data-share-brand="true"
                  className="flex shrink-0 items-center gap-2 text-foreground"
                  aria-label="ZCode"
                >
                  <ShareBrandMark />
                </div>
                <h1
                  ref={titleRef}
                  data-share-title="true"
                  data-share-title-truncated={headerView.titleTruncated ? "true" : "false"}
                  className="truncate text-left text-ui-lg font-medium"
                  title={preview.share.title}
                >
                  {preview.share.title}
                </h1>
                <span
                  ref={titleMeasureRef}
                  data-share-title-measure="true"
                  className="text-ui-lg font-medium"
                  aria-hidden="true"
                >
                  {preview.share.title}
                </span>
                <div ref={themeToggleRef} data-share-theme-slot="true">
                  <ShareThemeToggle
                    theme={activeTheme}
                    copy={copy}
                    onThemeChange={onThemeChange}
                  />
                </div>
              </div>
            </ShareContentInset>
          </ShareContentRail>
        </div>
      </header>

      <ShareContentRail body className="py-6 sm:py-10">
        <ShareContentInset>
          <div
            data-share-metadata="true"
            className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-ui-sm text-foreground-subtle"
          >
            <span>{formatDate(preview.share.created_at, resolvedLocale)}</span>
            {artifactCount ? (
              // 这里原本硬编码英文 artifact/artifacts 且手写复数，中文页会渲染成
              // 「2026年9月3日 11:55 · 1 artifact」这种中英混排。
              <span aria-label={artifactCountLabel}>· {artifactCountLabel}</span>
            ) : null}
          </div>
        </ShareContentInset>
        <ConversationShareReadonlyTimeline
          rows={preview.rows}
          contentBlocks={preview.content_blocks}
          unsupportedRowCount={preview.unsupportedRowCount}
          locale={resolvedLocale}
          theme={theme}
          artifactUrls={artifactUrls}
          artifactNames={artifactNames}
        />
      </ShareContentRail>
    </main>
  );
}

export function ConversationShareLandingStatus({
  state,
  locale,
  onRetry,
}: {
  state: Exclude<ConversationShareLandingState, { kind: "ready" }>;
  locale?: ConversationShareLandingLocale;
  onRetry?: () => void;
}) {
  const copy = COPY[localeOf(locale)];
  const content =
    state.kind === "loading"
      ? { title: copy.loading, description: copy.loadingDescription }
      : state.kind === "account_unavailable"
        ? {
            title: copy.accountUnavailableTitle,
            description: copy.accountUnavailableDescription,
          }
        : state.error === "rate_limited"
          ? { title: copy.rateLimitedTitle, description: copy.rateLimitedDescription }
          : state.error === "feature_disabled"
            ? { title: copy.featureDisabledTitle, description: copy.featureDisabledDescription }
            : state.error === "service_unavailable" || state.error === "unknown"
              ? {
                  title: copy.serviceUnavailableTitle,
                  description: copy.serviceUnavailableDescription,
                }
              : state.error === "expired"
                ? { title: copy.expiredTitle, description: copy.expiredDescription }
                : state.error === "revoked"
                  ? { title: copy.revokedTitle, description: copy.revokedDescription }
                  : state.error === "not_found"
                    ? { title: copy.notFoundTitle, description: copy.notFoundDescription }
                    : state.error === "unsupported_schema_version"
                      ? { title: copy.outdatedTitle, description: copy.outdatedDescription }
                      : state.error === "invalid_contract"
                        ? { title: copy.invalidTitle, description: copy.invalidDescription }
                        : state.error === "authentication_required"
                          ? { title: copy.unavailableTitle, description: copy.unavailableDescription }
                          : { title: copy.networkTitle, description: copy.networkDescription };
  const isNotFound = state.kind === "error" && state.error === "not_found";
  const canRetry =
    Boolean(onRetry) &&
    state.kind === "error" &&
    state.error !== "authentication_required" &&
    state.error !== "expired" &&
    state.error !== "revoked" &&
    state.error !== "unsupported_schema_version" &&
    state.error !== "feature_disabled" &&
    state.error !== "not_found" &&
    state.error !== "invalid_contract";
  return (
    <main className="flex h-full min-h-0 items-center justify-center overflow-y-auto bg-background px-4 py-8 text-foreground">
      <section className="w-full max-w-md rounded-lg border border-card-border bg-card p-6 shadow-sm">
        <div className="mb-4 text-ui-sm font-medium text-brand">{copy.brand}</div>
        <h1 className="text-ui-xl font-semibold">{content.title}</h1>
        <p className="mt-3 text-ui-base leading-6 text-foreground-subtle">{content.description}</p>
        {state.kind === "error" &&
        (state.status !== undefined || state.code !== undefined || state.requestId) ? (
          <details className="mt-4 text-ui-xs text-foreground-subtle">
            <summary className="cursor-pointer">{copy.errorDetails}</summary>
            {[
              ["HTTP", state.status],
              [copy.errorCode, state.code],
              [copy.requestId, state.requestId],
            ].map(([label, value]) =>
              value === undefined ? null : (
                <p key={label} className="mt-1 break-all select-text">
                  {label}: {value}
                </p>
              ),
            )}
          </details>
        ) : null}
        {canRetry || isNotFound ? (
          <div className="mt-5 flex flex-wrap gap-2">
            {canRetry ? (
              <button
                type="button"
                className="rounded-md border border-border px-4 py-2 text-ui-base text-foreground"
                onClick={onRetry}
              >
                {copy.retry}
              </button>
            ) : null}
            {isNotFound ? (
              <a
                className="rounded-md bg-primary px-4 py-2 text-ui-base text-primary-foreground"
                href={ZCODE_DOWNLOAD_URL}
              >
                {copy.backToHome}
              </a>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  );
}

export function ConversationShareLandingLoader({
  shareCode,
  client,
  locale,
  theme,
}: {
  shareCode: string;
  client: {
    getPreview: (shareCode: string) => Promise<ConversationSharePreview>;
  };
  locale?: ConversationShareLandingLocale;
  theme?: Theme;
}) {
  const [state, setState] = useState<ConversationShareLandingState>({ kind: "loading" });
  const [activeTheme, setActiveTheme] = useState<Theme>(theme ?? "zai-light");
  const handleThemeChange = useCallback((nextTheme: Theme) => {
    localStorage.setItem("zcode-theme", nextTheme);
    setActiveTheme(nextTheme);
    applyTheme(nextTheme);
  }, []);
  useEffect(() => {
    if (activeTheme !== "system") return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemThemeChange = () => applyTheme("system");
    mediaQuery.addEventListener("change", handleSystemThemeChange);
    return () => mediaQuery.removeEventListener("change", handleSystemThemeChange);
  }, [activeTheme]);
  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const preview = await client.getPreview(shareCode);
      setState({ kind: "ready", preview });
    } catch (error) {
      const kind =
        error && typeof error === "object" && "kind" in error
          ? (error as ConversationSharePreviewClientError).kind
          : "network";
      const failure = error as Partial<ConversationSharePreviewClientError> | null;
      const diagnostics = {
        status: failure?.status,
        code: failure?.code,
        requestId: failure?.requestId,
      };
      logPreviewLoadFailure(error, kind);
      setState({ kind: "error", error: kind, ...diagnostics });
    }
  }, [client, shareCode]);
  useEffect(() => {
    void load();
  }, [load]);
  if (state.kind === "ready")
    return (
      <ConversationShareLandingPage
        preview={state.preview}
        locale={locale}
        theme={activeTheme}
        onThemeChange={handleThemeChange}
      />
    );
  return (
    <ConversationShareLandingStatus
      state={state}
      locale={locale}
      onRetry={() => void load()}
    />
  );
}
