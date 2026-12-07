import type { ISkillsService } from "@mythic-harness/services";
import {
  normalizeAgentProviderToMythicHarnessAgent,
  MYTHIC_HARNESS_AGENT_PROVIDER,
  type MythicHarnessProvider,
} from "@mythic-harness/shared";
import { useSkillStore } from "@/store/skillStore.js";

export async function refreshSharedSkillStoreForWorkspace(params: {
  workspacePath: string | null | undefined;
  skillsService: ISkillsService;
  provider?: MythicHarnessProvider;
}): Promise<void> {
  const workspacePath = params.workspacePath;
  if (!workspacePath) {
    return;
  }
  const skillStore = useSkillStore.getState();
  const normalizedWorkspaceKey = null;
  const normalizedProvider = normalizeAgentProviderToMythicHarnessAgent(
    params.provider ?? MYTHIC_HARNESS_AGENT_PROVIDER,
  );
  const refreshes: Promise<void>[] = [];

  if (
    skillStore.workspacePath === workspacePath &&
    skillStore.loadedWorkspacePath === workspacePath &&
    normalizeAgentProviderToMythicHarnessAgent(skillStore.provider) === normalizedProvider &&
    skillStore.loadedProvider === normalizedProvider
  ) {
    refreshes.push(
      skillStore.refresh(params.skillsService, normalizedWorkspaceKey ?? undefined),
    );
  }

  await Promise.all(refreshes);
}
