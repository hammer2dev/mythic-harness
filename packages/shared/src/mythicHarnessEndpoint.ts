import type { MythicHarnessEnv } from "./env.js";

export const DEFAULT_MYTHIC_HARNESS_ENDPOINT_ORIGIN = "https://zcode.z.ai";
export const TEST_MYTHIC_HARNESS_ENDPOINT_ORIGIN = "https://zcode.z.ai";
export const CODING_PLAN_LOCAL_WEBVIEW_ORIGIN = "http://localhost:3000";
export const DEFAULT_BIGMODEL_API_ORIGIN = "https://bigmodel.cn";
export const TEST_BIGMODEL_API_ORIGIN = "https://bigmodel.cn";
export const DEFAULT_ZAI_OAUTH_ORIGIN = "https://chat.z.ai";
export const TEST_ZAI_OAUTH_ORIGIN = "https://chat.z.ai";
export const DEFAULT_ZAI_BUSINESS_BASE_URL = "https://api.z.ai";
export const TEST_ZAI_BUSINESS_BASE_URL = "https://api.z.ai";
export const DEFAULT_ZAI_OAUTH_CLIENT_ID = "client_P8X5CMWmlaRO9gyO-KSqtg";
export const TEST_ZAI_OAUTH_CLIENT_ID = "client_P8X5CMWmlaRO9gyO-KSqtg";

export interface MythicHarnessEndpointUrls {
  origin: string;
  apiBaseUrl: string;
  mythicHarnessPlanOpenAiBaseUrl: string;
  mythicHarnessPlanAnthropicBaseUrl: string;
  mythicHarnessPlanBillingCurrentUrl: string;
  mythicHarnessPlanBillingBalanceUrl: string;
}

export interface RuntimeMythicHarnessEndpointEnv {
  [key: string]: string | undefined;
  MYTHIC_HARNESS_ENV?: string;
  MYTHIC_HARNESS_BASE_URL?: string;
  MYTHIC_HARNESS_ENDPOINT_ORIGIN?: string;
  MYTHIC_HARNESS_TEST_BASE_URL?: string;
  MYTHIC_HARNESS_PRODUCTION_BASE_URL?: string;
}

export interface RuntimeBigModelApiEnv {
  [key: string]: string | undefined;
  MYTHIC_HARNESS_ENV?: string;
  BIGMODEL_API_BASE_URL?: string;
  BIGMODEL_TEST_API_BASE_URL?: string;
  BIGMODEL_PRODUCTION_API_BASE_URL?: string;
}

export interface RuntimeZaiEndpointEnv {
  [key: string]: string | undefined;
  MYTHIC_HARNESS_ENV?: string;
  ZAI_OAUTH_ORIGIN?: string;
  ZAI_TEST_OAUTH_ORIGIN?: string;
  ZAI_PRODUCTION_OAUTH_ORIGIN?: string;
  ZAI_BUSINESS_BASE_URL?: string;
  ZAI_TEST_BUSINESS_BASE_URL?: string;
  ZAI_PRODUCTION_BUSINESS_BASE_URL?: string;
  ZAI_OAUTH_CLIENT_ID?: string;
  ZAI_TEST_OAUTH_CLIENT_ID?: string;
  ZAI_PRODUCTION_OAUTH_CLIENT_ID?: string;
  ZAI_OAUTH_APP_ID?: string;
}

export interface RuntimeProductEndpointEnv
  extends RuntimeMythicHarnessEndpointEnv, RuntimeBigModelApiEnv, RuntimeZaiEndpointEnv {}

export interface RuntimeProductEndpointConfig {
  mythicHarnessEnv: MythicHarnessEnv;
  mythicHarnessEndpointOrigin: string;
  mythicHarnessEndpointUrls: MythicHarnessEndpointUrls;
  zaiOAuthOrigin: string;
  zaiBusinessBaseUrl: string;
  zaiOAuthClientId: string;
  bigModelApiOrigin: string;
}

function readRuntimeEnvValue(
  env: Record<string, string | undefined>,
  key: string,
): string | undefined {
  const value = env[key]?.trim();
  return value ? value : undefined;
}

function readRuntimeMythicHarnessEnvScopedValue(
  env: Record<string, string | undefined>,
  mythicHarnessEnv: MythicHarnessEnv,
  testKey: string,
  productionKey: string,
): string | undefined {
  return readRuntimeEnvValue(env, mythicHarnessEnv === "production" ? productionKey : testKey);
}

export function normalizeMythicHarnessEndpointOrigin(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error("Mythic-Harness endpoint origin is empty");
  }

  const parsed = new URL(trimmed);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Mythic-Harness endpoint origin must use http or https");
  }
  return parsed.origin;
}

function isLoopbackHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

export function isTrustedCodingPlanWebviewOrigin(
  value: string | null | undefined,
  options?: {
    e2eStoreBridgeEnabled?: boolean;
  },
): boolean {
  if (!value) return false;
  try {
    const origin = normalizeMythicHarnessEndpointOrigin(value);
    if (
      origin === DEFAULT_MYTHIC_HARNESS_ENDPOINT_ORIGIN ||
      origin === TEST_MYTHIC_HARNESS_ENDPOINT_ORIGIN ||
      origin === CODING_PLAN_LOCAL_WEBVIEW_ORIGIN
    ) {
      return true;
    }
    const parsed = new URL(origin);
    return options?.e2eStoreBridgeEnabled === true && isLoopbackHostname(parsed.hostname);
  } catch {
    return false;
  }
}

export function resolveMythicHarnessEndpointOrigin(options?: {
  env?: MythicHarnessEnv;
  envBaseOrigin?: string | null;
  overrideOrigin?: string | null;
}): string {
  const env = options?.env ?? "test";
  const envBaseOrigin = options?.envBaseOrigin?.trim();
  if (env === "production") {
    return envBaseOrigin
      ? normalizeMythicHarnessEndpointOrigin(envBaseOrigin)
      : DEFAULT_MYTHIC_HARNESS_ENDPOINT_ORIGIN;
  }

  const overrideOrigin = options?.overrideOrigin?.trim();
  if (overrideOrigin) {
    return normalizeMythicHarnessEndpointOrigin(overrideOrigin);
  }

  return envBaseOrigin ? normalizeMythicHarnessEndpointOrigin(envBaseOrigin) : TEST_MYTHIC_HARNESS_ENDPOINT_ORIGIN;
}

export function resolveRuntimeMythicHarnessEnv(env: RuntimeMythicHarnessEndpointEnv = {}): MythicHarnessEnv {
  // 独立 CLI / 服务测试未注入 MYTHIC_HARNESS_ENV 时默认生产域；桌面测试包会显式下发 MYTHIC_HARNESS_ENV=test。
  return env.MYTHIC_HARNESS_ENV?.trim().toLowerCase() === "test" ? "test" : "production";
}

export function resolveRuntimeMythicHarnessEndpointOrigin(
  env: RuntimeMythicHarnessEndpointEnv = {},
  options?: { overrideOrigin?: string | null },
): string {
  const mythicHarnessEnv = resolveRuntimeMythicHarnessEnv(env);
  const scopedBaseOrigin =
    mythicHarnessEnv === "production"
      ? readRuntimeEnvValue(env, "MYTHIC_HARNESS_PRODUCTION_BASE_URL")
      : readRuntimeEnvValue(env, "MYTHIC_HARNESS_TEST_BASE_URL");

  return resolveMythicHarnessEndpointOrigin({
    env: mythicHarnessEnv,
    envBaseOrigin:
      readRuntimeEnvValue(env, "MYTHIC_HARNESS_BASE_URL") ??
      readRuntimeEnvValue(env, "MYTHIC_HARNESS_ENDPOINT_ORIGIN") ??
      scopedBaseOrigin,
    overrideOrigin: options?.overrideOrigin,
  });
}

export function buildRuntimeMythicHarnessEndpointUrls(
  env: RuntimeMythicHarnessEndpointEnv = {},
): MythicHarnessEndpointUrls {
  return buildMythicHarnessEndpointUrls(resolveRuntimeMythicHarnessEndpointOrigin(env));
}

export function buildRuntimeMythicHarnessApiUrl(env: RuntimeMythicHarnessEndpointEnv = {}, path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${resolveRuntimeMythicHarnessEndpointOrigin(env)}${normalizedPath}`;
}

export function resolveBigModelApiOrigin(env: RuntimeBigModelApiEnv = {}): string {
  const mythicHarnessEnv = resolveRuntimeMythicHarnessEnv(env);
  const scopedBaseOrigin =
    mythicHarnessEnv === "production"
      ? readRuntimeEnvValue(env, "BIGMODEL_PRODUCTION_API_BASE_URL")
      : readRuntimeEnvValue(env, "BIGMODEL_TEST_API_BASE_URL");
  const fallbackOrigin =
    mythicHarnessEnv === "production" ? DEFAULT_BIGMODEL_API_ORIGIN : TEST_BIGMODEL_API_ORIGIN;

  return normalizeMythicHarnessEndpointOrigin(
    readRuntimeEnvValue(env, "BIGMODEL_API_BASE_URL") ?? scopedBaseOrigin ?? fallbackOrigin,
  );
}

export function buildBigModelApiUrl(env: RuntimeBigModelApiEnv = {}, path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${resolveBigModelApiOrigin(env)}${normalizedPath}`;
}

export function buildBigModelCodingPlanPersonalManageUrl(env: RuntimeBigModelApiEnv = {}): string {
  // 修复原因：BigModel Coding Plan 管理页要跟随 MYTHIC_HARNESS_ENV；
  // 测试环境如果继续写死 bigmodel.cn，会把测试账号带到生产套餐页。
  return buildBigModelApiUrl(env, "/coding-plan/personal/overview");
}

export function buildBigModelCodingPlanTeamManageUrl(env: RuntimeBigModelApiEnv = {}): string {
  return buildBigModelApiUrl(env, "/coding-plan/team/plans");
}

export function resolveZaiOAuthOrigin(env: RuntimeZaiEndpointEnv = {}): string {
  const mythicHarnessEnv = resolveRuntimeMythicHarnessEnv(env);
  const scopedOrigin = readRuntimeMythicHarnessEnvScopedValue(
    env,
    mythicHarnessEnv,
    "ZAI_TEST_OAUTH_ORIGIN",
    "ZAI_PRODUCTION_OAUTH_ORIGIN",
  );
  const fallbackOrigin =
    mythicHarnessEnv === "production" ? DEFAULT_ZAI_OAUTH_ORIGIN : TEST_ZAI_OAUTH_ORIGIN;

  return normalizeMythicHarnessEndpointOrigin(
    readRuntimeEnvValue(env, "ZAI_OAUTH_ORIGIN") ?? scopedOrigin ?? fallbackOrigin,
  );
}

export function resolveZaiBusinessBaseUrl(env: RuntimeZaiEndpointEnv = {}): string {
  const mythicHarnessEnv = resolveRuntimeMythicHarnessEnv(env);
  const scopedOrigin = readRuntimeMythicHarnessEnvScopedValue(
    env,
    mythicHarnessEnv,
    "ZAI_TEST_BUSINESS_BASE_URL",
    "ZAI_PRODUCTION_BUSINESS_BASE_URL",
  );
  const fallbackOrigin =
    mythicHarnessEnv === "production" ? DEFAULT_ZAI_BUSINESS_BASE_URL : TEST_ZAI_BUSINESS_BASE_URL;

  return normalizeMythicHarnessEndpointOrigin(
    readRuntimeEnvValue(env, "ZAI_BUSINESS_BASE_URL") ?? scopedOrigin ?? fallbackOrigin,
  );
}

export function resolveZaiOAuthClientId(env: RuntimeZaiEndpointEnv = {}): string {
  const mythicHarnessEnv = resolveRuntimeMythicHarnessEnv(env);
  const scopedClientId = readRuntimeMythicHarnessEnvScopedValue(
    env,
    mythicHarnessEnv,
    "ZAI_TEST_OAUTH_CLIENT_ID",
    "ZAI_PRODUCTION_OAUTH_CLIENT_ID",
  );
  const fallbackClientId =
    mythicHarnessEnv === "production" ? DEFAULT_ZAI_OAUTH_CLIENT_ID : TEST_ZAI_OAUTH_CLIENT_ID;

  return (
    readRuntimeEnvValue(env, "ZAI_OAUTH_CLIENT_ID") ??
    scopedClientId ??
    readRuntimeEnvValue(env, "ZAI_OAUTH_APP_ID") ??
    fallbackClientId
  );
}

export function buildZaiOAuthUrl(origin: string, path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${normalizeMythicHarnessEndpointOrigin(origin)}${normalizedPath}`;
}

export function buildRuntimeZaiOAuthUrl(env: RuntimeZaiEndpointEnv = {}, path: string): string {
  return buildZaiOAuthUrl(resolveZaiOAuthOrigin(env), path);
}

export function buildRuntimeZaiBusinessUrl(env: RuntimeZaiEndpointEnv = {}, path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${resolveZaiBusinessBaseUrl(env)}${normalizedPath}`;
}

export function resolveRuntimeProductEndpointConfig(
  env: RuntimeProductEndpointEnv = {},
): RuntimeProductEndpointConfig {
  const mythicHarnessEnv = resolveRuntimeMythicHarnessEnv(env);
  const mythicHarnessEndpointOrigin = resolveRuntimeMythicHarnessEndpointOrigin(env);

  return {
    mythicHarnessEnv,
    mythicHarnessEndpointOrigin,
    mythicHarnessEndpointUrls: buildMythicHarnessEndpointUrls(mythicHarnessEndpointOrigin),
    zaiOAuthOrigin: resolveZaiOAuthOrigin(env),
    zaiBusinessBaseUrl: resolveZaiBusinessBaseUrl(env),
    zaiOAuthClientId: resolveZaiOAuthClientId(env),
    bigModelApiOrigin: resolveBigModelApiOrigin(env),
  };
}

export function buildMythicHarnessEndpointUrls(origin: string): MythicHarnessEndpointUrls {
  const normalizedOrigin = normalizeMythicHarnessEndpointOrigin(origin);

  return {
    origin: normalizedOrigin,
    apiBaseUrl: `${normalizedOrigin}/api/v1`,
    mythicHarnessPlanOpenAiBaseUrl: `${normalizedOrigin}/api/v1/zcode-plan`,
    mythicHarnessPlanAnthropicBaseUrl: `${normalizedOrigin}/api/v1/zcode-plan/anthropic`,
    mythicHarnessPlanBillingCurrentUrl: `${normalizedOrigin}/api/v1/zcode-plan/billing/current`,
    mythicHarnessPlanBillingBalanceUrl: `${normalizedOrigin}/api/v1/zcode-plan/billing/balance`,
  };
}

export function rewriteMythicHarnessEndpointUrl(input: string | URL, endpointOrigin: string): string | URL {
  const originalUrl = typeof input === "string" ? input : input.toString();
  let parsed: URL;
  try {
    parsed = new URL(originalUrl);
  } catch {
    return input;
  }
  const sourceOrigin = DEFAULT_MYTHIC_HARNESS_ENDPOINT_ORIGIN;
  if (parsed.origin !== sourceOrigin) {
    return input;
  }

  const targetOrigin = normalizeMythicHarnessEndpointOrigin(endpointOrigin);
  if (targetOrigin === sourceOrigin) {
    return input;
  }

  const target = new URL(targetOrigin);
  target.pathname = parsed.pathname;
  target.search = parsed.search;
  target.hash = parsed.hash;
  return target.toString();
}
