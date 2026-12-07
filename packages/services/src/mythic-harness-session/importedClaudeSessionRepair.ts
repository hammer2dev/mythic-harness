import type { MythicHarnessSessionStateSnapshot } from "@mythic-harness/shared";
import { createServiceLogger } from "#src/logger/serviceLogger.js";
import { repairImportedClaudeSessionSnapshot } from "#src/session/claude-native/importedClaudeHistoryRepair.js";
import type { IMythicHarnessAgentService } from "#src/mythic-harness-agent/mythicHarnessAgent.js";
import type {
  MythicHarnessSessionReadParams,
  MythicHarnessSessionResumeParams,
} from "#src/mythic-harness-session/mythicHarnessSession.js";

const logger = createServiceLogger("mythic-harness-session-service");

export async function repairEmptyImportedClaudeSessionSnapshot(params: {
  agentService: IMythicHarnessAgentService;
  snapshot: MythicHarnessSessionStateSnapshot;
  target: MythicHarnessSessionResumeParams | MythicHarnessSessionReadParams;
}): Promise<MythicHarnessSessionStateSnapshot> {
  const repaired = await repairImportedClaudeSessionSnapshot({
    snapshot: params.snapshot,
    target: {
      workspacePath: params.target.workspacePath,
      taskId: params.target.sessionId,
      ...("mcpServers" in params.target && params.target.mcpServers
        ? { mcpServers: params.target.mcpServers }
        : {}),
    },
    createSession: (input) => params.agentService.createSession(input),
    onRepair: (history) => {
      logger.warn(
        undefined,
        `[mythic-harness-session-service] Claude 导入 session 历史异常，按 ${history.source} 回填 taskId=${params.target.sessionId}`,
      );
    },
  });
  return repaired ?? params.snapshot;
}
