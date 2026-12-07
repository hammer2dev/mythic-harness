# 可配置数据存储目录

## 概述

应用数据默认存储在 `~/.mythic-harness/v2/`（`~` 即 `os.homedir()`）。用户可在「设置 → 通用 → 数据存储路径」中更改 `~` 对应的根目录，`.mythic-harness/v2` 后缀不可更改。

## 目录结构

```
<dataBaseDir>/.mythic-harness/v2/          ← 可配置的数据目录
  ├── logs/
  ├── perf/
  ├── sessions/
  ├── tasks-index.sqlite
  ├── telemetry-state.json
  └── ...

<dataBaseDir>/.mythic-harness/workspace/         ← 非项目对话的工作目录集合
  ├── default/                                 ← 启动预热目录
  └── draft-<id>/ 或 <时间>-<UUID>/              ← 创建对话时分配

~/.mythic-harness/v2/setting.json          ← Bootstrap 指针（保存在应用的 home 下）
```

## Bootstrap 机制

`setting.json` 保存在应用 home 的 `.mythic-harness/v2/setting.json`，不跟随自定义目录迁移。桌面和设置服务按 `MYTHIC_HARNESS_DESKTOP_HOME_DIR`、`HOME`、`USERPROFILE`、`os.homedir()` 的顺序取得应用 home。

1. 主进程启动 → 从同一份 `setting.json` 读取 `dataBaseDir`
2. 如果有值 → 调用 `setDataBaseDir(dir)` 切换 App 数据路径
3. 启动 host process 时通过环境变量 `MYTHIC_HARNESS_DATA_BASE_DIR` 传递给子进程

路径解析优先级（`getDataBaseDir()`）：

1. `setDataBaseDir()` 设置的值（主进程 bootstrap）
2. `process.env.MYTHIC_HARNESS_DATA_BASE_DIR`（host process 通过环境变量接收）
3. 进程的 `HOME`，再回退到 `os.homedir()`

## 复制行为

当用户更改数据目录时，会将旧目录的数据复制到新目录：

| 规则                                | 说明                                                                                                                                                            |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **setting.json 及其瞬时文件不复制** | `setting.json` 是 bootstrap 指针，`setting.json.lock` 与 `setting.json.*.tmp` 是原子写入中间态，均留在应用 home 下                                               |
| **已有 App 数据的目标拒绝**         | 源与目标不同且目标已有 `.mythic-harness/v2` 数据或 `.mythic-harness/workspace` 内容时，复制前拒绝，保持现有数据和启动指针                                       |
| **引导设置与独立 CLI 资源允许**     | `v2` 下只有 `setting.json` 系列，或目标存在独立 `.mythic-harness/cli`，仍可选作目标                                                                             |
| **失败回滚本次复制**                | 复制、系统密钥登记或引导路径保存失败时，移除本次新写入的 App 文件，保留目标已有设置或 CLI 数据。用户可再次选择同一目录                                                         |
| **conversation workspace 暂未迁移** | 当前 `copyDataDirectory()` 只复制 `.mythic-harness/v2`；`.mythic-harness/workspace` 的非覆盖复制属于目标语义，待 CDD02/后续实现后再纳入数据目录迁移             |

冷启动后，预装工具在新数据根的 `.mythic-harness/preinstalled-tools` 查找。旧根里下载的预装工具仍留在原处。

CLI 项目记忆默认在用户 home 的 `.mythic-harness/cli/memories/projects`。Memory 设置页按 CLI 的用户级配置定位，支持默认目录、绝对路径和 `~/` 路径。相对路径由 CLI 按各 Agent 的工作目录解析，桌面设置页的全局目录可能无法汇总这些记忆。

### 场景示例

**正向迁移**（`/Users/a` → `/Users/a/test`）：

- `/Users/a/.mythic-harness/v2/` 中的 App 文件复制到 `/Users/a/test/.mythic-harness/v2/`。跳过引导设置、其瞬时文件和符号链接
- 目标目录如果不存在会自动创建

**选回原目录**（`/Users/a/test` → `/Users/a`）：

- 原目录仍有 App 数据时拒绝保存，继续使用当前目录。迁移不会合并两处的数据库、凭据和工作目录。
- 原目录只保存引导设置或 CLI 资源时，可作为迁移目标。
- 选择器保存对话框返回的绝对路径。选择系统 home 时也使用同一个路径复制和保存，冷启动读取该路径。

## Windows 安装目录保护

Windows 上禁止把数据根目录设置到 Mythic-Harness 的安装目录或其子目录。原因是安装目录会被安装器和自动更新流程管理，若把 `<dataBaseDir>/.mythic-harness/v2/` 放进去，后续更新可能覆盖或清理用户数据。

拦截规则：

| 来源                       | 示例                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------ |
| 当前桌面应用安装目录       | `process.resourcesPath` 的上级目录，例如 `C:\Users\{UserName}\AppData\Local\Programs\Mythic-Harness`   |
| Program Files 安装目录     | `%ProgramFiles%\Mythic-Harness`、`%ProgramFiles(x86)%\Mythic-Harness`、`%ProgramW6432%\Mythic-Harness` |
| 用户 LocalAppData 安装目录 | `%LOCALAPPDATA%\Programs\Mythic-Harness`                                                               |

`packages/desktop/src/main/desktopRuntimeEnv.ts` 会在 Windows 打包态把当前安装目录通过 `MYTHIC_HARNESS_WINDOWS_APP_INSTALL_DIR` 传给 host process。`packages/services/src/paths.ts` 在服务层按 Windows 路径规则做大小写不敏感的“等于或位于其下”判断，`packages/services/src/setting/settingService.ts` 在复制数据前执行该校验。UI 只展示错误提示，不作为唯一安全边界。

### 安装器阻断保护

NSIS assisted installer 在用户选好安装目录后检查最终位置。目录缺少 `.mythic-harness-install-manifest` 时，安装器会扫描该目录及子目录中的 `.mythic-harness` 数据，以免旧卸载器清理已有数据。

1. 按 electron-builder assisted installer 的目录补齐规则计算最终安装目录
2. 若用户选择的是父目录，electron-builder 会安装到 `$INSTDIR\Mythic-Harness`，因此检查 `$INSTDIR\Mythic-Harness` 及其子目录
3. 命中后展示阻断页，提示安装目录或其子目录包含 `.mythic-harness` 数据，继续安装或更新会让安装器清理历史会话和配置
4. 阻断页禁用“下一步”，并把“上一步”按钮加宽、文案改为“重选目录”
5. 用户点击“重选目录”后回到目录选择页，必须选择其他安装目录才能继续安装
6. 用户仍可取消安装器退出；不提供“忽略并继续”入口
7. 静默安装在最终目录确定后、旧卸载器开始清理前执行同一检查。缺少安装清单且命中 `.mythic-harness` 时记录原因并以退出码 `1` 停止

该阻断保护只面向安装包流程，不替代设置页的数据迁移校验。

## UI 交互流程

1. 只读路径框默认显示当前生效路径（已配置的路径或 homedir）
2. 点击「选择文件夹」，通过系统目录弹窗选择新的根目录
3. 确认无误后点击「保存」。复制目标与保存的路径都是选中的绝对目录
4. 按钮显示加载动画，选择按钮禁用，提示"正在复制数据，请勿关闭应用…"
5. 复制完成 → 提示"数据已保存，重启应用后生效。"
6. 复制失败 → 提示"数据复制失败，路径未更改。"（红色），可重新选择目录或重试
7. Windows 上若选择了 Mythic-Harness 安装目录或其子目录 → 提示"不能选择 Mythic-Harness 安装目录作为数据存储路径"，路径不写入配置
8. 目标已有 App 数据 → 提示"此目录已有 Mythic-Harness 数据，请选择其他目录。"
9. 用户重启应用后新路径生效

## 已确认的迁移边界

用户于 2026-08-10 确认以下目标语义：

1. App `.mythic-harness/v2` 与非项目对话 `.mythic-harness/workspace` 一并迁移。
2. 只允许在当前 conversation 已空闲时发起迁移。
3. 保存成功后进入待重启状态；目标产品态应阻止继续向旧 App 数据目录写入。
4. 目标目录已有 Mythic-Harness 数据时拒绝迁移，不做逐文件或 SQLite 合并。
5. 完整冷重启后，迁移前任务历史仍可见，并且可以在同一任务中继续对话。
6. `dataBaseDir` 只改变 App 数据目录；CLI 用户资源仍使用 `<HOME>/.mythic-harness/cli`，项目内
   `.mythic-harness/*` 也保持原路径。

自动化 case `CDD01` 验证 Desktop 本地 `desktop-continuous` 的代表路径。任务空闲后先选择一处有数据的目标，
确认界面拒绝保存且文件和启动指针未改变，再选择空目标保存。保存后停止业务操作，立即完整重启 Electron、Host 与 Agent。
恢复任务后再选择仍有 App 数据的系统 home，核对拒绝保存且指针仍指向当前数据目录。打开 Memory 设置页，确认能列出迁移前留在默认 CLI 目录的项目记忆。

```text
old App root + idle task
          |
          | choose empty target + save
          v
restart-required UI
          |
          | no more writes in the old process
          | immediate full cold restart
          v
new App root
          +--> old task history is visible
          +--> same task accepts a follow-up
          +--> App task-index writes stay under the new root
          +--> CLI stays under <HOME>/.mythic-harness/cli
```

`CDD01` 的 idle 与立即重启是测试前置和时序约束，busy 发起和保存后继续写入的阻断仍待 `CDD03` 验证。
当前 `copyDataDirectory()` 只复制 `.mythic-harness/v2`，尚未
实现本 spec 要求的 `.mythic-harness/workspace` 迁移，因此 workspace 断言单独记录为 bug candidate，不能
把 `CDD01` 的通过解释为完整满足第 1 条。

## 相关代码

| 文件                                              | 职责                                                                                                 |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `packages/services/src/paths.ts`                  | `setDataBaseDir` / `getDataBaseDir` / `getAppConfigDir` / `copyDataDirectory` / Windows 安装目录校验 |
| `packages/services/src/setting/settingService.ts` | `updateDataBaseDir()` — 校验 + 复制 + 持久化                                                         |
| `packages/services/src/setting/setting.ts`        | `ISettingService` 接口定义                                                                           |
| `packages/shared/src/protocol.ts`                 | `AppSettings.dataBaseDir` 类型                                                                       |
| `packages/shared/src/validation.ts`               | zod schema                                                                                           |
| `packages/desktop/build/installer.nsh`            | Windows 安装器在写入文件前阻断安装目录内已有 `.mythic-harness` 的安装                                |
| `packages/desktop/src/main/index.ts`              | 主进程 bootstrap 读取                                                                                |
| `packages/desktop/src/main/desktopRuntimeEnv.ts`  | `buildHostProcessEnv` 传递环境变量                                                                   |
| `packages/ui/src/settingsPageHelpers.tsx`         | UI 输入框 + 保存状态管理                                                                             |
| `packages/ui/src/SettingsPage.tsx`                | 页面级状态 + 服务调用                                                                                |
