import {
  buildRuntimeMythicHarnessEndpointUrls,
  MYTHIC_HARNESS_ENV,
  type RuntimeMythicHarnessEndpointEnv,
} from "@mythic-harness/shared";

interface RendererImportMetaEnv {
  VITE_MYTHIC_HARNESS_BASE_URL?: string;
  VITE_MYTHIC_HARNESS_ENDPOINT_ORIGIN?: string;
}

function readRendererImportMetaEnv(): RendererImportMetaEnv {
  return ((import.meta as ImportMeta & { env?: RendererImportMetaEnv }).env ??
    {}) as RendererImportMetaEnv;
}

export function createRendererMythicHarnessEndpointEnv(
  env: RendererImportMetaEnv = readRendererImportMetaEnv(),
): RuntimeMythicHarnessEndpointEnv {
  return {
    MYTHIC_HARNESS_ENV,
    // UI 侧的 zcode-plan 占位 provider 以前只看 MYTHIC_HARNESS_ENV，
    // 没有消费 Vite 注入的 base url，导致自定义测试域名时 renderer 和 host/service 可能不一致。
    MYTHIC_HARNESS_BASE_URL: env.VITE_MYTHIC_HARNESS_BASE_URL,
    MYTHIC_HARNESS_ENDPOINT_ORIGIN: env.VITE_MYTHIC_HARNESS_ENDPOINT_ORIGIN,
  };
}

export const RENDERER_MYTHIC_HARNESS_ENDPOINT_URLS = buildRuntimeMythicHarnessEndpointUrls(
  createRendererMythicHarnessEndpointEnv(),
);
