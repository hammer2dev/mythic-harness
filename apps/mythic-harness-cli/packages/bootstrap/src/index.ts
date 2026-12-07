// Bootstrap public API surface.

export * from "./app/create-app.js";
export type {
  ListMythicHarnessSessionsOptions,
  PromptInput,
  ResolveLatestSessionOptions,
  ResumeOptions,
  RunMythicHarnessProtocolAgentOptions,
  SendInputOptions,
  SendInputResult,
  SetLocaleResult,
  SteerTurnOptions,
  SubmitPromptOptions,
  UserPromptInput,
  MythicHarnessApp,
  MythicHarnessAppOptions,
  MythicHarnessModelOption,
} from "./app/types.js";
export * from "./auth-login.js";
export {
  inspectMythicHarnessCustomCommand,
  listMythicHarnessCustomCommands,
  loadMythicHarnessCustomCommand,
} from "./custom-commands.js";
export type {
  InspectMythicHarnessCustomCommandOptions,
  ListMythicHarnessCustomCommandsOptions,
  MythicHarnessCustomCommandInspection,
} from "./custom-commands.js";
export { createModelAdapter } from "./model-factory.js";
export type { CreateModelAdapterOptions } from "./model-factory.js";
export {
  createDefaultProviderEndpointRoutingPort,
  resolveProcessProviderEndpointRoutingPort,
} from "./provider-endpoint-routing.js";
export type {
  CreateDefaultProviderEndpointRoutingPortOptions,
  ResolveProcessProviderEndpointRoutingPortOptions,
} from "./provider-endpoint-routing.js";
export { startProcessProviderRegistryRuntime } from "./app/process-provider-registry-runtime.js";
export type { ProcessProviderRegistryRuntimeOptions } from "./app/process-provider-registry-runtime.js";
export {
  addMythicHarnessPluginMarketplace,
  getMythicHarnessPluginsOverview,
  installMythicHarnessMarketplacePlugin,
  listMythicHarnessPlugins,
  removeMythicHarnessPluginMarketplace,
  resolveMythicHarnessPlugins,
  setMythicHarnessPluginEnabled,
  uninstallMythicHarnessMarketplacePlugin,
  updateMythicHarnessMarketplacePlugin,
  updateMythicHarnessPluginMarketplace,
  validateMythicHarnessPluginPath,
} from "./plugins.js";
export type {
  AddMythicHarnessMarketplaceOptions,
  InstallMythicHarnessMarketplacePluginOptions,
  ListMythicHarnessPluginsOptions,
  RemoveMythicHarnessMarketplaceOptions,
  ResolveMythicHarnessPluginsOptions,
  SetMythicHarnessPluginEnabledOptions,
  SetMythicHarnessPluginEnabledResult,
  UninstallMythicHarnessMarketplacePluginOptions,
  UpdateMythicHarnessMarketplaceOptions,
  UpdateMythicHarnessMarketplacePluginOptions,
  ValidateMythicHarnessPluginPathOptions,
  MythicHarnessAvailablePluginData,
  MythicHarnessInstalledPluginData,
  MythicHarnessMarketplaceSummaryData,
  MythicHarnessMarketplaceUpdateData,
  MythicHarnessPluginInstallData,
  MythicHarnessPluginUpdateData,
  MythicHarnessPluginsOverviewData,
} from "./plugins.js";
export { runMythicHarnessProtocolAgent } from "./mythic-harness-protocol-entrypoint.js";
// Exposed for the CLI's --output-format stream-json: it needs the same event
// shape the protocol server emits, rather than inventing a second one.
export { mapSessionEvent } from "./mythic-harness-protocol/session-mapper.js";
export { prepareMythicHarnessTelemetryEnv, shutdownMythicHarnessTelemetry } from "./telemetry-bootstrap.js";
export type { SessionTranscriptMessage, SessionTranscriptPart } from "./session-transcript.js";
export { listMythicHarnessSessions, resolveLatestSession } from "./sessions.js";
export { inspectMythicHarnessSkill, listMythicHarnessSkills } from "./skills.js";
export type {
  InspectMythicHarnessSkillOptions,
  ListMythicHarnessSkillsOptions,
  MythicHarnessSkillInspection,
} from "./skills.js";
// Exposed for the CLI's headless slash routing: it must decide "is this a real
// custom command?" with the *same* reserved-name gate the app facade's
// customCommandPromptResolver applies, or the two disagree and a reserved name
// reaches the model as literal prompt text. See prompt-command.ts.
export { isReservedMythicHarnessSlashCommandName } from "./slash-command-surface.js";
export {
  grantWorkspaceHookTrust,
  inspectWorkspaceHookTrust,
  revokeWorkspaceHookTrustCli,
} from "./workspace-hook-trust-cli.js";
export type {
  WorkspaceHookTrustCliItem,
  WorkspaceHookTrustCliStatus,
  WorkspaceHookTrustCliTarget,
} from "./workspace-hook-trust-cli.js";

export {
  createOfficialPluginPreparation,
  type OfficialPluginPreparation,
} from "./app/bundled-plugins.js";
// 嵌入式调用复用产品请求装配，避免来源头与网络配置漂移。
export { createRuntimeAiSdkModelExecutionConfig } from "./model-config.js";
