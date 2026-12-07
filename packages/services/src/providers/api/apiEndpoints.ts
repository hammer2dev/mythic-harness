import { buildRuntimeMythicHarnessApiUrl, resolveZaiBusinessBaseUrl } from "@mythic-harness/shared";

export const MYTHIC_HARNESS_CLIENT_SCENES_URL = buildRuntimeMythicHarnessApiUrl(
  process.env,
  "/api/v1/client/scenes",
);

export const ZAI_API_HOST = resolveZaiBusinessBaseUrl(process.env);
