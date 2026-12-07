import type { ISubagentsService } from "@mythic-harness/services";
import type { MythicHarnessProvider } from "@mythic-harness/shared";
import { getServiceAuthorityId } from "@/store/serviceAuthorityKey.js";

const inFlightAgentLoads = new Map<string, ReturnType<ISubagentsService["list"]>>();
let latestAgentLoadRequestId = 0;

function getAgentLoadKey(
  workspacePath: string,
  provider: MythicHarnessProvider,
  subagentsService: ISubagentsService,
): string {
  return `${getServiceAuthorityId(subagentsService)}::${
    workspacePath
  }::${provider}`;
}

export function loadAgentsOnce(
  workspacePath: string,
  provider: MythicHarnessProvider,
  subagentsService: ISubagentsService,
  options: { bypassCache?: boolean } = {},
): ReturnType<ISubagentsService["list"]> {
  const key = getAgentLoadKey(workspacePath, provider, subagentsService);
  if (!options.bypassCache) {
    const current = inFlightAgentLoads.get(key);
    if (current) return current;
  }
  const request = subagentsService
    .list({ workspacePath, provider })
    .finally(() => {
      if (inFlightAgentLoads.get(key) === request) inFlightAgentLoads.delete(key);
    });
  inFlightAgentLoads.set(key, request);
  return request;
}

export function nextAgentLoadRequestId(): number {
  latestAgentLoadRequestId += 1;
  return latestAgentLoadRequestId;
}

export function isLatestAgentLoadRequest(requestId: number): boolean {
  return requestId === latestAgentLoadRequestId;
}
