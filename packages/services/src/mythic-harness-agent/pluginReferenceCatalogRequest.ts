import {
  mythicHarnessProtocolMethods,
  mythicHarnessPluginsReferenceCatalogResultSchema,
  type MythicHarnessPluginsReferenceCatalogParams,
} from "@mythic-harness/shared";
import type { MythicHarnessProtocolClient } from "#src/mythic-harness-agent/mythicHarnessProtocolClient.js";

/** 旧协议严格校验响应；新展示字段走独立入口，只有 -32601 能证明旧 Agent 不支持。 */
export async function requestPluginReferenceCatalog(
  client: Pick<MythicHarnessProtocolClient, "request">,
  params: MythicHarnessPluginsReferenceCatalogParams,
) {
  try {
    return await client.request(
      mythicHarnessProtocolMethods.pluginsReferenceCatalogWithCategory,
      params,
      mythicHarnessPluginsReferenceCatalogResultSchema,
    );
  } catch (error) {
    if (!(typeof error === "object" && error !== null && "code" in error && error.code === -32601))
      throw error;
    return client.request(
      mythicHarnessProtocolMethods.pluginsReferenceCatalog,
      params,
      mythicHarnessPluginsReferenceCatalogResultSchema,
    );
  }
}
