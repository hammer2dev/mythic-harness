# @mythic-harness/dynamic-workflow-runtime

沙箱 harness（dynamic workflow 执行引擎的 phase 1.4）。把一份 workflow 脚本在受控子进程里跑起来，
用 NDJSON 把子进程的 `__host.*` 调用桥接到 `@mythic-harness/dynamic-workflow` 的纯引擎核心。

规范：`@mythic-harness/dynamic-workflow/docs/execution-engine.md`（"The sandbox" 与 "The shape of a run:
three boundaries" 里点名本包）。

## 依赖边界

**仅**依赖 `@mythic-harness/dynamic-workflow`（workspace）与 node 内建。**绝不** import `@mythic-harness/core` /
`@mythic-harness/contracts` / `@mythic-harness/bootstrap` / `@mythic-harness/adapters`——本包是 phase 1 "整条 sandbox↔engine
管线 app-free 可跑"的证明。

## 用法

```ts
import { runWorkflowScript } from "@mythic-harness/dynamic-workflow-runtime";

const settlement = await runWorkflowScript({
  scriptText,                 // 或 lowered: <async 函数体>
  caps: { maxConcurrency: 16 },
  askSpecs,                   // site id ∈ 合成 schemas 记录即 typed
  validate,                   // @mythic-harness/dynamic-workflow 的 validate（适配到 ValidateFn）
  makeDriver: (sink) => driver, // driver 自带 journal + emit；sink 是引擎的向上回报面
  signal,                     // 可选：AbortSignal
  timeoutMs,                  // 可选：墙钟超时
});
// 返回引擎的 RunSettlement
```

## 架构

```
┌─ parent (harness) ──────────────┐  NDJSON  ┌─ child (vm.createContext) ──────┐
│ runWorkflowScript               │  stdio   │ 只含 ES intrinsics + __host       │
│  - lower(scriptText)            │◀────────▶│  createActor 同步返回 local 句柄  │
│  - WorkflowEngine(driver,...)   │          │  ask/worldRead → 请求父进程       │
│  - 桥接 __host.* ↔ engine       │          │  args 冻结全局（spawn 时过界一次）  │
│  - spawn/kill/timeout/abort     │          │  Date.now/Math.random 运行期禁令  │
└─────────────────────────────────┘          └──────────────────────────────────┘
```

## NDJSON 线协议

见 `src/protocol.ts`（唯一真源）。child→parent：`create-actor`（即发即忘）/ `request`（ask、
world-read）/ `event`（log）/ `complete`；parent→child：`response`。

## 构建顺序

测试与 typecheck 通过 `@mythic-harness/dynamic-workflow` 的**已构建 dist** 解析依赖，故 `pretest` /
`pretypecheck` 会先 `pnpm --filter @mythic-harness/dynamic-workflow build`。全新检出直接 `pnpm test` 即可，
不会踩到 stale-dist。

## 失败裁决与取舍

- run 的裁决归引擎所有。脚本失败由 `engine.fail(error)` 记录。子进程崩溃、超时或协议故障由引擎记录为可恢复的中断。取消原因随 abort 信号交给引擎。
- 引擎结算 → 父进程停止沙箱 → 确认子进程关闭 → `runWorkflowScript` 返回。调用方此时可以回收该次运行的工作目录。
