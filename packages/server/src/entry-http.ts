import {
  createServerHostServices,
  createTopicResourcePeers,
  getAppConfigDir,
} from "@mythic-harness/services/node";
import {
  materializeBundledMythicHarnessBuiltinProviderConfig,
  readBundledMythicHarnessBuiltinProviderConfig,
} from "./bundledMythicHarnessBuiltinProviderConfig.js";
import { createHttpServer, resolveHttpServerId } from "./http.js";

async function main(): Promise<void> {
  const mythicHarnessBuiltinProviderConfigFilePath = await materializeBundledMythicHarnessBuiltinProviderConfig({
    environmentConfigRoot: getAppConfigDir(),
    content: readBundledMythicHarnessBuiltinProviderConfig(),
  });
  const port = Number(process.env["PORT"]) || 3030;
  const host = process.env["MYTHIC_HARNESS_SERVER_HOST"]?.trim() || process.env["HOST"]?.trim() || undefined;
  const staticRoot = process.env["MYTHIC_HARNESS_WEB_STATIC_ROOT"]?.trim() || undefined;
  const authToken = process.env["MYTHIC_HARNESS_SERVER_AUTH_TOKEN"]?.trim() || undefined;
  const topicResourcePeers = createTopicResourcePeers();
  const serverId = resolveHttpServerId();
  const { services } = await createServerHostServices({
    topicResourceRelayChannel: (request) => topicResourcePeers.getChannel(request),
    mythicHarnessBuiltinProviderConfigFilePath,
  });

  createHttpServer(services, port, {
    serverId,
    virtualProjects: true,
    topicResourcePeers,
    ...(host ? { host } : {}),
    ...(staticRoot ? { staticRoot, spaFallback: true } : {}),
    ...(authToken ? { authToken, authRequired: true } : {}),
  });
}

void main().catch((error: unknown) => {
  console.error("[mythic-harness-server:http] startup failed", error);
  process.exitCode = 1;
});
