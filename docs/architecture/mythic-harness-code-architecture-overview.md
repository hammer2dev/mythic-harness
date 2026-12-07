# Mythic-Harness 代码架构总览（当前事实）

> 本文是进程与分层架构的当前入口。历史方案和迁移计划不能覆盖本文口径。

## 一句话模型

Desktop 可以运行多个工作区窗口，每个窗口有一个本地 Window Host。Host 按 `workspaceKey` 管理 CLI 进程，Renderer 通过服务接口访问能力，CLI 维护权威 conversation 状态。

```text
Electron App
├─ Main Process（平台调度与本地端口绑定）
└─ Workspace Window（每个窗口独立一组）
   ├─ Renderer
   └─ Window Host（唯一 PID）
      ├─ LocalSource
      │  ├─ workspaceKey A ── stdio ── mythic-harness-cli A
      │  └─ workspaceKey B ── stdio ── mythic-harness-cli B
      ├─ ControllerProjection（workspace/task 列表事实）
      └─ AttachmentRegistry
         └─ desktop-continuous 本地 MessagePort
```

独立 Web 的浏览器通过同源 `/ws` 连接 Web 服务端。服务端装配自己的服务并启动对应工作区的 CLI，浏览器连接使用 `web-remote-replayable`。

## 进程职责

### Main Process

Main 负责窗口生命周期、原生对话框、外链、OAuth 回调、Window Host 监督、本地 MessagePort 绑定、广播转发和日志接收。对话状态由 CLI 投影提供。

### Renderer

负责 React UI、路由、布局以及草稿/滚动/焦点等本地状态；通过 hooks/service proxy 和 V4 transport 发意图；订阅 snapshot/delta 渲染 projection。Renderer 不直接调用 Repo/Node/CLI，也不维护第二份权威 conversation。

### Host Process

Host 通过 `createLocalServices` 初始化窗口本地服务，维护本地 Controller 投影和端口 attachment，并按 `workspaceKey` 选择或启动 CLI。Controller 处理工作区和任务列表，CLI 提供 conversation rows、stream、permission 和 runtime snapshot。

一个窗口注册一个 realtime `hostId`。Renderer reload 时，Main 通过 `AttachServicePort` 为已有 Host 绑定新的本地端口，Renderer 重新订阅以恢复投影。

窗口关闭、应用退出或安装更新时，对应的 Host 负责释放本地端口和服务。

### mythic-harness-cli

每个 workspaceKey 最多一个聊天 CLI 进程。CLI 承载 session/core runtime、V4 command inbox、幂等/CAS 裁决、ProductProjection reducer、conversation topic、queue、goal、interaction、tool 与模型运行态。

## Workspace Identity

```text
workspaceKey = workspacePath
```

- `workspaceKey` 用于 CLI 映射、会话绑定和工作区隔离。
- 会话的执行目录和文件操作遵循其工作区及 worktree 绑定。

## Monorepo 分层

| 模块                | 职责                                                     |
| ------------------- | -------------------------------------------------------- |
| `packages/shared`   | 跨进程类型、V4 schema、workspace identity 与平台契约     |
| `packages/rpc`      | Channel RPC、MessagePort/WebSocket transport、日志中间件 |
| `packages/services` | Host 业务服务接口和 Node 实现                            |
| `packages/client`   | service proxy 与客户端 transport 装配                    |
| `packages/ui`       | 平台无关 React UI、hooks、V4 projection store            |
| `packages/desktop`  | Electron main/preload/renderer/host 壳                   |
| `apps/mythic-harness-cli`    | Agent core、command、projection 与 app-server            |

```text
UI -> hooks/types -> service/protocol contracts
Host services -> adapters/interfaces -> runtime implementations
Desktop/Web shells -> dependency injection -> shared UI
```

禁止 UI 直接调用 Repo、Service 引用 Runtime 具体实现、跨域导入非 Types 模块或形成循环依赖。

## Conversation 数据流

```text
UI command
  -> Host transport
  -> workspace CLI command inbox
  -> core events
  -> ProductProjection
  -> snapshot/delta
  -> SessionDataLayer
  -> ConversationProjectionStore
  -> UI rows/status/composer
```

Desktop 与独立 Web 使用同一套 CLI 投影规则。Desktop 使用 `desktop-continuous`，独立 Web 使用 `web-remote-replayable` 并按对应的订阅与 snapshot 规则恢复。

## 平台抽象与 UI 规则

- UI 通过 `IPlatformService` 访问目录选择、外链等平台能力。
- 组件通过 `useServices()`、`usePlatform()` 等 hooks 获取依赖，不直接使用 `window.mythicHarness` 或 service 单例。
- Desktop 和独立 Web 通过装配和依赖注入各自的平台服务。

## 当前事实入口

- [通信协议分层](./communication-protocol-layers.md)
- [Mythic-Harness Protocol](../mythic-harness-protocol.md)
- [Message Flow](./message-flow.md)
- [进程、工作区与实时链路边界](../agents/runtime-boundaries.md)
- [Chat Message Queue](../ui/chat-message-queue.md)
