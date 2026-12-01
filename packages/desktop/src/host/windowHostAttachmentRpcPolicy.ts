import { ProxyChannel, type IChannelServer } from "@zcode/rpc";
import { IAgentApplicationsService } from "@zcode/services/agent-applications";
import { type ServiceCollection, IAccountGroupsService } from "@zcode/services";
import type { WindowHostAttachmentScope } from "@zcode/shared";

export function exposeWindowHostAttachmentServices(params: {
  server: IChannelServer;
  services: ServiceCollection;
  overrides?: ReadonlyMap<string, unknown>;
  attachmentScope: WindowHostAttachmentScope;
  accountGroupsService?: IAccountGroupsService;
  getAgentApplicationsService?: () => IAgentApplicationsService;
}): void {
  const isLocalDesktop = params.attachmentScope.kind === "local";
  params.services.exposeOnChannelServer(
    params.server,
    params.overrides,
    isLocalDesktop ? { credentialStoreRecovery: "local-desktop" } : {},
  );
  if (isLocalDesktop && params.accountGroupsService) {
    params.server.registerChannel(
      IAccountGroupsService.channelName,
      ProxyChannel.fromService(params.accountGroupsService),
    );
  }
  if (isLocalDesktop && params.getAgentApplicationsService) {
    params.server.registerChannel(
      IAgentApplicationsService.channelName,
      ProxyChannel.fromService(params.getAgentApplicationsService()),
    );
  }
}
