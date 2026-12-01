# 配置目录目录表

项目服务维护目录和 roots。Catalog 读取该目录并按本地项目路径去重，未打开标签页的 root 也可配置。

`useConfigWorkspaceTargets` 返回 `{ targets, loaded }`。只在当前 services 的目录成功返回后，`loaded` 才为真。收到 `state:projects` 后重新读取。读取失败时保留该 services 上次成功的目录，首次读取失败时仍等待目录就绪。只有成功结果缺少选中的项目时，Scope 才回退。

配置目录与工作区共用本地 Host 服务。模块使用既有的 workspace hooks、标签页类型和日志接口。
