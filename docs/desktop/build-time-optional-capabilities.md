# 桌面构建期可选能力

## 目标

遥测能力由构建期配置决定。Mythic-Harness 开发期间暂停桌面更新，默认更新服务目前分发 ZCode 安装包。

| 能力 | 配置项 | 关闭时的行为 |
| --- | --- | --- |
| ARMS RUM 上报 | `MYTHIC_HARNESS_ARMS_RUM_ENDPOINT` | 主进程与渲染进程的 ARMS SDK 以 `enable: false` 初始化，不产生上报 |
| 事件上报（数仓） | `MYTHIC_HARNESS_TELEMETRY_REPORT_ENDPOINT` | 遥测事件在发送前直接返回 |
| 自动更新 | `scripts/build-time-config.mjs` 中的 `DESKTOP_AUTO_UPDATE_PAUSED` | 应用跳过自动及强制更新检查，菜单和设置隐藏更新选项 |

开发态、正式包和 Preview 包的暂停覆盖 `MYTHIC_HARNESS_AUTO_UPDATE` 及私有默认配置。开发态开关 `MYTHIC_HARNESS_AUTO_UPDATE_DEV` 同样受构建期暂停约束。暂停期间应用也跳过恢复缓存包的安装入口。独立的本地 updater smoke 继续验证更新协议。

## 配置来源与优先级

1. 构建进程的环境变量。显式设置为空字符串表示关闭。
2. `config/private/build-defaults.json`。只存在于内部仓库，开源导出不包含。
3. 以上都没有时关闭。

## 所有者与数据流

```
环境变量 / config/private/build-defaults.json
        │ scripts/build-time-config.mjs（唯一解析入口）
        ▼
desktop tsup（main、host、preload）与 desktop vite（renderer）的 define
        │ __MYTHIC_HARNESS_ARMS_RUM_ENDPOINT__ / __MYTHIC_HARNESS_TELEMETRY_REPORT_ENDPOINT__ / __MYTHIC_HARNESS_AUTO_UPDATE_ENABLED__
        ▼
@mythic-harness/shared env 常量 ── 运行时代码只读这些常量
```

- 未注入 define 的环境（测试、其他 bundle）得到关闭值；vitest 为测试注入固定的事件上报端点，以便验证上报链路。
- 共享的 `MYTHIC_HARNESS_AUTO_UPDATE_ENABLED` 同时约束主进程和界面，仅正式身份可以启用。启动强更检查还要求 Electron 处于打包态。
- Agent 的 OTLP 遥测沿用既有机制，由打包环境的 `MYTHIC_HARNESS_PACKAGED_AGENT_OTEL_*` 注入，不在本文件范围内。

## 验收

1. 私有默认配置可启用 ARMS 和事件上报，自动更新保持关闭。
2. 没有私有默认配置、也没有环境变量时，三项均关闭。
3. 遥测环境变量优先于私有默认配置，显式空字符串可以关闭对应能力。
4. 类型检查、Lint 与相关单测通过。
