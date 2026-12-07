import { getMythicHarnessCopy, type SupportedLocale, type UiLocale } from "@mythic-harness/i18n";

export function formatCliHelp(
  version: string,
  locale?: UiLocale,
  detectedLocale?: SupportedLocale,
): string {
  return getMythicHarnessCopy(locale, detectedLocale).cli.help(version);
}
