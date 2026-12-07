import { net } from "electron";
import {
  buildHelpAppConfigUrl,
  buildMythicHarnessSourceHeadersFromContext,
  createHelpAppConfigReader,
  resolveOptionalMythicHarnessAuthorization,
  type MythicHarnessJwtTokenResolver,
  MYTHIC_HARNESS_ENV,
} from "@mythic-harness/shared";

export function createDesktopHelpConfigReader(options: {
  resolveEndpointOrigin: () => Promise<string>;
  appVersion: string;
  deviceMid: string;
  /** 当前界面语言；以前不传，X-Client-Language 固定为 unknown。 */
  getClientLanguage: () => string;
  resolveMythicHarnessJwtToken?: MythicHarnessJwtTokenResolver;
}) {
  const read = createHelpAppConfigReader({
    fetchImpl: (input, init) => net.fetch(input instanceof URL ? input.href : input, init),
  });
  return async () => {
    const endpointOrigin = await options.resolveEndpointOrigin();
    const authorization = await resolveOptionalMythicHarnessAuthorization(options.resolveMythicHarnessJwtToken);
    return read(
      buildHelpAppConfigUrl(
        endpointOrigin,
        options.appVersion,
        `${process.platform}-${process.arch}`,
      ),
      {
        ...(authorization ? { Authorization: authorization } : {}),
        ...buildMythicHarnessSourceHeadersFromContext({
          endpointOrigin,
          appVersion: options.appVersion,
          clientLanguage: options.getClientLanguage(),
          deviceMid: options.deviceMid,
          platform: process.platform,
          arch: process.arch,
          releaseChannel: MYTHIC_HARNESS_ENV,
          sourceTitle: "electron",
        }),
      },
    );
  };
}
