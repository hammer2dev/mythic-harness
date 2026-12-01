import type { IZCodeSessionService } from "@zcode/services";
import { useServices } from "@/hooks/useServices.js";
import { useWorkspaceServices } from "@/hooks/useWorkspaceServices.js";

export function useZCodeSessionService(
  workspacePath?: string,
  preferredAttachmentSessionId?: string | null,
  _unused?: string | null,
): IZCodeSessionService {
  const services = workspacePath
    ? useWorkspaceServices(workspacePath, preferredAttachmentSessionId, undefined)
    : useServices();
  return services.zcodeSessionService;
}
