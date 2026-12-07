import type { MythicHarnessPluginStoreListing } from "./mythic-harness-protocol/index.js";
import { MYTHIC_HARNESS_OFFICIAL_PLUGIN_MARKETPLACE_ID } from "./plugin-marketplaces.js";

const CANONICAL_PLUGIN_NAME_ACRONYMS: Readonly<Record<string, string>> = {
  aws: "AWS",
  mcp: "MCP",
};

const OFFICIAL_BRANDED_PLUGIN_NAMES = new Map([
  [`zcode-guide@${MYTHIC_HARNESS_OFFICIAL_PLUGIN_MARKETPLACE_ID}`, "Mythic-Harness Guide"],
  [`zcode-site@${MYTHIC_HARNESS_OFFICIAL_PLUGIN_MARKETPLACE_ID}`, "Mythic-Harness Sites"],
]);

/** listing 的多语言字段先精确匹配，再按语言前缀兜底。 */
export function resolveLocalizedText(
  locale: string,
  base: string | undefined,
  i18n: Record<string, string> | undefined,
): string | undefined {
  if (i18n) {
    const exact = i18n[locale];
    if (exact) return exact;
    const language = locale.split("-")[0];
    if (language) {
      const match = Object.entries(i18n).find(([key]) => key.split("-")[0] === language);
      if (match?.[1]) return match[1];
    }
  }
  return base;
}

export function formatCanonicalPluginName(name: string, locale: string): string {
  return name
    .trim()
    .split(/[-_]+/u)
    .filter(Boolean)
    .map(
      (part) =>
        CANONICAL_PLUGIN_NAME_ACRONYMS[part.toLowerCase()] ??
        `${part.charAt(0).toLocaleUpperCase(locale)}${part.slice(1)}`,
    )
    .join(" ");
}

/**
 * 用户可见插件名称只信任与完整 Plugin ID 关联的 listing；缺失时才回退到 canonical slug。
 * 不按裸 manifest name 猜测官方产品名，避免同名 marketplace 插件互相覆盖。
 */
export function resolvePluginDisplayName(
  plugin: { id?: string; name: string; listing?: MythicHarnessPluginStoreListing },
  locale: string,
): string {
  const displayName = resolveLocalizedText(
    locale,
    plugin.listing?.displayName,
    plugin.listing?.displayNameI18n,
  );
  const officialName = plugin.id ? OFFICIAL_BRANDED_PLUGIN_NAMES.get(plugin.id) : undefined;
  if (officialName) {
    // 市场上的名称可能还未改名。只更新完整 ID 对应的自有插件品牌，保留其余本地化文案。
    return displayName?.replace(/\bz[ -]?code\b/giu, "Mythic-Harness") ?? officialName;
  }
  return displayName ?? formatCanonicalPluginName(plugin.name, locale);
}
