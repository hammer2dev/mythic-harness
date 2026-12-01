// 依赖与 architecture-policy.yaml 同步；新增文件必须属于此 managed 边界。
export const webRemoteControlUiModule = {
  id: "web-remote-control-ui",
  requires: ["shared", "ui"],
  provides: ["web-remote-control-ui"],
  publicEntrypoints: ["index.ts"],
} as const;
