// PRO02 独立启动桌面，验证已手动排序的项目列表如何接收新项目。
import { clearAppData } from "#e2e/helpers/desktop-app";
import { verifyNewProjectOrderOnDesktop } from "#e2e/helpers/project-new-order";
import { restoreHandoffProbes } from "#e2e/helpers/remote-project-handoff-probe";

describe("桌面新建项目排序", () => {
  after(async () => {
    await restoreHandoffProbes();
    await clearAppData();
  });
  it("PRO02：新项目在桌面置顶，旧手动顺序在重载后仍保留", async function () {
    this.timeout(180_000);
    await verifyNewProjectOrderOnDesktop();
  });
});
