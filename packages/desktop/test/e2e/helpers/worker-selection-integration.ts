import type { ProjectRepositoryContract } from "../../../../services/src/project-storage/contract.js";
import { mkdir, realpath, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  MutableAccountProviderConfigSource,
  ProviderConfig,
  ProviderConfigMap,
  ZhipuAccountAccessConfig,
  createAccountProviderConfigSnapshot,
  createFailClosedAccountProviderConfigSnapshot,
  type ModelSelectionViewInput,
} from "@mythic-harness/provider";
import { NodeProviderRegistryRuntime, createNodeModelSelectionFacade } from "@mythic-harness/provider-node";
import {
  createMythicHarnessAgentService,
  createMythicHarnessTaskServiceAdapter,
  getDataBaseDir,
  setDataBaseDir,
} from "@mythic-harness/services/node";
import { BUILTIN_MODEL_PROVIDER_IDS } from "@mythic-harness/shared";
import { TaskIndexRepo } from "../../../../services/src/session/taskIndexRepo.js";
import { createMythicHarnessTaskIndexSyncer } from "../../../../services/src/mythic-harness-agent/mythicHarnessTaskIndexSyncer.js";
import { getE2EAppDataPaths } from "./desktop-app.js";
import {
  seedPersonalDefaultModelSelection,
  seedPersonalProviderConfig,
  type PersonalProviderConfigSeed,
} from "./model-provider-restart-config.js";

/** 独立测试 Host + 真实 stdio Worker；仅账号上游和模型 HTTP 使用隔离 fixture。 */
export async function createWorkerSelectionIntegration(
  directory = "worker-selection-host",
  options: {
    workspacePath?: string;
    cliNodeArgs?: string[];
    personal?: {
      providers: readonly PersonalProviderConfigSeed[];
      defaultModelSelection: { providerId: string; modelId: string };
    };
  } = {},
) {
  const paths = getE2EAppDataPaths();
  // Windows 的 Personal Config 监视器需使用实际路径，避免短 TEMP 路径触发 libuv 断言。
  const home = join(options.personal ? await realpath(paths.homeDir) : paths.homeDir, directory);
  const workspacePath = options.workspacePath ?? join(home, "workspace");
  await mkdir(workspacePath, { recursive: true });
  const previousDataDir = getDataBaseDir();
  setDataBaseDir(home);
  const source = new MutableAccountProviderConfigSource();
  const deliverySource = new MutableAccountProviderConfigSource();
  let deliveryPaused = false;
  const runtimePaths = {
    mythicHarnessBuiltinFilePath: resolve("../../config/provider/mythic-harness-builtin.json"),
    personalFilePath: join(home, ".mythic-harness/v2/provider_config.json"),
  };
  // Host 和 Worker 共用起始模型；测试可只向一侧发布新模型。
  const hostPersonalFilePath = options.personal
    ? join(home, ".mythic-harness/v2/host_provider_config.json")
    : runtimePaths.personalFilePath;
  // 独立 Host 不继承 Electron 设置。保持内建 HTTPS endpoint，
  // 将显式网络出口接到本轮数据面代理，避免假凭据直连或 HTTP 被官方请求安全校验拒绝。
  const httpProxy = process.env.MYTHIC_HARNESS_HTTP_PROXY?.trim();
  const caCertFile = process.env.MYTHIC_HARNESS_AGENT_CA_CERT?.trim();
  if (options.personal) {
    for (const path of [hostPersonalFilePath, runtimePaths.personalFilePath]) {
      for (const provider of options.personal.providers) {
        await seedPersonalProviderConfig(path, provider);
      }
      await seedPersonalDefaultModelSelection(path, options.personal.defaultModelSelection);
    }
  } else {
    if (!httpProxy || !caCertFile) throw new Error("Worker 选择回归缺少隔离 HTTPS 数据面代理");
    await mkdir(join(home, ".mythic-harness/cli"), { recursive: true });
    await writeFile(
      join(home, ".mythic-harness/cli/config.json"),
      JSON.stringify({
        network: { httpProxy, caCertFile, noProxy: process.env.MYTHIC_HARNESS_NO_PROXY },
      }),
    );
  }
  const runtime = new NodeProviderRegistryRuntime({
    ...runtimePaths,
    personalFilePath: hostPersonalFilePath,
    ...(options.personal ? {} : { accountSource: source }),
    watch: false,
    personalPollingIntervalMs: false,
  });
  await runtime.start();
  const config = await runtime.configService.read();
  const individual = BUILTIN_MODEL_PROVIDER_IDS.bigmodelIndividualCodingPlan;
  const team = BUILTIN_MODEL_PROVIDER_IDS.bigmodelTeamCodingPlan;
  const modelId = "GLM-5.3-Flash";
  async function selectAccount(providerId: string) {
    const base = createFailClosedAccountProviderConfigSnapshot(config);
    const providers = new Map(base.providers.entries());
    for (const id of [individual, team]) {
      providers.set(
        id,
        new ProviderConfig({
          access: new ZhipuAccountAccessConfig({ entitled: true }),
          builtinModelIds: [modelId],
        }),
      );
    }
    source.replace(
      createAccountProviderConfigSnapshot(
        config.mythicHarnessBuiltinRevision,
        new ProviderConfigMap([...providers]),
        Object.fromEntries(
          [individual, team].map((id) => [
            id,
            {
              availability: "available" as const,
              entitled: true,
              current: id === providerId,
            },
          ]),
        ),
      ),
    );
    await runtime.registryService.refresh("test-account-change");
    if (!deliveryPaused) deliverySource.replace(await source.read());
  }
  if (!options.personal) await selectAccount(individual);
  const facade = createNodeModelSelectionFacade(runtime.registryService);
  const modelSelectionService = {
    getView: async (input?: ModelSelectionViewInput) =>
      facade.getView(options.personal?.defaultModelSelection, undefined, input),
    onDidChange: (listener: Parameters<typeof facade.onDidChange>[0]) => ({
      dispose: facade.onDidChange(listener),
    }),
  };
  const repo = new TaskIndexRepo();
  const projects: ProjectRepositoryContract = await repo.getProjectRepository();
  const agent = createMythicHarnessAgentService({
    // 真实 Host 创建端口必须预留任务归属；旧夹具漏装配，Worker 启动前即报 creation-unavailable。
    prepareSessionCreation: async (target) => {
      const prepared = projects.reserveCreatedTask({
        task: { ...target, taskId: target.sessionId },
        projectId: target.projectId,
        creationCommand: target.creationCommand,
        additionalDirectories: target.additionalDirectories,
      });
      return { sessionId: prepared.taskId, additionalDirectories: prepared.additionalDirectories };
    },
    commandResolver: () => ({
      command: process.execPath,
      args: [
        ...(options.cliNodeArgs ?? []),
        resolve("../../apps/mythic-harness-cli/packages/cli/dist/mythic-harness.cjs"),
        "app-server",
        "--stdio",
      ],
      env: {
        HOME: home,
        USERPROFILE: home,
        MYTHIC_HARNESS_DATA_BASE_DIR: home,
        MYTHIC_HARNESS_RUNTIME_ENV: "development",
        MYTHIC_HARNESS_BUILTIN_PROVIDER_CONFIG_FILE: runtimePaths.mythicHarnessBuiltinFilePath,
        MYTHIC_HARNESS_PERSONAL_PROVIDER_CONFIG_FILE: runtimePaths.personalFilePath,
      },
    }),
    modelSelectionReadinessSource: modelSelectionService,
    ...(options.personal
      ? { accountRequestAuthService: undefined, readRequestVerificationConfig: undefined }
      : {
          accountProviderConfigSource: deliverySource,
          // 测试只核对选择合同；不使用真实账号、真实 secret 或外部 IM 网络。
          accountRequestAuthService: {
            resolveAccessCurrent: async () => ({
              type: "zhipu-account",
              family: "bigmodel",
              planKind: "team-coding-plan",
              productId: "product-team-a",
              organizationId: "org-team-a",
              projectId: "proj-team-a",
            }),
            // 合成凭据仍须符合账号接口的 key.secret 形状；裸标签会在本地校验阶段被拒绝。
            resolveCurrent: async () => ({ apiKey: "e2e-fixture-key.synthetic-secret" }),
            assertCurrent: async () => {},
          },
          // 夹具只用 Team Plan，不会读取验证配置；返回 null 保持 Start Plan 失败关闭的正式语义。
          readRequestVerificationConfig: async () => null,
        }),
  });
  const syncer = createMythicHarnessTaskIndexSyncer({ agentService: agent, taskIndexRepo: repo });
  const task = createMythicHarnessTaskServiceAdapter({
    mythicHarnessAgentService: agent,
    taskIndexRepo: repo,
    taskIndexSyncer: syncer,
  });
  return {
    home,
    repo,
    projects,
    workspacePath,
    agent,
    task,
    modelSelectionService,
    async stagePersonalProvider(provider: PersonalProviderConfigSeed) {
      await seedPersonalProviderConfig(hostPersonalFilePath, provider);
      await runtime.registryService.refresh("test-personal-provider-change");
    },
    async publishPersonalProvider(provider: PersonalProviderConfigSeed) {
      await seedPersonalProviderConfig(runtimePaths.personalFilePath, provider);
    },
    selectAccount,
    async setDeliveryPaused(paused: boolean) {
      deliveryPaused = paused;
      if (!paused) deliverySource.replace(await source.read());
    },
    async dispose() {
      syncer.disposeAll();
      await agent.disposeWorkspace({ workspacePath });
      await agent.disposeAllAndWait();
      repo.close();
      runtime.dispose();
      setDataBaseDir(previousDataDir);
    },
  };
}
