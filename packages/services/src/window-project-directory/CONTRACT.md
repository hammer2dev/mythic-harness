# 窗口项目目录

`windowProjectDirectory` 保留可选目录能力的客户端合同。项目读写采用现有项目服务，只读变化流转发 `state:projects`。

合同描述 `window-project` 和 `window-project-changes` 两个频道。客户端在远端能力明确启用时访问它们。当前 Desktop 使用本地项目服务，窗口刷新通过本机 Host 的 `AttachServicePort` 重连。

订阅直接沿用原窗口 broadcast；取消订阅释放原 listener。bridge 换代由调用者清理旧 proxy 与订阅，不增加独立 attachment、重试、持久化或目录缓存。

原手机 attachment 的项目任务叠加与项目顺序投影已退役。当前桌面侧栏的手动项目排序由 renderer 从本地偏好加载和保存。
