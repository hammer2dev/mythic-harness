export { createAppControlNavigationBridge } from "#src/app-control-navigation/hostBridge.js";
export { appNavigationResultMessageSchema } from "#src/app-control-navigation/contract.js";

function assertVirtualProjects(virtualProjects: boolean | undefined): void {
  // 旧 Server 也可能注册兼容项目服务；必须核对握手能力，不能借兼容投影扩大只读发现范围。
  if (virtualProjects !== true) {
    throw Object.assign(new Error("App control discovery requires virtual-project support"), {
      code: "source_unsupported",
    });
  }
}
