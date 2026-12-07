import { DEFAULT_MYTHIC_HARNESS_ENDPOINT_ORIGIN } from "./mythicHarnessEndpoint.js";

export const MYTHIC_HARNESS_SOURCE_HEADERS = {
  "User-Agent": "Mythic-Harness/unknown",
  "HTTP-Referer": DEFAULT_MYTHIC_HARNESS_ENDPOINT_ORIGIN,
  "X-Title": "Mythic-Harness@electron",
} as const;

export interface BuildMythicHarnessSourceHeadersFromContextOptions {
  appVersion?: string;
  arch?: string;
  clientLanguage?: string;
  clientTimezone?: string;
  deviceMid?: string;
  endpointOrigin?: string;
  osVersion?: string;
  platform?: string;
  releaseChannel?: string;
  sourceTitle?: string;
}

export function normalizeMythicHarnessSourceHeaderValue(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed || !/^[\x20-\x7e]+$/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function buildMythicHarnessSourceHeadersFromContext(
  options: BuildMythicHarnessSourceHeadersFromContextOptions = {},
): Record<string, string> {
  const appVersion = normalizeMythicHarnessSourceHeaderValue(options.appVersion);
  const arch = normalizeMythicHarnessSourceHeaderValue(options.arch);
  const clientLanguage = normalizeMythicHarnessSourceHeaderValue(options.clientLanguage) ?? "unknown";
  const clientTimezone = normalizeMythicHarnessSourceHeaderValue(options.clientTimezone) ?? "unknown";
  const deviceMid = normalizeMythicHarnessSourceHeaderValue(options.deviceMid);
  const endpointOrigin =
    normalizeMythicHarnessSourceHeaderValue(options.endpointOrigin) ?? DEFAULT_MYTHIC_HARNESS_ENDPOINT_ORIGIN;
  const osVersion = normalizeMythicHarnessSourceHeaderValue(options.osVersion);
  const platform = normalizeMythicHarnessSourceHeaderValue(options.platform);
  const releaseChannel = normalizeMythicHarnessSourceHeaderValue(options.releaseChannel);
  const sourceTitle = normalizeMythicHarnessSourceHeaderValue(options.sourceTitle) ?? "electron";

  return {
    ...MYTHIC_HARNESS_SOURCE_HEADERS,
    "HTTP-Referer": endpointOrigin,
    "User-Agent": `Mythic-Harness/${appVersion ?? "unknown"}`,
    ...(appVersion ? { "X-ZCode-App-Version": appVersion } : {}),
    "X-Title": `Mythic-Harness@${sourceTitle}`,
    ...(platform && arch ? { "X-Platform": `${platform}-${arch}` } : {}),
    ...(releaseChannel ? { "X-Release-Channel": releaseChannel } : {}),
    "X-Client-Language": clientLanguage,
    "X-Client-Timezone": clientTimezone,
    ...(platform ? { "X-Os-Category": normalizeOsCategory(platform) } : {}),
    ...(osVersion ? { "X-Os-Version": osVersion } : {}),
    ...(deviceMid ? { "X-Device-Mid": deviceMid } : {}),
  };
}

function normalizeOsCategory(platform: string): string {
  switch (platform) {
    case "darwin":
      return "macos";
    case "win32":
      return "windows";
    default:
      return "linux";
  }
}
