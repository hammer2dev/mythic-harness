# Bootstrap

`pnpm bootstrap` 安装工作区依赖，准备本地 Desktop 运行时资源，再执行 `build:bootstrap`。

Agent CLI 源码在当前仓库的 `apps/mythic-harness-cli`，Bootstrap 使用当前检出的源码。

## Agent 共享迁移模块的构建边界

CLI、Desktop agent 与 SEA 复用 `apps/mythic-harness-cli/packages/cli/scripts/build.mjs`
的 alias 配置。`@mythic-harness/shared/sqlite-migrations` 必须精确解析到
`packages/shared/src/node/sqliteMigrations.ts`，并打入 Agent bundle；否则通用
`@mythic-harness/shared` alias 会把子路径拼到 `src/index.ts` 后面，导致 bootstrap 打包失败。
构建回归测试使用真实 session migration 入口与 esbuild，验证共享实现被内联且没有
遗留该子路径的外部依赖。本修复只调整构建解析，不改变迁移 SQL、checksum、账本或执行顺序。

