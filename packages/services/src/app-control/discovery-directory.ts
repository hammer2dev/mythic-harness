import { SessionControlError } from "@mythic-harness/session-control/contracts";
import type { IProjectService } from "#src/project/contract.js";
import type {
  AppControlCallerConnection,
  AppControlDiscoveryPort,
  AppControlDiscoverySource,
} from "#src/app-control/contract.js";

/** 本地 Host 只有一份项目目录，App 发现无需跨设备目录/连接。 */
export function createAppControlDiscoveryDirectory(deps: {
  sourceServerId: string;
  projects: Pick<IProjectService, "readTree">;
}): AppControlDiscoveryPort {
  function assertCaller(binding: AppControlCallerConnection): void {
    binding.assertCurrent();
    if (binding.signal.aborted)
      throw new SessionControlError("cancelled", "App discovery call cancelled");
  }
  return {
    async listSources(binding) {
      assertCaller(binding);
      const local: AppControlDiscoverySource = {
        sourceServerId: deps.sourceServerId,
        scopes: [{ kind: "app", scope: "host", sourceServerId: deps.sourceServerId }],
        readTree: () => deps.projects.readTree(),
        assertCurrent: () => assertCaller(binding),
      };
      return {
        sources: [local],
        async prepareValidation() {
          return () => {
            assertCaller(binding);
            return [];
          };
        },
      };
    },
  };
}
