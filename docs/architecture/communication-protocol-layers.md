# Mythic-Harness 通信协议分层（当前事实）

> 本文给出理解当前进程通信的最简模型。它是项目架构的三层心智模型，不是要求每条链路都严格经过同一套协议栈。

## 先记住三层

```text
第 3 层：内容 —— 要做什么
第 2 层：信封 —— 如何描述、编号和匹配消息
第 1 层：通道 —— 消息通过什么管道传输
```

可以类比成寄快递：

```text
快递里的物品 = 业务内容
快递单和包装 = 消息协议
卡车、公路、飞机 = 传输通道
```

发送时从第 3 层向下打包，接收时从第 1 层向上拆包。

## 第 1 层：通道（Transport）

通道只负责搬运字节或结构化消息，不理解聊天、文件、Git 等业务。

当前项目的通道包括：

- `MessagePort`：Renderer 与 Window Host 之间的本地端口。
- `stdio`：Desktop Window Host、独立 Web 服务端各自与其 `mythic-harness-cli` 子进程之间的标准输入输出。
- `WebSocket`：独立 Web 浏览器连接服务端的 `/ws`。
- Electron IPC：Renderer 与 Main 之间的平台调用。
- UtilityProcess `postMessage`：Main 与 Window Host 之间的进程控制消息。

这一层回答：**“消息走哪根管道？”**

## 第 2 层：信封（Message / Call Protocol）

这一层负责把内容包装成可处理的消息，解决：

- 这是请求、响应还是事件？
- 请求编号是多少？
- 调用哪个服务、哪个方法？
- 响应应该匹配哪个请求？
- 数据如何序列化？

当前有三种主要形式：

### `@mythic-harness/rpc`

通用的 Service 调用协议，支持 `call`、`response`、`listen` 和事件通知。它主要用于：

- Desktop Renderer ↔ Window Host；
- 独立 Web 浏览器 ↔ Web 服务端。

### Mythic-Harness Protocol JSON envelope

Host 与 `mythic-harness-cli` 使用的 JSON 请求/响应/通知外壳，典型结构如下（为便于阅读省略了部分身份字段）：

```json
{
  "id": 42,
  "method": "v4/command",
  "params": {
    "commandId": "cmd-123",
    "clientId": "desktop-client",
    "sessionId": "session-1",
    "type": "sendText",
    "payload": { "text": "你好" }
  }
}
```

这些 JSON 对象通常以 NDJSON（一行一个 JSON）通过 stdio 传输。

### Typed IPC / `postMessage`

Main 的控制消息不经过通用 `@mythic-harness/rpc`，而是直接发送带有 `type` 的结构化对象，例如：

```ts
{
  type: "attach-service-port",
  requestId: "...",
  attachmentId: "...",
  clientMode: "desktop-continuous",
  scope: { kind: "local" },
}
```

这里的 `type` 本身就是消息路由信息。

## 第 3 层：内容（Business Meaning）

这一层定义消息真正要表达的业务含义。

### V4 对话协议

V4 负责 Agent 会话和对话事实，例如：

- 命令：`createSession`、`sendText`、`stop`、`compact`、`switchModelConfig`；
- 命令 ACK：接受、拒绝、过期、重复等；
- conversation topic：snapshot、delta、`seq`、`revision`；
- 订阅、断线恢复、resync；
- Desktop 的 `desktop-continuous` 与独立 Web 的 `web-remote-replayable` 交付语义。

workspace 对应的 `mythic-harness-cli` 负责裁决 V4 命令和维护权威投影。

### Service API

Desktop Window Host 和独立 Web 服务端对客户端暴露 Service API，例如：

- `fileService.readFile`；
- `terminalService.create`；
- `gitService.status`；
- `mythicHarnessAgentService.sendConversationCommandV4`；
- `mythicHarnessAgentService.subscribeConversationV4`。

Service API 可以承载 V4，也可以承载文件、终端、Git 等非 V4 能力。

### Host 控制消息

Main 与 Host 之间传递的是进程和连接控制，例如：

- 初始化本地 Host；
- Renderer reload 后用 `AttachServicePort` 将新的本地 `MessagePort` 绑定到已有 Host。

这些不是 V4 对话命令。

## 各链路对应关系

| 链路 | 第 3 层：内容 | 第 2 层：信封 | 第 1 层：通道 |
| --- | --- | --- | --- |
| Renderer → Host | Service API、V4 命令/查询/订阅 | `@mythic-harness/rpc` | `MessagePort` |
| Renderer → Main | 平台操作 | Electron IPC channel | Electron IPC |
| Main → Host | Host 控制消息 | typed `{ type, ... }` | `postMessage` |
| Window Host → CLI | V4、少量 legacy 操作 | Mythic-Harness Protocol JSON | stdio NDJSON |
| 独立 Web 浏览器 → Web 服务端 | Service API、V4 命令/查询/订阅 | `@mythic-harness/rpc` | WebSocket `/ws` |
| Web 服务端 → CLI | V4、少量 legacy 操作 | Mythic-Harness Protocol JSON | stdio NDJSON |

## 一条 Desktop `sendText` 的完整路径

```text
第 3 层：V4 sendText 命令
        │
        ▼
Renderer
  第 2 层：@mythic-harness/rpc 调用 sendConversationCommandV4(...)
  第 1 层：MessagePort
        │
        ▼
Window Host
  第 2 层：Mythic-Harness Protocol JSON，method = "v4/command"
  第 1 层：子进程 stdio
        │
        ▼
mythic-harness-cli
  CommandInbox 裁决并执行 sendText
```

同一条 V4 命令可以被多次“调用”承载，但“命令”和“调用”不是同一个概念：

```text
V4 命令 = 具体业务意图，例如 sendText
V4 调用 = 调用 Service API，把这条命令送到下一跳
```

独立 Web 通过 `/ws` 把 Service RPC 送到 Web 服务端，再由服务端通过 stdio 把 V4 命令或查询送给对应的 CLI。

## 相关实现入口

- [代码架构总览](./mythic-harness-code-architecture-overview.md)
- [Message Flow](./message-flow.md)
- [`@mythic-harness/rpc` 分层实现](../../packages/rpc/src/index.ts)
- [V4 command schema](../../packages/shared/src/mythic-harness-protocol-v4/command.ts)
- [V4 transport schema](../../packages/shared/src/mythic-harness-protocol-v4/transport.ts)
- [Desktop 本地 Host 端口重绑](../../packages/desktop/src/main/desktopWindowLifecycle.ts)
- [独立 Web WebSocket 服务端](../../packages/server/src/http.ts)
- [Agent Mythic-Harness Protocol client](../../packages/services/src/mythic-harness-agent/mythicHarnessProtocolClient.ts)
