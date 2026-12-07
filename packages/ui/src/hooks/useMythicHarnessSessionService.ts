import type { IMythicHarnessSessionService } from "@mythic-harness/services";
import { useServices } from "@/hooks/useServices.js";
import { useWorkspaceServices } from "@/hooks/useWorkspaceServices.js";

export function useMythicHarnessSessionService(
  workspacePath?: string,
  preferredAttachmentSessionId?: string | null,
  _unused?: string | null,
): IMythicHarnessSessionService {
  const services = workspacePath
    ? useWorkspaceServices(workspacePath, preferredAttachmentSessionId, undefined)
    : useServices();
  return services.mythicHarnessSessionService;
}
