# Model Provider Restart E2E Cases

## Feature scope

本组 case 固定桌面端本地 `desktop-continuous` 下的模型选择恢复边界：App 重启后应恢复用户最后实际使用且仍可用的完整
Provider/Model/Reasoning Selection。当前结构化 Provider Family Connection Selection 继续决定 Family 当前连接；旧
`mode/selectedKey` 不参与当前运行判断。Todo88 已确认它属于需要导入的历史数据；本组恢复一个完整 Team 身份的冷启动代表，验证读取边界完成单向导入。

## State authority

```text
Provider Family Connection Selection
          |
          +-----------------------+
                                  |
Persisted Model Selection         |
├─ providerId                     |
├─ modelId                        |
└─ options.reasoningLevel         |
          +-----------------------+
                                  v
                 App 冷启动 -> Selection View
                                  |
                                  v
                       deferred draft -> 首发请求
```

- 测试通过 `seedPersistedModelSelection(...)` 一次写入完整元组；
- 禁止分两次写 model 和 reasoning，避免构造用户不可能产生的撕裂状态；
- Provider 与模型是否仍可用由正式 Resolver/Registry/Selection View 判断；
- Toolbar 只提供 UI 证据，实际首发请求仍负责证明执行身份。

## Accepted cases

账号退役后，I26 改为覆盖同一 API Key 供应商内的非首个模型。旧 Team 连接键迁移和 Start/Team 切换用例已经退役。

| Catalog      | Case                                        | Setup                                                                    | Action                            | Assertions / evidence                              | Status   |
| ------------ | ------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------- | -------------------------------------------------- | -------- |
| I25 / MP-R01 | 重启保留可用 DeepSeek                       | 完整 persisted selection 指向可用 DeepSeek                               | 重启 App                          | toolbar、deferred draft、首发请求均为 DeepSeek     | covered  |
| I26 / MP-R02 | 重启保留 API Key 供应商的非首个模型 | 同一供应商配置两个模型，在本地草稿中通过选模菜单选择第二个 | 保留 Chromium Profile 重启 App | Toolbar、deferred draft 和首发上游请求仍使用第二个模型 | covered |
| I27 / MP-R03 | Start/Team 套餐切换后恢复历史选择 | 依赖第一方账号和套餐 | — | 账号入口已退役 | retired |
| I28 / MP-R04 | 已删除的 last-selected 留空 | API Key 供应商的历史选择指向已删除模型 | 重启 App 后从模型菜单手动选择可用模型 | 改选前禁止发送，改选后实际请求使用选中的模型 | covered |
| I29 / MP-S01 | 切换 Family 连接方式保留其它 Provider 草稿  | DeepSeek 草稿与 BigModel 按量 API 当前连接                               | 在设置页切换到 Team Plan          | DeepSeek 草稿与首发请求不变                        | covered  |
| I30 / MP-S02 | 重选当前 Coding Plan 保留其它 Provider 草稿 | DeepSeek 草稿与 Team Plan 当前连接                                       | 再次选择同一 Team Plan            | DeepSeek 草稿与首发请求不变                        | covered  |
| I31 / MP-S03 | Plan reconciliation 保留非首个模型          | 当前 Team Plan 选择与 Highspeed persisted selection                      | 主动重选当前 Team Plan            | toolbar/request 继续使用 Highspeed                 | covered  |
| I35 / MP-T01 | 重启后保留关闭思考的二态配置 | 普通 API Key 接入 GLM-5-Turbo，在真实草稿选择关闭 | 保留 Chromium Profile 重启 | 草稿、模型和 off/on 能力保留，当前为 off | covered |
| I36 / MP-T02 | 重启后恢复已开启思考的模型并首发 | 普通 API Key 接入 GLM-5-Turbo，在真实草稿开启思考 | 保留 Chromium Profile 重启并发送 | 草稿和二态保持，实际 Anthropic 首发请求仍用该模型且 thinking.type=enabled | covered |
| I37 / MP-T03 | 二态连续切换时模型稳定 | 普通 API Key 的 GLM-5-Turbo 草稿 | off → on → off | 当前模型和二态选项保持，切换值生效 | covered |
| I38 / MP-T04 | 隔离工作区展示配置的迟到回包 | 普通 API Key 的 Turbo 草稿，刷新时暂缓工作区展示请求 | 将思考从 off 切到 on，再放行真实请求 | mode 和 slash 目录回包后，草稿仍为 Turbo/on，二态能力保持 | accepted |
| I39 / MP-T05 | GLM-5.2 切 Turbo 原子更新能力 | 同一 API Key 供应商中的 GLM-5.2/high 草稿 | 选择 Turbo | model 与 reasoning options 一次性收敛到 Turbo 二态 | accepted |
| I42 / MP-T06 | Turbo 切 GLM-5.2 丢弃源档位 | 同一 API Key 供应商中的 Turbo/enabled 草稿 | 选择 GLM-5.2 | 使用目标模型最大档 `max` | accepted |

## Removed legacy cases

旧账号连接模式和选择键的迁移属于历史验证。当前 I26/MP-R02 覆盖 API Key 供应商的有效模型恢复。

I32–I34 为旧连接键用例。

- I32：旧 api-key mode 修复旧 Coding Plan selectedKey；
- I33：旧 Team Plan selectedKey identity 迁移；
- I34：缺 organization 的旧 selectedKey 修复。

I27 的套餐切换用例已退役。I28 保留在用供应商丢失所选模型后的手动恢复验证。

## Fixture contract

- 每个请求使用稳定 marker；响应使用 case-local replay fixture；
- 重启使用真实 Electron reload，证明 main/host/renderer/Agent 与磁盘状态重新水合；
- 每个 case 至少断言 UI Selection 与真实 session/request 中的一层运行时证据；
- Desktop 继续使用 continuous 链路，本组不引入 mobile replayable 状态。

## BR117-F01：远端 Built-in 下载失败不阻断账号连接

- Pending spec：`settings/providers/provider-builtin-refresh-failure.test.ts`。
- Setup：隔离本地账号控制面、有效包内配置、有效 BigModel 登录，个人套餐为初始选择；
  case-local 控制面下发 HTTP Built-in 地址，下载器实际请求该地址并收到 500，不覆盖产品 Active。
- Action：通过设置页切换到 Team，返回 Composer 选择 Team 模型，再选择 Start 模型 `GLM-5.3`。
- Assert：配置刷新 RPC 成功且存在远端失败告警；团队选择保留完整组织/项目身份，没有
  被回滚；Team/Start 模型仍可选；下载请求确实到达且失败后不回滚本地配置。
- 本用例只证明 desktop-continuous 实际交互；共享服务单测覆盖错误分类，未声称手机、
  远程 workspace 或真实付费模型请求已验收。无外部模型请求，账号响应复用本地 mock。

## BR117-N02：本地供应商列表刷新

- `settings/providers/provider-builtin-refresh.test.ts` 通过真实点击打开弹窗并校验当前模型的连接反馈。关闭弹窗后从列表触发刷新。
- 内置目录下载成功后，重开弹窗验证新的目录元数据和模型请求参数。下载返回 HTTP 500 时，列表显示失败提示，重开仍能看到上次有效目录，请求仍使用该目录。个人配置和模型选择不变。
- BR117-F01 的账号套餐链路已退役，上面的用例验证当前保留的本地供应商链路。
