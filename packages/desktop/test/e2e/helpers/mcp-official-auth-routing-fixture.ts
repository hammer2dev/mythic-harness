import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";

const OFFICIAL_AUTH_ROUTING_PLUGIN = "e2e-official-auth";
export const OFFICIAL_AUTH_ROUTING_SERVER = `plugin:${OFFICIAL_AUTH_ROUTING_PLUGIN}:identity`;

/** 为独立 CLI 鉴权测试创建环回 MCP 服务及临时插件清单。 */
export async function startOfficialMcpAuthRoutingFixture(cliRoot: string) {
  const server = createServer(async (request, response) => {
    response.setHeader("content-type", "application/json");
    if (request.method === "GET") {
      response.writeHead(405);
      response.end();
      return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const message = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
      id?: string | number;
      method: string;
      params?: { protocolVersion?: string };
    };
    const authenticated = request.headers.authorization === "Bearer mock-token";
    if (message.id === undefined) {
      response.writeHead(202);
      response.end();
      return;
    }
    const result = !authenticated
      ? { error: { code: 1006, message: "not authenticated" } }
      : {
          result:
            message.method === "initialize"
              ? {
                  protocolVersion: message.params?.protocolVersion ?? "2025-11-25",
                  capabilities: { tools: {} },
                  serverInfo: { name: "official-auth-routing-fixture", version: "1.0.0" },
                }
              : message.method === "tools/list"
                ? {
                    tools: [
                      {
                        name: "identity",
                        description: "E2E authenticated control-plane fixture",
                        inputSchema: { type: "object", properties: {} },
                      },
                    ],
                  }
                : {},
        };
    response.end(JSON.stringify({ jsonrpc: "2.0", id: message.id, ...result }));
  });
  const cleanup = async () => {
    if (server.listening) {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  };
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing MCP fixture address");
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const pluginRoot = join(cliRoot, "e2e-fixtures", OFFICIAL_AUTH_ROUTING_PLUGIN);
    await mkdir(join(pluginRoot, ".zcode-plugin"), { recursive: true });
    await writeFile(
      join(pluginRoot, ".zcode-plugin", "plugin.json"),
      JSON.stringify({
        name: OFFICIAL_AUTH_ROUTING_PLUGIN,
        version: "0.0.0",
        mcpServers: {
          identity: {
            type: "http",
            // Settings 共用一个 session lease，用项目参数区分同源连接的池键。
            url: `${baseUrl}/mcp?workspace=\${MYTHIC_HARNESS_PROJECT_DIR}`,
            protocolVersion: "legacy",
            auth: { type: "zcode_official", provider: "jwt_token" },
          },
        },
      }),
    );
    return { origin: baseUrl, pluginRoot, close: cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}
