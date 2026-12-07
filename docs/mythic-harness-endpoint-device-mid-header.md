# Mythic-Harness Endpoint DeviceMid Header

## 背景

App 层访问 Mythic-Harness endpoint（默认 `https://zcode.z.ai`，或当前 `MYTHIC_HARNESS_BASE_URL` / `MYTHIC_HARNESS_PRODUCTION_BASE_URL` 派生 endpoint）时，通过 `X-Device-Mid` 将 client configs、billing 等请求与 telemetry/ARMS 的设备标识关联。

## 设计

- 设备标识复用既有 telemetry state 中的 `deviceMid`，即 `{appConfigDir}/telemetry-state.json` 的 `deviceMid` 字段。
- `buildMythicHarnessSourceHeadersFromContext()` 是跨 App/Agent 的纯来源 header 组装规则；
  app 服务层 `buildMythicHarnessSourceHeaders()` 继续负责读取已有 `deviceMid` 后调用该共享规则。
- 只读取已存在且可作为 HTTP header 输出的 `deviceMid`；读取失败或字段缺失时不在该函数里生成新设备 ID，避免改变设备 ID 生命周期。
- 通用规则里 `X-Device-Mid` 是“有值才带”，但 `/api/v1/zcode-plan/billing/balance` 服务端把它当必填（缺失返回 `400 code 3001 parameter error`）。因此任何会发起 Start Plan 权益查询的运行环境都必须在首次请求前确保 `deviceMid` 已落盘，不能依赖“可选头缺失也能成功”。
- Desktop main 在创建窗口前同步确保 `deviceMid` 存在。独立 Web 的普通 HTTP 服务由 `createServerHostServices()` 在创建服务前调用 `ensureTelemetryDeviceMid()`。独立 CLI 在 Anthropic 模型请求中调用 `ensureCliDeviceMid()`。
- `NodeApiClient` 仍只负责在命中当前 Mythic-Harness endpoint 时注入 `buildMythicHarnessSourceHeaders()` 返回的 headers，并保留调用方显式传入的同名 header。
- Mythic-Harness CLI 的 provider endpoint routing 配置 GET 通过独立 bootstrap source-header provider
  异步读取同一 telemetry state，再调用共享组装规则；该读取不会进入模型 transport 或普通 tool HTTP 出口。

## 覆盖范围

该规则覆盖 app services 中经 `NodeApiClient` 发送到 Mythic-Harness endpoint 的请求，例如 client configs、Start Plan billing 和 feedback。Mythic-Harness CLI 的 provider endpoint routing 配置 GET 使用同一组装规则。其他 HTTP 出口自行处理请求头。

## Desktop、独立 Web 与 CLI 的设备身份

Desktop 本地 Host 和独立 Web HTTP 服务分别从各自数据目录读取设备标识。使用同一数据目录启动的 CLI 读取同一份状态。

```text
Desktop Main ────────────────── ensureDesktopDeviceMidSync ──┐
独立 Web HTTP 服务 ─────────── ensureTelemetryDeviceMid ─────┼─> telemetry-state.json.deviceMid
mythic-harness-cli Anthropic 模型请求 ── ensureCliDeviceMid ───────────┘
```

- 普通 HTTP 入口 `packages/server/src/entry-http.ts` 等待 `createServerHostServices()` 装配完成后才开放 HTTP 和 RPC。
- Web 的异步初始化和 CLI 使用同一数据根目录时，通过 `telemetry-state.lock` 协调写入。Desktop main 使用自己的同步初始化路径。三者都复用已有 `deviceMid`。
- HTTP 服务的设备初始化失败时记录 warn 并继续启动。若读取不到已持久化的 `deviceMid`，请求省略 `X-Device-Mid`。
