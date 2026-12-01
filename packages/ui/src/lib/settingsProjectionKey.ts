/** 设置分区投影键：本地单源只需要 workspace 路径与缓存权威。 */
export function buildSettingsProjectionKey(
  workspacePath: string | null | undefined,
  cacheAuthorityKey?: string | null,
): string {
  return JSON.stringify([cacheAuthorityKey ?? null, workspacePath ?? null]);
}
