# Share 落地页静态部署

## 目标

运行 `pnpm build:web-share` 生成 `packages/web-share/dist`。构建使用
`MYTHIC_HARNESS_ENV=test|production` 选择匿名预览 API 地址。页面入口为 `/cn/share`（中文）
和 `/share`（英文），静态服务要为两组分享路径及其子路径返回相同的 SPA 入口，
并提供 `/cn/share/assets/` 下的构建资源。

## 历史 Jenkins 部署

以下是早期部署记录。当前仓库没有 `Jenkinsfile.web-share`、`Dockerfile.web-share`
或 `scripts/test-web-share-build.sh`，生产发布配置由部署方维护。

```text
Jenkins checkout mythic-harness
  -> pnpm / Dockerfile.web-share
  -> Vite build:web-share (base=/cn/share/)
  -> nginx static image
  -> Docker registry push
  -> kubectl set image share Deployment
  -> rollout status
```

Jenkins 不把 API token 或 Docker 密码放入 Docker ARG、镜像标签、构建上下文或日志。
Share 构建只安装 `@mythic-harness/web-share` 的轻量依赖，并使用仓库锁文件保证渲染依赖可复现；
过滤安装不会把完整 Web/Remote 的 CUA 依赖带入闭包，也不需要 CUA Git token。运行时镜像只有
nginx 和静态产物，material-icons 从 `packages/web/public` 一并复制。

## Jenkins 配置

`Jenkinsfile.web-share` 按现有 remote Job 使用 Kubernetes Pod 模板 `default`，要求
该模板包含 `buildkit` 和 `kubectl` 容器。Pipeline 默认配置面向 staging：

- registry：`openwebui-hk-registry-vpc.cn-hongkong.cr.aliyuncs.com/glm-chat`
- 镜像：`staging-mythic-harness-conversation-share`
- Deployment 与容器：`staging-mythic-harness-conversation-share`
- namespace/context：`mythic-harness` / `openwebui`
- `MYTHIC_HARNESS_ENV=test`，构建 endpoint 为 `https://zcode.z.ai`

可通过 Pipeline 参数切换 `production`，并覆盖镜像名、Deployment 名和容器名。Git 仓库
credential 沿用 remote Pipeline 的值；Share 不需要 CUA credential。share 专属的镜像和
Deployment 命名需要由基础设施维护方确认。

Jenkins 需要启用 Pipeline script from SCM，并将脚本路径设为 `Jenkinsfile.web-share`。
Pipeline 会浅克隆 `BRANCH_TO_BUILD`，以 `<clean-branch>-<commit sha 前 8 位>` 生成不可变 tag，
使用 BuildKit 构建并推送 `Dockerfile.web-share`，然后执行：

```text
kubectl set image deployment/<DEPLOYMENT_NAME>
  <CONTAINER_NAME>=<REGISTRY>/<IMAGE_NAME>:<tag> -n mythic-harness --context openwebui
kubectl rollout status deployment/<DEPLOYMENT_NAME> -n mythic-harness --context openwebui --timeout=4m
```

## 验收路径

静态站点部署后检查以下行为：

- 中英文公开分享路径由同一个 SPA 处理，按路径选择语言；
- 旧管理与回调地址显示账号功能停用提示；
- 两个入口都能访问 SPA 和资源，构建产物默认使用 `/cn/share/assets/` 前缀；
- 匿名预览通过 Preview API 加载，失效链接显示对应提示。

本地可运行 `pnpm dev:web-share:mock` 检查中英文路由和预览状态。
