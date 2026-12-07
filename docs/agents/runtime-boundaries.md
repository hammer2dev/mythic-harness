# 进程、工作区与实时链路边界

修改 main、host、services 的进程职责、工作区隔离、session/task、输入队列、stream 或 snapshot 前阅读。具体实现以当前源码与模块契约为依据。

## 进程归属

- App 通过子进程 stdio 与 Agent 通信，协议为 `@mythic-harness/protocol`。
- Main 负责窗口、原生对话框、子进程启动、广播和日志中转。业务 owner 持有 session/task、stream、queue 和 snapshot 状态。
- 每个 BrowserWindow 有且只有一个 window-scoped Local Host，通过 MessagePort 直连 renderer。同一窗口的多个本地 workspace tab 共用该 Host，服务按 workspaceKey 隔离；不要把 workspace service scope 变成独立 Host 进程。
- Local Host 通过 `createLocalServices({ parentPort })` 承载 file/system/terminal/setting/credential/broadcast。ProcessManager 统一选择 Agent。本地无项目工作区共用 chat CLI，项目按本地目录隔离。活跃归属固定到进程退出。[共享 CLI](../shared-task-cli.md)
- 手机 `/remote` 和原桌面远程工作区入口已下线。独立 Web 使用同源 Server 连接。

## 并发启动与释放

同一 `workspaceKey` 的模型执行启动由 Service 中同一个在途 Promise 承担，覆盖 Provider
readiness 读取、只读 runtime 复用/启动和模型执行能力提升。并发的 warmup、草稿预热与首次
发送共享该结果；不能把另一个调用成功后移除等待记录误判成 workspace 已释放。
真实 `disposeWorkspace` 仍取消旧等待 identity，旧 continuation 不得复活 runtime；重新打开
同一路径使用新 identity。Provider 未就绪时不启动，后续 ready 事件仍可重试。
ready 事件若与旧 readiness 读取交错，先等待旧尝试收口，再确认 waiting identity 并读取新状态，
不能让新事件复用旧的未就绪结果后消失。

```text
warmup / createSession / sendText → workspace startup Promise → ready → 各自命令
                                            │
                            disposeWorkspace → cancelled → 旧调用失败
```

该状态控制 runtime 启动。CLI CommandInbox 保持已提交输入的执行边界。

共享 CLI 的进程启动在物理进程层合并；配置快照、能力初始化与消息归属仍按逻辑工作区准备，
只读订阅与发送共用准备屏障。释放预热草稿仅关闭对应 deferred session，不回收共享进程。
显式进程重建或进程退出对全部绑定工作区发布失效，进程树清理完成后才允许下一次分配。

## 工作区目录

- 本地工作区按 `workspacePath` 绑定窗口标签、会话目录、缓存和配置。跨进程请求沿用同一工作区归属。
- 会话恢复保留目录归属与执行 cwd。会话目录用于恢复项目配置与父子关系，真实 cwd 用于文件、命令和 Git 工具。

## 输入与实时消息

```text
桌面 desktop-continuous → 实时链路
独立 Web web-remote-replayable → snapshot + gap 恢复
已提交输入 → CLI/runtime CommandInbox 串行 admission → FIFO 执行
Renderer：未提交草稿 + pending optimistic overlay
```

- 修改 `getTaskSnapshot`、dynamic task event、stream mirror、runtime snapshot、queued prompt、task command、permission/elicitation、stop generation 或重连恢复时，显式传递/核对 `clientMode`、`deliveryKind`。
- 已提交的 busy/running 输入统一由 CLI/runtime `CommandInbox` 接收。FIFO 以 CLI 串行 admission 顺序为准。Host 的 owner/lease 负责路由。
- 变更运行中任务的 owner、阻塞请求响应或旧运行清理时，覆盖仍在使用的桌面、Bot 和独立 Web 路径。

原配对、relay 和远程工作区 attachment 的设计保留在远控历史文档。 [远控架构历史](../web-remote-control/web-remote-control-architecture.md)

## 运行时证据

- RPC 通道使用 [LoggingChannelServer / LoggingChannelClient](../../packages/rpc/src/logging-middleware.ts) 记录频道、命令和耗时；优先利用已有日志定位调用链。
- Agent session 轨迹在 `~/.mythic-harness/cli/rollout` 或 `~/.mythic-harness/cli/debug`，CLI 日志在 `~/.mythic-harness/cli/log`。
- 界面复现优先使用 agent-browser；失败时可直接 CDP 调试，开发默认端口为 9229，连接前核实实际监听端口。
- 验证覆盖实际受影响的桌面或独立 Web 入口，记录 owner、事件顺序、工作区和投递方式。
