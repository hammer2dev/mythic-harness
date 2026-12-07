import {
  ProviderConfigService,
  type ProviderConfigLayerSnapshot,
  type ProviderConfigLayerUpdate,
} from "@mythic-harness/provider";
import { NodeMythicHarnessBuiltinProviderConfigSource } from "./mythic-harness-builtin-provider-config-source.js";
import {
  EndpointScopedMythicHarnessBuiltinSource,
  type EndpointScopedMythicHarnessBuiltinSourceOptions,
} from "./endpoint-scoped-mythic-harness-builtin-source.js";
import {
  MythicHarnessBuiltinRemoteSynchronizer,
  type MythicHarnessBuiltinRemoteSynchronizerOptions,
  type MythicHarnessBuiltinRefreshResult,
} from "./mythic-harness-builtin-remote-synchronizer.js";
import {
  NodePersonalProviderConfigRepository,
  type PersonalProviderConfigRecoveryEvent,
} from "./personal-provider-config-repository.js";

export interface NodeProviderConfigRuntimeOptions {
  readonly mythicHarnessBuiltinFilePath: string;
  readonly mythicHarnessBuiltinActiveFilePath?: string;
  readonly mythicHarnessBuiltinRemote?: Omit<MythicHarnessBuiltinRemoteSynchronizerOptions, "source">;
  readonly mythicHarnessBuiltinEnvironment?: Omit<
    EndpointScopedMythicHarnessBuiltinSourceOptions,
    "bundledFilePath"
  >;
  readonly onMythicHarnessBuiltinRefreshError?: (error: unknown) => void;
  readonly onPersonalConfigRecovery?: (event: PersonalProviderConfigRecoveryEvent) => void;
  readonly onPersonalConfigPollingError?: (error: unknown) => void;
  readonly personalFilePath: string;
  readonly personalPollingIntervalMs?: number | false;
  readonly importLegacy?: (
    mythicHarnessBuiltin: ProviderConfigLayerSnapshot,
  ) => Promise<ProviderConfigLayerUpdate | null>;
  readonly watch?: boolean;
}

/** 组装一个 Node.js 进程内共享的 MythicHarness Built-in/Personal Config 运行边界。 */
export class NodeProviderConfigRuntime {
  readonly configService: ProviderConfigService;
  readonly #mythicHarnessBuiltinSource:
    | NodeMythicHarnessBuiltinProviderConfigSource
    | EndpointScopedMythicHarnessBuiltinSource;
  readonly #personalRepository: NodePersonalProviderConfigRepository;
  readonly #remoteSynchronizer?: MythicHarnessBuiltinRemoteSynchronizer;
  readonly #onRemoteRefreshError?: (error: unknown) => void;
  #startPromise: Promise<void> | null = null;
  #disposed = false;
  readonly #checkListeners = new Set<() => Promise<void>>();
  #checkTimer: ReturnType<typeof setInterval> | null = null;
  #checkInFlight: Promise<void> | null = null;

  constructor(options: NodeProviderConfigRuntimeOptions) {
    this.#mythicHarnessBuiltinSource = options.mythicHarnessBuiltinEnvironment
      ? new EndpointScopedMythicHarnessBuiltinSource({
          bundledFilePath: options.mythicHarnessBuiltinFilePath,
          ...options.mythicHarnessBuiltinEnvironment,
        })
      : new NodeMythicHarnessBuiltinProviderConfigSource({
          bundledFilePath: options.mythicHarnessBuiltinFilePath,
          activeFilePath: options.mythicHarnessBuiltinActiveFilePath,
          watch: options.watch,
        });
    this.#remoteSynchronizer =
      options.mythicHarnessBuiltinRemote &&
      this.#mythicHarnessBuiltinSource instanceof NodeMythicHarnessBuiltinProviderConfigSource
        ? new MythicHarnessBuiltinRemoteSynchronizer({
            source: this.#mythicHarnessBuiltinSource,
            ...options.mythicHarnessBuiltinRemote,
          })
        : undefined;
    this.#onRemoteRefreshError = options.onMythicHarnessBuiltinRefreshError;
    this.#personalRepository = new NodePersonalProviderConfigRepository({
      filePath: options.personalFilePath,
      onRecovery: options.onPersonalConfigRecovery,
      onPollingError: options.onPersonalConfigPollingError,
      pollingIntervalMs: options.personalPollingIntervalMs,
      ...(options.importLegacy
        ? {
            importLegacy: async () => options.importLegacy!(await this.#mythicHarnessBuiltinSource.read()),
          }
        : {}),
    });
    this.configService = new ProviderConfigService({
      mythicHarnessBuiltinSource: this.#mythicHarnessBuiltinSource,
      personalRepository: this.#personalRepository,
    });
  }

  resolveMythicHarnessBuiltinActiveFilePath(): Promise<string> {
    return this.#mythicHarnessBuiltinSource instanceof NodeMythicHarnessBuiltinProviderConfigSource
      ? Promise.resolve(this.#mythicHarnessBuiltinSource.activeFilePath)
      : this.#mythicHarnessBuiltinSource.resolveActiveFilePath();
  }

  get personalRepository(): import("@mythic-harness/provider").PersonalProviderConfigRepository {
    return this.#personalRepository;
  }

  /** Environment 同一周期检查中恢复未对齐依赖，不被下载 TTL 或失败挡住。 */
  onDidCheckMythicHarnessBuiltin(listener: () => Promise<void>): () => void {
    this.#checkListeners.add(listener);
    return () => this.#checkListeners.delete(listener);
  }

  start(): Promise<void> {
    if (this.#disposed) throw new Error("NodeProviderConfigRuntime 已 dispose");
    if (this.#startPromise) return this.#startPromise;
    const startPromise = this.configService.read().then(() => {
      if (this.#disposed) return;
      void this.#checkBackground();
      // Managed Worker 无下载配置也无恢复 owner，不建立周期任务。
      if (
        this.#remoteSynchronizer ||
        this.#mythicHarnessBuiltinSource instanceof EndpointScopedMythicHarnessBuiltinSource ||
        this.#checkListeners.size > 0
      ) {
        this.#checkTimer = setInterval(() => {
          void this.#checkBackground();
        }, 60_000);
        this.#checkTimer.unref?.();
      }
    });
    this.#startPromise = startPromise;
    void startPromise.catch(() => {
      if (this.#startPromise === startPromise) this.#startPromise = null;
    });
    return startPromise;
  }

  refreshMythicHarnessBuiltin(options?: { readonly force?: boolean }): Promise<MythicHarnessBuiltinRefreshResult> {
    if (this.#disposed) return Promise.resolve("disposed");
    if (this.#mythicHarnessBuiltinSource instanceof EndpointScopedMythicHarnessBuiltinSource) {
      return this.#mythicHarnessBuiltinSource.refresh(options);
    }
    return this.#remoteSynchronizer?.refresh(options) ?? Promise.resolve("skipped");
  }

  #checkBackground(): Promise<void> {
    if (this.#disposed) return Promise.resolve();
    if (this.#checkInFlight) return this.#checkInFlight;
    const check = Promise.allSettled([
      this.refreshMythicHarnessBuiltin(),
      ...[...this.#checkListeners].map((listener) => Promise.resolve().then(listener)),
    ])
      .then((results) => {
        if (this.#disposed) return;
        for (const result of results)
          if (result.status === "rejected") this.#onRemoteRefreshError?.(result.reason);
      })
      .finally(() => {
        if (this.#checkInFlight === check) this.#checkInFlight = null;
      });
    this.#checkInFlight = check;
    return check;
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    if (this.#checkTimer) clearInterval(this.#checkTimer);
    this.#checkTimer = null;
    this.#checkListeners.clear();
    this.#remoteSynchronizer?.dispose();
    this.configService.dispose();
    this.#personalRepository.dispose();
    this.#mythicHarnessBuiltinSource.dispose();
  }
}

export function createNodeProviderConfigRuntime(
  options: NodeProviderConfigRuntimeOptions,
): NodeProviderConfigRuntime {
  return new NodeProviderConfigRuntime(options);
}
