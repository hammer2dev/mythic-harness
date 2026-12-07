import type { UiLocale, SupportedLocale } from "@mythic-harness/contracts";
import { enUS } from "./locales/en-US.js";
import { zhCN } from "./locales/zh-CN.js";
import {
  DEFAULT_LOCALE,
  detectLocale,
  isSupportedLocale,
  isUiLocale,
  resolveLocale,
  SUPPORTED_LOCALES,
} from "./locale.js";
import type { MythicHarnessCopy } from "./types.js";

export {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  detectLocale,
  isSupportedLocale,
  isUiLocale,
  resolveLocale,
};
export type { LocaleDetectionInput } from "./locale.js";
export type { CliCopy, TuiCopy, UiLocale, SupportedLocale, MythicHarnessCopy } from "./types.js";

const CATALOGS: Record<SupportedLocale, MythicHarnessCopy> = {
  "en-US": enUS,
  "zh-CN": zhCN,
};

export function getMythicHarnessCopy(locale?: UiLocale | string, detected?: string | null): MythicHarnessCopy {
  return CATALOGS[resolveLocale(locale, detected)];
}
