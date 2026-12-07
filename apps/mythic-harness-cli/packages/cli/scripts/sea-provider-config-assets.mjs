import { loadBuiltinProviderConfig } from "../../../../../scripts/builtin-provider-config.mjs";

export const SEA_MYTHIC_HARNESS_BUILTIN_PROVIDER_CONFIG_ASSET_KEY = "mythic-harness-provider/mythic-harness-builtin.json";

export const collectSeaProviderConfigAssets = async ({ root, env = process.env }) => {
  const { sourcePath } = await loadBuiltinProviderConfig({ root, env });
  return {
    [SEA_MYTHIC_HARNESS_BUILTIN_PROVIDER_CONFIG_ASSET_KEY]: sourcePath,
  };
};
