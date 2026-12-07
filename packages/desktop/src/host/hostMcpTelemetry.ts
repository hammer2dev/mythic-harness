import type { IDisposable } from "@mythic-harness/rpc";
import type { IMythicHarnessAgentService } from "@mythic-harness/services";
import type { ProcessResourceRuntimeSurface } from "@mythic-harness/shared";
import { HostResponseTypes } from "@mythic-harness/shared";

interface RegisterHostMcpTelemetryOptions {
  agentService: Pick<IMythicHarnessAgentService, "onDynamicMcpTelemetry">;
  postMessage(message: unknown): void;
  runtimeSurface: ProcessResourceRuntimeSurface;
}

export function registerHostMcpTelemetry(options: RegisterHostMcpTelemetryOptions): IDisposable {
  return options.agentService.onDynamicMcpTelemetry()((event) => {
    try {
      options.postMessage({
        type: HostResponseTypes.McpTelemetry,
        runtimeSurface: options.runtimeSurface,
        event,
      });
    } catch {
      // main 已退出或 IPC 不可用时只丢当前遥测，不影响 MCP 生命周期。
    }
  });
}
