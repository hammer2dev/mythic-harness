# Message Flow（当前事实）

## 主链路

```text
ConversationComposer / SessionPane
  │ createSession | sendText | other V4 command
  ▼
agentConversationTransport
  ▼
Host: sendConversationCommandV4
  ▼
workspaceKey 对应的 mythic-harness-cli
  ├─ command inbox 裁决
  ├─ core 执行
  └─ ProductProjection 更新
       │ snapshot / delta
       ▼
SessionDataLayer
  ▼
ConversationProjectionStore
  ▼
ConversationTimeline / Composer / StatusPanel
```

UI 不调用旧 `sendPrompt()` 构造聊天状态，也不从 legacy task event 拼消息。`IMythicHarnessTaskService` 仍可服务列表、元数据或过渡兼容面，但不是 V4 conversation 正文事实源。

## 输入时序

```text
UI          Host             CLI inbox        Core/Projection
 | command   |                  |                    |
 |---------->| forward          |                    |
 |           |----------------->| validate/CAS       |
 |           |<-----------------| ACK                |
 |<----------|                  |                    |
 |           |                  |----execute-------->|
 |           |                  |<---events----------|
 |<========== snapshot/delta from conversation topic |
```

ACK 与 projection 是两条不同语义：ACK 回答“命令是否被接纳/拒绝”，projection 回答“产品状态现在是什么”。UI 最终必须以后者收敛。

## 多端交付

- Desktop 使用 `desktop-continuous`，经本地 Window Host 订阅 live topic。
- 独立 Web 使用 `web-remote-replayable`，通过 `/ws` 订阅 Web 服务端所管理的 CLI，按 seq 和 snapshot 恢复。

```text
独立 Web 浏览器
  -> WebSocket /ws
  -> Web 服务端的 Service RPC
  -> 工作区 CLI
```

## Desktop Renderer 重载

Main 通过 `AttachServicePort` 为已有 Window Host 绑定新的本地 `MessagePort`。请求使用独立的 `attachmentId` 和 `desktop-continuous`，旧端口关闭后回收对应的 RPC 资源，新 Renderer 重新订阅现有投影。

## 关键入口

| 层                  | 当前入口                                                                   |
| ------------------- | -------------------------------------------------------------------------- |
| UI pane             | `packages/ui/src/v4/SessionPane.tsx`                                       |
| UI transport        | `packages/ui/src/v4/agentConversationTransport.ts`                         |
| UI projection       | `packages/ui/src/v4/sessionDataLayer.ts`、`packages/ui/src/v4/conversationProjectionStore.ts` |
| Host service        | `packages/services/src/mythic-harness-agent/mythicHarnessAgentService.ts`                   |
| V4 schema           | `packages/shared/src/mythic-harness-protocol-v4/`                                   |
| CLI gateway/reducer | `apps/mythic-harness-cli/packages/bootstrap/src/mythic-harness-protocol-v4/`                 |
| Desktop host        | `packages/desktop/src/host/index.ts`                                       |
