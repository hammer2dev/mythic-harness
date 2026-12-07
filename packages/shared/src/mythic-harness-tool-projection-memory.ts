import type { MythicHarnessStreamingToolInputState } from "./streaming-tool-input-preview.js";

export interface MythicHarnessToolProjectionMemory {
  completeToolInputById?: Map<string, unknown>;
  streamingToolInputById?: Map<string, MythicHarnessStreamingToolInputState>;
  toolNameById?: Map<string, string>;
}

export interface MythicHarnessToolProjectionMetadata {
  hasInput: boolean;
  input?: unknown;
  toolName?: string;
}

export function createMythicHarnessToolProjectionMemory(): MythicHarnessToolProjectionMemory {
  return {
    completeToolInputById: new Map<string, unknown>(),
    streamingToolInputById: new Map<string, MythicHarnessStreamingToolInputState>(),
    toolNameById: new Map<string, string>(),
  };
}

export function ensureMythicHarnessToolProjectionMemory(
  memory: MythicHarnessToolProjectionMemory,
): MythicHarnessToolProjectionMemory {
  memory.completeToolInputById ??= new Map<string, unknown>();
  memory.streamingToolInputById ??= new Map<string, MythicHarnessStreamingToolInputState>();
  memory.toolNameById ??= new Map<string, string>();
  return memory;
}

export function resolveMythicHarnessToolProjectionMetadata(
  payload: Record<string, unknown>,
  toolId: string,
  memory: MythicHarnessToolProjectionMemory,
): MythicHarnessToolProjectionMetadata {
  const toolName = readNonEmptyString(payload.toolName) ?? memory.toolNameById?.get(toolId);
  if (toolName) {
    memory.toolNameById?.set(toolId, toolName);
  }

  if ("input" in payload) {
    return {
      hasInput: payload.input !== undefined,
      input: payload.input,
      toolName,
    };
  }

  if (memory.completeToolInputById?.has(toolId)) {
    return {
      hasInput: true,
      input: memory.completeToolInputById.get(toolId),
      toolName,
    };
  }

  return {
    hasInput: false,
    toolName,
  };
}

export function finalizeMythicHarnessToolProjectionInput(
  toolId: string,
  input: unknown,
  memory: MythicHarnessToolProjectionMemory,
): void {
  memory.completeToolInputById ??= new Map<string, unknown>();
  memory.completeToolInputById.set(toolId, input);
  const streamingState = memory.streamingToolInputById?.get(toolId);
  if (streamingState) {
    streamingState.lastPreviewRawInputLength = streamingState.rawInput.length;
    streamingState.rawInput = "";
  }
}

export function forgetMythicHarnessToolProjectionMetadata(
  toolId: string,
  memory: MythicHarnessToolProjectionMemory,
): void {
  memory.completeToolInputById?.delete(toolId);
  memory.streamingToolInputById?.delete(toolId);
  memory.toolNameById?.delete(toolId);
}

function readNonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
