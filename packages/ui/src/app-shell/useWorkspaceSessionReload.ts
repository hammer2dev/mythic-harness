import { useWorkspaceServices } from "@/hooks/useWorkspaceServices.js";
import { useMythicHarnessIntl } from "@/i18n/IntlProvider.js";
import { useCallback, useRef, useState } from "react";
import type { IServiceAccessor } from "@mythic-harness/services";
import type { MythicHarnessProvider } from "@mythic-harness/shared";
import { toast } from "@/components/ui/toast.js";
import {
  buildWorkspaceSessionReloadDraftError,
  shouldDebounceWorkspaceSessionReload,
} from "@/lib/workspaceSessionReloadPlan.js";
import { resolveWorkspaceModelConfigSyncScope } from "@/lib/modelConfigSync.js";
import { prepareWorkspaceWithMythicHarnessSessionService } from "@/hooks/useWorkspacePrepare.js";
import { logger } from "@/logger.js";
import { useMythicHarnessSessionStore } from "@/store/mythicHarnessSessionStore.js";

export function useWorkspaceSessionReload({
  intl,
  services,
  workspaceAbsPath,
  reloadSessionDisabled,
}: {
  intl: { formatMessage: (descriptor: { id: string }) => string };
  services: IServiceAccessor;
  workspaceAbsPath: string;
  reloadSessionDisabled: boolean;
}) {
  const [reloadSessionPending, setReloadSessionPending] = useState(false);
  const lastReloadSessionTriggeredAtRef = useRef<number | null>(null);

  const handleReloadSession = useCallback(
    async (options?: { resumeTaskId?: string | null; provider?: MythicHarnessProvider | null }) => {
      if (reloadSessionDisabled || reloadSessionPending) {
        return;
      }

      const now = Date.now();
      if (shouldDebounceWorkspaceSessionReload(lastReloadSessionTriggeredAtRef.current, now)) {
        // Header 与错误条都可触发 reload，会出现短时间双击/连点并发重建。
        // 这里在入口做时间窗防抖，避免并发调用 restartWorkspaceProcess 抢占同一 provider-workspace。
        logger.info(`[App] 忽略重复 workspace session 重建请求 workspace=${workspaceAbsPath}`);
        return;
      }
      lastReloadSessionTriggeredAtRef.current = now;
      setReloadSessionPending(true);

      const mythicHarnessSessionStore = useMythicHarnessSessionStore.getState();
      const latestWorkspaceState = mythicHarnessSessionStore.getWorkspaceState(
        workspaceAbsPath,
        undefined,
      );
      const actionScope = resolveWorkspaceModelConfigSyncScope(latestWorkspaceState);
      const provider: MythicHarnessProvider = options?.provider ?? actionScope.provider;
      const resumeTaskId =
        options?.resumeTaskId?.trim() || latestWorkspaceState.activeTaskId || undefined;
      const shouldPrepareWorkspace = !resumeTaskId;

      // Reload session 之前只调用了服务层重建流程，没有同步 workspaceInit 状态到 UI store。
      // 草稿态下后续准备流程会继续读到旧状态，用户会误判本次重建没有生效。
      // 这里显式写入 initializing/ready/failed，保证重建状态和会话流程保持一致。
      mythicHarnessSessionStore.setWorkspaceInitState(
        workspaceAbsPath,
        "initializing",
        null,
        undefined,
      );
      if (shouldPrepareWorkspace) {
        mythicHarnessSessionStore.setConfigOptionsStatus(workspaceAbsPath, "loading", undefined);
        // 草稿态点击 reload 后若不清空旧错误，输入区会继续显示上一轮失败提示，
        // 用户会误判本次重建仍失败。这里在新一轮重建开始时先清空草稿错误。
        mythicHarnessSessionStore.setDraftError(workspaceAbsPath, null, undefined);
        mythicHarnessSessionStore.setTaskState(workspaceAbsPath, "idle", null, undefined);
      }

      try {
        await services.mythicHarnessTaskService.restartWorkspaceProcess({
          workspacePath: workspaceAbsPath,
          provider,
          resumeTaskId,
        });

        if (shouldPrepareWorkspace) {
          const prepareResult = await prepareWorkspaceWithMythicHarnessSessionService({
            workspacePath: workspaceAbsPath,
            provider,
            mythicHarnessSessionService: services.mythicHarnessSessionService,
          });

          const latestAfterPrepare = mythicHarnessSessionStore.getWorkspaceState(
            workspaceAbsPath,
            undefined,
          );
          if (latestAfterPrepare.selectedProvider === provider) {
            const latestAfterResolve = mythicHarnessSessionStore.getWorkspaceState(
              workspaceAbsPath,
              undefined,
            );
            if (latestAfterResolve.selectedProvider === provider) {
              mythicHarnessSessionStore.setConfigOptions(
                workspaceAbsPath,
                prepareResult.configOptions ?? [],
                undefined,
              );
              mythicHarnessSessionStore.setConfigOptionsStatus(
                workspaceAbsPath,
                "ready",
                undefined,
              );
              mythicHarnessSessionStore.setSlashCommands(
                workspaceAbsPath,
                prepareResult.slashCommands ?? [],
                undefined,
              );
              mythicHarnessSessionStore.setDraftError(workspaceAbsPath, null, undefined);
            }
          }
        }

        mythicHarnessSessionStore.setWorkspaceInitAttempts(workspaceAbsPath, 0, undefined);
        mythicHarnessSessionStore.setWorkspaceInitState(workspaceAbsPath, "ready", null, undefined);

        logger.info(
          `[App] workspace session 重建完成 workspace=${workspaceAbsPath} provider=${provider} resumeTaskId=${resumeTaskId ?? "<none>"}`,
        );
        toast(intl.formatMessage({ id: "appHeader.reloadSessionSuccess" }));
      } catch (error) {
        const reloadDraftError = buildWorkspaceSessionReloadDraftError(error, {
          workspacePath: workspaceAbsPath,
          provider,
        });
        const message = reloadDraftError.message;
        logger.warn(
          `[App] workspace session 重建失败 workspace=${workspaceAbsPath} provider=${provider}`,
          {
            resumeTaskId: resumeTaskId ?? null,
            message,
          },
        );
        mythicHarnessSessionStore.setWorkspaceInitState(
          workspaceAbsPath,
          "failed",
          message,
          undefined,
        );
        if (shouldPrepareWorkspace) {
          mythicHarnessSessionStore.setConfigOptionsStatus(workspaceAbsPath, "error", undefined);
          // 草稿态下 reload 前会先清空旧错误；如果失败后不回填 draftError，
          // 聊天区只剩 toast，用户看不到可重试的详细报错。这里统一回填标准化错误到输入区。
          mythicHarnessSessionStore.setDraftError(workspaceAbsPath, reloadDraftError, undefined);
        }
        toast(intl.formatMessage({ id: "appHeader.reloadSessionFailed" }));
      } finally {
        setReloadSessionPending(false);
      }
    },
    [
      intl,
      reloadSessionDisabled,
      reloadSessionPending,
      services.mythicHarnessTaskService,
      services.mythicHarnessSessionService,
      workspaceAbsPath,
    ],
  );

  return {
    reloadSessionPending,
    handleReloadSession,
  };
}

/** 两个 UI 入口只提交意图；操作合并与生命周期事实由 CLI 管理。 */
export function useSessionRuntimeRestart(
  workspacePath: string,
  sessionId: string | null | undefined,
  attachmentSessionId?: string | null,
  _unused?: string,
) {
  const services = useWorkspaceServices(
    workspacePath,
    attachmentSessionId ?? undefined,
    undefined,
  );
  const { intl } = useMythicHarnessIntl();
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const key = `${workspacePath}\0${sessionId ?? ""}`;
  const flight = useRef<{ key: string; promise: Promise<boolean> } | null>(null);
  const restart = useCallback((): Promise<boolean> => {
    if (!sessionId) return Promise.resolve(false);
    if (flight.current?.key === key) return flight.current.promise;
    setPendingKey(key);
    const request = services.mythicHarnessAgentService
      .restartSessionRuntime({
        workspacePath,
        sessionId,
      })
      .then(
        () => true,
        (error: unknown) => {
          logger.warn("[session-lifecycle] 任务重启失败", { sessionId, error });
          toast(
            intl.formatMessage({
              id:
                error instanceof Error &&
                error.message.includes("fault.sessionLifecycle.unsupported")
                  ? "taskList.restartUnsupported"
                  : "taskList.restartFailed",
            }),
          );
          return false;
        },
      )
      .finally(() => {
        if (flight.current?.promise === request) {
          flight.current = null;
          setPendingKey(null);
        }
      });
    flight.current = { key, promise: request };
    return request;
  }, [key, services.mythicHarnessAgentService, workspacePath, sessionId, intl]);
  return { restart, pending: pendingKey === key };
}
