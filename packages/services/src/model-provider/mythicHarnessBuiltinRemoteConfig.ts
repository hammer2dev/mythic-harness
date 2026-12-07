import { downloadMythicHarnessBuiltinRelease, type MythicHarnessBuiltinDownloadResult } from "@mythic-harness/provider-node";
import type { ApiClient, MythicHarnessJwtTokenResolver } from "@mythic-harness/shared";

export interface FetchMythicHarnessBuiltinRemoteReleaseOptions {
  readonly apiClient: ApiClient;
  readonly endpointOrigin: string;
  readonly appVersion: string;
  readonly platform: string;
  readonly signal?: AbortSignal;
  readonly resolveMythicHarnessJwtToken?: MythicHarnessJwtTokenResolver;
  readonly reuseUrl?: string;
}

/** Services 仅注入既有网络装配；URL、预算与 Release 校验由 provider-node 唯一实现。 */
export async function fetchMythicHarnessBuiltinRemoteRelease(
  options: FetchMythicHarnessBuiltinRemoteReleaseOptions,
): Promise<MythicHarnessBuiltinDownloadResult> {
  return downloadMythicHarnessBuiltinRelease({
    endpointOrigin: options.endpointOrigin,
    appVersion: options.appVersion,
    platform: options.platform,
    signal: options.signal,
    resolveMythicHarnessJwtToken: options.resolveMythicHarnessJwtToken,
    request: (url, init) => options.apiClient.request(url, init),
    ...(options.reuseUrl ? { reuseUrl: options.reuseUrl } : {}),
  });
}
