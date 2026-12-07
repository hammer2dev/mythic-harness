import type { IMythicHarnessAgentService } from "@mythic-harness/services";
import { useServices } from "@/hooks/useServices.js";
import { useWorkspaceServices } from "@/hooks/useWorkspaceServices.js";

export function useMythicHarnessAgentService(
  workspacePath?: string,
  preferredAttachmentSessionId?: string | null,
  _unused?: string | null,
): IMythicHarnessAgentService {
  const services = workspacePath
    ? useWorkspaceServices(workspacePath, preferredAttachmentSessionId, undefined)
    : useServices();
  return services.mythicHarnessAgentService;
}
