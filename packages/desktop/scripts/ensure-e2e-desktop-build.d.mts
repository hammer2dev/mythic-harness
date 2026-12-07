export function normalizeE2EDesktopBuildEnv(env?: NodeJS.ProcessEnv): NodeJS.ProcessEnv & {
  MYTHIC_HARNESS_ENV: "test";
  MYTHIC_HARNESS_TELEMETRY_REPORT_ENDPOINT: string;
};

export function withE2EDesktopBuildLock<T>(
  options: { lockPath?: string; retryDelayMs?: number; timeoutMs?: number },
  action: () => T,
): T;
