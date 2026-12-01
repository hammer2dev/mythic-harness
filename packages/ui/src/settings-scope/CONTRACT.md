# settings-scope

设置页 Scope 菜单只覆盖本机「用户」与本机项目。插件、MCP、技能、命令、子智能体、钩子页共用；记忆开关复用其中的「用户」项，文件查看仍使用独立的本机项目菜单。远程设备设置已下线。

- `domain/scope.ts`：纯函数。`buildSettingsScopeGroups`（本机「用户」+ 配置目录中的本机项目）、`resolveSettingsScope`（ready / missing；缺失回退 `"user"`）。
- `app/useSettingsScope.ts` 管理 Scope。普通入口默认选中本机「用户」。手动选择项目或通过「去审核」等显式入口传入 `initialScopeKey` 时才选中项目。项目来自配置目录；等待目录时保留选择。本机「用户」锚点依次取当前 workspace、目录表首个本机项目、本机 home；都未就绪时显示加载状态。
- `app/useSettingsScopeForm.ts`：子智能体、钩子页共用的表单打开状态。`useSettingsScopeForm<T>()` 返回 `{ form, openForm, closeForm }`。
- `ui/`：表单内菜单的 Scope 上下文 `SettingsScopeDeviceProvider`；目标缺失提示 `SettingsScopeBlockedNotice`。

不变量：

- Scope key：`"user"` = 本机「用户」，其余为项目 key（`getWorkspaceKey(workspacePath)`）。
- 显式项目目标尚未解析或等待回退时显示加载状态，不临时展示用户配置的可写列表。
- 选中的目标是一组绑定 {authority、路径、服务}。页面把整组交给单例 store（MCP、命令）；store 的读取、在途请求键、迟到判定、写入只用这一组，不从当前 tab 推断，也不读全局服务。
- 成功读取的目录确认选中项目已移除后，回退到「用户」。加载中或读取失败时保留原选择。
- 表单只保存“是否打开/正在编辑哪一项”，不再按范围或设备清空；切换「用户」/ 项目时同一份编辑意图继续有效。
