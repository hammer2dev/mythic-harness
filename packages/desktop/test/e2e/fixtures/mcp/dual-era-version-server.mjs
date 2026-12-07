#!/usr/bin/env node

import { appendFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname } from "node:path";

const requireFromBrowserUse = createRequire(
  new URL(
    "../../../../../../apps/mythic-harness-cli/packages/browser-use-plugin/package.json",
    import.meta.url,
  ),
);
const { McpServer } = requireFromBrowserUse("@modelcontextprotocol/server");
const { serveStdio, StdioServerTransport } = requireFromBrowserUse(
  "@modelcontextprotocol/server/stdio",
);

const mode = process.env.E2E_MCP_VERSION_MODE;
const wireLogPath = process.env.E2E_MCP_VERSION_WIRE_LOG;
if ((mode !== "modern" && mode !== "legacy") || !wireLogPath) {
  throw new Error("E2E MCP version fixture requires a valid mode and wire log path");
}

function recordEvent(event) {
  // The client closes a probe child as soon as it replies. Record the request before the SDK handles it.
  appendFileSync(
    wireLogPath,
    `${JSON.stringify({ ...event, mode, pid: process.pid, ts: new Date().toISOString() })}\n`,
    "utf8",
  );
}

await mkdir(dirname(wireLogPath), { recursive: true });
recordEvent({ event: "started" });

let inputBuffer = "";
process.stdin.on("data", (chunk) => {
  inputBuffer += chunk.toString("utf8");
  let newlineIndex = inputBuffer.indexOf("\n");
  while (newlineIndex >= 0) {
    const line = inputBuffer.slice(0, newlineIndex).trim();
    inputBuffer = inputBuffer.slice(newlineIndex + 1);
    if (line) {
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        recordEvent({ event: "invalid-request-line" });
      }
      if (typeof message?.method === "string") {
        recordEvent({ event: "request", method: message.method });
      }
    }
    newlineIndex = inputBuffer.indexOf("\n");
  }
});

function createServer() {
  const server = new McpServer({
    name: `desktop-e2e-${mode}`,
    version: "1.0.0",
  });
  server.registerTool(
    "ping",
    {
      description: "Return a real MCP E2E pong marker",
      inputSchema: {},
    },
    async () => ({ content: [{ text: `pong-${mode}`, type: "text" }] }),
  );
  return server;
}

if (mode === "modern") {
  serveStdio(createServer, { legacy: "reject" });
} else {
  await createServer().connect(new StdioServerTransport());
}
