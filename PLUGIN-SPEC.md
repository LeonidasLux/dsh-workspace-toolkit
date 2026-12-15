# workspace-toolkit 插件实现规格（Lead 定稿，唯一契约来源）

发布包：`@ylhsweet/dsh-workspace-toolkit`，目录 `~/dsh-workspace-toolkit-plugin`
目标 profile：`web`（DSH_PROFILE=web，DSH_PROFILE_DIR=~/.dsh/profiles/web）

## 0. 需求（用户原话要点，不可偏离）
1. 为**单个工作区**配置模型；默认全部使用「当前使用的模型」；可手动配置为其他厂商模型或自定义模型。
2. 按工作区汇总模型 Token 用量。
3. 往左侧工作区区域**追加**元素：工作区标题右侧「展开/收起全部」图标按钮；每个工作区可置顶；工作区标题备注（原标题后括号展示）；工作区名称字体颜色。**不要改变或者重写 dsh 原有的元素和功能。**
4. 设置界面和左侧边栏都有本插件入口，侧边栏入口是否显示可在设置界面配置。

## 1. 硬性约束
- **禁止**注册 `sidebar.workspaces`（它在单槽里会整体替换原生工作区浏览器；本版本原生浏览器功能极多：搜索/分组/树/置顶/拖拽/归档/水印/快捷键等，重写必然回退）。禁止注册 `sidebar`（整体替换导航列）。
- 原生侧边栏的 React 树不改；只允许**追加式** DOM 装饰：向原生节点**内部 appendChild 自己创建的节点**、给自己创建的 `<style>` 打标记、读取原生节点属性。不改原生节点的 class/子节点顺序/其他属性。
- 客户端模块**不得 import** 任何 `@deepseek-ai/dsh-client-*` 包；只能通过 factory 的 `require` 拿 `react`、`react/jsx-runtime`，以及通过注入的 service（slots/locale/workspaces/sessions/uiWorkspace/layout）工作；`require` 若失败要 try/catch 降级。
- 可见文案全部走 `ctx.locale`（ns `workspace-toolkit`，zh + en 两份 `locale/*.json`），不得硬编码中文。
- 样式只用主题 token（`--dsw-alias-*`、`--dsw-radius-*`、`--dsw-specific-*`），自建样式放进 `<style data-plugin-css="@ylhsweet/dsh-workspace-toolkit/styles">`，卸载时移除。
- 所有订阅/observer/timer/节点都必须在 `ctx.effect` 里登记 cleanup；卸载后页面不留任何本插件节点（`[data-wtk]`）。
- 客户端模块形态（沿用现有文件）：`window.__ModuleLoader__.load({ id: '@ylhsweet/dsh-workspace-toolkit', factory: (require) => module })`；导出 `inject` 数组与 `apply(ctx)`。

## 2. 已验证的运行时事实（2026-11-11 从 asar 源码实读，可作为事实使用）
- **模型**：Agent 实例成员 `agent.model` 是 `AgentModel`（dsh-agent-loop `lib/index.js:545` `this.model = new AgentModel(...)`）。API：`current(): ModelSelection | undefined`、`select(selection)` —— `select` 会 `session.append('model/selection', {provider, model, reasoningEffort?})`（durable 事件，投影 `modelSelection` 的 `pending`，下一步请求即生效）。`model/selection` 在 `KNOWN_SESSION_EVENT_TYPES` 内。
- **agent/created**（serial，`await` 完成后才创建完成，第一个请求前可改模型）：`payload = { agent, source: 'startup'|'resume'|'clear'|'compact', signal? }`。
- **Token 用量**：session 日志事件 `assistant/message` 的 `data.usage = { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, totalTokens }`（实测 seq 样本；`totalTokens` = input+cacheRead+output）。`assistant/message` 的 `data` 是 `{turn, step, message, usage, stream}`。
- **工作区顺序**：`ctx.workspaceRegistry.insertBefore(id, beforeId?)` —— DOM insertBefore 语义，无 anchor 即追加到末尾；返回完整提交后的 `WorkspaceId[]`；持久化（durable display order），原生浏览器按它渲染 → 这就是「置顶」的正解。
- **workspaceRegistry**：`list(): Workspace[]`（含 id/path/title/createdAt/updatedAt/sessionIds）、`get(id)`、`create({path,title})`、`rename`、`delete`、`insertBefore`、`resolveByPath`。
- **sessionQuery**：`listSessions(signal?)`、`observeSession(sessionId, options?)` → `{events, cursor, inheritedEventCount}`、`readSession`、`readTitle`。
- **llm**：`listProviders(): LlmProviderInfo[]`（`{id, name, ...}`）、`listModels(provider): LlmModelInfo[]`（`{id, name, description?, contextWindow?}`）。
- **agentDefaultModel**：`currentSelection(): ModelSelection`（= 用户当前使用的全局默认模型，用于「默认都使用当前模型」）。
- **Client slots**：`ctx.slots.inject(ownerKey, callback)`（ownerKey 用 slot 名）；`ctx.slots.register({ name, id, order, priority?, label?, locale? }, Component)`。可用于本插件的槽：`sidebar.footer.action`(list)、`settings.section`(list) + `settings.section.icon`(list，按 section id 匹配)、`main`(keyed，`key: 'workspace-toolkit'`，配合 `ctx.layout.selectPanel(id)` 打开)。
- **Client service**：`layout.selectPanel(id)`、`uiWorkspace.openSession/openWorkspace/startSession/pickDirectory/listDirectory/createDirectory`、`workspaces.rename/delete/insertBefore`、`sessions.*`、`locale.bind(ns)`。
- **原生工作区浏览器 DOM**（本版本 client.js 行号）：工作区行 = `div[role="treeitem"][data-row-key="workspace:<workspaceId>"]`，class 含 `*_projectRow`；其内 `span[class*="_projectText"] > span[class*="_title"]`（标题文本），再后面 `span[class*="_rowActions"]`；行内 `aria-expanded="true|false"` 表示展开状态；**点整行 = 切换展开/收起**（React onClick `onToggle`）。分组容器 `div[class*="_groupSection"]`；列表 `div[class*="_list"]`（块容器，非 flex）；区块头 `div[class*="_sectionHeader"]`（height:36px，flex，justify-content:flex-end，内含 searchSlot 与 headerActions）。
  - 注意：`group.key` 对真实工作区就是 `workspaceId`（ungrouped 为空串 ""）。类名带 hash 前缀（`wh7htW_`、`NSkPbW_`），**必须用 `[class*="xxx"]` 前缀片段匹配，不要硬编码 hash**。
  - `workspaceRegistry` 与原生浏览器的顺序同源，所以置顶通过 host 改顺序后，浏览器刷新/轮询即按新顺序渲染（必要时可 dispatch `visibilitychange` 或等下次 follow 帧，注意别硬刷新页面）。

## 3. Host 契约（index.js 实现，客户端按此消费）
所有路由同源，前缀 `/workspace-toolkit`（沿用旧实现，`ctx.webServer.register({kind:'exact', path, handler})`）。

### GET /workspace-toolkit/snapshot[?usage=1]
不带参数只返回工作区元数据（不扫会话日志，`usage` 全零、`usageAt` 为 `null`）；`settings.autoCollapseDays > 0` 时额外读取会话索引（只取 `header.createdAt`）计算 `lastSessionAt`；带 `?usage=1` 才统计一次 Token 用量并缓存，后续不带参数的快照复用该缓存。
```json
{
  "ok": true,
  "version": 2,
  "settings": { "showSidebarEntry": true, "autoCollapseDays": 7 },
  "workspaces": [
    {
      "workspaceId": "ws_...",
      "path": "/abs/path",
      "title": "名称",
      "pinned": false,
      "note": "",
      "color": "",
      "icon": "",
      "running": false,
      "model": { "provider": "deepseek-official", "model": "deepseek-flash", "reasoningEffort": "..." },
      "usage": { "inputTokens": 0, "outputTokens": 0, "totalTokens": 0, "cacheReadTokens": 0, "cacheWriteTokens": 0, "reasoningTokens": 0, "sessions": 0 },
      "sessionCount": 0,
      "lastSessionAt": "ISO|null"
    }
  ],
  "models": { "providers": [ { "id": "...", "name": "...", "models": [ { "id": "...", "name": "...", "description": "" } ] } ] },
  "defaultModel": { "provider": "...", "model": "..." },
  "usageAt": "ISO"
}
```
- `workspace[]` 顺序 = `workspaceRegistry.list()` 顺序（已含置顶效果）。
- `model` 为 `null` 表示「跟随当前模型」。
- `color` 为空串表示默认色；非空为 CSS 颜色字符串（`#rgb`/`rgb()`/`hsl()` 或主题 token 名，host 侧做白名单校验，只允许 `#hex`、`rgb()/rgba()/hsl()/hsla()`、`var(--dsw-*)`）。
- `icon` 为空串表示不显示图标；非空只允许内置键 `github | gerrit | gitlab | dsh | open-source | company`，未知键按空串处理。图标几何定义在 `client.js`，`icons/<key>.svg` 由同一份定义生成（client-render 测试校验两边一致）。
- `running` 表示该工作区是否有会话正在执行（host 读取 `agents.get(sessionId).status === 'running'`）；客户端还会实时合并 `uiSession.sessionStatus`。
- `lastSessionAt` = 该工作区所有会话中最新的 `header.createdAt`（无会话时退回工作区 `createdAt`），ISO 字符串或 `null`；客户端据此把超过 `settings.autoCollapseDays` 天没有新会话的**未置顶**工作区视为不活跃并从左侧列表折叠隐藏（连同其会话行），并在工作区列表末尾提供「显示/隐藏不活跃工作区」按钮。

### POST /workspace-toolkit/meta
body: `{ "workspaceId": "...", "patch": { "note"?: string, "color"?: string, "icon"?: string, "model"?: object|null, "pinned"?: boolean } }`
- 支持批量 `{ "items": [{ "workspaceId", "patch" }, ...] }`。
- `pinned: true` → 把该工作区移到**置顶块最前**（`insertBefore(wsId, 当前第一个置顶工作区id)`；已置顶时重复置顶也会提前，用于调整多个置顶工作区的相对顺序）；`pinned: false` → 移到置顶块之后。
- 新会话（`agent/created` 的 `startup`）或已有会话收到新用户消息（`session/event` 的 `user/message`，`data.source.kind === 'user'`）时，非置顶工作区自动移到置顶块之后的第一位；置顶块内部顺序不变。
- 返回最新 snapshot。

### POST /workspace-toolkit/settings
body: `{ "patch": { "showSidebarEntry"?: boolean, "autoCollapseDays"?: number } }` → 返回 snapshot。`autoCollapseDays` 取值 0..3650，`0` 表示关闭；非法值返回 `{ ok:false, error:"invalid autoCollapseDays" }`。客户端「工作区」页顶部提供该配置，保存成功后通过 `ctx.contextMenus.notify` 触发页面顶部 toast；自动折叠只作用于**未置顶**且**未在执行任务**的不活跃工作区，隐藏工作区行及其会话行（同时写 CSS 规则并给节点加 `data-wtk-hidden` 与 `style="display:none"`，原生重渲染后由 MutationObserver 立即重新隐藏），树形视图里嵌套的子工作区不受影响，不改写原生展开状态；工作区列表末尾的「显示/隐藏不活跃工作区」按钮可临时显示/重新隐藏不活跃工作区。

### GET /workspace-toolkit/client-report  → `{ ok, report }`（客户端注册/装饰失败上报，用于无浏览器时诊断）
### POST /workspace-toolkit/client-report → body `{ applied: boolean, errors: [{label, message}], href, at }`，只保留最近 1 条
### GET /workspace-toolkit/ping → `{ ok, store, workspaceCount, metaCount, modelProviders, decorated? }`（诊断用）

### 模型应用规则（`ctx.on('agent/created')`）
- 新 Agent 的 `agent.model` 与 `agent.session` 不存在 → 跳过。
- 子代理（`session.header.origin === 'subagent'` 或 `header.parentSession`）→ 跳过（继承父）。
- 仅 `payload.source === 'startup'`；`agent.session.requestHeader() !== undefined` 或 `ownEvents()` 里已有 `model/selection` → 跳过（尊重用户已有选择）。
- 按 `normalizePath(header.cwd)` 匹配工作区（同时兼容 `workspace.path` 与 `resolveByPath`）；该工作区 `model` 为 null → 不动（= 跟随当前模型）。
- 有配置 → `agent.model.select({provider, model, reasoningEffort?})`，成功/失败都 `log`。

## 4. 客户端实现要求
### 4.1 槽位注册（4 处，全部 lazy + 包 try/catch 上报）
1. `sidebar.footer.action`，id `workspace-toolkit-entry`，order 90，label 走 locale；**仅当 `settings.showSidebarEntry === true` 才渲染**（否则返回 null/不注册；随 snapshot 轮询更新）。图标用内联 SVG（16px，currentColor），点击 `ctx.layout.selectPanel('workspace-toolkit')`。
2. `settings.section`，id `workspace-toolkit`，order 60，标题「工作区模型与用量」；内含：侧边栏入口开关（写 `/settings`）、每工作区：模型选择（下拉：跟随当前模型 / 各 provider+model / 自定义输入 provider+model）、备注输入、颜色（预设色块行 + 末尾自定义色块：点击弹出气泡 HSV 取色器——色相×饱和度方盘、右侧实时预览、底部明度滑条；确认后写 `#rrggbb`）、置顶开关、Token 用量（input/output/total/cache/reasoning + 会话数）、「打开总览面板」按钮。
3. `settings.section.icon`，id `workspace-toolkit`，order 60，自绘 SVG（与 icon.svg 同源）。
4. `main`（keyed，`key: 'workspace-toolkit'`），总览面板：全部工作区表格（名称/路径/模型/置顶/备注/颜色/会话数/totalTokens，可排序或直接按 registry 顺序）、全局汇总（总 token、按 provider/model 汇总可选）、「全部展开/收起」（调用装饰器方法）、刷新 + 最后更新时间。

### 4.2 原生侧边栏装饰层（核心，独立在 client.js 内名为 `createDecorator(ctx, ...)`）
- 数据：不轮询。挂载时与 `visibilitychange` 变为可见时各取一次元数据快照；Token 用量只在打开设置页 / 总览面板时以 `?usage=1` 计算一次。
- 装饰对象：`[role="treeitem"][data-row-key^="workspace:"]`（工作区行）与 `[class*="_sectionHeader"]`（区块头）。
- 对每个工作区行：
  - 若 `note` 非空 → 在 `[class*="_projectText"]` 内 `.title` **之后** append `<span data-wtk="note">`，文案 `（note）`，样式：12px、`--dsw-alias-label-tertiary`、ellipsis、不换行。
  - 若 `icon` 非空 → 隐藏原生 `[class*="_folder"]` 槽位内的 `svg`（自建样式规则，不改原生节点属性），并在同一槽位追加 `<span data-wtk="icon" data-wtk-icon="<key>">`，内嵌内置 SVG（16px，`currentColor`）；图标切换时就地替换 SVG，不重复插入。原生 hover 隐藏 folder 槽位并显示 chevron，替换图标自动跟随该交互。
  - 有 `model` 配置时追加 `<span data-wtk="model">` 显示 `model.model`（若太长截断 12 字符）；无配置不渲染（跟随当前模型）。
  - 颜色：**不写行内样式到原生节点**，而是把 `[data-row-key="workspace:<id>"] [class*="_title"]{color:<color>}` 规则写进自建 `<style data-wtk="styles">`（每次数据更新重算全部规则）。
  - 幂等：装饰前先查询 `[data-wtk]` 是否已存在（用 `[data-wtk-for="<workspaceId>"]` 归属标记），已存在则只更新文本，不重复 append。
- 区块头「展开/收起全部」按钮：append 到 `[class*="_sectionHeader"]` 末尾（headerActions 之后），自建 `button[data-wtk="toggle-all"]`，28×28，`aria-label` 走 locale，用 SVG（全展开/全收起两态可切换）。展示语义：**只要存在一个 `aria-expanded="true"` 的工作区行就展示「收起全部」**，全部行都收起（或没有可展开行）时才展示「展开全部」。点击逻辑与展示一致：取所有 `[role="treeitem"][data-row-key^="workspace:"]`，若存在 `aria-expanded="true"` → 目标=全部收起（只点那些 true 的）；否则目标=全部展开（只点那些 false 的）；逐个 `row.click()`。点击前给标记防止自己的 MutationObserver 反复执行。
- 同步机制：`MutationObserver` 观察 `.NSkPbW_list` 祖先（用 `[class*="_listArea"]`）的 `childList` + `subtree`，以及 workspace 行的 `aria-expanded` 属性；用 `requestAnimationFrame` 合并（一帧最多一次）。注意避免自触发死循环：装饰函数只 append 缺失节点、只在文本变化时写 textContent；不删除/重排原生节点。
- 卸载：断开 observer、移除全部 `[data-wtk]` 节点与自建 style、恢复（无需恢复原生属性，因为未改动）。
- 若 3 秒内找不到原生容器 → 上报 `/client-report`（label `decorator:no-container`）并停止重试（避免刷屏），但保留 30s 后一次重探。

### 4.3 交互
- 置顶：面板里 switch → POST /meta {pinned}；成功后刷新 snapshot 并提示（无需刷新页面，原生浏览器下次 follow 帧刷新；若 2s 内顺序未变可 `location.reload()` 兜底 **仅在用户点击「立即应用顺序」时**）。
- 总览面板顶部显示「最后更新」，提供刷新按钮（GET `?usage=1`）。
- 所有文案 locale：`locale/zh.json`、`locale/en.json`（key 见现有文件，可新增）。

## 5. 测试（node 直接跑，无浏览器）
- `node --check index.js && node --check client.js` 必过。
- `node test/host-contract.test.mjs`：mock ctx（webServer/workspaceRegistry/sessionQuery/llm/storage），覆盖 snapshot 形状、meta 批量、pinned 调 insertBefore、settings 开关、agent/created 五条跳过规则 + 正常应用、usage 分桶。
- `node test/client-render.test.mjs`：极简 React mock 渲染 settings.section / main 面板 / 空数据不崩；可用假 DOM（自写 30 行的 fake element 支持 appendChild/querySelector 到 class 片段）验证装饰器幂等（两次 decorate 不产生重复节点）与颜色样式规则生成。
- 不要求真实浏览器截图；不要写 mock 预览服务器。

## 6. 分工与文件所有权
- Lead：`index.js`、`test/host-contract.test.mjs`、`cordis.patch.yml`、`package.json`、安装与线上验证。
- client-ui：`client.js`、`locale/zh.json`、`locale/en.json`、`icon.svg`（如需要）、`test/client-render.test.mjs`。
- 不改对方的文件；契约变更先找 Lead。

## 7. 修订记录

### v2.1.0（用户第二轮反馈后）

- **新增**：原生工作区气泡菜单入口。使用官方 `contextMenus` 服务
  `ctx.contextMenus.register({ id: 'workspace-toolkit.workspace-actions', target: 'workspace', order: 110, resolve })`，
  条目 pin（复用原生图标 `workspace.pin`/`workspace.unpin`）、note、color（子菜单：默认 + 8 色块）、model。
  `resolve` 收到扁平 target `{ workspaceId, path, displayTitle }`（与原生 `workspace.rename`/`workspace.delete` 一致）。
- **新增**：`contextMenu.icon` keyed 槽注册三个自绘图标（note/color/model），key 形如 `workspace-toolkit.note`。
- **新增**：模块级 `focusChannel` + `useFocusEffect`，菜单跳转面板后滚动到工作区块、1.2s 高亮、聚焦
  `[data-wtk-field="note|color|model"]`。
- **变更**：置顶可见性。装饰层新增 `span[data-wtk="pin"]`（品牌色 12px 图钉，`title` 取 `t('pinned')`），
  `DECO_ORDER = { pin: 0, note: 1, tokens: 2, model: 3 }`；修复 `DECO_ORDER[kind] || 99` 把 0 当假值导致 pin 排最后的 bug。
- **变更**：Token 总量改为 chip（`span[data-wtk="tokens"]` 圆角标签 + `wtk-deco-tokens` 类）。
- **移除**：`sidebar.footer.action` 注册与设置页 `showSidebarEntry` 开关（用户要求只保留设置页入口）。
- **包变更**：`dsh.client.inject` 增加 `@deepseek-ai/dsh-client-ui-context-menu`，`inject` 增加 `contextMenus`；
  version → 2.1.0。
- **测试**：client-render 84 checks failed 0（含菜单 action 字段、pinned 装饰、chip 类、footer.action 不注册）。
- **变更**：去掉侧边栏工作区标题旁的 Token 标签与 20s 快照轮询。装饰层只保留 pin / note / model，
  `DECO_ORDER = { pin: 0, note: 1, model: 2 }`；host 的 `?force=1` 改为 `?usage=1`，
  Token 用量只在打开设置页 / 总览面板时计算一次并缓存，其余快照不扫会话日志。

### v2.1.1（颜色块反馈）

- **变更**：工作区菜单的「设置标题颜色」子菜单不再以 `#rrggbb` 文本作为 label；
  改为本地化颜色名（`swatch.blue|green|amber|red|violet|cyan|pink|gray`）+ **矩形色块图标**
  （`contextMenu.icon` 槽按 `workspace-toolkit.swatch.<0..7>` 注册 8 个色块组件，
  `workspace-toolkit.swatch.reset` 为「默认颜色」虚线方块）。
- **变更**：面板颜色区改为「矩形色块行（22×22，圆角 5px，`aria-pressed`）+ 默认颜色按钮」优先，
  自定义色值输入框降级为第二行「自定义色值（可选）」。
- **测试**：client-render 86 checks failed 0（新增断言：颜色子菜单项 label 不含 `#`、icon key 前缀正确、8 个颜色名顺序）。

### v2.1.2（面板滚动与居中反馈）

- **修复**：main keyed 槽的容器 `MainPanel`（ui-layout `AppFrame_module_css_default.mainPanel`）是
  `display:flex;flex-direction:column;flex:1;min-width:0;min-height:0`，外层 `centerCol` 是
  `overflow:hidden`。插件页面此前没有撑满高度、也没有自己的滚动容器，导致内容被裁掉且无法滚动。
  现在 `createPageComponent` 统一包一层 `.wtk-root`（`flex:1 1 auto;min-height:0;height:100%;overflow:hidden`）
  + `.wtk-scroll`（`flex:1 1 auto;min-height:0;overflow-y:auto;padding:20px 24px 40px`），
  内层 `.wtk-page` 改为 `width:100%;max-width:880px;margin:0 auto` 居中。
- **设置页**（settings.section）里不做高度约束：`data-inline="true"` 时 root 改为 `height:auto;overflow:visible`，
  滚动交给设置页自己的容器。
- **测试**：client-render 86 checks failed 0（新增/沿用断言中页面根节点类名为 `wtk-root`）。

### v2.1.3（新建工作区后置顶失效）

- **根因**：`dsh-workspace` 的 `create()` 明确「A newly created workspace is **prepended** to the durable registry
  order.」→ 每新建一个工作区，它都会排到队首，把置顶工作区挤到第二位。此前只有插件启动时
  `pinner.reconcile()` 校正一次，运行期不再校正。
- **修复（host 两路兜底）**：
  1. `ctx.get('workspaceController').follow(signal)` 监听帧（`order` / `upsert` / `remove`），
     250ms 防抖后调用 `pinner.reconcile()`；效果流由 `ctx.effect` 管理，卸载时 abort + 清定时器。
  2. `buildSnapshot()` 在读取注册表前调用 `pinner.hasStaleOrder()`（只读比较
     `desiredOrder(existingIds,pinnedOrder)` 与当前顺序），不一致就先 `reconcile()`，保证任何一次
     快照/面板刷新看到的顺序都是「置顶块在前」。
- `inject` 增加 `workspaceController`。
- **测试**：host-contract 新增 3 条断言（follow `order` 帧修复顺序、快照兜底修复顺序、修复走
  `insertBefore`），全套 **ALL PASSED**；client 88 checks failed 0。

### v2.1.4（气泡菜单收敛为单一「工作区配置」入口）

- **变更**：原生工作区气泡菜单不再有「设置备注… / 设置标题颜色（子菜单）/ 设置模型…」三项，
  合并为**一项「工作区配置」**（id `config`，icon key `workspace-toolkit.icon`），
  `run → openPanelField(ctx, workspaceId, '')`（打开面板、滚动并高亮该工作区，不强制聚焦某个输入框）。
  「置顶 / 取消置顶」保留为独立项（原生 `workspace.pin` / `workspace.unpin` 图标）。
- **变更**：`contextMenu.icon` 槽只注册 `workspace-toolkit.icon` 一个图标；
  删除 `IconMenuNote` / `IconMenuColor` / `IconMenuModel` / `swatchGlyph` / `IconColorReset` 五个已无用的工厂。
  颜色选择仍保留在配置面板内（8 个矩形色块 + 默认颜色 + 自定义色值）。
- **变更**：命名统一为「工作区配置」（`settings.nav` / `settings.title` / `overview.title` / `sidebar.entry`，
  EN: `Workspace configuration`），`settings.desc` 补上备注 / 颜色 / 置顶。
- **测试**：client-render **84 checks failed 0**（菜单断言改为 `pin,config`、config 项 label/icon、无 children；
  设置页标题断言改为「工作区配置」）。host 侧未改动，仍 ALL PASSED。

### v2.2.0（自定义模型供应商管理 UI + 连通性测试）

**动机**：用户要求自定义模型（如公司内部 MaaS `co-claw`，需要 `X-UAC-APP-ID` / `X-Emp-No` 等请求头）
必须能在界面上配置，而不是写死在 profile 的 `cordis.patch.yml` 里。原生「设置 → 模型」页能声明
pi-ai 自定义路由与 API Key，但**不提供 profile `headers` 编辑器**（README 明确 headers 是部署配置）。

**设计**：插件不实现自己的 LLM 适配器，纯配置层代理 —— 通过宿主 `configEditor` 服务读写
pi-ai adapter entry（`llm-pi-ai`）的 `config.providers`，与手写 profile 补丁等价（Loader 正常
reconcile / HMR 生效）；API key 走 `credentials.set`，配置里只留 `apiKeyEnv` 引用。

**host（index.js）**

- 服务依赖：`ctx.get('configEditor')`（`entries()` / `configuration()` / `edit(entry, change)`）、
  `ctx.get('credentials')`（`describe` / `set` / `resolve`）。
- 新增 sanitize/规范化函数：`sanitizeRoute`（`^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`）、
  `deriveApiKeyEnv(route)`（`<ROUTE_UPPER>_API_KEY`）、`sanitizeHeaders`（≤20，header-name 校验，值截 512）、
  `normalizeModels`（≤40，`input` 只允许 `text|image`）、`cleanProviderPatch`（白名单字段 + baseURL 只允许 http/https）。
- `readProviderConfig()`：在 `configuration()` 里按 entry 身份（id `llm-pi-ai`，退化按 name 匹配）合并
  `inherited.providers` + `override.providers`；`providerView()` 对外只暴露
  `route/displayName/api/baseURL/headers/models/apiKeyEnv/apiKeyEnvExplicit/keyConfigured`，**永不返回密钥值**。
- `saveProvider(body)`：校验 route → 有 `apiKey` 先 `credentials.set(apiKeyEnv, key)` → `editor.edit(entry, …)`
  合并该 route（`delete:true` 时删除）；`models` 按模型 id 与旧配置合并，表单没有的模型级字段
  （`headersProfile`、`compat` 等）原样保留 → 清模型目录缓存。
- `testProvider(body)`：走 Harness 自己的 `ctx.llm.prepareCall({provider, model, maxTokens: 16})` +
  `call.stream({...call.config, messages:[user 'ping'], signal})`，`AbortSignal.timeout(20000)`，
  与会话同一条链路（含 `headersProfile` 注入、凭据解析、模型目录校验），
  返回 `{ok, route, latencyMs, detail}` 或 `{ok:false, error}`。
  成功 `detail = 'model=<id> · <finish.kind>'`；终止 `error`/`aborted` 时
  `detail = '<failure.code>: <failure.message>'`（gateway 状态码与报文在这里）；
  准备或流本身抛错（无适配器、传输失败）时给出 `error`。
- 快照新增 `customProviders`（服务缺失时 `{available:false, entryId:'llm-pi-ai', providers:[]}`）。
- 路由：`GET /providers`（列表）、`POST /providers`（保存/删除）、`POST /providers/test`（连通性）；
  `/providers` 只注册**一条** exact 路由并按 `req.method` 分派（同一 path 注册两个 handler 会互相遮蔽）。

**client（client.js）**

- 设置页新增「自定义模型」分区：列表行（显示名、route、API 协议徽标、baseURL、模型数、密钥状态点、
  编辑 / 测试 / 删除），行内编辑表单（route 编辑时只读、显示名、API 协议下拉、baseURL、
  password 型 API Key「空=不修改」、请求头 0..20 行、模型 0..40 行），保存 / 取消 / 删除二次确认，
  「测试」行内显示 `HTTP 200 · 812ms · model=…` 或后端错误原文；`available:false` 时整块禁用并提示。
- 保存成功后用响应里的 `customProviders` 刷新本地快照，并触发一次强制 `/snapshot` 刷新。

**测试**：host-contract 新增 `configEditor` / `credentials` / `fetch` 三类 mock，覆盖快照字段、GET 列表、
保存（派生 apiKeyEnv、headers 白名单、input 过滤、密钥不入配置）、删除、非法 route、三类测试结果、
服务缺失降级；全套 **ALL PASSED**。

### v2.2.1（工作区模型对「从未自选模型」的旧会话也生效）

- **变更**：`agent/created` 的来源过滤由 `source === 'startup'` 放宽为 `startup | resume`。
  恢复旧会话时，如果该会话从未记录过 `model/selection`（即一直跟随全局默认模型），
  就套用所属工作区的模型；若会话自己选过模型、已有 `requestHeader`、或属于子代理，仍然跳过。
  动机：用户在绑定 `co-claw` 之前创建的会话，恢复后仍走 DeepSeek，与「工作区已切到 co-claw」的预期不符。
- **测试**：host-contract 把旧的「resumed session keeps its own model」改为三条断言
  （无选择→套用、已选择→跳过、已有请求头→跳过），全套 **ALL PASSED**。

### v2.2.2（「展开/收起全部」图标重设计）

- **问题**：原图标是上下镜像内扣的两个 chevron（`M4 6l4-4 4 4` + `M4 10l4 4 4-4`），
  加上 1.5px 描边，在 14–16px 下会被看成叉号 ✕（用户反馈）。
- **改法**：改成**两个同向 chevron**（有收起行时两个向下 = 展开全部；全部展开时两个向上 = 收起全部），
  `viewBox 0 0 16 16`、`size 16`、`stroke-width 1.3`（对齐原生 medium 图标笔画），
  path 为 `M4.6 4.1L8 7.5l3.4-3.4` / `M4.6 8.5L8 11.9l3.4-3.4` 与 `M4.6 11.9L8 8.5l3.4 3.4` / `M4.6 7.5L8 4.1l3.4 3.4`。
- **测试**：client-render 新增 3 条断言（两个 path、两个 chevron 同向），共 **108 checks failed 0**。

### v3.0.0（重命名：workspace-model-panel → workspace-toolkit / 工作区工具箱）

- **原因**：插件能力已不止「模型 + 用量」，还包括供应商管理、左侧列表的各种改造，后续还会继续扩；
  旧名把范围说窄了。
- **改动**：包名 `@local/workspace-model-panel` → `@ylhsweet/dsh-workspace-toolkit`；Loader entry id
  `workspace-model-panel` → `workspace-toolkit`；路由前缀 `/workspace-toolkit`；locale 命名空间、
  `contextMenu.icon` key、settings.section id、CSS 类名前缀 `wmp-` → `wtk-`、data 属性
  `data-wmp` → `data-wtk`；中文显示名「工作区工具箱」（EN `Workspace toolkit`）。
- **数据迁移**：首次启动时若旧位置存在数据会自动迁移 ——
  `plugin-data/workspace-model-panel.json` → `plugin-data/workspace-toolkit.json`（旧文件保留），
  storage json backend 的旧 unit 名同样会读出并写入新 unit。
  回归测试见 `test/legacy-migration.test.mjs`。

### v3.1.0（置顶再置顶、新会话前置、执行中霓虹扫光）

- **置顶块内可再置顶**：已置顶工作区在右键菜单里显示「置顶到最前」+「取消置顶」；面板里也提供
  「置顶到最前」。`pinned: true` 对已置顶工作区同样生效，把它移到置顶块最前。
- **活动前置**：`agent/created` 的 `startup` 来源、以及 `session/event` 的 `user/message`（用户消息）都会把
  非置顶工作区移到非置顶块最前；旧会话继续发消息也生效。置顶工作区不参与，排序仍通过
  `workspaceRegistry.insertBefore` 写原生持久化顺序。
- **执行中霓虹扫光**：客户端新增 `uiSession` 服务依赖（`@deepseek-ai/dsh-client-ui-session`），
  装饰层订阅 `uiSession.sessionStatus`，任一所属会话 `running` 时给对应 `*_title` 加
  `::after` 霓虹光带（`@keyframes wtk-neon-sweep`，1.7s 循环）；`prefers-reduced-motion` 下禁用动画。
  Host 快照同时输出 `running` 作为初始/兜底状态。
- **测试**：host-contract 新增重复置顶、startup 前置、running 字段；client-render 新增
  `uiSession` 注入、菜单 `pin-top,unpin,config`、面板按钮与霓虹样式生成/移除断言；全套 **ALL PASSED**。

### v3.2.0（工作区菜单复制路径）

- **新增**：原生工作区气泡菜单追加「复制路径」「复制相对路径」两个条目，复用原生 `workspace.copy` 图标；
  绝对路径原样写入剪贴板，相对路径取工作区文件夹名（相对其父目录，与原生工作区行/同类插件一致）。
- **剪贴板**：优先 `navigator.clipboard.writeText`，不可用或被拒绝时退回 `document.execCommand('copy')`；
  结果通过 `ctx.contextMenus.notify` 提示（`workspace.pathCopied` / `workspace.pathCopyFailed`）。
- **测试**：client-render 菜单断言更新为 `pin-top,unpin,copyPath,copyRelativePath,config`，
  新增剪贴板写入与成功提示断言；全套 **ALL PASSED**。

### v3.3.0（工作区图标）

- **新增**：每个工作区可配置一个图标，内置 `github` / `gerrit` / `gitlab` / `dsh` / `open-source` / `company`
  六种；面板里以图标按钮选择（再次点击已选图标即清除），左侧工作区行直接替换原生文件夹图标。
- **数据**：记录新增 `icon` 字段，host 侧白名单校验（未知键按空串处理），快照与 `/meta` 契约同步扩展。
- **图标文件**：`icons/*.svg` 与 `client.js` 内的几何定义来自同一份数据；图形保持单色，
  跟随 `currentColor`，深/浅主题都适用；`package.json` 的 `exports` / `files` 一并暴露 `./icons/*`。
- **测试**：host-contract 覆盖六种合法键与非法键；client-render 新增图标选择器、装饰层插入顺序
  `icon→pin→note→model`、清除图标、图标文件与内联几何一致性断言；全套 **ALL PASSED**。

### v4.0.0（入口迁移 + 面板重设计，取代 4.1 的槽位方案）

- **移除设置页入口**：不再注册 `settings.section` / `settings.section.icon`，客户端槽位只剩
  `main`（keyed `workspace-toolkit`）与 `contextMenu.icon`。设置页里不再出现本插件。
- **新增表头入口**：装饰层在 `[class*="_sectionHeader"]` 内、`[class*="_searchSlot"]` **之前**追加
  `button[data-wtk="panel-entry"]`（28×28，插件图标，label 走 `panel.entry`），点击 `ctx.layout.selectPanel('workspace-toolkit')`。
  收起态（rail，无 searchSlot）不插入；卸载时随其它 `[data-wtk]` 节点一并移除。
- **面板重设计**：`main` 面板拆为三个标签页：
  1. `workspaces`：主从布局。左侧搜索框 + 工作区列表（`button[data-wtk-pick]`），右侧只渲染当前工作区
     `WorkspaceDetail`（`section[data-wtk-ws]`）：模型（目录下拉 / 自定义厂商+模型）、备注、图标、颜色、置顶、用量。
  2. `providers`：原设置页的自定义供应商 CRUD 与连通性测试。
  3. `usage`：全局汇总卡片 + 按工作区表格。
  焦点通道（右键菜单「工作区配置」）切到 `workspaces` 标签并选中目标工作区，`useFocusEffect` 滚动/高亮。
- **视觉**：改用 loong-claw 式编辑排版：等宽大写 kicker（`01 / MODEL`、`02 / APPEARANCE`、`03 / USAGE`）、
  细边框、下划线标签页、扁平按钮、数字等宽；全部颜色走 `--dsw-alias-*` 主题 token，深浅色自适应。
  `.wtk-detail` 不再 `overflow:hidden`，避免裁剪颜色气泡。
- **清理**：客户端删除 `SettingsPage` / `OverviewPage` / `createSettingsIconComponent` / `patchSettings`；
  面板统一由 `PanelPage` + `createPageComponent(ctx, store, backend, decorator)` 渲染。
- **测试**：client-render 更新为 2 个注入槽位、面板三标签页、主从选择、模型/备注/图标/颜色/用量、
  供应商 CRUD 与错误态、空态、表头入口位置与点击打开面板；147 checks failed 0。

### v4.0.1（执行中霓虹：新会话开始时也能出现）

- **问题**：`isRunning` 改为「实时状态全覆盖优先」后，只要工作区里任一会话能被 `uiSession.sessionStatus`
  读到，就不再参考快照的 `running`。新会话刚开始执行时客户端会话列表往往还没收到它的状态，而旧会话
  的实时状态都是空闲，于是霓虹被判定为不显示（任务结束后霓虹常驻的老问题修好了，新会话开始时的霓虹没了）。
- **改法**：快照按工作区新增 `runningSessionIds`（逐会话运行标记）。判定规则改为按会话粒度：
  实时状态已覆盖的会话以实时状态为准（任务结束后立刻熄灭）；实时状态缺失的会话用快照里该会话的标记兜底
  （新会话开始时正常点亮）。旧快照没有该字段时保持原整体判定。
- **快照刷新**：装饰层订阅 `uiSession.sessionStatus` 时比较「运行中会话集合」，发生变化（开始/结束执行）
  就防抖 200ms 刷新一次 `/snapshot`。快照只在启动与窗口重新可见时拉取，新建会话不在旧
  `sessionIds` 里，不刷新就无法把新会话映射到所属工作区。
- **测试**：host-contract 新增 `runningSessionIds` 断言；client-render 新增「实时状态缺失时用逐会话快照
  兜底」「新会话实时空闲后熄灭」「开始/结束执行各触发一次快照刷新」断言。

### v4.0.2（「展开/收起全部」按展开状态展示）

- **问题**：按钮原来按「是否存在收起行」决定语义，混合状态下（部分展开、部分收起）显示的是「展开全部」，
  与用户直觉不一致：已经能看到展开内容时，更常见的是想一键收起。
- **改法**：展示与点击都改为以「是否存在展开行」为准 —— 只要还有一个工作区展开就展示「收起全部」
  （两个向上 chevron），点击收起全部已展开行；全部行都收起后才展示「展开全部」（两个向下 chevron），
  点击展开全部收起行。
- **测试**：client-render 更新 toggle-all 断言（混合态展示收起全部、只点展开行、全收起后展示展开全部、展开全部行）。

### v4.0.3（新建工作区的菜单入口与装饰不丢失）

- **问题**：客户端快照只在启动、窗口重新可见、打开面板时拉取，新建工作区在快照里还没有记录。
  右键菜单的 `resolve` 原本对「快照里查不到的工作区」直接返回空数组，于是刚新建的工作区里
  置顶 / 复制路径 / 工作区配置全部消失（其余工作区正常）；装饰层对这类行也直接跳过，同样没有装饰。
- **改法**：`workspaceMenuActions` 不再因为快照缺少该工作区而清空菜单 —— 用目标自带的
  `workspaceId`/`path` 生成条目（置顶状态按未置顶处理），并顺带触发一次 `/snapshot` 刷新。
  装饰层每次重绘时收集「原生列表里存在、快照里没有」的工作区，按集合变化去重后防抖 200ms 刷新一次快照，
  快照到位后这一行就能补上置顶/颜色/备注/图标。仍然不轮询。
- **测试**：client-render 新增「快照缺失时菜单仍返回 pin,copyPath,copyRelativePath,config」「未知工作区按未置顶展示」
  「同一次解析只刷新一次」「没有 refresh 的降级后端仍能解析」「装饰层对快照缺失的行刷新一次且不重复刷新」断言；
  旧实现下这 5 条断言失败，修复后 177 checks failed 0。

### 429 限流自动继续（v1.1.x）

- **Host**：`DEFAULT_SETTINGS` 新增 `autoContinueOnRateLimit: false` 与 `autoContinueDelaySeconds: 5`；
  `POST /settings` 校验延迟为 0..3600 的整数秒。
  监听 `session/event` 的 `turn/end`：`reason.kind === 'error'` 且错误为 `RATE_LIMIT` / status 429 / `429 Too many requests` 时，
  等待设定秒数后通过 `ctx.get('agents').get(sessionId)` 取活跃 Agent，检查 `idle` 且 inbox 为空，
  经 `agent.runMaintenance` 调用 `agent.followup({ id, role: 'user', content: [], source: { kind: 'retry', rpcId } })`。
  `user/message`、`turn/start` 事件、关闭开关或插件卸载会取消待触发定时器；
  后台日志事件（如 `workspace/changes`、`session/title`）不取消；子代理会话跳过。
- **Client**：面板「工作区」页顶部新增自动继续开关与秒数输入（`data-wtk-auto-continue*`），写入 `/settings`。
- **测试**：host-contract 覆盖默认关闭、配置持久化与校验、触发单次继续、非限流不触发、子代理/运行中/有待处理 inbox 跳过、用户事件取消、后台日志事件不取消；
  client-render 覆盖开关/秒数渲染、保存与非法输入校验。
