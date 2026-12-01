import type { IZCodeAgentService } from "@zcode/services";
import { useServices } from "@/hooks/useServices.js";
import { useWorkspaceServices } from "@/hooks/useWorkspaceServices.js";

export function useZCodeAgentService(
  workspacePath?: string,
  preferredAttachmentSessionId?: string | null,
  _unused?: string | null,
): IZCodeAgentService {
  const services = workspacePath
    ? useWorkspaceServices(workspacePath, preferredAttachmentSessionId, undefined)
    : useServices();
  return services.zcodeAgentService;
}
