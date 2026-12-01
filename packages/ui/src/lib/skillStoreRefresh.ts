import type { ISkillsService } from "@zcode/services";
import {
  normalizeAgentProviderToZCodeAgent,
  ZCODE_AGENT_PROVIDER,
  type ZCodeProvider,
} from "@zcode/shared";
import { useSkillStore } from "@/store/skillStore.js";

export async function refreshSharedSkillStoreForWorkspace(params: {
  workspacePath: string | null | undefined;
  skillsService: ISkillsService;
  provider?: ZCodeProvider;
}): Promise<void> {
  const workspacePath = params.workspacePath;
  if (!workspacePath) {
    return;
  }
  const skillStore = useSkillStore.getState();
  const normalizedWorkspaceKey = null;
  const normalizedProvider = normalizeAgentProviderToZCodeAgent(
    params.provider ?? ZCODE_AGENT_PROVIDER,
  );
  const refreshes: Promise<void>[] = [];

  if (
    skillStore.workspacePath === workspacePath &&
    skillStore.loadedWorkspacePath === workspacePath &&
    normalizeAgentProviderToZCodeAgent(skillStore.provider) === normalizedProvider &&
    skillStore.loadedProvider === normalizedProvider
  ) {
    refreshes.push(
      skillStore.refresh(params.skillsService, normalizedWorkspaceKey ?? undefined),
    );
  }

  await Promise.all(refreshes);
}
