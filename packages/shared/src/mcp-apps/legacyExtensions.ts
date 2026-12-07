import {
  MCP_APPS_CSP_RELAXATION_FLAGS,
  MCP_APPS_CSP_RELAXATION_META_KEY,
  type McpAppCspRelaxationFlag,
} from "./contract.js";

// 改名前的 MCP Apps 扩展键。宿主继续宣告/读取旧键，兼容已发布的 UI 插件；
// 单独成文件是为了让 contract.ts 保持契约行数上限。
export const MCP_APPS_LEGACY_CSP_RELAXATION_META_KEY = "zcode/csp";
export const MCP_APPS_LEGACY_TRUNCATED_META_KEY = "zcode/truncated";
export const MCP_APPS_LEGACY_WIDGET_STATE_EXPERIMENTAL_KEY = "zcode/widgetState";
export const MCP_APPS_LEGACY_RESOURCE_SUBSCRIBE_EXPERIMENTAL_KEY = "zcode/resourceSubscribe";
export const MCP_APPS_LEGACY_SURFACE_EXPERIMENTAL_KEY = "zcode/surface";
export const MCP_APPS_LEGACY_NESTED_FRAMES_EXPERIMENTAL_KEY = "zcode/nestedFrames";
export const MCP_APPS_LEGACY_WIDGET_STATE_CONTEXT_KEY = "zcode/widgetState";

export function buildMcpAppsCspExperimentalCapability(): {
  [MCP_APPS_CSP_RELAXATION_META_KEY]: { flags: McpAppCspRelaxationFlag[] };
  [MCP_APPS_LEGACY_CSP_RELAXATION_META_KEY]: { flags: McpAppCspRelaxationFlag[] };
} {
  const capability = {
    [MCP_APPS_CSP_RELAXATION_META_KEY]: { flags: [...MCP_APPS_CSP_RELAXATION_FLAGS] },
  };
  return {
    ...capability,
    [MCP_APPS_LEGACY_CSP_RELAXATION_META_KEY]: { flags: [...MCP_APPS_CSP_RELAXATION_FLAGS] },
  };
}
