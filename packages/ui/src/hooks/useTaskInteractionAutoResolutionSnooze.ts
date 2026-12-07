import { useCallback, useRef } from "react";
import { ensureAgentV4ConnectionHandshake } from "@/v4/agentV4ConnectionHandshake.js";
import { useServices } from "@/hooks/useServices.js";
import { logger } from "@/logger.js";
import { sendInteractionAutoResolutionSnooze } from "@/v4/interactionAutoResolutionCommand.js";

export interface TaskInteractionAutoResolutionTarget {
  workspacePath: string;
  sessionId: string;
}

/**
 * 侧栏 task 可能来自 timeline 或 pinned 列表；暂停命令必须使用当前 workspace 的 Host。
 */
export function useTaskInteractionAutoResolutionSnooze(
  target: TaskInteractionAutoResolutionTarget,
) {
  const loggedInteractionIdsRef = useRef(new Set<string>());
  const services = useServices();

  return useCallback(
    async (interactionId: string): Promise<boolean> => {
      const agentService = services.mythicHarnessAgentService;
      if (!loggedInteractionIdsRef.current.has(interactionId)) {
        loggedInteractionIdsRef.current.add(interactionId);
        logger.debug("[task-interaction] 用户从侧栏请求暂停自动结束", {
          interactionId,
          sessionId: target.sessionId,
          source: "taskBadge",
        });
      }

      return sendInteractionAutoResolutionSnooze({
        sessionId: target.sessionId,
        interactionId,
        source: "taskBadge",
        sendCommand: async (envelope) => {
          await ensureAgentV4ConnectionHandshake(agentService);
          return agentService.sendConversationCommandV4({
            workspacePath: target.workspacePath,
            envelope,
          });
        },
      });
    },
    [services.mythicHarnessAgentService, target.sessionId, target.workspacePath],
  );
}
