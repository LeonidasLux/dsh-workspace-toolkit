# 工作区工具箱（workspace-toolkit）

一个 DSH Web 插件：围绕「工作区」做一站式增强与配置。当前包含模型配置、Token 用量、自定义模型供应商，
以及左侧工作区列表的展开/收起、置顶、备注、图标、标题颜色等改造；后续新增的工作区能力也都会归到这个插件里。
面板入口是左侧工作区表头里、搜索框左侧的一个图标按钮；工作区菜单里也保留了「工作区配置」直达入口。

> 设计前提：**不替换、不重写 DSH 原生界面**。插件只通过官方槽位注册自己的界面，并在原生工作区列表上做*追加式*装饰；关掉插件后原生界面完全恢复原样。

## 功能

### 1. 按工作区配置模型

- 默认所有工作区都**跟随当前正在使用的模型**（插件不做任何覆盖）。
- 可以在插件面板里为任意工作区单独指定厂商与模型；模型列表来自宿主 `llm` 服务的模型目录，
  也可以手动输入任意 `provider` / `model`（例如自建网关、或还没出现在目录里的新模型）。
- 新建会话时，如果该工作区配置了模型、且这个会话自己还没有模型选择，就把该模型应用到这个会话。
  - 应用时机：`agent/created` 事件，处理 `startup`（新会话）与 `resume`（恢复旧会话）两种来源。
    恢复时只有「该会话从未自己选过模型」才会套用，因此工作区改了模型后，之前一直跟随全局默认的旧会话
    会在下次打开时跟着切过去。
  - 用户主动切换过模型（会话里已记录 `model/selection`）→ 始终不覆盖。
  - 会话已有请求头（`requestHeader` 非空）→ 跳过。
  - 子代理 / 带 `parentSession` 的子会话 → 继承父会话模型，不套用工作区模型。
  - 清空（clear）、压缩（compact）的会话保持自己的选择。
- 实现方式与官方「配置路由」同构：调用 `agent.model.select(selection)`，它只是往会话日志追加一条
  `model/selection` 事件，因此绝不会悄悄改掉用户已有的选择。

### 2. 按工作区汇总 Token 用量

- 读取每个会话日志里 `assistant/message` 事件的 `usage`（输入 / 输出 / 总计 / 缓存读 / 缓存写 / 推理），
  **按工作区注册表里的 `sessionIds` 归属**到工作区（不按路径猜，避免同一目录被多个工作区引用时重复计数）。
- **只在打开工具箱面板时计算一次**，平时不扫会话日志：不带参数的快照只含工作区元数据，
  管理界面请求 `?usage=1` 才统计并缓存结果，按钮「刷新」可重算。

### 3. 原生工作区菜单里的入口

工作区标题右侧省略号（或右键）打开的原生气泡菜单里，插件通过官方 `contextMenus` 服务追加置顶相关入口
（排在「重命名」之后、「删除工作区」之前，与原生条目同一套渲染与键盘操作）：

- **置顶工作区**：未置顶时显示，直接写原生持久化顺序，置顶块始终排在最前。
- **置顶到最前 / 取消置顶**：已置顶时显示。再次置顶会把该工作区移到**所有已置顶工作区的最前面**；
  多个置顶工作区可以这样反复调整相对顺序。
- **复制路径**：把工作区的绝对路径写入剪贴板（优先 Clipboard API，失败时退回 `execCommand`）。
- **复制相对路径**：只复制工作区文件夹名，即相对其父目录的路径（例如 `/home/me/proj` → `proj`）。
- **工作区配置**：打开插件面板并高亮、定位到该工作区；模型、备注、图标、标题颜色、Token 用量都在这一页改
  （标题颜色是页内 8 个矩形色块，不出现色号）。

刚新建、客户端快照还没覆盖的工作区同样有这些入口：菜单按行自带的 `workspaceId` / 路径生成条目，
并顺带补一次快照刷新（置顶状态在刷新后为准），不会出现「新工作区没有插件入口」。

新建工作区会被宿主 prepend 到顺序最前面，插件监听工作区 follow 流（`order/upsert/remove` 帧，250ms 防抖）
并在每次取快照前兜底校正，保证置顶工作区不会因为「新建一个工作区」而被挤下去。
非置顶工作区**产生新会话**、或在**已有会话里发送新消息**时，会自动移到非置顶块的最前面；
置顶块内部顺序不受影响。
置顶复用原生 `workspace.pin` / `workspace.unpin` 图标，复制动作复用原生 `workspace.copy` 图标，
「工作区配置」用插件自带图标（注册在 `contextMenu.icon` keyed 槽）。

### 4. 左侧工作区列表的增强（追加式）

以下元素都是插件在原生列表之上**追加**的，不改原生节点、不接管原生行为：

- **展开 / 收起全部**：工作区区块标题右侧一个小图标按钮，一键展开或收起所有工作区
  （只要还有一个工作区是展开的，就显示「收起全部」；全部收起后才显示「展开全部」，
  按行上的 `aria-expanded` 判断后逐行触发原生点击）。
- **自动折叠不活跃工作区**：面板「工作区」页顶部可配置天数（默认 7，`0` = 关闭），保存成功后页面顶部弹出 toast。最近一次新会话
  早于阈值的工作区视为不活跃，会从左侧工作区列表折叠隐藏（连同其会话行），**置顶工作区**与正在执行任务的工作区除外。
  隐藏同时作用于 CSS 规则与行节点本身，原生列表重渲染后也会立即重新隐藏；树形视图里嵌套的子工作区不受影响。
  工作区列表末尾会出现「显示不活跃工作区（N）」按钮，可临时展开这些工作区；再次点击即可隐藏。
  最近会话时间由宿主从会话索引的 `createdAt` 计算，关闭该功能时不额外读取会话索引。
- **置顶标记**：已置顶的工作区标题前显示品牌色图钉，一眼可辨；排序本身由宿主
  `workspaceRegistry.insertBefore(id, beforeId)` 改写**原生持久化顺序**完成，
  所以拖拽、分组、重启后都和原生一致（不是 CSS 排序 hack）。
- **执行中霓虹扫光**：工作区里有会话正在执行任务时，标题上叠加一条循环横向扫过的霓虹光带
  （品牌/青色高光）；任务结束后自动移除。状态实时订阅 `uiSession.sessionStatus`，不轮询；
  客户端还没收到新会话状态的瞬间，用快照里的逐会话 `runningSessionIds` 兜底。
- **标题备注**：在工作区标题后用括号展示备注，例如 `my-project（支付重构）`。
- **工作区图标**：可为工作区选择内置图标（GitHub / Gerrit / GitLab / DSH 插件 / 开源项目 / 公司项目），
  直接替换原生工作区的文件夹图标；再次点击已选图标即清除。图标为单色 `currentColor`，深/浅主题自适应，
  悬停时仍沿用原生「文件夹 → 展开箭头」切换。
  同源 SVG 也随包发布在 `icons/`（`@ylhsweet/dsh-workspace-toolkit/icons/github.svg` 等）。
- **标题颜色**：单个工作区标题可用颜色区分。面板里以矩形色块选择（悬停显示颜色名），
  色块行末尾是一个彩色色块，点击在气泡里打开 HSV 取色器（色相×饱和度方盘 + 明度滑条 + 预览 + 应用）。
- **模型徽标**：工作区配置了模型覆盖时显示模型名。

原生能力（分组 / 拖拽重排 / 搜索 / 归档过滤 / 会话行菜单 / hover 卡 / 第三方会话行插槽 / rail 模式 …）
全部保留，插件不注册 `sidebar.workspaces` 槽，也不动 `sidebar` 槽。

### 5. 自定义模型供应商（面板 → 模型供应商）

很多公司内部网关的模型不是 OpenAI 标准形态：需要额外请求头（例如内部 MaaS 的 `X-UAC-APP-ID` / `X-Emp-No`）、
或者根本还没出现在宿主模型目录里。DSH 原生「设置 → 模型」页能声明 pi-ai 自定义路由和 API Key，
但**不支持编辑 profile `headers`**（那是部署配置）。插件补上的正是这一块：

- 面板「模型供应商」标签页：列出所有通过 pi-ai 适配器声明的自定义供应商（显示名、route、API 协议、
  baseURL、模型数、密钥是否已配置）。
- 新增/编辑：route、显示名、API 协议（OpenAI Chat Completions / OpenAI Responses / Anthropic Messages）、
  baseURL、API Key、任意请求头（0..20 行）、模型列表（0..40 行：id / 显示名 / 上下文窗口 / 最大输出 / 输入类型）。
- 保存后写入宿主 **pi-ai 适配器 entry（`llm-pi-ai`）的 `config.providers`**，走官方 `configEditor` 服务
  （`Validate, persist, and reconcile`），与手写 profile `cordis.patch.yml` 完全等价，宿主会正常 reconcile、
  新供应商即时出现在工作区的「配置模型」下拉里。插件**不内置任何厂商**。
- API Key 写入宿主凭据库（`~/.dsh/.credentials.yaml` 的 `refs`），配置里只保存 `apiKeyEnv` 引用，
  接口与界面都不会回显密钥明文。
- 每行提供「测试」：host 通过 Harness 自己的 LLM 服务（`prepareCall` + `stream`）发一次 16 token 的请求，
  与会话同一条链路（含 `headersProfile` 注入与凭据解析），行内显示 `812ms · model=…` 或具体错误（超时 20s）。

> 需要宿主提供 `configEditor` 与 `credentials` 服务；缺失时该分区显示为不可用，其余功能不受影响。

### 6. 入口

- **左侧工作区表头**：搜索框左侧的图标按钮，打开「工作区工具箱」面板（设置页不再有本插件入口）。
- **插件面板**：顶部分为「工作区 / 模型供应商 / 用量」三个标签页。工作区页是主从布局：
  左侧筛选并选择工作区，右侧只显示当前工作区的模型、备注、图标、标题颜色、置顶与用量。
  从工作区菜单的「工作区配置」进入时会自动选中对应工作区并高亮。
  面板占据原生 main 区域，自己管理滚动（`flex:1;min-height:0` 容器 + 内部滚动层），内容按 1020px 列居中。
- 不再在左侧边栏添加底部菜单入口（按反馈已移除）。

## 安装

```bash
# 从 NPM 安装（推荐）
dsh plugin --profile web add @ylhsweet/dsh-workspace-toolkit
```

也可以在本地开发时直接安装当前目录：

```bash
dsh plugin --profile web add /absolute/path/to/workspace-toolkit-plugin
```

安装后刷新 Web 页面即可。

## 数据与存储

- 优先使用 DSH 的 storage json backend（`workspace-toolkit` 域，`workspaces` 表 + global 区）。
- backend 不可用时回退到 `~/.dsh/profiles/<profile>/plugin-data/workspace-toolkit.json`（tmp + rename 原子写）。
- 每个工作区只存：`model`（覆盖，null 表示跟随）、`note`、`icon`、`color`、`pinned`（用于展示与向下兼容）；
  真正的排序以宿主工作区注册表为准。
- 全局只存：`pinnedOrder`（置顶块顺序）与 `settings`；`settings.autoCollapseDays` 为自动折叠天数
  （默认 7，`0` = 关闭）。`settings.showSidebarEntry` 为早期侧边栏入口留下的历史字段，
  现在不再生效（入口已移除），读写时保留以免破坏旧数据。

数据结构版本 `2`，读取时会自动从 v1（`order` / `collapsed` / 按 cwd 分桶的旧数据）迁移丢弃无关字段。

## 宿主路由（同源，仅本插件使用）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/workspace-toolkit/snapshot` | 快照（工作区 + 模型目录 + 设置）；`?usage=1` 才统计 Token 用量并缓存 |
| POST | `/workspace-toolkit/meta` | 改单个工作区：`{workspaceId, patch}`；或批量：`{items:[{workspaceId,patch}]}` |
| POST | `/workspace-toolkit/settings` | 改全局设置（保留兼容，当前无界面使用） |
| GET/POST | `/workspace-toolkit/client-report` | 客户端自报诊断（槽位注册失败、装饰层异常） |
| GET | `/workspace-toolkit/ping` | 诊断：存储方式、工作区数、置顶块、模型提供方数、最近一次客户端报告 |
| GET | `/workspace-toolkit/providers` | 自定义模型供应商列表（`{available, entryId, providers}`，永不返回密钥） |
| POST | `/workspace-toolkit/providers` | 新增/编辑/删除供应商：`{route, patch:{…, apiKey?, delete?}}`，`apiKey` 只写不读 |
| POST | `/workspace-toolkit/providers/test` | 连通性测试：`{route, model?}` → `{ok, latencyMs, detail}` 或 `{ok:false, error}` |

## 边界与已知限制

- 装饰层依赖当前 DSH 版本原生列表的类名（`NSkPbW_*` / `wh7htW_*`）与 `data-row-key="workspace:<id>"`。
  插件对每个容器做存在性检查：找不到就静默跳过并写一条 `client-report`，不会抛错、不会破坏页面。
  升级 DSH 大版本后如左侧增强不显示，先看 `/workspace-toolkit/client-report`。
- 装饰层只追加自己创建的节点和一条自己的 `<style data-plugin-css>`；卸载时全部移除。
- 不读取、不上传任何会话内容，只统计用量数字。
- 自定义模型供应商由宿主 `configEditor` 落盘到 profile 补丁层（`llm-pi-ai` entry），因此**刷新页面/重启后依然存在**；
  删除供应商只删该 route 的配置，不会动 `apiKeyEnv` 指向的凭据记录（需要时请在宿主设置里另行清理）。

## 测试

```bash
node --check index.js && node --check client.js
node test/host-contract.test.mjs     # host 半边：路由 / 快照 / 置顶 / 用量 / agent/created / 供应商 CRUD / 落盘
node test/client-render.test.mjs     # client 半边：槽位注册 / 工具箱面板 / 装饰层逻辑
node test/legacy-migration.test.mjs  # 旧版插件（workspace-model-panel）数据迁移
```
