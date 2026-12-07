import type { MythicHarnessSessionStateSnapshot } from "@mythic-harness/shared";
import type {
  MythicHarnessSessionWorkspaceTarget,
  MythicHarnessTaskTarget,
} from "#src/mythic-harness-session/mythicHarnessSession.js";

function getWorkspaceKey(target: MythicHarnessSessionWorkspaceTarget): string {
  return target.workspacePath;
}

function getSessionScopedKey(target: MythicHarnessTaskTarget): string {
  return `${getWorkspaceKey(target)}\0${target.sessionId}`;
}

export function createMythicHarnessDeferredDraftRegistry() {
  const sessionKeys = new Set<string>();

  return {
    remember(params: MythicHarnessSessionWorkspaceTarget, snapshot: MythicHarnessSessionStateSnapshot): void {
      sessionKeys.add(
        getSessionScopedKey({
          workspacePath: snapshot.session.workspace.workspacePath,
          sessionId: snapshot.session.sessionId,
        }),
      );
    },

    has(target: MythicHarnessTaskTarget): boolean {
      return sessionKeys.has(getSessionScopedKey(target));
    },

    forget(target: MythicHarnessTaskTarget): void {
      sessionKeys.delete(getSessionScopedKey(target));
    },
  };
}
