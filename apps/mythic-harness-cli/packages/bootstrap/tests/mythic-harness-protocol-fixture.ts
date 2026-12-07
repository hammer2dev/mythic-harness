import { mythicHarnessProtocolMethods, type MythicHarnessProtocolMessage } from "@mythic-harness/shared";
import { type ExecutionShellSelection } from "@mythic-harness/contracts";
import { MythicHarnessProtocolAgentServer } from "../src/mythic-harness-protocol/server.js";
import type { MythicHarnessApp, MythicHarnessAppOptions } from "../src/app/types.js";
import { answerReplyLanguageRequest } from "./helpers/fake-host-requests.js";
import { createFakeApp } from "./helpers/fake-mythic-harness-app.js";

export const workspace = {
  workspacePath: "/workspace/app",
  workspaceKey: "/workspace/app",
};

export async function requestResult(
  server: MythicHarnessProtocolAgentServer,
  message: MythicHarnessProtocolMessage,
) {
  const response = await server.handleMessage(message);
  if (!response || !("result" in response)) {
    throw new Error(`Expected protocol success response: ${JSON.stringify(response)}`);
  }
  return response.result;
}

export function attachSessionRuntimePreferencesResponder(
  server: MythicHarnessProtocolAgentServer,
  resolvePreferences: (scope: "runtime-materialization" | "user-execution") => {
    nativeSearchEnhancementsEnabled: boolean;
    toolSearchMode?: "auto" | "local" | "off";
    totalTokensReminderEnabled?: boolean;
    agentAlwaysBackgroundEnabled?: boolean;
    memoryEnabled?: boolean;
    subagentRuntimeConfigEnabled?: boolean;
    modelContextBudgetStrategy?: "legacy" | "preflight-v1";
    integratedTerminalShell?:
      | {
          mode: "auto";
        }
      | {
          mode: "shell";
          dialect: "git-bash" | "cmd";
          id: string;
          label: string;
          path: string;
        };
  },
): MythicHarnessProtocolMessage[] {
  const requests: MythicHarnessProtocolMessage[] = [];
  server.setNotificationSink((message) => {
    if (answerReplyLanguageRequest(server, message)) return;
    if (
      "id" in message &&
      message.method === mythicHarnessProtocolMethods.sessionRequestRuntimePreferences
    ) {
      requests.push(message);
      const scope = (message.params as { scope: "runtime-materialization" | "user-execution" })
        .scope;
      void server.handleMessage({
        id: message.id,
        result: resolvePreferences(scope),
      });
    }
  });
  return requests;
}

export type ShellInitializationCandidate = Parameters<
  MythicHarnessApp["runtime"]["initializeSessionShellEnvironmentIfNeeded"]
>[0];

export function resolveShellInitializationCandidate(
  candidate: ShellInitializationCandidate,
): ExecutionShellSelection {
  return typeof candidate === "function" ? candidate() : candidate;
}

export function createShellRecordingFakeApp(
  options: MythicHarnessAppOptions,
  shellInitializations: unknown[],
  createdAppOptions?: MythicHarnessAppOptions[],
): MythicHarnessApp {
  createdAppOptions?.push(options);
  const app = createFakeApp(options);
  let effectiveShellSelection = options.runtimeConfig?.bashShellSelection;
  let shellInitialized = effectiveShellSelection !== undefined;
  let shellInitializationPromise: Promise<void> | undefined;
  const recordShellInitialization = (selection: ShellInitializationCandidate) => {
    if (shellInitialized) {
      return false;
    }
    const resolvedSelection = resolveShellInitializationCandidate(selection);
    effectiveShellSelection = resolvedSelection;
    shellInitialized = true;
    shellInitializations.push(resolvedSelection);
    return true;
  };
  const initializeFromStartupPreferences = async () => {
    if (shellInitialized) {
      return;
    }
    shellInitializationPromise ??= (async () => {
      const selection = await options.resolveInitialBashShellSelection?.();
      if (selection) {
        recordShellInitialization(selection);
      }
    })();
    await shellInitializationPromise;
  };
  return {
    ...app,
    resume: async (resumeOptions) => {
      await initializeFromStartupPreferences();
      return app.resume(resumeOptions);
    },
    runtime: {
      ...app.runtime,
      getSessionShellSelection: () => effectiveShellSelection,
      initializeSessionShellEnvironmentIfNeeded: recordShellInitialization,
    } as never,
    sendInput: async (input, sendOptions) => {
      await initializeFromStartupPreferences();
      return app.sendInput(input, sendOptions);
    },
  };
}
