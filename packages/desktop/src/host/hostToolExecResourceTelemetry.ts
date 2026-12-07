import type { IDisposable } from "@mythic-harness/rpc";
import type { IMythicHarnessAgentService } from "@mythic-harness/services";
import { HostResponseTypes, type ProcessResourceRuntimeSurface } from "@mythic-harness/shared";

export function registerHostToolExecResourceTelemetry(options: {
  agentService: Pick<IMythicHarnessAgentService, "onDynamicToolExecResource">;
  postMessage(message: unknown): void;
  runtimeSurface: ProcessResourceRuntimeSurface;
}): IDisposable {
  return options.agentService.onDynamicToolExecResource()((sample) => {
    try {
      options.postMessage({
        type: HostResponseTypes.ToolExecResource,
        runtimeSurface: options.runtimeSurface,
        sample,
      });
    } catch {
      // main 退出或通道关闭只丢当前完成事实，不影响 Bash 生命周期。
    }
  });
}
