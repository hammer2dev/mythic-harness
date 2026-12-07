import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, type ServerResponse } from "node:http";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  seedPersonalDefaultModelSelection,
  seedPersonalProviderConfig,
} from "./model-provider-restart-config.js";
import {
  loadToolSearchResponses,
  toolSearchResponseStage,
  type ToolSearchRequest,
} from "./toolsearch-provider.js";

export interface CliWireRequest {
  body: ToolSearchRequest;
  headers: Record<string, string | string[] | undefined>;
  fixtureId?: string;
}

interface ToolSearchCliRun {
  args: string[];
  code: number | null;
  signal: NodeJS.Signals | null;
  killed: boolean;
  elapsedMs: number;
  processError: string | null;
  stdout: string;
  stderr: string;
}

export function assertToolSearchCliExit(run: ToolSearchCliRun, expectedCode = 0): void {
  const { args, code, signal, killed, elapsedMs, processError, stderr } = run;
  if (code !== expectedCode || signal !== null || killed || processError !== null) {
    throw new Error(
      `Expected ToolSearch CLI exit ${expectedCode}. ${JSON.stringify({ args, code, signal, killed, elapsedMs, processError, stderr })}`,
    );
  }
}

export async function createToolSearchCliFixture(
  caseName: string,
  options: { modelIo?: boolean } = {},
) {
  const responses = await loadToolSearchResponses(caseName);
  const repoRoot = resolve(process.cwd(), "../..");
  // Windows 的 TEMP 可以是 8.3 短路径，CLI 监听该路径下的目录改动时 libuv 会崩溃。
  const tempRoot = await realpath(tmpdir());
  const root = await mkdtemp(join(tempRoot, "mythic-harness-toolsearch-process-"));
  const workspace = join(root, "workspace");
  const configPath = join(root, ".mythic-harness", "cli", "config.json");
  const personalPath = join(root, "provider.json");
  const requests: CliWireRequest[] = [];
  const active = new Set<ReturnType<typeof spawn>>();
  const runs: ToolSearchCliRun[] = [];
  function reply(
    body: ToolSearchRequest,
    response: ServerResponse,
    stage = toolSearchResponseStage(body),
    end = true,
  ) {
    const fixture = responses.get(stage);
    const record = requests.find((item) => item.body === body);
    if (record) record.fixtureId = fixture.id;
    response.writeHead(fixture.response.statusCode, fixture.response.headers);
    if (end) response.end(fixture.response.body);
    else response.write(fixture.response.body);
  }
  let respond: (body: ToolSearchRequest, response: ServerResponse) => void = reply;
  const server = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const body = JSON.parse(Buffer.concat(chunks).toString()) as ToolSearchRequest;
    requests.push({ body, headers: request.headers });
    respond(body, response);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("CLI fixture failed to listen");
  const port = address.port;
  await mkdir(workspace, { recursive: true });
  await mkdir(join(root, ".mythic-harness", "cli"), { recursive: true });
  let config = {
    features: { memory: false, skill: false, mcp: false, subagent: false },
    permission: { mode: "yolo", allowedTools: [] as string[], disallowedTools: [] as string[] },
    storage: { dir: join(root, "storage"), sessionDbPath: join(root, "session.sqlite") },
  };
  await writeFile(configPath, JSON.stringify(config));
  async function select(
    apiFormat: "anthropic-messages" | "openai-chat-completions",
    properties: { supportsMidConversationSystem?: boolean } = {},
  ) {
    await seedPersonalProviderConfig(personalPath, {
      id: "toolsearch-process",
      label: "ToolSearch Process",
      apiFormat,
      apiKey: "test-only",
      baseURL: `http://127.0.0.1:${port}/v1`,
      models: [{ id: "test-toolsearch", ...properties }],
    });
    await seedPersonalDefaultModelSelection(personalPath, {
      providerId: "toolsearch-process",
      modelId: "test-toolsearch",
    });
  }
  // 修复原因：fixture 的 HOME/storage 是全新目录，CLI 首次启动要同步播种约 1100 个官方插件文件，Windows 上 30s+，
  // 而 wdio 的 Mocha 单 case 上限固定 120s（用例内 this.timeout 不生效），TUI/多轮 CLI 用例会被其截断。
  // 复用 wdio onPrepare 已预热的官方插件缓存模板（与桌面 E2E 的 HOME 预热同源），CLI 的 seed marker 命中后不再重写。
  const templateHome = process.env.MYTHIC_HARNESS_E2E_OFFICIAL_PLUGIN_CACHE_TEMPLATE_HOME;
  const pluginCacheTemplate = templateHome
    ? join(templateHome, ".mythic-harness", "cli", "plugins", "cache", "zcode-plugins-official")
    : undefined;
  if (pluginCacheTemplate && existsSync(pluginCacheTemplate)) {
    await cp(
      pluginCacheTemplate,
      join(root, "storage", "cli", "plugins", "cache", "zcode-plugins-official"),
      {
        recursive: true,
      },
    );
  }
  await select("anthropic-messages");
  const env = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    COMSPEC: process.env.COMSPEC,
    TEMP: tempRoot,
    TMP: tempRoot,
    HOME: root,
    USERPROFILE: root,
    TMPDIR: process.env.TMPDIR,
    NODE_ENV: "test",
    ...(options.modelIo ? { MYTHIC_HARNESS_RUNTIME_ENV: "development" } : {}),
    MYTHIC_HARNESS_DATA_BASE_DIR: root,
    MYTHIC_HARNESS_PERSONAL_PROVIDER_CONFIG_FILE: personalPath,
    MYTHIC_HARNESS_BUILTIN_PROVIDER_CONFIG_FILE: join(repoRoot, "config/provider/mythic-harness-builtin.json"),
  };
  return {
    root,
    workspace,
    env,
    cliPath: join(repoRoot, "apps/mythic-harness-cli/packages/cli/dist/mythic-harness.cjs"),
    requests,
    select,
    reply,
    setResponse(handler: typeof respond) {
      respond = handler;
    },
    async configure(patch: Record<string, unknown>) {
      config = { ...config, ...patch };
      await writeFile(configPath, JSON.stringify(config));
    },
    start(args: string[], outputFormat = "json") {
      // 全部用户路径指向隔离目录；仅继承执行工具所需 PATH，不复用用户 provider/凭据/代理。
      const startedAt = Date.now();
      const child = spawn(
        process.execPath,
        [
          join(repoRoot, "apps/mythic-harness-cli/packages/cli/dist/mythic-harness.cjs"),
          ...args,
          "--no-browser",
          "--output-format",
          outputFormat,
        ],
        {
          cwd: workspace,
          env,
          stdio: ["ignore", "pipe", "pipe"],
          timeout: 60_000,
          killSignal: "SIGKILL",
        },
      );
      active.add(child);
      let stdout = "";
      let stderr = "";
      let processError: string | null = null;
      child.on("error", (error) => {
        processError = error.message;
      });
      child.stdout.on("data", (chunk: Buffer) => {
        stdout += chunk.toString();
      });
      child.stderr.on("data", (chunk: Buffer) => {
        stderr += chunk.toString();
      });
      const done = new Promise<ToolSearchCliRun>((resolveRun) => {
        // close 在 stdout/stderr 排空后触发，也会在 spawn 失败后触发。
        child.once("close", (code, signal) => {
          active.delete(child);
          const result = {
            args,
            code,
            signal,
            killed: child.killed,
            elapsedMs: Date.now() - startedAt,
            processError,
            stdout,
            stderr,
          };
          runs.push(result);
          resolveRun(result);
        });
      });
      return { child, done, output: () => stdout };
    },
    async close() {
      await Promise.all(
        [...active].map(async (child) => {
          const exited = once(child, "close");
          child.kill("SIGKILL");
          await exited;
        }),
      );
      const capturePath = process.env.E2E_PROVIDER_CAPTURE_PATH;
      if (capturePath)
        await writeFile(
          `${capturePath}.${root.split("-").at(-1)}.cli.json`,
          JSON.stringify({ requests, runs }, null, 2),
        );
      server.closeAllConnections();
      await new Promise<void>((resolveClose, reject) =>
        server.close((error) => (error ? reject(error) : resolveClose())),
      );
      await rm(root, { recursive: true, force: true });
    },
  };
}
