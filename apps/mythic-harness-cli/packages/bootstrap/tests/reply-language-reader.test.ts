import { resolve } from "node:path";
import { expect, it, vi } from "vitest";
// 大型工厂模块在准备阶段加载，避免转换开销占用端口行为用例的超时预算。
import { createWorkspaceMythicHarnessApp } from "../src/mythic-harness-protocol/workspace-model-runtime.js";
import { buildWorkspaceRef } from "../src/mythic-harness-protocol/workspace.js";
import {
  ProtocolRequestError,
  type MythicHarnessProtocolAgentServerContext,
} from "../src/mythic-harness-protocol/server-types.js";
import type { MythicHarnessAppOptions } from "../src/app/types.js";
import { MYTHIC_HARNESS_REPLY_LANGUAGE_REQUEST_TIMEOUT_MS, mythicHarnessProtocolMethods } from "@mythic-harness/shared";

const workspace = buildWorkspaceRef({ workspacePath: resolve(import.meta.dirname, "..") });
const input = { sessionId: "session", traceContext: { traceId: "test-trace" } };

async function readerWith(requestClient: ReturnType<typeof vi.fn>) {
  const createMythicHarnessApp = vi.fn(async (_options: Omit<MythicHarnessAppOptions, "providerRegistry">) => ({}));
  await createWorkspaceMythicHarnessApp(
    {
      deps: { createMythicHarnessApp },
      requestClient,
      notify: vi.fn(),
    } as unknown as MythicHarnessProtocolAgentServerContext,
    workspace,
    {},
  );
  return createMythicHarnessApp.mock.calls[0]![0].readReplyLanguage!;
}

it("reads the Host reply language with a dedicated bounded request", async () => {
  const requestClient = vi.fn(async () => ({ language: "Português (Brasil)" }));
  const read = await readerWith(requestClient);
  const controller = new AbortController();
  await expect(read({ ...input, signal: controller.signal })).resolves.toBe("Português (Brasil)");
  expect(requestClient).toHaveBeenCalledWith(
    mythicHarnessProtocolMethods.sessionReadReplyLanguage,
    { sessionId: "session" },
    expect.anything(),
    expect.objectContaining({
      signal: controller.signal,
      timeoutMs: MYTHIC_HARNESS_REPLY_LANGUAGE_REQUEST_TIMEOUT_MS,
    }),
  );
});

it("passes an unset reply language through as null", async () => {
  const read = await readerWith(vi.fn(async () => ({ language: null })));
  await expect(read(input)).resolves.toBeNull();
});

it("leaves request failures to the runtime, which skips the announcement", async () => {
  const failure = new ProtocolRequestError(-32601, "Method not found");
  const read = await readerWith(
    vi.fn(async () => {
      throw failure;
    }),
  );
  await expect(read(input)).rejects.toBe(failure);
});
