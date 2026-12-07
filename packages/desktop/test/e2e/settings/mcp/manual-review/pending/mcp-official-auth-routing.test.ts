import { join } from "node:path";
import { getE2EAppDataPaths } from "#e2e/helpers/desktop-app";
import { runOfficialMcpRoutingRuntime } from "#e2e/helpers/mcp-official-auth-routing-runtime";

describe("独立 CLI MCP 鉴权隔离（候选）", () => {
  it("OMCP-SETTINGS-02/03: 真实控制面进程切换、重建与反向授权隔离", async function () {
    this.timeout(180_000);
    const artifactDir =
      process.env.MYTHIC_HARNESS_E2E_ARTIFACT_DIR ??
      join(getE2EAppDataPaths().homeDir, "official-mcp-artifacts");
    await runOfficialMcpRoutingRuntime(artifactDir);
  });
});
