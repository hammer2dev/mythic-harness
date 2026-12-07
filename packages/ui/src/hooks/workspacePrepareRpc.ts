/**
 * workspace prepare 的协议 RPC 收口。
 *
 * 拆出原因：useWorkspacePrepare.ts 只保留可单测的轻量判定入口；
 * 这里只读取 workspace presentation（mode/slash commands）；模型选择事实由目标 Host View 提供。
 */
import type { IMythicHarnessSessionService } from "@mythic-harness/services";
import { type MythicHarnessProvider, type MythicHarnessWorkspacePrepareResult } from "@mythic-harness/shared";
import { getChatErrorMessage } from "@/lib/chatPrepareError.js";
import { logger } from "@/logger.js";
import { mythicHarnessWorkspacePresentationToConfigOptions } from "@/lib/mythicHarnessSessionProjection.js";

export async function prepareWorkspaceWithMythicHarnessSessionService(params: {
  workspacePath: string;
  provider: MythicHarnessProvider;
  mythicHarnessSessionService: Pick<IMythicHarnessSessionService, "readWorkspacePresentation">;
}): Promise<MythicHarnessWorkspacePrepareResult> {
  const startedAt = Date.now();
  logger.info("[mythic-harness-workspace-presentation] workspace prepare start", {
    workspacePath: params.workspacePath,
    provider: params.provider,
  });

  let presentation: Awaited<ReturnType<IMythicHarnessSessionService["readWorkspacePresentation"]>>;
  try {
    presentation = await params.mythicHarnessSessionService.readWorkspacePresentation({
      workspacePath: params.workspacePath,
    });
  } catch (error) {
    logger.warn("[mythic-harness-workspace-presentation] readWorkspacePresentation failed", {
      workspacePath: params.workspacePath,
      provider: params.provider,
      durationMs: Date.now() - startedAt,
      error: getChatErrorMessage(error),
    });
    throw error;
  }

  const readPresentationDurationMs = Date.now() - startedAt;
  const configOptions = mythicHarnessWorkspacePresentationToConfigOptions(presentation.mode);
  const totalDurationMs = Date.now() - startedAt;
  logger.info("[mythic-harness-workspace-presentation] readWorkspacePresentation done", {
    workspacePath: params.workspacePath,
    provider: params.provider,
    readPresentationDurationMs,
    totalDurationMs,
    configOptionsCount: configOptions.length,
    modeCurrent: presentation.mode,
  });

  return {
    workspacePath: params.workspacePath,
    preparedSessionId: "",
    version: "Mythic-Harness Protocol/1",
    provider: params.provider,
    configOptions,
    slashCommands: presentation.slashCommands,
  };
}
