# 桌面帮助菜单

- 开发期间暂时隐藏「更新日志」。

## Workspace / Settings 问号菜单

- Workspace header、新建任务 header 和 Settings 页面共享同一个问号菜单组件。
- 桌面问号菜单提供导出日志、复制设备 MID、资源管理器、预装工具和关于。Web 隐藏该入口。
- 新版开发期间暂停桌面自动更新。原生菜单和桌面问号菜单暂时隐藏「检查更新」。
- 桌面问号菜单通过 `IPlatformService.exportLogs()` 导出日志并显示统一状态提示。
- Settings 页面把问号入口放在右侧内容面板顶部，并复用 new task 的窗口按钮避让偏移，避免和 Windows / Linux 自绘窗口控制按钮发生点击区域冲突。
