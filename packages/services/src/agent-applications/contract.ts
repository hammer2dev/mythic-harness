import { ServiceChannels } from "@mythic-harness/shared";
import type { IAgentApplicationsService as AgentApplicationsService } from "@mythic-harness/shared/agent-applications";
import { createServiceDescriptor } from "#src/descriptors.js";

export * from "@mythic-harness/shared/agent-applications";

export type IAgentApplicationsService = AgentApplicationsService;
export const IAgentApplicationsService = createServiceDescriptor<AgentApplicationsService>(
  ServiceChannels.AgentApplications,
);
