# 项目侧栏

Host projectService 的 readTree 决定任务行集合、项目归属和 CLI 事实。UI 保存折叠、视图和表单草稿。实时 sessions-index 只给已有任务行附加活动状态。请求序号和服务换代保护当前目录快照。

`ProjectDirectoryProvider` 是工作区内项目树和排序偏好的唯一 UI owner。设置页、输入框和侧栏共用该目录。session 标题只订阅项目选择所需的投影，顶部导航与列表标题不订阅项目展开偏好或任务活动。无 Provider 的嵌入场景返回 null。

SCT03 显式 App 导航通过桌面平台的单窗口请求进入 `useProjectTaskNavigation`，复用任务行的选择入口和已读规则。观察到导航提交且活动工作区路径、任务 ID 与目标一致后，才返回 `opened`。取消、卸载、请求被替换或选择未提交返回 `unavailable`。当前目录缺少任务时返回 `project.task-not-found`。见 [App 控制设计](../../../../docs/architecture/mythic-harness-app-control-design.md)。

自动未读由项目目录 owner 处理。后台完成事件来自 Window Controller，未提供该能力时订阅工作区任务事件。前台查看以已提交的工作区路径和任务 ID 为准。离开前台时补写未读，重新查看时按写回的 `unreadAt` 做条件清除。见 [任务未读](../../../../docs/ui/task-unread-state.md)。

### 新建与编辑项目

桌面与 Web + Server 共用项目目录和任务列表。目录浏览是只读查询。桌面通过 `IPlatformService.selectDirectories` 选择目录。没有原生多选接口时，通过 `projectService.readDirectory` 浏览服务端文件夹。选择结果合并去重到编辑器草稿，保存才提交。见 [本地目录选择](../../../../docs/ui/project-local-directory-picker.md)。

项目编辑器持有名称、roots 和主目录草稿。创建要求主目录，新增目录需要本次信任确认。取消当次选择或确认保留表单，卸载使迟到结果失效。选中与已软删项目相同的 roots 时可显式恢复该项目。编辑或删除成功后刷新目录，失败保留弹窗和错误。主要目录决定后续新任务的 cwd。见 [目录信任确认](../../../../docs/specs/project-creation-folder-confirmation.md)。

composer 的「创建项目」复用 `ProjectCreation`。项目服务可用时可创建，保存后先刷新目录。发起时在草稿中、且该草稿与工作区仍匹配时，选中新建项目并移交原草稿。其他场景只刷新目录。选择项目后经 Host `prepareSession` 固化 cwd，草稿保留 projectId，首发前由 Host 预留归属。换项目可以重建尚未提升的预热实例。移动已保存任务走 `moveTask`，缺少 root 时询问用户。

项目行按 roots 数量及展开状态显示单文件夹或多文件夹图标。hover、focus、touch 可使用更多、查看文件和新建任务，右键复用行操作。多个 root 时先选择文件夹，零 root 时禁用查看文件。文件树复用请求序号，迟到响应不能覆盖新选择。置顶任务的文件入口使用该任务已固化的 cwd。

项目折叠复用共享 Collapsible 和现有偏好。折叠状态按项目键保存，从文件树返回后仍可恢复。任务选中态来自 Shell 的活动工作区路径与活动任务。

## 当前任务与归档

项目目录接受新快照后，只有同一工作区路径和任务 ID 从未归档变为已归档时，才调用 `removeTaskState`。当前任务归档后返回原工作区草稿。首次读取到已归档、任务缺行、读取失败或结果过期时保留现状。读取期间有新导航提交打开该任务时，以更新的导航为准。会话标题通过对应的 TaskService 读取。

## 输入框项目选择器

菜单从共享目录读取未删除的项目，包括零 roots 的项目，按侧栏顺序展示，并支持搜索名称与目录。选中状态来自草稿 projectId 和 Host。选择项目走 `onCreateTask` 和 `prepareSession`，目录绑定和会话归属由 Root 与 Host 处理。

归档管理经 index 公开，属于 project-sidebar/ui。RootWorkspaceContent 提供单一项目目录 owner，嵌套 Provider 复用；设置、侧栏、composer 共用树。归档按 Host+projectId 分组，删除容器和未归类不按目录重绑；操作复用模块内 mutation adapter 与现有 Controller/TaskService。页面只保存筛选/分页/确认候选和在途状态，批量部分失败不伪造全部成功。见 `docs/superpowers/specs/2026-09-11-archive-management.md`。

侧栏分区标题与置顶行沿用共享列表样式与空态。SortableProjects 持有 dnd-kit 暂态位移，在同置顶区内提交项目排序。任务拖入项目时发 `moveTask`。

ProjectNode 从同一 dnd-kit active/over 派生项目插入线。释放或取消时清除手势状态。见 [项目拖拽插入提示](../../../../docs/project-drag-insertion-indicator.md)。

拖拽 context 仅进入 ProjectNode 排序外壳；菜单/标题/任务内容通过 memo 浅比较复用，活动项只在 activator attributes 变化时更新。内容仍由原项目投影和回调驱动，不维护第二份排序/项目状态。

Host 在 `readTree` / `readProjects` 时探测主目录，返回可选的 `primaryRootStatus`。侧栏据此禁用新建与查看文件，仍可展开已有任务。focus 时刷新目录，`prepareSession` 再次检查主目录。空项目或附加目录失效不误禁用。见 [项目主目录可用性](../../../../docs/project-primary-root-availability.md)。

分区标题兼作折叠与拖拽入口，操作按钮保持独立；PurposeSections 持有 dnd-kit 暂态并限制纵轴，WorkspacePurposeSection 从 active/over 派生目标蓝线。提交只写原 renderer-local sectionOrder，取消不写；侧栏滚动容器禁止横向滚动。见 `docs/ui/sidebar-purpose-section-order.md`。

首发完成接线见 `docs/task-first-submit-visibility.md`：共享目录接收真实 Host 行后，同次提交目录与既有详情回调；并发失效合并为后续读取，不能持续取消在途结果。服务换代/卸载取消旧结果及待完成导航。

## 侧栏视图

侧栏支持按项目、按分组、最近更新和按未读。偏好默认按项目，切换只更新当前客户端的视图偏好。按项目保留全局置顶及项目内运行优先。最近更新和按未读使用未归档任务行，按更新时间排序，每页 20 条，并插入本地日历日期。最近更新包含已软删项目的历史。未读与系统角标共享同一可见集合。已读写入提交后，未读视图移除对应行并保留当前会话。

初次出现的项目在对应分区中靠前展示。重复刷新、改名和暂时缺失后恢复沿用本端偏好。手工排序受现有置顶分区约束。

项目菜单和项目行共用只读详情浮层，按 roots 顺序显示完整目录。任务行详情显示任务 cwd、最近活动、分支和变更统计。浮层在 hover 或 focus 时打开，移开或按 Escape 时关闭。

## 任务分组

分组复用同一项目目录树和任务命令，保留拖拽、右键菜单和空组新建。`useTaskGroups` 只订阅 Host 的分组结构，成员按工作区路径和任务 ID 标识。分组视图中的任务缺行时保留真实成员关系。

草稿分组独立于项目选择。首发经目录确认后提升 UI，再幂等提交分组。辅助分组读取不阻塞首发。导航取消后丢弃迟到的详情打开意图。
分组手工移动提交节点/来源/锚点，Host 事务处理并广播刷新。`grouped/` 的嵌套 view 只做展示和当前手势预览，不恢复旧任务事实缓存或整表 applyOrder。吸顶浮层位于统一渐隐容器之外，Hash/收起全部操作挂在既有列表工具栏。关闭草稿行只从 Composer 草稿 owner 清除分组意图。

Composer 头部通过 `ProjectComposerMenu.showEditProject` 启用当前项目的编辑入口。设置项目管理行菜单也复用 `ProjectEditor`。当前项目、可用性或会话切换可使旧编辑器失效。保存及删除只刷新目录。窄屏和触屏保留可点击的行菜单。

只发送目录命令的 pane 使用 `useOptionalProjectDirectoryActions`，不订阅任务树。任务活动只更新任务消费者。单行从同一 session store 读取自身的选中状态。真实文件回调变化会传播到对应入口。见 [UI 渲染稳定性 SPT08](../../../../docs/performance/ui-render-stability.md)。

工作区和设置页共用一级导航栏。侧栏提供入口展示、选中态和导航意图，当前模块由工作区或设置页各自的路由状态决定。自定义分区的归属、顺序和折叠偏好由侧栏状态统一保存。

## Mythic-Harness 4.0 项目表单和分区

项目编辑要求主目录，保存前可增删附加目录和更换主目录。自定义分区只影响项目列表。分区归属按项目键保存，取消置顶时恢复原归属。
