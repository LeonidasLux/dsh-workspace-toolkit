# 工作区工具箱

[![npm](https://img.shields.io/npm/v/@ylhsweet/dsh-workspace-toolkit?label=npm)](https://www.npmjs.com/package/@ylhsweet/dsh-workspace-toolkit)
[![license](https://img.shields.io/badge/license-UNLICENSED-lightgrey)](./package.json)

围绕 DSH 工作区的一站式增强插件：按工作区配置模型、汇总 Token 用量、管理自定义模型供应商，并在左侧工作区列表上追加置顶、备注、图标、标题颜色等能力。

> **设计前提**：不替换、不重写 DSH 原生界面。插件只通过官方槽位注册自己的界面，在原生列表上做*追加式*装饰；卸载插件后原生界面完全恢复原样。

## 功能

| 能力 | 说明 |
| --- | --- |
| 按工作区配置模型 | 默认为「跟随当前模型」，可单独指定厂商与模型；仅对新建/恢复且未自选模型的会话生效 |
| Token 用量统计 | 按工作区归属汇总输入/输出/缓存/推理 Token，打开面板时按需计算 |
| 自定义模型供应商 | 支持自定义请求头、任意模型列表与连通性测试，写入宿主 pi-ai 适配器 |
| 左侧列表增强 | 展开/收起全部、置顶、备注、图标、标题颜色、模型徽标、执行中霓虹、自动折叠不活跃工作区 |
| 原生菜单入口 | 追加置顶、复制路径、复制相对路径、工作区配置 |
| 429 自动继续 | 限流失败后等待指定秒数自动续跑 |

## 安装

```bash
# 从 npm 安装（推荐）
dsh plugin --profile web add @ylhsweet/dsh-workspace-toolkit

# 本地开发：安装当前目录
dsh plugin --profile web add /absolute/path/to/dsh-workspace-toolkit
```

安装后刷新 Web 页面即可，入口位于左侧工作区表头、搜索框左侧的图标按钮。

## 使用

### 模型配置

- 默认所有工作区跟随当前正在使用的模型，插件不做任何覆盖。
- 可在面板中为工作区指定厂商与模型；模型列表来自宿主 `llm` 服务，也可手动填写任意 `provider` / `model`。
- 新建或恢复会话时，若该工作区配置了模型且会话从未自选模型，则套用工作区模型。
- 用户主动切换过模型、会话已有请求头、子代理会话、`clear` / `compact` 的会话均不会被覆盖。
- 实现与官方「配置路由」同构：调用 `agent.model.select()`，只追加 `model/selection` 事件。

### Token 用量

- 读取会话日志 `assistant/message` 事件的 `usage`，按工作区注册表的 `sessionIds` 归属，不按路径猜测。
- 仅在打开面板时计算一次，日常不扫描会话日志；面板内可点「刷新」重算。

### 自定义模型供应商

适用于需要额外请求头（如内部网关）或尚未出现在宿主模型目录中的模型。

- 支持 route、显示名、API 协议（OpenAI Chat Completions / Responses、Anthropic Messages）、baseURL、API Key、任意请求头与模型列表。
- 保存后写入宿主 `llm-pi-ai` 适配器的 `config.providers`，刷新或重启后依然存在。
- API Key 存入宿主凭据库，配置中只保留 `apiKeyEnv` 引用，接口与界面均不回显明文。
- 每行提供「测试」，经宿主 LLM 服务发起一次 16 token 的请求（超时 20s）。
- 插件不内置任何厂商；宿主缺少 `configEditor` / `credentials` 服务时该分区不可用，其余功能不受影响。

### 工作区列表增强

以下元素均为追加式，不改原生节点、不接管原生行为：

- **展开 / 收起全部**：区块标题右侧按钮，只要存在展开的工作区就显示「收起全部」。
- **置顶**：改写宿主原生持久化顺序（`workspaceRegistry.insertBefore`），拖拽、分组、重启后与原生一致；再次置顶可移到所有置顶工作区之前。
- **自动折叠不活跃工作区**：超过设定天数无新会话的工作区会被折叠（默认 7 天，`0` = 关闭），置顶与执行中的工作区除外；列表末尾提供「显示不活跃工作区（N）」临时展开。
- **备注**：标题后括号展示，如 `my-project（支付重构）`。
- **图标**：内置 GitHub / Gerrit / GitLab / DSH 插件 / 开源项目 / 公司项目，单色 `currentColor` 自适应深浅主题。
- **标题颜色**：预设色块 + HSV 取色器。
- **执行中霓虹**：工作区有会话执行任务时标题叠加扫光，实时订阅会话状态，不轮询。
- **模型徽标**：配置了模型覆盖时显示模型名。

### 429 限流自动继续

- 面板「工作区」页提供开关（默认关闭）与等待秒数（默认 5 秒，可配 0–3600）。
- 会话以 `RATE_LIMIT`（429）失败后，等待设定秒数自动发送一次空 `retry` 请求继续。
- 期间出现任何新会话事件或关闭开关即取消；子代理会话不参与。

## 配置与存储

- 优先使用 DSH storage json backend（`workspace-toolkit` 域）；不可用时回退到 `~/.dsh/profiles/<profile>/plugin-data/workspace-toolkit.json`（tmp + rename 原子写）。
- 每个工作区存储 `model`（`null` 表示跟随）、`note`、`icon`、`color`、`pinned`；实际排序以宿主工作区注册表为准。
- 全局存储 `pinnedOrder` 与 `settings`：

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `autoCollapseDays` | `7` | 自动折叠不活跃工作区天数，`0` 为关闭 |
| `autoContinueOnRateLimit` | `false` | 429 失败后是否自动继续 |
| `autoContinueDelaySeconds` | `5` | 自动继续前等待秒数（0–3600） |

- 数据结构版本 `2`，读取时自动从 v1 迁移并丢弃无关字段。

## 宿主路由

同源路由，前缀 `/workspace-toolkit`，仅供本插件客户端使用。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/snapshot` | 快照（工作区 + 模型目录 + 设置）；`?usage=1` 才统计 Token 用量并缓存 |
| POST | `/meta` | 修改工作区：`{workspaceId, patch}` 或批量 `{items:[…]}` |
| POST | `/settings` | 修改全局设置 |
| GET/POST | `/client-report` | 客户端诊断上报（槽位注册失败、装饰层异常） |
| GET | `/ping` | 诊断：存储方式、工作区数、置顶块、供应商数、最近一次上报 |
| GET | `/providers` | 自定义供应商列表，永不返回密钥 |
| POST | `/providers` | 新增/编辑/删除供应商，`apiKey` 只写不读 |
| POST | `/providers/test` | 连通性测试，返回 `{ok, latencyMs, detail}` 或 `{ok:false, error}` |

## 开发

```bash
git clone https://github.com/LeonidasLux/dsh-workspace-toolkit.git
cd dsh-workspace-toolkit
npm test
```

| 文件 | 职责 |
| --- | --- |
| `index.js` | Host 半边：持久化、路由、模型应用、限流自动继续 |
| `client.js` | Client 半边：槽位面板、原生列表装饰层、右键菜单 |
| `locale/` | `zh.json` / `en.json` 文案 |
| `icons/` | 随包发布的工作区图标 |
| `test/` | 无浏览器依赖的 Node 测试 |
| `PLUGIN-SPEC.md` | 实现规格与修订记录（契约来源） |

### 测试

```bash
npm test   # 语法检查 + 全部测试
```

| 用例 | 覆盖范围 |
| --- | --- |
| `test/host-contract.test.mjs` | 路由、快照、置顶、用量、`agent/created`、供应商 CRUD、落盘 |
| `test/client-render.test.mjs` | 槽位注册、面板三标签页、装饰层逻辑 |
| `test/legacy-migration.test.mjs` | 旧版插件 `workspace-model-panel` 数据迁移 |

## 已知限制

- 装饰层依赖当前 DSH 版本原生列表的类名片段与 `data-row-key="workspace:<id>"`。找不到容器时静默跳过并写一条 `client-report`，不会抛错或破坏页面。升级 DSH 大版本后若左侧增强不显示，先查看 `/workspace-toolkit/client-report`。
- 不读取、不上传任何会话内容，仅统计用量数字。
- 删除自定义供应商只移除该 route 的配置，不会清理 `apiKeyEnv` 指向的凭据记录。

## 许可证

UNLICENSED。
