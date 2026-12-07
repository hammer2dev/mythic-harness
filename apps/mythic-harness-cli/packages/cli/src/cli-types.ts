import type { TuiReadClipboardImage, TuiWriteClipboardText } from "@mythic-harness/tui";
import type { UiLocale } from "@mythic-harness/i18n";
import type { Logger } from "@mythic-harness/contracts";
import type {
  createManagedCdpBrowserRuntime,
  ManagedCdpBrowserRuntimeOptions,
} from "@mythic-harness/adapters/browser";
import type {
  createDefaultProviderEndpointRoutingPort,
  createModelAdapter,
  createMythicHarnessApp,
  CreateDefaultProviderEndpointRoutingPortOptions,
  CreateModelAdapterOptions,
  configureCodingPlanApiKey,
  ConfigureCodingPlanApiKeyOptions,
  inspectMythicHarnessSkill,
  inspectWorkspaceHookTrust,
  grantWorkspaceHookTrust,
  revokeWorkspaceHookTrustCli,
  inspectMythicHarnessCustomCommand,
  InspectMythicHarnessCustomCommandOptions,
  InspectMythicHarnessSkillOptions,
  loginMythicHarnessCli,
  loginBigmodelCodingPlan,
  LoginBigmodelCodingPlanOptions,
  LoginMythicHarnessCliOptions,
  listMythicHarnessCustomCommands,
  ListMythicHarnessCustomCommandsOptions,
  loadMythicHarnessCustomCommand,
  listMythicHarnessSessions,
  listMythicHarnessSkills,
  ListMythicHarnessSessionsOptions,
  ListMythicHarnessSkillsOptions,
  logoutMythicHarnessCli,
  LogoutMythicHarnessCliOptions,
  resolveLatestSession,
  ResolveLatestSessionOptions,
  RunMythicHarnessProtocolAgentOptions,
  prepareMythicHarnessTelemetryEnv,
  startProcessProviderRegistryRuntime,
  shutdownMythicHarnessTelemetry,
  MythicHarnessAppOptions,
} from "@mythic-harness/bootstrap";
import type { CliEnv, DotenvLoadResult, LoadCliDotenvOptions } from "./env.js";
import type { PluginsCommandOverrides } from "./plugins-command.js";
import type { CliShutdownProcess } from "./shutdown.js";
import type { resolveWorkspaceGitBranch } from "./tui-workspace-git.js";

export type BootstrapModule = typeof import("@mythic-harness/bootstrap");

export interface RunDependencies extends PluginsCommandOverrides {
  migrateStorage?: () => Promise<import("@mythic-harness/shared/sqlite-migrations").MigrationResult>;
  protocolLifecycle?: RunMythicHarnessProtocolAgentOptions["lifecycle"];
  protocolInput?: NodeJS.ReadableStream;
  createManagedCdpBrowserRuntime?: (
    options?: ManagedCdpBrowserRuntimeOptions,
  ) => ReturnType<typeof createManagedCdpBrowserRuntime>;
  createModelAdapter?: (
    options?: CreateModelAdapterOptions,
  ) => ReturnType<typeof createModelAdapter>;
  createProviderEndpointRoutingPort?: (
    options: CreateDefaultProviderEndpointRoutingPortOptions,
  ) => ReturnType<typeof createDefaultProviderEndpointRoutingPort>;
  createMythicHarnessApp?: (
    options?: MythicHarnessAppOptions,
  ) => Awaited<ReturnType<typeof createMythicHarnessApp>> | ReturnType<typeof createMythicHarnessApp>;
  /**
   * Session-event shaper for --output-format stream-json. Defaults to the
   * bootstrap module's, which is also what the protocol server uses; injectable
   * so a caller that supplies its own `createMythicHarnessApp` (tests, embedders) can
   * still stream, since the bootstrap module is not loaded on that path.
   */
  mapSessionEvent?: BootstrapModule["mapSessionEvent"];
  cwd?: () => string;
  env?: CliEnv;
  inspectSkill?: (options: InspectMythicHarnessSkillOptions) => ReturnType<typeof inspectMythicHarnessSkill>;
  inspectWorkspaceHookTrust?: typeof inspectWorkspaceHookTrust;
  grantWorkspaceHookTrust?: typeof grantWorkspaceHookTrust;
  revokeWorkspaceHookTrustCli?: typeof revokeWorkspaceHookTrustCli;
  inspectCustomCommand?: (
    options: InspectMythicHarnessCustomCommandOptions,
  ) => ReturnType<typeof inspectMythicHarnessCustomCommand>;
  loginMythicHarnessCli?: (options?: LoginMythicHarnessCliOptions) => ReturnType<typeof loginMythicHarnessCli>;
  loginBigmodelCodingPlan?: (
    options?: LoginBigmodelCodingPlanOptions,
  ) => ReturnType<typeof loginBigmodelCodingPlan>;
  configureCodingPlanApiKey?: (
    options: ConfigureCodingPlanApiKeyOptions,
  ) => ReturnType<typeof configureCodingPlanApiKey>;
  loadDotenv?: (options?: LoadCliDotenvOptions) => DotenvLoadResult;
  prepareMythicHarnessTelemetryEnv?: typeof prepareMythicHarnessTelemetryEnv;
  projectConfigPath?: string;
  listSessions?: (options: ListMythicHarnessSessionsOptions) => ReturnType<typeof listMythicHarnessSessions>;
  listCustomCommands?: (
    options: ListMythicHarnessCustomCommandsOptions,
  ) => ReturnType<typeof listMythicHarnessCustomCommands>;
  loadCustomCommand?: (
    options: InspectMythicHarnessCustomCommandOptions,
  ) => ReturnType<typeof loadMythicHarnessCustomCommand>;
  // headless slash 路由要和 app facade 的保留名 gate 用同一个判据；默认取 bootstrap 的，
  // 注入点只为让单测不必拉起整个 bootstrap 模块。见 prompt-command.ts。
  isReservedSlashCommandName?: BootstrapModule["isReservedMythicHarnessSlashCommandName"];
  listSkills?: (options: ListMythicHarnessSkillsOptions) => ReturnType<typeof listMythicHarnessSkills>;
  logger?: Logger;
  readClipboardImage?: TuiReadClipboardImage;
  writeClipboardText?: TuiWriteClipboardText;
  resolveLatestSession?: (
    options: ResolveLatestSessionOptions,
  ) => ReturnType<typeof resolveLatestSession>;
  resolveWorkspaceGitBranch?: typeof resolveWorkspaceGitBranch;
  logoutMythicHarnessCli?: (options?: LogoutMythicHarnessCliOptions) => ReturnType<typeof logoutMythicHarnessCli>;
  runMythicHarnessProtocolAgent?: (options?: RunMythicHarnessProtocolAgentOptions) => Promise<void>;
  runTui?: typeof import("@mythic-harness/tui").runTui;
  skipUserConfig?: boolean;
  userConfigPath?: string;
  exitProcess?: (code: number) => void;
  shutdownCleanupTimeoutMs?: number;
  shutdownProcess?: CliShutdownProcess;
  startProcessProviderRegistryRuntime?: typeof startProcessProviderRegistryRuntime;
  shutdownMythicHarnessTelemetry?: typeof shutdownMythicHarnessTelemetry;
}

export type CliPermissionMode = "build" | "plan" | "edit" | "yolo" | "guarded";
export type CliRuntimeMode = CliPermissionMode | "auto";

export interface CliModeState {
  current?: CliRuntimeMode;
  override?: CliPermissionMode;
}

export interface CliTargetRequest {
  objective: string;
  replaceExisting: boolean;
}

export type ModeCapableApp = Awaited<ReturnType<typeof createMythicHarnessApp>> & {
  getMode?: () => CliRuntimeMode;
  setLocale?: (locale: UiLocale) => Promise<{ locale: "en-US" | "zh-CN" }>;
  setMode?: (mode: CliRuntimeMode) => Promise<{ mode: CliRuntimeMode }>;
};

export interface CliResumeRequest {
  continueSession: boolean;
  resumeSessionId?: string;
}
