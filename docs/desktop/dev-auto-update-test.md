# 桌面端开发态自动更新验证

## 当前状态

Mythic-Harness 开发期间暂停桌面更新。完整应用的开发态、正式包和 Preview 包都跳过更新检查。`MYTHIC_HARNESS_AUTO_UPDATE_DEV=1` 只在构建期更新能力启用时生效。暂停期间可继续运行下文的独立更新源回归。 [桌面构建期可选能力](build-time-optional-capabilities.md)

更新能力启用后的联调通过服务端 manifest 接口进行。

```text
GET /api/v1/releases/electron/manifest
```

## 更新能力启用后的启动方式

```bash
MYTHIC_HARNESS_AUTO_UPDATE=1 \
MYTHIC_HARNESS_UPDATE_FEED_URL="http://intranet.example.invalid:3011/api/v1/releases/electron/manifest" \
MYTHIC_HARNESS_AUTO_UPDATE_DEV=1 \
MYTHIC_HARNESS_AUTO_UPDATE_DEV_VERSION=3.3.1 \
pnpm dev:desktop:prod
```

- `pnpm dev:desktop:prod` 使用正式产品身份。`MYTHIC_HARNESS_UPDATE_FEED_URL` 指向联调用的完整 manifest 接口 URL。
- `MYTHIC_HARNESS_AUTO_UPDATE_DEV=1` 允许已开启更新能力的应用在开发态检查更新。
- `MYTHIC_HARNESS_AUTO_UPDATE_DEV_VERSION` 用于模拟当前客户端版本，例如当前版本按 `3.3.1` 比较，测试环境 stable 返回 `3.3.2`、preview 返回 `3.3.3` 时即可验证通道切换。

## 行为边界

- 正式包在构建期更新能力启用时，按打包配置和服务端 manifest provider 检查更新。
- 自定义更新源只接受未打包开发态配置；`--` 后的开关一律忽略。更新源安全回归运行 `node packages/desktop/scripts/auto-update-source-security-smoke.mjs`，使用独立 Electron profile 与本机 HTTP 服务，只检查清单，不下载安装包。
- 该安全夹具显式启用更新器的 `forceDevUpdateConfig`，使普通 Linux Electron 在没有 `APPIMAGE` 时也能请求清单；仍保留每个场景的 `app.isPackaged` 值，不改变产品对打包态的判断。增加 `--appimage` 可在当前 Electron 宿主中强制选择真实 `AppImageUpdater`，覆盖其激活与请求路径；这不等于真实 Linux 安装或 AppImage 文件替换验收。
- `pnpm --filter @mythic-harness/desktop test:auto-update-source-security-smoke` 依次执行默认更新器和 AppImageUpdater 的场景。原 GitLab 的 `test:auto-update-source-security` 在 macOS runner 上按 MR 和 schedule 触发。当前工作区可直接运行上述命令，验证使用隔离夹具和本机更新源。
- 开发态会设置 `electron-updater` 的 `forceDevUpdateConfig`，并读取 `packages/desktop/dev-app-update.yml` 作为本地缓存初始化占位；真实下载 URL 仍来自测试环境 manifest 响应。
- 开发态点击“重启以更新”只重启当前 dev app，用于验证 UI 状态闭环，不尝试让未打包应用接管真实安装器。
