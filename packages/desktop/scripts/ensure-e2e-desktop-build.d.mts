export function normalizeE2EDesktopBuildEnv(env?: NodeJS.ProcessEnv): NodeJS.ProcessEnv & {
  ZCODE_ENV: "test";
  ZCODE_TELEMETRY_REPORT_ENDPOINT: string;
};

export function withE2EDesktopBuildLock<T>(
  options: { lockPath?: string; retryDelayMs?: number; timeoutMs?: number },
  action: () => T,
): T;
