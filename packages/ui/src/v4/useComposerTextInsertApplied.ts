import { useCallback } from "react";
import { useMythicHarnessSessionStore } from "@/store/mythicHarnessSessionStore.js";

export function useComposerTextInsertApplied(workspacePath: string, _unused?: string) {
  return useCallback(
    (requestId: number, signal: AbortSignal) =>
      new Promise<boolean>((resolve) => {
        let unsubscribe: () => void = () => undefined;
        let settled = false;
        const finish = (applied: boolean) => {
          if (settled) return;
          settled = true;
          unsubscribe();
          signal.removeEventListener("abort", handleAbort);
          resolve(applied);
        };
        const handleAbort = () => {
          const request = useMythicHarnessSessionStore
            .getState()
            .getWorkspaceState(workspacePath, undefined).composerTextInsertRequest;
          finish(false);
          if (request?.requestId === requestId) {
            useMythicHarnessSessionStore
              .getState()
              .clearComposerTextInsertRequest(workspacePath, requestId, undefined);
          }
        };
        const inspect = () => {
          const state = useMythicHarnessSessionStore
            .getState()
            .getWorkspaceState(workspacePath, undefined);
          if (state.composerTextInsertVersion > requestId) {
            finish(false);
          } else if (
            state.composerTextInsertVersion === requestId &&
            state.composerTextInsertRequest === null
          ) {
            finish(true);
          }
        };
        if (signal.aborted) {
          resolve(false);
          return;
        }
        unsubscribe = useMythicHarnessSessionStore.subscribe(inspect);
        signal.addEventListener("abort", handleAbort, { once: true });
        inspect();
      }),
    [workspacePath],
  );
}
