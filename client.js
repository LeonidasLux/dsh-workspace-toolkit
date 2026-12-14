// 工作区工具箱 · Client half
//
// 这是一个「同进程 Client 半」：Web 端的模块加载器执行本文件时只会注册一个
// 惰性 factory（window.__ModuleLoader__.load），真正的副作用全部发生在 factory
// 被物化（require）之后的 apply 里，因此可以安全地插入样式表、注册 slot。
//
// 提供的界面：
//   1. 左侧工作区表头入口（搜索框左侧的图标按钮）：打开「工作区工具箱」面板。
//   2. 插件面板（main keyed slot）：工作区配置（模型/备注/图标/颜色/置顶）、
//      自定义模型供应商管理、按工作区汇总的 Token 用量。
//   3. 原生工作区右键菜单：置顶 / 复制路径 / 工作区配置（跳转并聚焦面板）。
//   4. 原生工作区区域的「追加式装饰层」：只在原生节点内部 append 自建节点，
//      不注册、不替换原生工作区区域，也不修改原生 React 树与节点属性。
window.__ModuleLoader__.load({
  id: '@ylhsweet/dsh-workspace-toolkit',
  factory: function (require) {
    'use strict'
    var PKG_ID = '@ylhsweet/dsh-workspace-toolkit'
    var NS = 'workspace-toolkit'
    var ROUTE_PREFIX = '/workspace-toolkit'
    var PANEL_ID = 'workspace-toolkit'
    var STYLE_ID = PKG_ID + ':styles'
    var DECO_STYLE_ID = 'workspace-toolkit:decorator'
    var inject = ['slots', 'locale', 'layout', 'contextMenus', 'uiSession', 'uiSession.sessionStatus']
    var module = { exports: {} }
    var React = null
    try {
      React = require('react')
    } catch (error) {
      React = null
    }
    function h() {
      return React.createElement.apply(null, arguments)
    }

    // ------------------------------------------------------------ 词典
    var ZH = {
      'sidebar.section': '工作区',
      'sidebar.expandAll': '展开全部',
      'sidebar.collapseAll': '收起全部',
      'panel.entry': '工作区工具箱',
      'panel.title': '工作区工具箱',
      'panel.desc': '在一个面板里完成工作区模型、备注、图标、标题颜色与置顶配置，并查看 Token 用量和自定义模型供应商。',
      'panel.kicker': 'WORKSPACE TOOLKIT',
      'panel.tabs.workspaces': '工作区',
      'panel.tabs.providers': '模型供应商',
      'panel.tabs.usage': '用量',
      'panel.filter': '筛选工作区…',
      'panel.filterEmpty': '没有匹配的工作区。',
      'panel.pickHint': '从左侧选择一个工作区进行配置。',
      'panel.workspaceCount': '{count} 个工作区',
      'panel.section.model': '模型',
      'panel.section.appearance': '外观',
      'panel.section.usage': '用量',
      'panel.hint.model': '只对之后新建或恢复、且未自选模型的会话生效，不修改已有会话。',
      'panel.hint.custom': '用于未出现在模型目录里的厂商或模型。',
      'panel.hint.appearance': '备注、图标和标题颜色只影响左侧列表展示。',
      'autoCollapse.title': '自动折叠不活跃工作区',
      'autoCollapse.hint': '超过设定天数没有新会话的工作区会视为不活跃并从左侧列表折叠隐藏；置顶工作区除外。0 = 关闭。',
      'autoCollapse.days': '天',
      'autoCollapse.save': '保存',
      'autoCollapse.invalid': '请输入 0–3650 之间的天数',
      'autoCollapse.saved': '已保存',
      'autoContinue.title': '429 限流后自动继续',
      'autoContinue.hint': '会话运行失败且错误为 429 Too many requests（RATE_LIMIT）时，等待设定秒数后自动请求继续生成。默认关闭。',
      'autoContinue.enabled': '自动继续',
      'autoContinue.seconds': '秒',
      'autoContinue.save': '保存',
      'autoContinue.invalid': '请输入 0–3600 之间的秒数',
      'autoContinue.saved': '已保存',
      'decorator.showOld': '显示不活跃工作区（{count}）',
      'decorator.hideOld': '隐藏不活跃工作区',
      'panel.hint.providers': '保存后写入宿主 pi-ai 适配器，可直接在工作区模型里选择。',
      'panel.updated': '更新于 {time}',
      'panel.summary': '全局汇总',
      'panel.usageTitle': 'Token 用量',
      'panel.workspacesEmpty': '还没有工作区。',
      'panel.workspacesCount': '工作区数',
      'workspace.model': '工作区模型',
      'workspace.note': '备注',
      'workspace.color': '标题颜色',
      'workspace.colorCustom': '自定义色值（可选）',
      'workspace.icon': '图标',
      'icon.none': '无图标',
      'icon.github': 'GitHub',
      'icon.gerrit': 'Gerrit',
      'icon.gitlab': 'GitLab',
      'icon.dsh': 'DSH 插件',
      'icon.openSource': '开源项目',
      'icon.company': '公司项目',
      'workspace.pin': '置顶工作区',
      'workspace.pinTop': '置顶到最前',
      'workspace.unpin': '取消置顶',
      'workspace.copyPath': '复制路径',
      'workspace.copyRelativePath': '复制相对路径',
      'workspace.pathCopied': '已复制路径',
      'workspace.pathCopyFailed': '复制路径失败',
      'swatch.blue': '蓝色',
      'swatch.green': '绿色',
      'swatch.amber': '琥珀色',
      'swatch.red': '红色',
      'swatch.violet': '紫色',
      'swatch.cyan': '青色',
      'swatch.pink': '粉色',
      'swatch.gray': '灰色',
      'workspace.colorInvalid': '无效颜色：只支持 #rgb、#rrggbb、rgb()、hsl() 或 var(--dsw-*)',
      'workspace.clearColor': '默认颜色',
      'model.followDefault': '跟随当前模型（{model}）',
      'model.followCurrent': '跟随当前模型',
      'model.followShort': '跟随当前',
      'model.custom': '自定义模型',
      'model.customProvider': '厂商 ID，例如 openai / deepseek',
      'model.customModel': '模型 ID，例如 gpt-4o',
      'model.apply': '应用',
      'model.invalid': '请填写厂商 ID 与模型 ID',
      'note.placeholder': '例如：主力项目',
      'refresh': '刷新',
      'tokens.input': '输入',
      'tokens.output': '输出',
      'tokens.total': '合计',
      'tokens.cacheRead': '缓存读',
      'tokens.cacheWrite': '缓存写',
      'tokens.reasoning': '推理',
      'tokens.sessions': '会话数',
      'pinned': '已置顶',
      'decorator.modelTitle': '该工作区配置的模型',
      'decorator.toggleExpand': '展开全部工作区',
      'decorator.toggleCollapse': '收起全部工作区',
      'status.loading': '加载中…',
      'status.loadFailed': '加载失败：{message}',
      'action.failed': '操作失败：{message}',
      'note.paren': '（{note}）',
      'workspace.config': '工作区配置',
      'action.failedShort': '操作失败',
      'providers.title': '自定义模型供应商',
      'providers.desc': '添加任意 OpenAI / Anthropic 兼容的自定义模型（可带自定义请求头）。保存后可在工作区「模型」里选择；配置写入宿主 pi-ai 适配器，插件不内置任何厂商。',
      'providers.add': '添加供应商',
      'providers.empty': '还没有自定义供应商。',
      'providers.unavailable': '当前宿主未提供 configEditor 服务，无法管理自定义模型供应商。',
      'providers.route': '供应商 ID',
      'providers.routeHint': '仅限字母、数字、点、下划线与连字符，最长 64 个字符',
      'providers.routeLocked': '保存后不可修改供应商 ID',
      'providers.displayName': '显示名称',
      'providers.api': 'API 类型',
      'providers.apiChatCompletions': 'OpenAI Chat Completions',
      'providers.apiResponses': 'OpenAI Responses',
      'providers.apiAnthropic': 'Anthropic Messages',
      'providers.baseURL': 'Base URL',
      'providers.baseURLHint': '留空表示使用适配器默认地址',
      'providers.apiKey': 'API Key',
      'providers.apiKeyConfiguredPlaceholder': '已配置（留空不修改）',
      'providers.apiKeyPlaceholder': '填写 API Key',
      'providers.apiKeyEnvHint': '密钥保存到宿主凭据库，配置中只保留引用：{name}',
      'providers.headers': '请求头',
      'providers.addHeader': '添加请求头',
      'providers.headerName': '名称',
      'providers.headerValue': '值',
      'providers.models': '模型',
      'providers.modelsCount': '{count} 个模型',
      'providers.addModel': '添加模型',
      'providers.modelId': '模型 ID',
      'providers.modelName': '显示名',
      'providers.contextWindow': '上下文窗口',
      'providers.maxTokens': '最大输出',
      'providers.inputType': '输入类型',
      'providers.inputText': '文本',
      'providers.inputTextImage': '文本+图片',
      'providers.save': '保存',
      'providers.cancel': '取消',
      'providers.edit': '编辑',
      'providers.test': '测试',
      'providers.delete': '删除',
      'providers.confirmDelete': '确认删除',
      'providers.saved': '已保存，模型目录稍后刷新',
      'providers.deleted': '已删除，模型目录稍后刷新',
      'providers.testing': '测试中…',
      'providers.testOk': '{latency}ms · {detail}',
      'providers.testFail': '{latency}ms · {error}',
      'providers.testNetwork': '请求失败：{error}',
      'providers.validationRoute': '请填写合法的供应商 ID（字母、数字、点、下划线、连字符）',
      'providers.validationModels': '至少填写一个模型 ID',
      'providers.validationBaseURL': 'Base URL 必须以 http:// 或 https:// 开头',
      'providers.keyConfigured': '密钥已配置',
      'providers.keyMissing': '密钥未配置',
    }
    var EN = {
      'sidebar.section': 'Workspaces',
      'sidebar.expandAll': 'Expand all',
      'sidebar.collapseAll': 'Collapse all',
      'panel.entry': 'Workspace toolkit',
      'panel.title': 'Workspace toolkit',
      'panel.desc': 'Configure each workspace model, note, icon, title color and pinning in one panel, then review token usage and custom providers.',
      'panel.kicker': 'WORKSPACE TOOLKIT',
      'panel.tabs.workspaces': 'Workspaces',
      'panel.tabs.providers': 'Model providers',
      'panel.tabs.usage': 'Usage',
      'panel.filter': 'Filter workspaces…',
      'panel.filterEmpty': 'No matching workspaces.',
      'panel.pickHint': 'Pick a workspace on the left to configure it.',
      'panel.workspaceCount': '{count} workspace(s)',
      'panel.section.model': 'Model',
      'panel.section.appearance': 'Appearance',
      'panel.section.usage': 'Usage',
      'panel.hint.model': 'Applies only to sessions created or resumed later without their own model choice; existing sessions stay untouched.',
      'panel.hint.custom': 'For providers or models that are not in the model catalog.',
      'panel.hint.appearance': 'Notes, icons and title colors only change how the left list looks.',
      'autoCollapse.title': 'Auto-collapse inactive workspaces',
      'autoCollapse.hint': 'Workspaces with no new session for longer than this are treated as inactive and collapsed out of the sidebar list; pinned workspaces are excluded. 0 = off.',
      'autoCollapse.days': 'days',
      'autoCollapse.save': 'Save',
      'autoCollapse.invalid': 'Enter a number of days between 0 and 3650',
      'autoCollapse.saved': 'Saved',
      'autoContinue.title': 'Auto-continue after 429',
      'autoContinue.hint': 'When a turn fails with 429 Too many requests (RATE_LIMIT), wait the configured delay and automatically request continuation. Off by default.',
      'autoContinue.enabled': 'Auto-continue',
      'autoContinue.seconds': 's',
      'autoContinue.save': 'Save',
      'autoContinue.invalid': 'Enter a number of seconds between 0 and 3600',
      'autoContinue.saved': 'Saved',
      'decorator.showOld': 'Show inactive workspaces ({count})',
      'decorator.hideOld': 'Hide inactive workspaces',
      'panel.hint.providers': 'Saved into the host pi-ai adapter and selectable as a workspace model right away.',
      'panel.updated': 'Updated {time}',
      'panel.summary': 'Global summary',
      'panel.usageTitle': 'Token usage',
      'panel.workspacesEmpty': 'No workspaces yet.',
      'panel.workspacesCount': 'Workspaces',
      'workspace.model': 'Workspace model',
      'workspace.note': 'Note',
      'workspace.color': 'Title color',
      'workspace.colorCustom': 'Custom value (optional)',
      'workspace.icon': 'Icon',
      'icon.none': 'No icon',
      'icon.github': 'GitHub',
      'icon.gerrit': 'Gerrit',
      'icon.gitlab': 'GitLab',
      'icon.dsh': 'DSH plugin',
      'icon.openSource': 'Open source',
      'icon.company': 'Company project',
      'workspace.pin': 'Pin workspace',
      'workspace.pinTop': 'Move to top of pinned',
      'workspace.unpin': 'Unpin workspace',
      'workspace.copyPath': 'Copy path',
      'workspace.copyRelativePath': 'Copy relative path',
      'workspace.pathCopied': 'Path copied',
      'workspace.pathCopyFailed': 'Failed to copy path',
      'swatch.blue': 'Blue',
      'swatch.green': 'Green',
      'swatch.amber': 'Amber',
      'swatch.red': 'Red',
      'swatch.violet': 'Violet',
      'swatch.cyan': 'Cyan',
      'swatch.pink': 'Pink',
      'swatch.gray': 'Gray',
      'workspace.colorInvalid': 'Invalid color: use #rgb, #rrggbb, rgb(), hsl() or var(--dsw-*)',
      'workspace.clearColor': 'Default color',
      'model.followDefault': 'Follow current model ({model})',
      'model.followCurrent': 'Follow the current model',
      'model.followShort': 'Following',
      'model.custom': 'Custom model',
      'model.customProvider': 'Provider id, e.g. openai / deepseek',
      'model.customModel': 'Model id, e.g. gpt-4o',
      'model.apply': 'Apply',
      'model.invalid': 'Fill in both the provider id and the model id',
      'note.placeholder': 'e.g. main project',
      'refresh': 'Refresh',
      'tokens.input': 'Input',
      'tokens.output': 'Output',
      'tokens.total': 'Total',
      'tokens.cacheRead': 'Cache read',
      'tokens.cacheWrite': 'Cache write',
      'tokens.reasoning': 'Reasoning',
      'tokens.sessions': 'Sessions',
      'pinned': 'Pinned',
      'decorator.modelTitle': 'Model configured for this workspace',
      'decorator.toggleExpand': 'Expand all workspaces',
      'decorator.toggleCollapse': 'Collapse all workspaces',
      'status.loading': 'Loading…',
      'status.loadFailed': 'Failed to load: {message}',
      'action.failed': 'Action failed: {message}',
      'note.paren': ' ({note})',
      'workspace.config': 'Workspace configuration',
      'action.failedShort': 'Action failed',
      'providers.title': 'Custom model providers',
      'providers.desc': 'Add any OpenAI / Anthropic compatible custom model (optionally with custom request headers). After saving, pick it under a workspace "Model"; the configuration is written into the host pi-ai adapter — the plugin ships no vendors itself.',
      'providers.add': 'Add provider',
      'providers.empty': 'No custom providers yet.',
      'providers.unavailable': 'This host does not expose the configEditor service, so custom providers cannot be managed here.',
      'providers.route': 'Provider ID',
      'providers.routeHint': 'Letters, digits, dots, underscores and hyphens only; up to 64 characters',
      'providers.routeLocked': 'Provider ID cannot be changed after saving',
      'providers.displayName': 'Display name',
      'providers.api': 'API type',
      'providers.apiChatCompletions': 'OpenAI Chat Completions',
      'providers.apiResponses': 'OpenAI Responses',
      'providers.apiAnthropic': 'Anthropic Messages',
      'providers.baseURL': 'Base URL',
      'providers.baseURLHint': 'Leave empty to use the adapter default',
      'providers.apiKey': 'API Key',
      'providers.apiKeyConfiguredPlaceholder': 'Configured (leave empty to keep)',
      'providers.apiKeyPlaceholder': 'Enter API key',
      'providers.apiKeyEnvHint': 'The key is stored in the host credential store; the config only keeps a reference: {name}',
      'providers.headers': 'Request headers',
      'providers.addHeader': 'Add header',
      'providers.headerName': 'Name',
      'providers.headerValue': 'Value',
      'providers.models': 'Models',
      'providers.modelsCount': '{count} model(s)',
      'providers.addModel': 'Add model',
      'providers.modelId': 'Model ID',
      'providers.modelName': 'Display name',
      'providers.contextWindow': 'Context window',
      'providers.maxTokens': 'Max output',
      'providers.inputType': 'Input type',
      'providers.inputText': 'Text',
      'providers.inputTextImage': 'Text + images',
      'providers.save': 'Save',
      'providers.cancel': 'Cancel',
      'providers.edit': 'Edit',
      'providers.test': 'Test',
      'providers.delete': 'Delete',
      'providers.confirmDelete': 'Confirm delete',
      'providers.saved': 'Saved. The model catalog refreshes shortly.',
      'providers.deleted': 'Deleted. The model catalog refreshes shortly.',
      'providers.testing': 'Testing…',
      'providers.testOk': '{latency}ms · {detail}',
      'providers.testFail': '{latency}ms · {error}',
      'providers.testNetwork': 'Request failed: {error}',
      'providers.validationRoute': 'Enter a valid provider ID (letters, digits, dots, underscores, hyphens)',
      'providers.validationModels': 'Add at least one model ID',
      'providers.validationBaseURL': 'Base URL must start with http:// or https://',
      'providers.keyConfigured': 'API key configured',
      'providers.keyMissing': 'API key missing',
    }

    // ------------------------------------------------------------ 样式
    var STYLE_TEXT = [
      '.wtk-root{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;height:100%;width:100%;overflow:hidden;color:var(--dsw-alias-label-primary);}',
      '.wtk-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:26px 30px 56px;}',
      '.wtk-page{display:flex;flex-direction:column;gap:20px;width:100%;max-width:1020px;margin:0 auto;padding:0;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;}',
      '.wtk-page *{box-sizing:border-box;}',
      '.wtk-page h2{margin:0;font-size:22px;line-height:30px;font-weight:600;letter-spacing:-.01em;}',
      '.wtk-page h3{margin:0;font-size:15px;line-height:22px;font-weight:600;}',
      '.wtk-page h4{margin:0;font-size:13px;line-height:20px;font-weight:600;}',
      '.wtk-page .wtk-desc{margin:0;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary);}',
      '.wtk-kicker{margin:0 0 5px;font-family:ui-monospace,SFMono-Regular,"Cascadia Mono",Consolas,monospace;font-size:10px;line-height:14px;letter-spacing:.12em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary);}',
      '.wtk-page-head{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;flex-wrap:wrap;padding-bottom:18px;border-bottom:1px solid var(--dsw-alias-border-l1);}',
      '.wtk-page-head>div:first-child{min-width:0;max-width:640px;}',
      '.wtk-page-head .wtk-desc{margin-top:6px;}',
      '.wtk-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex:0 0 auto;}',
      '.wtk-mono{font-family:ui-monospace,SFMono-Regular,"Cascadia Mono",Consolas,monospace;font-variant-numeric:tabular-nums;}',
      '.wtk-tabs{display:flex;align-items:center;gap:20px;border-bottom:1px solid var(--dsw-alias-border-l1);}',
      '.wtk-tab{position:relative;display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:0 1px;border:0;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:13px;line-height:20px;cursor:pointer;}',
      '.wtk-tab:hover{color:var(--dsw-alias-label-primary);}',
      '.wtk-tab[data-active="true"]{color:var(--dsw-alias-label-primary);font-weight:600;}',
      '.wtk-tab[data-active="true"]::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--dsw-alias-label-primary);}',
      '.wtk-tab:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;}',
      '.wtk-tab-count{font-family:ui-monospace,SFMono-Regular,"Cascadia Mono",Consolas,monospace;font-size:10px;line-height:14px;color:var(--dsw-alias-label-tertiary);}',
      '.wtk-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;cursor:pointer;white-space:nowrap;}',
      '.wtk-btn:hover{background:var(--dsw-alias-interactive-bg-hover);}',
      '.wtk-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}',
      '.wtk-btn[data-primary="true"]{border-color:transparent;background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground);}',
      '.wtk-btn[data-primary="true"]:hover{background:var(--dsw-alias-button-primary-hover);}',
      '.wtk-btn[data-danger="true"]{color:var(--dsw-alias-state-error-primary);}',
      '.wtk-btn:disabled{opacity:.5;cursor:not-allowed;}',
      '.wtk-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;flex:0 0 auto;}',
      '.wtk-icon-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}',
      '.wtk-icon-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}',
      '.wtk-hint{margin:0;font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary);}',
      '.wtk-error{margin:0;color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px;word-break:break-word;}',
      '.wtk-empty{padding:14px 0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;}',
      '.wtk-chip{display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-xs);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px;white-space:nowrap;}',
      '.wtk-chip[data-brand="true"]{border-color:var(--dsw-alias-border-l3);color:var(--dsw-alias-label-primary);}',
      '.wtk-split{display:grid;grid-template-columns:minmax(200px,268px) minmax(0,1fr);gap:22px;align-items:start;}',
      '.wtk-auto{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);}',
      '.wtk-auto-main{display:flex;flex-direction:column;gap:2px;min-width:0;}',
      '.wtk-auto-controls{display:flex;align-items:center;gap:6px;flex:0 0 auto;}',
      '.wtk-auto-controls .wtk-input{width:84px;flex:0 0 84px;}',
      '.wtk-auto-controls .wtk-hint{white-space:nowrap;}',
      '.wtk-auto-continue-toggle{display:inline-flex;align-items:center;gap:5px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap;cursor:pointer;}',
      '.wtk-master{display:flex;flex-direction:column;gap:10px;min-width:0;position:sticky;top:0;}',
      '.wtk-master-head{display:flex;align-items:center;justify-content:space-between;gap:8px;}',
      '.wtk-master-head span{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);}',
      '.wtk-search{position:relative;}',
      '.wtk-search .wtk-input{padding-left:28px;}',
      '.wtk-search svg{position:absolute;left:8px;top:50%;transform:translateY(-50%);color:var(--dsw-alias-label-tertiary);pointer-events:none;}',
      '.wtk-ws-list{display:flex;flex-direction:column;gap:2px;max-height:min(58vh,560px);overflow-y:auto;padding-right:2px;}',
      '.wtk-ws-item{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;padding:6px 9px;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;min-width:0;}',
      '.wtk-ws-item:hover{background:var(--dsw-alias-interactive-bg-hover);}',
      '.wtk-ws-item:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px;}',
      '.wtk-ws-item[data-active="true"]{background:var(--dsw-alias-interactive-bg-hover-solid);box-shadow:inset 2px 0 0 var(--dsw-alias-label-primary);}',
      '.wtk-ws-item-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px;}',
      '.wtk-ws-item-title{font-size:13px;line-height:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.wtk-ws-item-sub{font-size:11px;line-height:15px;color:var(--dsw-alias-label-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.wtk-ws-item-icon{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:18px;color:var(--dsw-alias-label-tertiary);}',
      '.wtk-detail{border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);min-width:0;}',
      '.wtk-detail[data-wtk-flash="1"]{box-shadow:0 0 0 2px var(--dsw-alias-brand-primary);transition:box-shadow .2s;}',
      '.wtk-detail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:16px 18px 15px;border-bottom:1px solid var(--dsw-alias-border-l1);}',
      '.wtk-detail-id{display:flex;align-items:center;gap:10px;min-width:0;}',
      '.wtk-detail-titles{min-width:0;}',
      '.wtk-detail-title{margin:0;font-size:17px;line-height:24px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.wtk-detail-sub{margin-top:2px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.wtk-detail-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;}',
      '.wtk-block{display:flex;flex-direction:column;gap:12px;padding:16px 18px 18px;}',
      '.wtk-block+.wtk-block{border-top:1px solid var(--dsw-alias-border-l1);}',
      '.wtk-block-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;}',
      '.wtk-block-head-text{min-width:0;}',
      '.wtk-block-head .wtk-kicker{margin-bottom:2px;}',
      '.wtk-control-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;align-items:start;}',
      '.wtk-field{display:flex;flex-direction:column;gap:5px;min-width:0;}',
      '.wtk-field>label{font-size:11px;line-height:15px;color:var(--dsw-alias-label-secondary);}',
      '.wtk-field-action{align-self:flex-end;}',
      '.wtk-input,.wtk-select{width:100%;height:30px;padding:0 9px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;}',
      '.wtk-select{padding-right:26px;}',
      '.wtk-input::placeholder{color:var(--dsw-alias-label-tertiary);}',
      '.wtk-input:hover,.wtk-select:hover{border-color:var(--dsw-alias-border-l3);}',
      '.wtk-input:focus-visible,.wtk-select:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}',
      '.wtk-tokens-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}',
      '.wtk-swatches{display:flex;flex-wrap:wrap;align-items:center;gap:6px;}',
      '.wtk-swatch{width:22px;height:22px;padding:0;border:2px solid transparent;border-radius:var(--dsw-radius-xs);cursor:pointer;}',
      '.wtk-swatch[data-active="true"]{border-color:var(--dsw-alias-label-primary);}',
      '.wtk-swatch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;}',
      '.wtk-icons{display:flex;flex-wrap:wrap;gap:6px;}',
      '.wtk-icon-choice{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;font:inherit;font-size:11px;}',
      '.wtk-icon-choice[data-text="true"]{width:auto;padding:0 8px;}',
      '.wtk-icon-choice:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}',
      '.wtk-icon-choice[data-active="true"]{border-color:var(--dsw-alias-label-primary);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover);}',
      '.wtk-icon-choice:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}',
      '.wtk-ws-icon{display:inline-flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary);flex:0 0 auto;}',
      '.wtk-color-field{position:relative;}',
      '.wtk-swatch-custom{border-color:transparent;background:conic-gradient(#e05d5d,#e0a63c,#2fb67c,#3bb4c4,#4f8cff,#a06bf0,#d377b8,#e05d5d);}',
      '.wtk-swatch-custom[data-active="true"]{border-color:var(--dsw-alias-label-primary);}',
      '.wtk-color-pop{position:absolute;top:calc(100% + 6px);left:0;z-index:30;display:flex;flex-direction:column;gap:10px;width:228px;padding:12px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);box-shadow:0 16px 40px rgba(0,0,0,.18);}',
      '.wtk-color-body{display:flex;gap:8px;}',
      '.wtk-color-square{position:relative;flex:1 1 auto;height:132px;border-radius:var(--dsw-radius-sm);cursor:crosshair;touch-action:none;background:linear-gradient(to right,#f00 0%,#ff0 16.66%,#0f0 33.33%,#0ff 50%,#00f 66.66%,#f0f 83.33%,#f00 100%);}',
      '.wtk-color-square-saturation{position:absolute;inset:0;border-radius:var(--dsw-radius-sm);background:linear-gradient(to bottom,rgba(255,255,255,0),#fff);pointer-events:none;}',
      '.wtk-color-square-value{position:absolute;inset:0;border-radius:var(--dsw-radius-sm);background:#000;pointer-events:none;}',
      '.wtk-color-cursor{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.4);pointer-events:none;}',
      '.wtk-color-preview{flex:0 0 20px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);}',
      '.wtk-color-value{width:100%;height:14px;padding:0;border:0;border-radius:999px;appearance:none;-webkit-appearance:none;cursor:pointer;}',
      '.wtk-color-value::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;border:1px solid rgba(0,0,0,.3);border-radius:50%;background:#fff;box-shadow:0 0 0 1px rgba(255,255,255,.7);}',
      '.wtk-color-value::-moz-range-thumb{width:12px;height:12px;border:1px solid rgba(0,0,0,.3);border-radius:50%;background:#fff;}',
      '.wtk-color-value:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;}',
      '.wtk-color-actions{display:flex;align-items:center;justify-content:flex-end;gap:6px;}',
      '.wtk-color-hex{flex:1 1 auto;font-size:11px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary);}',
      '.wtk-stat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:1px;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-border-l1);}',
      '.wtk-stat{display:flex;flex-direction:column;gap:3px;padding:10px 12px;background:var(--dsw-alias-bg-layer-1);min-width:0;}',
      '.wtk-stat-label{font-size:10px;line-height:14px;letter-spacing:.08em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary);}',
      '.wtk-stat-value{font-family:ui-monospace,SFMono-Regular,"Cascadia Mono",Consolas,monospace;font-size:16px;line-height:20px;font-weight:600;font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.wtk-table{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums;}',
      '.wtk-table th{text-align:right;padding:8px;border-bottom:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary);font-size:10px;line-height:14px;font-weight:500;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;}',
      '.wtk-table td{padding:9px 8px;text-align:right;border-bottom:1px solid var(--dsw-alias-border-l1);vertical-align:top;}',
      '.wtk-table th:first-child,.wtk-table td:first-child{text-align:left;}',
      '.wtk-table tbody tr:hover td{background:var(--dsw-alias-interactive-bg-hover);}',
      '.wtk-table tr[data-total="true"] td{font-weight:600;background:var(--dsw-alias-bg-layer-2);}',
      '.wtk-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary);}',
      '.wtk-visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;}',
      '.wtk-surface{border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);overflow:hidden;}',
      '.wtk-row-title{font-size:13px;line-height:18px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.wtk-row-sub{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.wtk-providers{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);overflow:hidden;}',
      '.wtk-providers-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:16px 18px;border-bottom:1px solid var(--dsw-alias-border-l1);}',
      '.wtk-providers-body{padding:2px 18px 18px;}',
      '.wtk-provider-block{padding:14px 0;border-bottom:1px solid var(--dsw-alias-border-l1);}',
      '.wtk-provider-block:last-child{border-bottom:0;}',
      '.wtk-provider-row{display:flex;align-items:flex-start;gap:12px;}',
      '.wtk-provider-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px;}',
      '.wtk-provider-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:5px;}',
      '.wtk-provider-url{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.wtk-key-dot{display:inline-block;width:7px;height:7px;border-radius:50%;flex:0 0 auto;background:var(--dsw-alias-state-error-primary);}',
      '.wtk-key-dot[data-on="true"]{background:var(--dsw-alias-state-success-primary);}',
      '.wtk-provider-form{display:flex;flex-direction:column;gap:14px;margin-top:12px;padding:14px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-2);}',
      '.wtk-form-section{display:flex;flex-direction:column;gap:8px;}',
      '.wtk-form-label{font-family:ui-monospace,SFMono-Regular,"Cascadia Mono",Consolas,monospace;font-size:10px;line-height:14px;letter-spacing:.1em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary);}',
      '.wtk-provider-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;}',
      '.wtk-provider-rows{display:flex;flex-direction:column;gap:6px;}',
      '.wtk-edit-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}',
      '.wtk-edit-row .wtk-input,.wtk-edit-row .wtk-select{flex:1 1 140px;min-width:110px;width:auto;}',
      '.wtk-edit-row .wtk-input.wtk-num{flex:0 0 104px;min-width:104px;}',
      '.wtk-edit-row .wtk-select.wtk-input-select{flex:0 0 132px;min-width:132px;}',
      '.wtk-form-footer{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
      '.wtk-notice{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-state-success-primary);}',
      '.wtk-test-line{margin-top:4px;font-size:11px;line-height:17px;color:var(--dsw-alias-label-secondary);word-break:break-word;}',
      '.wtk-test-line[data-ok="false"]{color:var(--dsw-alias-state-error-primary);}',
      '@media (max-width:760px){.wtk-split{grid-template-columns:1fr;}.wtk-master{position:static;}.wtk-ws-list{max-height:220px;}}',
      '/* 追加式装饰层：只影响自建节点与标题行布局，不覆盖原生节点属性。 */',
      '[role="treeitem"][data-row-key^="workspace:"] [class*="_projectText"]{flex-direction:row;align-items:baseline;gap:4px;overflow:hidden;}',
      '[role="treeitem"][data-row-key^="workspace:"] [class*="_title"]{flex:0 1 auto;}',
      'span[data-wtk="note"]{flex:0 1 auto;min-width:0;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:20px;color:var(--dsw-alias-label-tertiary);}',
      'span[data-wtk="pin"]{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;color:var(--dsw-alias-brand-primary);}',
      'span[data-wtk="icon"]{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;color:inherit;}',
      'span[data-wtk="model"]{flex:0 0 auto;max-width:104px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;line-height:20px;color:var(--dsw-alias-label-tertiary);}',
      'button[data-wtk="toggle-all"]{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;flex:0 0 auto;}',
      'button[data-wtk="toggle-all"]:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}',
      'button[data-wtk="toggle-all"]:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px;}',
      'button[data-wtk="old-toggle"]{display:flex;align-items:center;justify-content:flex-start;width:100%;min-height:28px;margin-top:4px;padding:0 8px;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:11px;line-height:16px;text-align:left;cursor:pointer;white-space:nowrap;}',
      'button[data-wtk="old-toggle"]:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}',
      'button[data-wtk="old-toggle"]:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px;}',
      'button[data-wtk="panel-entry"]{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;margin-left:auto;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;flex:0 0 auto;}',
      'button[data-wtk="panel-entry"]:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}',
      'button[data-wtk="panel-entry"]:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px;}',
      '[class*="_sectionHeader"]:has(>button[data-wtk="panel-entry"])>[class*="_searchSlot"]{margin-left:2px;}',
      '[class*="_sectionHeader"]:has([class*="_searchExpanded"])>button[data-wtk="panel-entry"]{display:none;}',
      '@keyframes wtk-neon-sweep{0%{background-position:190% 0;}100%{background-position:-90% 0;}}',
      '@media (prefers-reduced-motion:reduce){[class*="_title"]::after{animation:none!important;}}',
    ].join('\n')

    // ------------------------------------------------------------ 小工具
    function formatInt(value) {
      var n = Number(value) || 0
      return n.toLocaleString()
    }
    function formatCompact(value) {
      var n = Number(value) || 0
      if (n < 1000) return String(n)
      if (n < 1000000) {
        var k = n / 1000
        return (k >= 100 ? Math.round(k) : Math.round(k * 10) / 10) + 'k'
      }
      var m = n / 1000000
      return (m >= 100 ? Math.round(m) : Math.round(m * 10) / 10) + 'M'
    }
    function formatTime(iso) {
      if (!iso) return ''
      try {
        return new Date(iso).toLocaleString()
      } catch (error) {
        return String(iso)
      }
    }
    function emptyUsage() {
      return {
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        reasoningTokens: 0,
        sessions: 0,
      }
    }
    function workspaceUsage(workspace) {
      var usage = workspace && workspace.usage
      if (!usage || typeof usage !== 'object') return emptyUsage()
      return {
        inputTokens: Number(usage.inputTokens) || 0,
        outputTokens: Number(usage.outputTokens) || 0,
        totalTokens: Number(usage.totalTokens) || 0,
        cacheReadTokens: Number(usage.cacheReadTokens) || 0,
        cacheWriteTokens: Number(usage.cacheWriteTokens) || 0,
        reasoningTokens: Number(usage.reasoningTokens) || 0,
        sessions: Number(usage.sessions) || 0,
      }
    }
    function truncate(value, max) {
      var text = String(value == null ? '' : value)
      if (text.length <= max) return text
      return text.slice(0, Math.max(1, max - 1)) + '…'
    }
    function readJson(response) {
      return response.json().catch(function () {
        return { ok: false, error: 'invalid JSON response' }
      })
    }
    var COLOR_PATTERN = [
      /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/,
      /^rgba?\(\s*[-+0-9.%\s,]+\)$/,
      /^hsla?\(\s*[-+0-9.%\s,deg]+\)$/,
      /^var\(--dsw-[a-zA-Z0-9-]+\)$/,
    ]
    // 只接受规格里声明的颜色写法；Host 也会再校验一次，这里主要为避免注入。
    function isSafeColor(value) {
      if (typeof value !== 'string') return false
      var text = value.trim()
      if (!text) return false
      for (var i = 0; i < COLOR_PATTERN.length; i += 1) {
        if (COLOR_PATTERN[i].test(text)) return true
      }
      return false
    }
    // 每个插件实例一份共享 store：侧边栏入口 / 面板 / 装饰层都订阅它。
    function createStore() {
      var state = { phase: 'loading', error: '', snapshot: null }
      var listeners = new Set()
      return {
        get: function () { return state },
        set: function (next) {
          state = next
          listeners.forEach(function (listener) { listener() })
        },
        subscribe: function (listener) {
          listeners.add(listener)
          return function () { listeners.delete(listener) }
        },
      }
    }
    function useStoreState(store) {
      var pair = React.useState(store.get())
      var value = pair[0]
      var setValue = pair[1]
      React.useEffect(function () {
        setValue(store.get())
        return store.subscribe(function () { setValue(store.get()) })
      }, [store])
      return value
    }

    // ------------------------------------------------------------ 图标（内联 SVG，避免依赖 Client 包）
    function svg(size, children, extra) {
      return h('svg', Object.assign({
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
      }, extra || {}), children)
    }
    function IconExpandAll(props) {
      return svg(props.size || 14, [
        h('path', { key: 'a', d: 'M4 6l4-4 4 4' }),
        h('path', { key: 'b', d: 'M4 10l4 4 4-4' }),
      ])
    }
    function IconCollapseAll(props) {
      return svg(props.size || 14, [
        h('path', { key: 'a', d: 'M4 4l4 4 4-4' }),
        h('path', { key: 'b', d: 'M4 12l4-4 4 4' }),
      ])
    }
    function IconRefresh(props) {
      return svg(props.size || 14, [
        h('path', { key: 'a', d: 'M13 8a5 5 0 1 1-1.6-3.7' }),
        h('path', { key: 'b', d: 'M13 2.5V6h-3.5' }),
      ])
    }
    function IconSearch(props) {
      return svg(props.size || 14, [
        h('circle', { key: 'a', cx: 7, cy: 7, r: 4.4 }),
        h('path', { key: 'b', d: 'm10.2 10.2 3.3 3.3' }),
      ])
    }
    function PluginGlyph(props) {
      var size = props.size || 16
      return svg(size, [
        h('rect', { key: 'a', x: 2, y: 3, width: 12, height: 3.2, rx: 1 }),
        h('rect', { key: 'b', x: 2, y: 7.6, width: 12, height: 2.4, rx: 1 }),
        h('rect', { key: 'c', x: 2, y: 11.4, width: 8, height: 2.2, rx: 1 }),
      ], { strokeWidth: 1.3 })
    }

    // ------------------------------------------------------------ 工作区图标
    // 几何定义是唯一数据源：icons/*.svg 由同一份数据生成（测试校验两边一致）。
    // fill=true 的品牌标识用实心 path（24 网格）；其余为 16 网格描边图标，跟随 currentColor。
    var WORKSPACE_ICON_GROUPS = [
      {
        key: 'github', labelKey: 'icon.github', viewBox: '0 0 24 24', fill: true,
        shapes: [['path', { d: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12' }]],
      },
      {
        key: 'gerrit', labelKey: 'icon.gerrit', viewBox: '0 0 16 16',
        shapes: [
          ['path', { d: 'M3 3.2h10v7.2H8.4L5.6 13.2v-2.8H3z' }],
          ['path', { d: 'M5.8 6.8 7.4 8.4 10.4 5.4' }],
        ],
      },
      {
        key: 'gitlab', labelKey: 'icon.gitlab', viewBox: '0 0 24 24', fill: true,
        shapes: [['path', { d: 'm23.6004 9.5927-.0337-.0862L20.3.9814a.851.851 0 0 0-.3362-.405.8748.8748 0 0 0-.9997.0539.8748.8748 0 0 0-.29.4399l-2.2055 6.748H7.5375l-2.2057-6.748a.8573.8573 0 0 0-.29-.4412.8748.8748 0 0 0-.9997-.0537.8585.8585 0 0 0-.3362.4049L.4332 9.5015l-.0325.0862a6.0657 6.0657 0 0 0 2.0119 7.0105l.0113.0087.03.0213 4.976 3.7264 2.462 1.8633 1.4995 1.1321a1.0085 1.0085 0 0 0 1.2197 0l1.4995-1.1321 2.4619-1.8633 5.006-3.7489.0125-.01a6.0682 6.0682 0 0 0 2.0094-7.003z' }]],
      },
      {
        key: 'dsh', labelKey: 'icon.dsh', viewBox: '0 0 16 16',
        shapes: [
          ['path', { d: 'M6.3 1.5v3.5M9.7 1.5v3.5' }],
          ['path', { d: 'M3.8 5h8.4v3.1a2.6 2.6 0 0 1-2.6 2.6H6.4a2.6 2.6 0 0 1-2.6-2.6z' }],
          ['path', { d: 'M8 10.7v3.8' }],
        ],
      },
      {
        key: 'open-source', labelKey: 'icon.openSource', viewBox: '0 0 16 16',
        shapes: [
          ['path', { d: 'M8 1.6 13.6 4.8v6.4L8 14.4 2.4 11.2V4.8z' }],
          ['path', { d: 'M6.4 6.2 4.9 8l1.5 1.8M9.6 6.2 11.1 8l-1.5 1.8' }],
        ],
      },
      {
        key: 'company', labelKey: 'icon.company', viewBox: '0 0 16 16',
        shapes: [
          ['path', { d: 'M2.8 14V3.2h6.2V14M9 6.8h4.2V14M2 14h12' }],
          ['path', { d: 'M5 5.6h1.8M5 8.2h1.8M5 10.8h1.8M10.8 9h.9M10.8 11.4h.9' }],
        ],
      },
    ]
    var WORKSPACE_ICON_MAP = {}
    WORKSPACE_ICON_GROUPS.forEach(function (entry) { WORKSPACE_ICON_MAP[entry.key] = entry })
    var WORKSPACE_ICON_KEYS = WORKSPACE_ICON_GROUPS.map(function (entry) { return entry.key })
    function workspaceIconSource(key) {
      return WORKSPACE_ICON_MAP[String(key == null ? '' : key)] || null
    }
    function WorkspaceIcon(props) {
      var source = workspaceIconSource(props.icon)
      if (!source) return null
      return svg(props.size || 16, source.shapes.map(function (shape, index) {
        return h(shape[0], Object.assign({ key: index }, shape[1]))
      }), {
        viewBox: source.viewBox,
        fill: source.fill ? 'currentColor' : 'none',
        stroke: source.fill ? 'none' : 'currentColor',
      })
    }
    // ------------------------------------------------------------ 数据访问
    function createBackend(ctx, store) {
      var inflight = null
      var lastError = ''
      function applySnapshot(snapshot) {
        if (!snapshot || typeof snapshot !== 'object' || snapshot.ok !== true) return false
        lastError = ''
        store.set({ phase: 'ready', error: '', snapshot: snapshot })
        return true
      }
      async function request(path, options) {
        var response = await fetch(ROUTE_PREFIX + path, Object.assign({ cache: 'no-store' }, options || {}))
        var data = await readJson(response)
        if (!response.ok) {
          var message = (data && data.error) || ('HTTP ' + response.status)
          throw new Error(typeof message === 'string' ? message : 'HTTP ' + response.status)
        }
        return data
      }
      function refresh(withUsage) {
        if (inflight) return inflight
        inflight = request('/snapshot' + (withUsage ? '?usage=1' : ''))
          .then(function (data) {
            applySnapshot(data)
            return data
          })
          .catch(function (error) {
            lastError = String((error && error.message) || error)
            store.set({ phase: 'error', error: lastError, snapshot: store.get().snapshot })
            throw error
          })
          .finally(function () { inflight = null })
        return inflight
      }
      async function post(path, body) {
        var data = await request(path, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body || {}),
        })
        if (!data || data.ok !== true) {
          throw new Error((data && data.error) || 'request refused')
        }
        applySnapshot(data)
        return data
      }
      // 自定义模型供应商：Host 把它们写进官方 pi-ai 适配器 entry 的 config.providers。
      // GET /providers 返回 {available,entryId,providers}；POST 返回 {ok,route,removed,customProviders}，
      // 不含完整 snapshot，因此不能走通用 post()，只把 customProviders 合入本地快照。
      function applyCustomProviders(customProviders) {
        if (!customProviders || typeof customProviders !== 'object') return false
        var state = store.get()
        var current = state.snapshot
        if (!current || typeof current !== 'object' || current.ok !== true) return false
        store.set({
          phase: state.phase,
          error: state.error,
          snapshot: Object.assign({}, current, { customProviders: customProviders }),
        })
        return true
      }
      async function loadProviders() {
        var data = await request('/providers')
        if (!data || typeof data !== 'object') throw new Error('invalid providers response')
        if (data.ok === false) throw new Error(data.error || 'request refused')
        applyCustomProviders(data)
        return data
      }
      async function patchProvider(route, patch) {
        var data = await request('/providers', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ route: route, patch: patch || {} }),
        })
        if (!data || data.ok !== true) throw new Error((data && data.error) || 'request refused')
        if (data.customProviders) applyCustomProviders(data.customProviders)
        // 保存后宿主需要一次 Loader reconcile 才会把供应商注册进模型目录（通常 1–2 秒）。
        refresh(true).catch(function () { /* 目录刷新失败不影响保存结果 */ })
        return data
      }
      async function testProvider(route, model) {
        return request('/providers/test', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ route: route, model: model || '' }),
        })
      }
      return {
        refresh: refresh,
        post: post,
        patchMeta: function (workspaceId, patch) {
          return post('/meta', { workspaceId: workspaceId, patch: patch })
        },
        patchSettings: function (patch) {
          return post('/settings', { patch: patch })
        },
        loadProviders: loadProviders,
        patchProvider: patchProvider,
        testProvider: testProvider,
        applyCustomProviders: applyCustomProviders,
        get lastError() { return lastError },
      }
    }

    // ------------------------------------------------------------ 菜单 → 面板 聚焦通道
    // 右键菜单的 run 只是普通回调：写入请求后切到本插件面板；面板订阅后滚动、高亮并聚焦。
    var focusChannel = (function () {
      var value = null
      var subscribers = new Set()
      return {
        get: function () { return value },
        set: function (next) {
          value = next
          subscribers.forEach(function (fn) {
            try { fn(next) } catch (error) { /* 忽略单个订阅者错误 */ }
          })
        },
        subscribe: function (fn) {
          subscribers.add(fn)
          return function () { subscribers.delete(fn) }
        },
      }
    })()
    function useFocusRequest() {
      var pair = React.useState(focusChannel.get())
      var value = pair[0]
      var setValue = pair[1]
      React.useEffect(function () {
        return focusChannel.subscribe(function (next) { setValue(next) })
      }, [])
      return value
    }
    // 面板渲染完成后滚动到目标工作区块、短时高亮并聚焦对应输入框。
    function useFocusEffect(focusRequest) {
      React.useEffect(function () {
        if (!focusRequest || !focusRequest.workspaceId) return undefined
        var timer = null
        function applyFocus(request) {
          if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return
          var block = null
          try {
            block = document.querySelector('[data-wtk-ws="' + cssAttrEscape(request.workspaceId) + '"]')
          } catch (error) { return }
          if (!block) return
          if (typeof block.scrollIntoView === 'function') {
            try { block.scrollIntoView({ block: 'center', behavior: 'smooth' }) } catch (error) { /* 旧浏览器忽略 */ }
          }
          block.setAttribute('data-wtk-flash', '1')
          timer = setTimeout(function () {
            if (block && typeof block.removeAttribute === 'function') block.removeAttribute('data-wtk-flash')
          }, 1200)
          var field = request.field
          var input = field && typeof block.querySelector === 'function'
            ? block.querySelector('[data-wtk-field="' + field + '"]')
            : null
          if (input && typeof input.focus === 'function') {
            try { input.focus() } catch (error) { /* 忽略聚焦失败 */ }
          }
        }
        var handle = typeof requestAnimationFrame === 'function'
          ? requestAnimationFrame(function () { applyFocus(focusRequest) })
          : setTimeout(function () { applyFocus(focusRequest) }, 0)
        return function () {
          if (timer !== null) clearTimeout(timer)
          if (typeof cancelAnimationFrame === 'function' && typeof handle === 'number') cancelAnimationFrame(handle)
          else if (typeof clearTimeout === 'function') clearTimeout(handle)
        }
      }, [focusRequest && focusRequest.at])
    }
    function usageChips(usage, t) {
      var items = [
        ['tokens.input', usage.inputTokens],
        ['tokens.output', usage.outputTokens],
        ['tokens.total', usage.totalTokens],
        ['tokens.cacheRead', usage.cacheReadTokens],
        ['tokens.cacheWrite', usage.cacheWriteTokens],
        ['tokens.reasoning', usage.reasoningTokens],
        ['tokens.sessions', usage.sessions],
      ]
      return items.map(function (item) {
        return h('span', { key: item[0], className: 'wtk-chip', 'data-brand': item[0] === 'tokens.total' ? 'true' : undefined },
          t(item[0]) + ' ' + formatInt(item[1]))
      })
    }
    function isKnownModel(model, snapshot) {
      if (!model || !snapshot || !snapshot.models) return false
      var providers = snapshot.models.providers || []
      for (var i = 0; i < providers.length; i += 1) {
        if (providers[i].id !== model.provider) continue
        var models = providers[i].models || []
        for (var j = 0; j < models.length; j += 1) {
          if (models[j].id === model.model) return true
        }
      }
      return false
    }
    // 工作区标题上的模型标签展示模型显示名（catalog 的 name），找不到再退回模型 ID。
    function modelDisplayName(model, snapshot) {
      if (!model || !model.model) return ''
      var providerId = model.provider
      var modelId = model.model
      var find = function (models) {
        for (var i = 0; i < models.length; i += 1) {
          if (models[i].id === modelId) return models[i].name || models[i].id
        }
        return ''
      }
      var providers = (snapshot && snapshot.models && snapshot.models.providers) || []
      for (var i = 0; i < providers.length; i += 1) {
        if (providers[i].id !== providerId) continue
        var hit = find(providers[i].models || [])
        if (hit) return hit
      }
      var custom = (snapshot && snapshot.customProviders && snapshot.customProviders.providers) || []
      for (var j = 0; j < custom.length; j += 1) {
        if (custom[j].route !== providerId) continue
        var customHit = find(custom[j].models || [])
        if (customHit) return customHit
      }
      return modelId
    }
    function modelOptionNodes(snapshot, t) {
      var providers = (snapshot && snapshot.models && snapshot.models.providers) || []
      var nodes = [
        h('option', { key: 'follow', value: 'follow' }, t('model.followCurrent')),
        h('option', { key: 'custom', value: 'custom' }, t('model.custom')),
      ]
      providers.forEach(function (provider) {
        var models = provider.models || []
        if (!models.length) return
        nodes.push(h('optgroup', { key: 'p:' + provider.id, label: provider.name || provider.id },
          models.map(function (model) {
            return h('option', { key: 'm:' + provider.id + '/' + model.id, value: 'm:' + provider.id + '/' + model.id },
              model.name || model.id)
          })))
      })
      return nodes
    }
    // 颜色块：菜单与面板共用；展示用本地化颜色名 + 色块，不暴露色号。
    var SWATCHES = [
      { value: '#4f8cff', key: 'swatch.blue' },
      { value: '#2fb67c', key: 'swatch.green' },
      { value: '#e0a63c', key: 'swatch.amber' },
      { value: '#e05d5d', key: 'swatch.red' },
      { value: '#a06bf0', key: 'swatch.violet' },
      { value: '#3bb4c4', key: 'swatch.cyan' },
      { value: '#d377b8', key: 'swatch.pink' },
      { value: '#8a8f98', key: 'swatch.gray' },
    ]
    var COLOR_SWATCHES = SWATCHES.map(function (entry) { return entry.value })
    var DEFAULT_RGB = { r: 79, g: 140, b: 255 }
    function parseHexColor(value) {
      var match = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(String(value || '').trim())
      if (!match) return null
      var hex = match[1].toLowerCase()
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2]
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
      }
    }
    function rgbToHex(rgb) {
      function part(value) {
        var text = Math.max(0, Math.min(255, Math.round(Number(value) || 0))).toString(16)
        return text.length === 1 ? '0' + text : text
      }
      return '#' + part(rgb && rgb.r) + part(rgb && rgb.g) + part(rgb && rgb.b)
    }
    function isPresetColor(value) {
      return COLOR_SWATCHES.indexOf(String(value || '').trim().toLowerCase()) >= 0
    }
    function rgbToHsv(rgb) {
      var r = rgb.r / 255
      var g = rgb.g / 255
      var b = rgb.b / 255
      var max = Math.max(r, g, b)
      var min = Math.min(r, g, b)
      var delta = max - min
      var hue = 0
      if (delta) {
        if (max === r) hue = 60 * (((g - b) / delta) % 6)
        else if (max === g) hue = 60 * ((b - r) / delta + 2)
        else hue = 60 * ((r - g) / delta + 4)
      }
      if (hue < 0) hue += 360
      return { h: hue, s: max ? delta / max : 0, v: max }
    }
    function hsvToRgb(hsv) {
      var hue = (((hsv.h % 360) + 360) % 360) / 60
      var saturation = hsv.s
      var value = hsv.v
      var chroma = value * saturation
      var x = chroma * (1 - Math.abs((hue % 2) - 1))
      var m = value - chroma
      var r = 0
      var g = 0
      var b = 0
      if (hue < 1) { r = chroma; g = x }
      else if (hue < 2) { r = x; g = chroma }
      else if (hue < 3) { g = chroma; b = x }
      else if (hue < 4) { g = x; b = chroma }
      else if (hue < 5) { r = x; b = chroma }
      else { r = chroma; b = x }
      return {
        r: Math.round((r + m) * 255),
        g: Math.round((g + m) * 255),
        b: Math.round((b + m) * 255),
      }
    }

    // ------------------------------------------------------------ 面板：工作区详情
    function WorkspaceDetail(props) {
      var ws = props.workspace
      var snapshot = props.snapshot
      var backend = props.backend
      var t = props.t
      var notePair = React.useState(ws.note || '')
      var note = notePair[0]
      var setNote = notePair[1]
      var pickerPair = React.useState(false)
      var pickerOpen = pickerPair[0]
      var setPickerOpen = pickerPair[1]
      var hsvPair = React.useState(function () { return rgbToHsv(DEFAULT_RGB) })
      var hsv = hsvPair[0]
      var setHsv = hsvPair[1]
      var squareRef = React.useRef(null)
      var popRef = React.useRef(null)
      var customPair = React.useState(function () { return !!(ws.model && !isKnownModel(ws.model, snapshot)) })
      var custom = customPair[0]
      var setCustom = customPair[1]
      var providerPair = React.useState(ws.model ? ws.model.provider : '')
      var provider = providerPair[0]
      var setProvider = providerPair[1]
      var modelPair = React.useState(ws.model ? ws.model.model : '')
      var modelName = modelPair[0]
      var setModelName = modelPair[1]
      var errorPair = React.useState('')
      var actionError = errorPair[0]
      var setActionError = errorPair[1]
      React.useEffect(function () { setNote(ws.note || '') }, [ws.note])
      React.useEffect(function () {
        if (!ws.model) return
        setProvider(ws.model.provider)
        setModelName(ws.model.model)
        setCustom(!isKnownModel(ws.model, snapshot))
      }, [ws.model && ws.model.provider, ws.model && ws.model.model])
      React.useEffect(function () {
        if (!pickerOpen) return undefined
        function onPointerDown(event) {
          var target = event && event.target
          var pop = popRef.current
          if (pop && target && typeof pop.contains === 'function' && pop.contains(target)) return
          if (target && typeof target.closest === 'function' && target.closest('.wtk-color-field')) return
          setPickerOpen(false)
        }
        document.addEventListener('mousedown', onPointerDown)
        return function () { document.removeEventListener('mousedown', onPointerDown) }
      }, [pickerOpen])
      function run(promise) {
        setActionError('')
        return Promise.resolve(promise).catch(function (reason) {
          setActionError(String((reason && reason.message) || reason))
        })
      }
      function patchMeta(patch) {
        return run(backend.patchMeta(ws.workspaceId, patch))
      }
      var known = isKnownModel(ws.model, snapshot)
      var selectValue = custom ? 'custom' : (ws.model ? (known ? 'm:' + ws.model.provider + '/' + ws.model.model : 'custom') : 'follow')
      function onSelectModel(event) {
        var value = event && event.target ? event.target.value : ''
        if (value === 'follow') {
          setCustom(false)
          patchMeta({ model: null })
          return
        }
        if (value === 'custom') {
          setCustom(true)
          return
        }
        if (value.indexOf('m:') === 0) {
          var rest = value.slice(2)
          var index = rest.indexOf('/')
          if (index <= 0) return
          setCustom(false)
          patchMeta({ model: { provider: rest.slice(0, index), model: rest.slice(index + 1) } })
        }
      }
      function applyCustom() {
        var nextProvider = String(provider || '').trim()
        var nextModel = String(modelName || '').trim()
        if (!nextProvider || !nextModel) {
          setActionError(t('model.invalid'))
          return
        }
        run(backend.patchMeta(ws.workspaceId, { model: { provider: nextProvider, model: nextModel } }))
          .then(function () { setCustom(false) })
      }
      function commitNote() {
        var next = String(note || '').trim()
        if (next === String(ws.note || '').trim()) return
        patchMeta({ note: next })
      }
      function commitColor(nextValue) {
        var next = String(nextValue || '').trim()
        if (next && !isSafeColor(next)) {
          setActionError(t('workspace.colorInvalid'))
          return
        }
        setActionError('')
        patchMeta({ color: next })
      }
      function openColorPicker() {
        if (pickerOpen) { setPickerOpen(false); return }
        setHsv(rgbToHsv(parseHexColor(ws.color) || DEFAULT_RGB))
        setPickerOpen(true)
      }
      function setValueLevel(value) {
        var next = Math.max(0, Math.min(1, Number(value) / 100 || 0))
        setHsv(function (previous) {
          return { h: previous.h, s: previous.s, v: next }
        })
      }
      function updateSquareFromEvent(event) {
        var node = squareRef.current
        if (!node || typeof node.getBoundingClientRect !== 'function' || !event) return
        var rect = node.getBoundingClientRect()
        if (!rect || !rect.width || !rect.height) return
        var x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
        var y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))
        setHsv(function (previous) {
          return { h: Math.round(x * 360), s: 1 - y, v: previous.v }
        })
      }
      function startSquareDrag(event) {
        if (event && typeof event.preventDefault === 'function') event.preventDefault()
        updateSquareFromEvent(event)
        if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
        function onMove(moveEvent) { updateSquareFromEvent(moveEvent) }
        function onUp() {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
        }
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
      }
      function applyPickerColor() {
        var next = rgbToHex(hsvToRgb(hsv))
        setPickerOpen(false)
        commitColor(next)
      }
      var customColorActive = !!ws.color && !isPresetColor(ws.color)
      var hexColor = rgbToHex(hsvToRgb(hsv))
      var hueHex = rgbToHex(hsvToRgb({ h: hsv.h, s: 1, v: 1 }))
      var modeLabel = ws.model
        ? ws.model.provider + '/' + ws.model.model
        : (snapshot.defaultModel ? t('model.followDefault', { model: snapshot.defaultModel.provider + '/' + snapshot.defaultModel.model }) : t('model.followCurrent'))
      var titleText = ws.title || ws.path || ws.workspaceId
      return h('section', { className: 'wtk-detail', 'data-wtk-ws': ws.workspaceId },
        h('header', { className: 'wtk-detail-head' },
          h('div', { className: 'wtk-detail-id' },
            ws.icon ? h('span', { key: 'icon', className: 'wtk-ws-icon', 'aria-hidden': 'true' }, h(WorkspaceIcon, { icon: ws.icon, size: 20 })) : null,
            h('div', { className: 'wtk-detail-titles' },
              h('h3', { className: 'wtk-detail-title', style: ws.color && isSafeColor(ws.color) ? { color: ws.color } : undefined }, titleText),
              h('div', { className: 'wtk-detail-sub' }, ws.path || ws.workspaceId))),
          h('div', { className: 'wtk-detail-actions' },
            h('span', { className: 'wtk-chip', 'data-brand': ws.pinned ? 'true' : undefined }, ws.pinned ? t('pinned') : modeLabel),
            ws.pinned ? h('button', {
              type: 'button',
              className: 'wtk-btn',
              title: t('workspace.pinTop'),
              'aria-label': t('workspace.pinTop'),
              onClick: function () { patchMeta({ pinned: true }) },
            }, t('workspace.pinTop')) : null,
            h('button', {
              type: 'button',
              className: 'wtk-btn',
              'data-primary': ws.pinned ? undefined : 'true',
              title: ws.pinned ? t('workspace.unpin') : t('workspace.pin'),
              'aria-label': ws.pinned ? t('workspace.unpin') : t('workspace.pin'),
              'aria-pressed': ws.pinned ? 'true' : 'false',
              onClick: function () { patchMeta({ pinned: !ws.pinned }) },
            }, ws.pinned ? t('workspace.unpin') : t('workspace.pin')))),
        h('div', { className: 'wtk-block' },
          h('div', { className: 'wtk-block-head' },
            h('div', { className: 'wtk-block-head-text' },
              h('p', { className: 'wtk-kicker' }, '01 / MODEL'),
              h('h4', null, t('panel.section.model')))),
          h('div', { className: 'wtk-control-grid' },
            h('div', { className: 'wtk-field' },
              h('label', null, t('workspace.model')),
              h('select', { className: 'wtk-select', 'data-wtk-field': 'model', value: selectValue, onChange: onSelectModel },
                modelOptionNodes(snapshot, t))),
            custom ? h('div', { className: 'wtk-field', key: 'custom-provider' },
              h('label', null, t('model.customProvider')),
              h('input', {
                className: 'wtk-input', type: 'text', value: provider,
                onChange: function (event) { setProvider(event && event.target ? event.target.value : '') },
              })) : null,
            custom ? h('div', { className: 'wtk-field', key: 'custom-model' },
              h('label', null, t('model.customModel')),
              h('input', {
                className: 'wtk-input', type: 'text', value: modelName,
                onChange: function (event) { setModelName(event && event.target ? event.target.value : '') },
              })) : null,
            custom ? h('div', { className: 'wtk-field wtk-field-action', key: 'custom-apply' },
              h('button', { type: 'button', className: 'wtk-btn', 'data-primary': 'true', onClick: applyCustom }, t('model.apply'))) : null),
          h('p', { className: 'wtk-hint' }, t('panel.hint.model')),
          custom ? h('p', { className: 'wtk-hint' }, t('panel.hint.custom')) : null),
        h('div', { className: 'wtk-block' },
          h('div', { className: 'wtk-block-head' },
            h('div', { className: 'wtk-block-head-text' },
              h('p', { className: 'wtk-kicker' }, '02 / APPEARANCE'),
              h('h4', null, t('panel.section.appearance')))),
          h('div', { className: 'wtk-control-grid' },
            h('div', { className: 'wtk-field', style: { gridColumn: '1 / -1' } },
              h('label', null, t('workspace.note')),
              h('input', {
                className: 'wtk-input',
                'data-wtk-field': 'note',
                type: 'text',
                value: note,
                placeholder: t('note.placeholder'),
                onChange: function (event) { setNote(event && event.target ? event.target.value : '') },
                onBlur: commitNote,
                onKeyDown: function (event) { if (event && event.key === 'Enter') commitNote() },
              })),
            h('div', { className: 'wtk-field', style: { gridColumn: '1 / -1' } },
              h('label', null, t('workspace.icon')),
              h('div', { className: 'wtk-icons', 'data-wtk-field': 'icon' },
                h('button', {
                  key: 'none',
                  type: 'button',
                  className: 'wtk-icon-choice',
                  'data-text': 'true',
                  title: t('icon.none'),
                  'aria-label': t('icon.none'),
                  'aria-pressed': ws.icon ? 'false' : 'true',
                  'data-active': ws.icon ? undefined : 'true',
                  onClick: function () { if (ws.icon) patchMeta({ icon: '' }) },
                }, t('icon.none')),
                WORKSPACE_ICON_GROUPS.map(function (entry) {
                  var active = ws.icon === entry.key
                  return h('button', {
                    key: entry.key,
                    type: 'button',
                    className: 'wtk-icon-choice',
                    title: t(entry.labelKey),
                    'aria-label': t(entry.labelKey),
                    'aria-pressed': active ? 'true' : 'false',
                    'data-active': active ? 'true' : undefined,
                    onClick: function () { patchMeta({ icon: active ? '' : entry.key }) },
                  }, h(WorkspaceIcon, { icon: entry.key, size: 16 }))
                }))),
            h('div', { className: 'wtk-field wtk-color-field', style: { gridColumn: '1 / -1' } },
              h('label', null, t('workspace.color')),
              h('div', { className: 'wtk-swatches', 'data-wtk-field': 'color' },
                SWATCHES.map(function (entry) {
                  return h('button', {
                    key: entry.value,
                    type: 'button',
                    className: 'wtk-swatch',
                    title: t(entry.key),
                    'aria-label': t(entry.key),
                    'aria-pressed': (ws.color || '').toLowerCase() === entry.value ? 'true' : 'false',
                    'data-active': (ws.color || '').toLowerCase() === entry.value ? 'true' : undefined,
                    style: { backgroundColor: entry.value },
                    onClick: function () { commitColor(entry.value) },
                  })
                }),
                h('button', {
                  key: 'custom',
                  type: 'button',
                  className: 'wtk-swatch wtk-swatch-custom',
                  'data-wtk-swatch': 'custom',
                  title: t('workspace.colorCustom'),
                  'aria-label': t('workspace.colorCustom'),
                  'aria-pressed': customColorActive ? 'true' : 'false',
                  'aria-expanded': pickerOpen ? 'true' : 'false',
                  'data-active': customColorActive ? 'true' : undefined,
                  onClick: openColorPicker,
                }),
                h('button', {
                  key: 'reset',
                  type: 'button',
                  className: 'wtk-btn',
                  onClick: function () { commitColor('') },
                }, t('workspace.clearColor'))),
              pickerOpen ? h('div', {
                key: 'picker',
                ref: popRef,
                className: 'wtk-color-pop',
                role: 'dialog',
                'data-wtk-field': 'color-pop',
                'aria-label': t('workspace.colorCustom'),
              },
                h('div', { className: 'wtk-color-body' },
                  h('div', {
                    className: 'wtk-color-square',
                    'data-wtk-field': 'color-square',
                    'aria-label': t('workspace.color'),
                    ref: squareRef,
                    onPointerDown: startSquareDrag,
                  },
                    h('div', { className: 'wtk-color-square-saturation' }),
                    h('div', { className: 'wtk-color-square-value', style: { opacity: 1 - hsv.v } }),
                    h('div', {
                      className: 'wtk-color-cursor',
                      style: { left: (hsv.h / 360 * 100) + '%', top: ((1 - hsv.s) * 100) + '%' },
                    })),
                  h('div', { className: 'wtk-color-preview', style: { backgroundColor: hexColor } })),
                h('input', {
                  type: 'range',
                  className: 'wtk-color-value',
                  min: 0,
                  max: 100,
                  step: 1,
                  'data-wtk-channel': 'v',
                  'aria-label': t('workspace.color'),
                  value: Math.round(hsv.v * 100),
                  style: { background: 'linear-gradient(to right,#000,' + hueHex + ')' },
                  onChange: function (event) { setValueLevel(event && event.target ? event.target.value : 0) },
                }),
                h('div', { className: 'wtk-color-actions' },
                  h('span', { className: 'wtk-color-hex' }, hexColor),
                  h('button', {
                    type: 'button',
                    className: 'wtk-btn',
                    onClick: function () { setPickerOpen(false) },
                  }, t('providers.cancel')),
                  h('button', {
                    type: 'button',
                    className: 'wtk-btn',
                    'data-primary': 'true',
                    'data-wtk-apply': 'true',
                    onClick: applyPickerColor,
                  }, t('model.apply')))) : null)),
          h('p', { className: 'wtk-hint' }, t('panel.hint.appearance'))),
        h('div', { className: 'wtk-block' },
          h('div', { className: 'wtk-block-head' },
            h('div', { className: 'wtk-block-head-text' },
              h('p', { className: 'wtk-kicker' }, '03 / USAGE'),
              h('h4', null, t('panel.section.usage')))),
          h('div', { className: 'wtk-tokens-row' }, usageChips(workspaceUsage(ws), t))),
        actionError ? h('div', { className: 'wtk-block' }, h('div', { className: 'wtk-error' }, t('action.failed', { message: actionError }))) : null)
    }

    // 工作区列表 + 详情的主从布局：左侧筛选/选中，右侧只显示当前工作区的配置。
    function WorkspacesPane(props) {
      var workspaces = props.workspaces
      var snapshot = props.snapshot
      var backend = props.backend
      var t = props.t
      var notify = props.notify
      var focusRequest = props.focusRequest
      var selectedPair = React.useState('')
      var selectedId = selectedPair[0]
      var setSelectedId = selectedPair[1]
      var queryPair = React.useState('')
      var query = queryPair[0]
      var setQuery = queryPair[1]
      React.useEffect(function () {
        if (focusRequest && focusRequest.workspaceId) setSelectedId(focusRequest.workspaceId)
      }, [focusRequest && focusRequest.at])
      var byId = {}
      workspaces.forEach(function (workspace) {
        if (workspace && workspace.workspaceId) byId[workspace.workspaceId] = workspace
      })
      var activeId = byId[selectedId] ? selectedId : (workspaces[0] ? workspaces[0].workspaceId : '')
      var activeWorkspace = byId[activeId] || null
      var needle = String(query || '').trim().toLowerCase()
      var filtered = needle
        ? workspaces.filter(function (workspace) {
          return [workspace.title, workspace.path, workspace.note, workspace.workspaceId]
            .join(' ').toLowerCase().indexOf(needle) >= 0
        })
        : workspaces
      var list
      if (workspaces.length === 0) list = h('div', { className: 'wtk-empty' }, t('panel.workspacesEmpty'))
      else if (filtered.length === 0) list = h('div', { className: 'wtk-empty' }, t('panel.filterEmpty'))
      else list = h('div', { className: 'wtk-ws-list', role: 'list' },
        filtered.map(function (workspace) {
          var current = workspace.workspaceId === activeId
          return h('button', {
            key: workspace.workspaceId,
            type: 'button',
            role: 'listitem',
            className: 'wtk-ws-item',
            'data-wtk-pick': workspace.workspaceId,
            'data-active': current ? 'true' : undefined,
            'aria-current': current ? 'true' : undefined,
            onClick: function () { setSelectedId(workspace.workspaceId) },
          },
            h('span', { className: 'wtk-ws-item-icon', 'aria-hidden': 'true' },
              workspace.icon ? h(WorkspaceIcon, { icon: workspace.icon, size: 16 }) : h(PluginGlyph, { size: 16 })),
            h('span', { className: 'wtk-ws-item-main' },
              h('span', {
                className: 'wtk-ws-item-title',
                style: workspace.color && isSafeColor(workspace.color) ? { color: workspace.color } : undefined,
              }, workspace.title || workspace.path || workspace.workspaceId),
              h('span', { className: 'wtk-ws-item-sub' }, modelText(workspace, snapshot, t))),
            workspace.pinned ? h('span', { className: 'wtk-chip', 'data-brand': 'true' }, t('pinned')) : null)
        }))
      var settings = snapshot && snapshot.settings ? snapshot.settings : {}
      var currentDays = Number(settings.autoCollapseDays) || 0
      var daysPair = React.useState(String(currentDays))
      var daysDraft = daysPair[0]
      var setDaysDraft = daysPair[1]
      var autoErrorPair = React.useState('')
      var autoError = autoErrorPair[0]
      var setAutoError = autoErrorPair[1]
      var autoNoticePair = React.useState('')
      var autoNotice = autoNoticePair[0]
      var setAutoNotice = autoNoticePair[1]
      React.useEffect(function () { setDaysDraft(String(currentDays)) }, [currentDays])
      function saveAutoCollapse() {
        var days = Number(String(daysDraft).trim())
        if (!Number.isFinite(days) || days < 0 || days > 3650) {
          setAutoNotice('')
          setAutoError(t('autoCollapse.invalid'))
          return
        }
        setAutoError('')
        setAutoNotice('')
        Promise.resolve(backend.patchSettings({ autoCollapseDays: Math.floor(days) })).then(function () {
          if (!(typeof notify === 'function' && notify(t('autoCollapse.saved'), true))) {
            setAutoNotice(t('autoCollapse.saved'))
          }
        }).catch(function (reason) {
          setAutoError(t('action.failed', { message: String((reason && reason.message) || reason) }))
        })
      }
      var currentAutoContinue = settings.autoContinueOnRateLimit === true
      var currentAutoContinueSeconds = Number(settings.autoContinueDelaySeconds)
      if (!Number.isFinite(currentAutoContinueSeconds)) currentAutoContinueSeconds = 5
      var acEnabledPair = React.useState(currentAutoContinue)
      var acEnabled = acEnabledPair[0]
      var setAcEnabled = acEnabledPair[1]
      var acSecondsPair = React.useState(String(currentAutoContinueSeconds))
      var acSeconds = acSecondsPair[0]
      var setAcSeconds = acSecondsPair[1]
      var acErrorPair = React.useState('')
      var acError = acErrorPair[0]
      var setAcError = acErrorPair[1]
      var acNoticePair = React.useState('')
      var acNotice = acNoticePair[0]
      var setAcNotice = acNoticePair[1]
      React.useEffect(function () { setAcEnabled(currentAutoContinue) }, [currentAutoContinue])
      React.useEffect(function () { setAcSeconds(String(currentAutoContinueSeconds)) }, [currentAutoContinueSeconds])
      function saveAutoContinue() {
        var seconds = Number(String(acSeconds).trim())
        if (String(acSeconds).trim() === '' || !Number.isFinite(seconds) || seconds < 0 || seconds > 3600) {
          setAcNotice('')
          setAcError(t('autoContinue.invalid'))
          return
        }
        setAcError('')
        setAcNotice('')
        Promise.resolve(backend.patchSettings({
          autoContinueOnRateLimit: acEnabled === true,
          autoContinueDelaySeconds: Math.floor(seconds),
        })).then(function () {
          if (!(typeof notify === 'function' && notify(t('autoContinue.saved'), true))) {
            setAcNotice(t('autoContinue.saved'))
          }
        }).catch(function (reason) {
          setAcError(t('action.failed', { message: String((reason && reason.message) || reason) }))
        })
      }
      var autoCollapseBlock = h('div', { className: 'wtk-auto', 'data-wtk-auto': 'true' },
        h('div', { className: 'wtk-auto-main' },
          h('span', { className: 'wtk-form-label' }, t('autoCollapse.title')),
          h('span', { className: 'wtk-hint' }, t('autoCollapse.hint'))),
        h('div', { className: 'wtk-auto-controls' },
          h('input', {
            className: 'wtk-input',
            type: 'number',
            min: 0,
            max: 3650,
            step: 1,
            value: daysDraft,
            'data-wtk-auto-days': 'true',
            'aria-label': t('autoCollapse.title'),
            onChange: function (event) {
              setDaysDraft(event && event.target ? event.target.value : '')
              setAutoNotice('')
            },
            onKeyDown: function (event) {
              if (event && event.key === 'Enter') {
                if (typeof event.preventDefault === 'function') event.preventDefault()
                saveAutoCollapse()
              }
            },
          }),
          h('span', { className: 'wtk-hint' }, t('autoCollapse.days')),
          h('button', {
            type: 'button',
            className: 'wtk-btn',
            'data-wtk-auto-save': 'true',
            onClick: saveAutoCollapse,
          }, t('autoCollapse.save'))),
        autoError
          ? h('span', { className: 'wtk-error' }, autoError)
          : autoNotice ? h('span', { className: 'wtk-notice', 'data-wtk-auto-notice': 'true' }, autoNotice) : null)
      var autoContinueBlock = h('div', { className: 'wtk-auto', 'data-wtk-auto-continue': 'true' },
        h('div', { className: 'wtk-auto-main' },
          h('span', { className: 'wtk-form-label' }, t('autoContinue.title')),
          h('span', { className: 'wtk-hint' }, t('autoContinue.hint'))),
        h('div', { className: 'wtk-auto-controls' },
          h('label', { className: 'wtk-auto-continue-toggle' },
            h('input', {
              type: 'checkbox',
              checked: acEnabled === true,
              'data-wtk-auto-continue-enabled': 'true',
              onChange: function (event) {
                setAcEnabled(Boolean(event && event.target && event.target.checked))
                setAcNotice('')
              },
            }),
            h('span', null, t('autoContinue.enabled'))),
          h('input', {
            className: 'wtk-input',
            type: 'number',
            min: 0,
            max: 3600,
            step: 1,
            value: acSeconds,
            'data-wtk-auto-continue-seconds': 'true',
            'aria-label': t('autoContinue.title'),
            onChange: function (event) {
              setAcSeconds(event && event.target ? event.target.value : '')
              setAcNotice('')
            },
            onKeyDown: function (event) {
              if (event && event.key === 'Enter') {
                if (typeof event.preventDefault === 'function') event.preventDefault()
                saveAutoContinue()
              }
            },
          }),
          h('span', { className: 'wtk-hint' }, t('autoContinue.seconds')),
          h('button', {
            type: 'button',
            className: 'wtk-btn',
            'data-wtk-auto-continue-save': 'true',
            onClick: saveAutoContinue,
          }, t('autoContinue.save'))),
        acError
          ? h('span', { className: 'wtk-error' }, acError)
          : acNotice ? h('span', { className: 'wtk-notice', 'data-wtk-auto-continue-notice': 'true' }, acNotice) : null)
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } },
        autoCollapseBlock,
        autoContinueBlock,
        h('div', { className: 'wtk-split' },
          h('aside', { className: 'wtk-master' },
            h('div', { className: 'wtk-master-head' },
              h('span', null, t('panel.workspaceCount', { count: workspaces.length }))),
            h('div', { className: 'wtk-search' },
              h(IconSearch, { size: 14 }),
              h('input', {
                className: 'wtk-input',
                type: 'search',
                value: query,
                placeholder: t('panel.filter'),
                'aria-label': t('panel.filter'),
                onChange: function (event) { setQuery(event && event.target ? event.target.value : '') },
              })),
            list),
          activeWorkspace
            ? h(WorkspaceDetail, { key: activeWorkspace.workspaceId, workspace: activeWorkspace, snapshot: snapshot, backend: backend, t: t })
            : h('div', { className: 'wtk-detail' }, h('div', { className: 'wtk-empty', style: { padding: '32px 18px' } }, t('panel.pickHint')))))
    }

    // ------------------------------------------------------------ 自定义模型供应商（设置页内分区）
    var PROVIDER_APIS = ['openai-completions', 'openai-responses', 'anthropic-messages']
    var PROVIDER_API_KEYS = {
      'openai-completions': 'providers.apiChatCompletions',
      'openai-responses': 'providers.apiResponses',
      'anthropic-messages': 'providers.apiAnthropic',
    }
    var PROVIDER_ROUTE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
    function providerApiLabel(api, t) {
      return t(PROVIDER_API_KEYS[api] || 'providers.apiChatCompletions')
    }
    function emptyProviderForm() {
      return {
        editing: false,
        keyConfigured: false,
        route: '',
        displayName: '',
        api: 'openai-completions',
        baseURL: '',
        apiKey: '',
        apiKeyEnv: '',
        headers: [],
        models: [{ id: '', name: '', contextWindow: '', maxTokens: '', input: 'text' }],
      }
    }
    function providerToForm(provider) {
      var headers = []
      if (provider.headers && typeof provider.headers === 'object') {
        Object.keys(provider.headers).sort().forEach(function (name) {
          headers.push({ name: name, value: String(provider.headers[name] || '') })
        })
      }
      var models = (provider.models || []).map(function (model) {
        var input = model.input || []
        return {
          id: model.id || '',
          name: model.name || '',
          contextWindow: model.contextWindow ? String(model.contextWindow) : '',
          maxTokens: model.maxTokens ? String(model.maxTokens) : '',
          input: input.indexOf('image') >= 0 ? 'text,image' : 'text',
        }
      })
      if (!models.length) models = [{ id: '', name: '', contextWindow: '', maxTokens: '', input: 'text' }]
      return {
        editing: true,
        keyConfigured: provider.keyConfigured === true,
        route: provider.route,
        displayName: provider.displayName || '',
        api: PROVIDER_APIS.indexOf(provider.api) >= 0 ? provider.api : 'openai-completions',
        baseURL: provider.baseURL || '',
        apiKey: '',
        apiKeyEnv: provider.apiKeyEnv || '',
        headers: headers,
        models: models,
      }
    }
    function positiveInt(value) {
      var number = parseInt(String(value), 10)
      return isFinite(number) && number > 0 ? number : 0
    }
    function providerFormPatch(form) {
      var patch = {
        displayName: String(form.displayName || '').trim(),
        api: form.api,
        baseURL: String(form.baseURL || '').trim(),
      }
      var headers = {}
      var headerRows = form.headers || []
      headerRows.forEach(function (header) {
        var name = String(header.name || '').trim()
        if (!name) return
        headers[name] = String(header.value || '')
      })
      patch.headers = headers
      patch.models = (form.models || []).map(function (model) {
        var item = { id: String(model.id || '').trim() }
        var name = String(model.name || '').trim()
        if (name) item.name = name
        var contextWindow = positiveInt(model.contextWindow)
        if (contextWindow) item.contextWindow = contextWindow
        var maxTokens = positiveInt(model.maxTokens)
        if (maxTokens) item.maxTokens = maxTokens
        item.input = String(model.input || 'text') === 'text,image' ? ['text', 'image'] : ['text']
        return item
      })
      var apiKey = String(form.apiKey || '').trim()
      if (apiKey) patch.apiKey = apiKey
      var apiKeyEnv = String(form.apiKeyEnv || '').trim()
      if (apiKeyEnv) patch.apiKeyEnv = apiKeyEnv
      return patch
    }
    function validateProviderForm(form, t) {
      if (!PROVIDER_ROUTE_PATTERN.test(String(form.route || '').trim())) return t('providers.validationRoute')
      var hasModel = (form.models || []).some(function (model) { return String(model.id || '').trim() !== '' })
      if (!hasModel) return t('providers.validationModels')
      var baseURL = String(form.baseURL || '').trim()
      if (baseURL && !/^https?:\/\//i.test(baseURL)) return t('providers.validationBaseURL')
      return ''
    }
    function ProvidersSection(props) {
      var store = props.store
      var backend = props.backend
      var t = props.t
      var state = useStoreState(store)
      var snapshot = state.snapshot
      var custom = snapshot && snapshot.customProviders ? snapshot.customProviders : null
      var available = !!(custom && custom.available === true)
      var providers = (custom && custom.providers) || []
      var formPair = React.useState(null)
      var form = formPair[0]
      var setForm = formPair[1]
      var busyPair = React.useState('')
      var busy = busyPair[0]
      var setBusy = busyPair[1]
      var deletingPair = React.useState('')
      var deleting = deletingPair[0]
      var setDeleting = deletingPair[1]
      var feedbackPair = React.useState(null)
      var feedback = feedbackPair[0]
      var setFeedback = feedbackPair[1]
      var testPair = React.useState(null)
      var testState = testPair[0]
      var setTestState = testPair[1]
      React.useEffect(function () {
        if (!snapshot) return
        backend.loadProviders().catch(function () { /* 快照轮询会兜底刷新 */ })
      }, [snapshot && snapshot.ok])
      function eventValue(event) {
        return event && event.target ? event.target.value : ''
      }
      function openNew() {
        setFeedback(null)
        setTestState(null)
        setForm(emptyProviderForm())
      }
      function openEdit(provider) {
        setFeedback(null)
        setTestState(null)
        setForm(providerToForm(provider))
      }
      function closeForm() { setForm(null) }
      function updateField(field, value) {
        setForm(function (previous) {
          if (!previous) return previous
          var next = Object.assign({}, previous)
          next[field] = value
          return next
        })
      }
      function updateHeader(index, field, value) {
        setForm(function (previous) {
          if (!previous) return previous
          var headers = previous.headers.slice()
          headers[index] = Object.assign({}, headers[index], {})
          headers[index][field] = value
          return Object.assign({}, previous, { headers: headers })
        })
      }
      function addHeader() {
        setForm(function (previous) {
          if (!previous || previous.headers.length >= 20) return previous
          return Object.assign({}, previous, { headers: previous.headers.concat([{ name: '', value: '' }]) })
        })
      }
      function removeHeader(index) {
        setForm(function (previous) {
          if (!previous) return previous
          var headers = previous.headers.slice()
          headers.splice(index, 1)
          return Object.assign({}, previous, { headers: headers })
        })
      }
      function updateModel(index, field, value) {
        setForm(function (previous) {
          if (!previous) return previous
          var models = previous.models.slice()
          models[index] = Object.assign({}, models[index], {})
          models[index][field] = value
          return Object.assign({}, previous, { models: models })
        })
      }
      function addModel() {
        setForm(function (previous) {
          if (!previous || previous.models.length >= 40) return previous
          return Object.assign({}, previous, {
            models: previous.models.concat([{ id: '', name: '', contextWindow: '', maxTokens: '', input: 'text' }]),
          })
        })
      }
      function removeModel(index) {
        setForm(function (previous) {
          if (!previous) return previous
          var models = previous.models.slice()
          models.splice(index, 1)
          return Object.assign({}, previous, { models: models })
        })
      }
      function submitForm() {
        if (!form || busy) return
        var validation = validateProviderForm(form, t)
        if (validation) {
          setFeedback({ kind: 'error', text: validation })
          return
        }
        var route = String(form.route || '').trim()
        var patch = providerFormPatch(form)
        setBusy('save')
        setFeedback(null)
        Promise.resolve(backend.patchProvider(route, patch)).then(function () {
          setBusy('')
          setForm(null)
          setFeedback({ kind: 'notice', text: t('providers.saved') })
        }).catch(function (reason) {
          setBusy('')
          setFeedback({ kind: 'error', text: String((reason && reason.message) || reason) })
        })
      }
      function doDelete(route) {
        if (busy) return
        setBusy('delete')
        setFeedback(null)
        Promise.resolve(backend.patchProvider(route, { delete: true })).then(function () {
          setBusy('')
          setDeleting('')
          if (form && form.route === route) setForm(null)
          setFeedback({ kind: 'notice', text: t('providers.deleted') })
        }).catch(function (reason) {
          setBusy('')
          setFeedback({ kind: 'error', text: String((reason && reason.message) || reason) })
        })
      }
      function runTest(provider) {
        if (testState && testState.pending) return
        var route = provider.route
        var model = provider.models && provider.models[0] ? provider.models[0].id : ''
        setTestState({ route: route, pending: true, ok: false, text: t('providers.testing') })
        Promise.resolve(backend.testProvider(route, model)).then(function (data) {
          var latency = data && data.latencyMs ? data.latencyMs : 0
          if (data && data.ok) {
            setTestState({ route: route, pending: false, ok: true, text: t('providers.testOk', { latency: latency, detail: data.detail || '' }) })
            return
          }
          if (data && data.error) {
            setTestState({ route: route, pending: false, ok: false, text: t('providers.testNetwork', { error: data.error }) })
            return
          }
          setTestState({ route: route, pending: false, ok: false, text: t('providers.testFail', { latency: latency, error: (data && data.detail) || '' }) })
        }).catch(function (reason) {
          setTestState({ route: route, pending: false, ok: false, text: t('providers.testNetwork', { error: String((reason && reason.message) || reason) }) })
        })
      }
      function field(label, control, hint) {
        return h('div', { className: 'wtk-field' },
          h('label', null, label),
          control,
          hint ? h('div', { className: 'wtk-row-sub' }, hint) : null)
      }
      function renderHeaderRow(header, index) {
        return h('div', { className: 'wtk-edit-row', 'data-provider-header-row': 'true', key: 'header-' + index },
          h('input', {
            className: 'wtk-input', type: 'text', placeholder: t('providers.headerName'), value: header.name,
            onChange: function (event) { updateHeader(index, 'name', eventValue(event)) },
          }),
          h('input', {
            className: 'wtk-input', type: 'text', placeholder: t('providers.headerValue'), value: header.value,
            onChange: function (event) { updateHeader(index, 'value', eventValue(event)) },
          }),
          h('button', {
            type: 'button', className: 'wtk-icon-btn', title: t('providers.delete'), 'aria-label': t('providers.delete'),
            onClick: function () { removeHeader(index) },
          }, '\u00d7'))
      }
      function renderModelRow(model, index) {
        return h('div', { className: 'wtk-edit-row', 'data-provider-model-row': 'true', key: 'model-' + index },
          h('input', {
            className: 'wtk-input', type: 'text', placeholder: t('providers.modelId'), value: model.id,
            onChange: function (event) { updateModel(index, 'id', eventValue(event)) },
          }),
          h('input', {
            className: 'wtk-input', type: 'text', placeholder: t('providers.modelName'), value: model.name,
            onChange: function (event) { updateModel(index, 'name', eventValue(event)) },
          }),
          h('input', {
            className: 'wtk-input wtk-num', type: 'number', placeholder: t('providers.contextWindow'), value: model.contextWindow,
            onChange: function (event) { updateModel(index, 'contextWindow', eventValue(event)) },
          }),
          h('input', {
            className: 'wtk-input wtk-num', type: 'number', placeholder: t('providers.maxTokens'), value: model.maxTokens,
            onChange: function (event) { updateModel(index, 'maxTokens', eventValue(event)) },
          }),
          h('select', {
            className: 'wtk-select wtk-input-select', value: model.input,
            onChange: function (event) { updateModel(index, 'input', eventValue(event)) },
          },
            h('option', { value: 'text' }, t('providers.inputText')),
            h('option', { value: 'text,image' }, t('providers.inputTextImage'))),
          h('button', {
            type: 'button', className: 'wtk-icon-btn', title: t('providers.delete'), 'aria-label': t('providers.delete'),
            onClick: function () { removeModel(index) },
          }, '\u00d7'))
      }
      function renderForm() {
        if (!form) return null
        var editing = form.editing === true
        var headerRows = (form.headers || []).map(renderHeaderRow)
        var modelRows = (form.models || []).map(renderModelRow)
        var apiSelect = h('select', {
          className: 'wtk-select', value: form.api, 'data-provider-field': 'api',
          onChange: function (event) { updateField('api', eventValue(event)) },
        }, PROVIDER_APIS.map(function (api) {
          return h('option', { key: api, value: api }, providerApiLabel(api, t))
        }))
        return h('div', { className: 'wtk-provider-form', 'data-wtk-provider-form': 'true' },
          h('div', { className: 'wtk-form-section' },
            h('div', { className: 'wtk-form-label' }, 'CONNECTION'),
            h('div', { className: 'wtk-provider-grid' },
              field(t('providers.route'),
                h('input', {
                  className: 'wtk-input', type: 'text', placeholder: 'my-provider', 'data-provider-field': 'route',
                  disabled: editing ? 'true' : undefined, value: form.route,
                  onChange: function (event) { updateField('route', eventValue(event)) },
                }),
                editing ? t('providers.routeLocked') : t('providers.routeHint')),
              field(t('providers.displayName'),
                h('input', {
                  className: 'wtk-input', type: 'text', 'data-provider-field': 'displayName', value: form.displayName,
                  onChange: function (event) { updateField('displayName', eventValue(event)) },
                })),
              field(t('providers.api'), apiSelect),
              field(t('providers.baseURL'),
                h('input', {
                  className: 'wtk-input', type: 'text', placeholder: 'https://…/v1', 'data-provider-field': 'baseURL', value: form.baseURL,
                  onChange: function (event) { updateField('baseURL', eventValue(event)) },
                }),
                t('providers.baseURLHint')))),
          h('div', { className: 'wtk-form-section' },
            h('div', { className: 'wtk-form-label' }, 'CREDENTIALS'),
            h('div', { className: 'wtk-provider-grid' },
              field(t('providers.apiKey'),
                h('input', {
                  className: 'wtk-input', type: 'password', autocomplete: 'new-password', 'data-provider-field': 'apiKey',
                  placeholder: form.keyConfigured ? t('providers.apiKeyConfiguredPlaceholder') : t('providers.apiKeyPlaceholder'),
                  value: form.apiKey,
                  onChange: function (event) { updateField('apiKey', eventValue(event)) },
                })),
              field(t('providers.apiKeyEnvHint', { name: form.apiKeyEnv || '' }),
                h('input', {
                  className: 'wtk-input', type: 'text', placeholder: 'MY_PROVIDER_API_KEY', 'data-provider-field': 'apiKeyEnv', value: form.apiKeyEnv,
                  onChange: function (event) { updateField('apiKeyEnv', eventValue(event)) },
                })))),
          h('div', { className: 'wtk-form-section' },
            h('div', { className: 'wtk-form-label' }, t('providers.headers')),
            h('div', { className: 'wtk-provider-rows' }, headerRows),
            h('div', { className: 'wtk-form-footer' },
              h('button', {
                type: 'button', className: 'wtk-btn', 'data-provider-add-header': 'true',
                disabled: (form.headers || []).length >= 20 ? 'true' : undefined,
                onClick: addHeader,
              }, t('providers.addHeader')))),
          h('div', { className: 'wtk-form-section' },
            h('div', { className: 'wtk-form-label' }, t('providers.models')),
            h('div', { className: 'wtk-provider-rows' }, modelRows),
            h('div', { className: 'wtk-form-footer' },
              h('button', {
                type: 'button', className: 'wtk-btn', 'data-provider-add-model': 'true',
                disabled: (form.models || []).length >= 40 ? 'true' : undefined,
                onClick: addModel,
              }, t('providers.addModel')))),
          h('div', { className: 'wtk-form-footer' },
            h('button', {
              type: 'button', className: 'wtk-btn', 'data-primary': 'true', 'data-provider-save': 'true',
              disabled: busy ? 'true' : undefined,
              onClick: submitForm,
            }, t('providers.save')),
            h('button', { type: 'button', className: 'wtk-btn', onClick: closeForm }, t('providers.cancel'))))
      }
      function renderProvider(provider) {
        var modelsCount = (provider.models || []).length
        var testing = testState && testState.route === provider.route
        var keyDotTitle = (provider.apiKeyEnv || '') + ' · ' + t(provider.keyConfigured ? 'providers.keyConfigured' : 'providers.keyMissing')
        return h('div', { className: 'wtk-provider-block', 'data-provider': provider.route, key: provider.route },
          h('div', { className: 'wtk-provider-row' },
            h('div', { className: 'wtk-provider-main' },
              h('div', { className: 'wtk-row-title' }, provider.displayName || provider.route),
              h('div', { className: 'wtk-row-sub' },
                h('span', { className: 'wtk-mono' }, provider.route),
                provider.baseURL ? h('span', { className: 'wtk-provider-url', title: provider.baseURL }, ' · ' + provider.baseURL) : null),
              h('div', { className: 'wtk-provider-meta' },
                h('span', { className: 'wtk-chip' }, t('providers.modelsCount', { count: modelsCount })),
                h('span', { className: 'wtk-chip' }, providerApiLabel(provider.api, t)),
                h('span', { className: 'wtk-key-dot', 'data-on': provider.keyConfigured ? 'true' : 'false', title: keyDotTitle }))),
            h('div', { className: 'wtk-actions' },
              h('button', { type: 'button', className: 'wtk-btn', 'data-provider-edit': 'true', onClick: function () { openEdit(provider) } }, t('providers.edit')),
              h('button', {
                type: 'button', className: 'wtk-btn', 'data-provider-test': 'true',
                disabled: testing && testState.pending ? 'true' : undefined,
                onClick: function () { runTest(provider) },
              }, t('providers.test')),
              deleting === provider.route
                ? h('span', { className: 'wtk-edit-row' },
                  h('button', {
                    type: 'button', className: 'wtk-btn', 'data-primary': 'true', 'data-provider-confirm-delete': 'true',
                    disabled: busy === 'delete' ? 'true' : undefined,
                    onClick: function () { doDelete(provider.route) },
                  }, t('providers.confirmDelete')),
                  h('button', { type: 'button', className: 'wtk-btn', onClick: function () { setDeleting('') } }, t('providers.cancel')))
                : h('button', { type: 'button', className: 'wtk-btn', 'data-danger': 'true', 'data-provider-delete': 'true', onClick: function () { setDeleting(provider.route) } }, t('providers.delete')))),
          testing ? h('div', { className: 'wtk-test-line', 'data-ok': testState.ok ? 'true' : 'false', 'data-test-route': provider.route }, testState.text) : null,
          form && form.route === provider.route ? renderForm() : null)
      }
      var content
      if (!available) {
        content = h('div', { className: 'wtk-notice', 'data-provider-unavailable': 'true' }, t('providers.unavailable'))
      } else {
        content = h('div', null,
          providers.length === 0
            ? h('div', { className: 'wtk-empty', 'data-provider-empty': 'true' }, t('providers.empty'))
            : providers.map(renderProvider),
          form && !providers.some(function (provider) { return provider.route === form.route }) ? renderForm() : null)
      }
      return h('section', { className: 'wtk-providers', 'data-wtk-providers': 'true' },
        h('div', { className: 'wtk-providers-head' },
          h('div', { className: 'wtk-block-head-text' },
            h('p', { className: 'wtk-kicker' }, 'PROVIDERS'),
            h('h3', null, t('providers.title')),
            h('p', { className: 'wtk-desc', style: { marginTop: '5px', maxWidth: '620px' } }, t('providers.desc'))),
          available
            ? h('button', {
              type: 'button', className: 'wtk-btn', 'data-primary': 'true', 'data-provider-add': 'true',
              onClick: openNew,
            }, t('providers.add'))
            : null),
        h('div', { className: 'wtk-providers-body' },
          content,
          feedback
            ? h('div', {
              className: feedback.kind === 'error' ? 'wtk-error' : 'wtk-notice',
              'data-provider-feedback': feedback.kind,
            }, feedback.text)
            : null))
    }

    // ------------------------------------------------------------ 面板主体
    function totalUsage(workspaces) {
      var total = emptyUsage()
      workspaces.forEach(function (workspace) {
        var usage = workspaceUsage(workspace)
        total.inputTokens += usage.inputTokens
        total.outputTokens += usage.outputTokens
        total.totalTokens += usage.totalTokens
        total.cacheReadTokens += usage.cacheReadTokens
        total.cacheWriteTokens += usage.cacheWriteTokens
        total.reasoningTokens += usage.reasoningTokens
        total.sessions += usage.sessions
      })
      return total
    }
    function modelText(workspace, snapshot, t) {
      if (workspace.model) return workspace.model.provider + '/' + workspace.model.model
      if (snapshot.defaultModel) return t('model.followDefault', { model: snapshot.defaultModel.provider + '/' + snapshot.defaultModel.model })
      return t('model.followShort')
    }
    function UsageSection(props) {
      var snapshot = props.snapshot
      var t = props.t
      var workspaces = props.workspaces
      var total = props.total
      return h('section', { className: 'wtk-surface', 'data-wtk-usage': 'true' },
        h('div', { className: 'wtk-block' },
          h('div', { className: 'wtk-block-head' },
            h('div', { className: 'wtk-block-head-text' },
              h('p', { className: 'wtk-kicker' }, '01 / SUMMARY'),
              h('h3', null, t('panel.summary')))),
          h('div', { className: 'wtk-stat-grid' },
            h('div', { className: 'wtk-stat', title: formatInt(total.totalTokens) },
              h('div', { className: 'wtk-stat-label' }, t('tokens.total')),
              h('div', { className: 'wtk-stat-value' }, formatCompact(total.totalTokens))),
            h('div', { className: 'wtk-stat' },
              h('div', { className: 'wtk-stat-label' }, t('tokens.sessions')),
              h('div', { className: 'wtk-stat-value' }, formatInt(total.sessions))),
            h('div', { className: 'wtk-stat' },
              h('div', { className: 'wtk-stat-label' }, t('panel.workspacesCount')),
              h('div', { className: 'wtk-stat-value' }, formatInt(workspaces.length))),
            h('div', { className: 'wtk-stat' },
              h('div', { className: 'wtk-stat-label' }, t('tokens.input') + ' / ' + t('tokens.output')),
              h('div', { className: 'wtk-stat-value', title: formatInt(total.inputTokens) + ' / ' + formatInt(total.outputTokens) },
                formatCompact(total.inputTokens) + ' / ' + formatCompact(total.outputTokens))))),
        h('div', { className: 'wtk-block' },
          h('div', { className: 'wtk-block-head' },
            h('div', { className: 'wtk-block-head-text' },
              h('p', { className: 'wtk-kicker' }, '02 / BY WORKSPACE'),
              h('h3', null, t('panel.usageTitle'))),
            h('span', { className: 'wtk-hint' }, snapshot.usageAt ? t('panel.updated', { time: formatTime(snapshot.usageAt) }) : '')),
          workspaces.length === 0
            ? h('div', { className: 'wtk-empty' }, t('panel.workspacesEmpty'))
            : h('div', { style: { overflowX: 'auto' } },
              h('table', { className: 'wtk-table' },
                h('thead', null, h('tr', null,
                  h('th', null, t('sidebar.section')),
                  h('th', null, t('workspace.model')),
                  h('th', null, t('tokens.sessions')),
                  h('th', null, t('tokens.input')),
                  h('th', null, t('tokens.output')),
                  h('th', null, t('tokens.total')))),
                h('tbody', null,
                  workspaces.map(function (workspace) {
                    var usage = workspaceUsage(workspace)
                    return h('tr', { key: workspace.workspaceId },
                      h('td', null,
                        h('div', {
                          className: 'wtk-row-title',
                          style: workspace.color && isSafeColor(workspace.color) ? { color: workspace.color } : undefined,
                        }, workspace.title || workspace.path || workspace.workspaceId),
                        h('div', { className: 'wtk-row-sub' }, workspace.path || '')),
                      h('td', null, modelText(workspace, snapshot, t)),
                      h('td', null, String(usage.sessions || 0)),
                      h('td', null, formatInt(usage.inputTokens)),
                      h('td', null, formatInt(usage.outputTokens)),
                      h('td', null, formatInt(usage.totalTokens)))
                  }),
                  h('tr', { 'data-total': 'true' },
                    h('td', null, t('tokens.total')),
                    h('td', null, ''),
                    h('td', null, String(total.sessions)),
                    h('td', null, formatInt(total.inputTokens)),
                    h('td', null, formatInt(total.outputTokens)),
                    h('td', null, formatInt(total.totalTokens))))))))
    }
    var PANEL_TABS = [
      { id: 'workspaces', labelKey: 'panel.tabs.workspaces' },
      { id: 'providers', labelKey: 'panel.tabs.providers' },
      { id: 'usage', labelKey: 'panel.tabs.usage' },
    ]
    function PanelPage(props) {
      var store = props.store
      var backend = props.backend
      var t = props.t
      var decorator = props.decorator
      var notify = props.notify
      var state = useStoreState(store)
      var snapshot = state.snapshot
      var focusRequest = useFocusRequest()
      var tabPair = React.useState('workspaces')
      var tab = tabPair[0]
      var setTab = tabPair[1]
      var errorPair = React.useState('')
      var actionError = errorPair[0]
      var setActionError = errorPair[1]
      React.useEffect(function () {
        // 进入管理界面才计算 Token 用量，平时不扫会话日志。
        backend.refresh(true).catch(function () {})
      }, [])
      React.useEffect(function () {
        if (focusRequest && focusRequest.workspaceId) setTab('workspaces')
      }, [focusRequest && focusRequest.at])
      useFocusEffect(focusRequest)
      function run(promise) {
        setActionError('')
        return Promise.resolve(promise).catch(function (reason) {
          setActionError(String((reason && reason.message) || reason))
        })
      }
      function callDecorator(name) {
        try {
          if (decorator && typeof decorator[name] === 'function') decorator[name]()
        } catch (error) {
          /* 装饰层不可用时静默降级 */
        }
      }
      var workspaces = (snapshot && snapshot.workspaces) || []
      var actions = h('div', { className: 'wtk-actions' },
        h('button', { type: 'button', className: 'wtk-btn', onClick: function () { run(backend.refresh(true)) } }, t('refresh')),
        h('button', { type: 'button', className: 'wtk-btn', onClick: function () { callDecorator('expandAll') } }, t('sidebar.expandAll')),
        h('button', { type: 'button', className: 'wtk-btn', onClick: function () { callDecorator('collapseAll') } }, t('sidebar.collapseAll')))
      if (!snapshot) {
        return h('div', { className: 'wtk-page' },
          h('header', { className: 'wtk-page-head' },
            h('div', null,
              h('p', { className: 'wtk-kicker' }, t('panel.kicker')),
              h('h2', null, t('panel.title')),
              h('p', { className: 'wtk-desc' }, state.phase === 'error' ? t('status.loadFailed', { message: state.error }) : t('status.loading')))))
      }
      var total = totalUsage(workspaces)
      var tabs = h('div', { className: 'wtk-tabs', role: 'tablist', 'aria-label': t('panel.title') },
        PANEL_TABS.map(function (entry) {
          var active = tab === entry.id
          return h('button', {
            key: entry.id,
            type: 'button',
            role: 'tab',
            className: 'wtk-tab',
            'data-wtk-tab': entry.id,
            'data-active': active ? 'true' : undefined,
            'aria-selected': active ? 'true' : 'false',
            onClick: function () { setTab(entry.id) },
          },
            t(entry.labelKey),
            entry.id === 'workspaces' ? h('span', { className: 'wtk-tab-count' }, String(workspaces.length)) : null)
        }))
      var body
      if (tab === 'providers') body = h(ProvidersSection, { store: store, backend: backend, t: t })
      else if (tab === 'usage') body = h(UsageSection, { snapshot: snapshot, t: t, workspaces: workspaces, total: total })
      else body = h(WorkspacesPane, { workspaces: workspaces, snapshot: snapshot, backend: backend, notify: notify, t: t, focusRequest: focusRequest })
      return h('div', { className: 'wtk-page' },
        h('header', { className: 'wtk-page-head' },
          h('div', null,
            h('p', { className: 'wtk-kicker' }, t('panel.kicker')),
            h('h2', null, t('panel.title')),
            h('p', { className: 'wtk-desc' }, t('panel.desc'))),
          actions),
        tabs,
        body,
        actionError ? h('div', { className: 'wtk-footer' }, h('span', { className: 'wtk-error' }, t('action.failed', { message: actionError }))) : null)
    }

    // ------------------------------------------------------------ 追加式装饰层
    var ROW_SELECTOR = '[role="treeitem"][data-row-key^="workspace:"]'
    var HEADER_SELECTOR = '[class*="_sectionHeader"]'
    var LIST_AREA_SELECTOR = '[class*="_listArea"]'
    var PROJECT_TEXT_SELECTOR = '[class*="_projectText"]'
    var TITLE_SELECTOR = '[class*="_title"]'
    var FOLDER_SELECTOR = '[class*="_folder"]'
    var DECO_ORDER = { pin: 0, note: 1, model: 2 }
    function cssAttrEscape(value) {
      return String(value == null ? '' : value).replace(/["\\]/g, '\\$&')
    }
    function toArray(list) {
      return Array.prototype.slice.call(list || [])
    }
    function createDecorator(ctx, store, backend, t, report, doc) {
      var d = doc || (typeof document !== 'undefined' ? document : null)
      var retryTimer = null
      var reprobeTimer = null
      var rafHandle = null
      var observer = null
      var observedTarget = null
      var unsubscribe = null
      var statusUnsubscribe = null
      var refreshTimer = null
      var lastRunningKey = null
      var uiSessionRef = null
      var visibilityHandler = null
      var toggling = false
      var reportedMissing = false
      var disposed = false
      var lastStyleText = ''
      var showOld = false
      var hiddenOldSet = new Set()
      function qsa(root, selector) {
        if (!root || typeof root.querySelectorAll !== 'function') return []
        return toArray(root.querySelectorAll(selector))
      }
      function qs(root, selector) {
        if (!root || typeof root.querySelector !== 'function') return null
        return root.querySelector(selector)
      }
      function scheduleDecorate() {
        if (disposed) return
        if (rafHandle !== null) return
        var run = function () {
          rafHandle = null
          decorateNow()
        }
        if (typeof requestAnimationFrame === 'function') rafHandle = requestAnimationFrame(run)
        else rafHandle = setTimeout(run, 0)
      }
      function ensureObserver() {
        if (disposed) return
        if (typeof MutationObserver === 'undefined') return
        var target = qs(d, LIST_AREA_SELECTOR)
        if (observer && target === observedTarget) return
        if (observer) observer.disconnect()
        observer = new MutationObserver(function () { scheduleDecorate() })
        observedTarget = target
        if (target) {
          observer.observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-expanded'] })
        } else if (d && d.body) {
          observer.observe(d.body, { childList: true, subtree: true })
        }
      }
      function ensureStyleTag() {
        var tag = qs(d, 'style[data-wtk="styles"]')
        if (tag) return tag
        tag = d.createElement('style')
        tag.setAttribute('data-wtk', 'styles')
        tag.setAttribute('data-plugin-css', DECO_STYLE_ID)
        if (d.head) d.head.appendChild(tag)
        return tag
      }
      function uiSessionService() {
        if (uiSessionRef) return uiSessionRef
        try {
          if (ctx && ctx.uiSession) uiSessionRef = ctx.uiSession
          else if (ctx && typeof ctx.get === 'function') uiSessionRef = ctx.get('uiSession') || null
        } catch (error) {
          uiSessionRef = null
        }
        return uiSessionRef
      }
      // DSH 0.2.2-rc.2 起 `uiSession.sessionStatus` 是独立服务，未注入时读取会抛错；
      // 这里一律降级为「没有实时状态」，绝不让状态读取中断整轮装饰。
      function sessionStatusOf(service) {
        try {
          return (service && service.sessionStatus) || null
        } catch (error) {
          return null
        }
      }
      function statusSnapshot() {
        var service = uiSessionService()
        var status = sessionStatusOf(service)
        if (!status || typeof status.getSnapshot !== 'function') return null
        try {
          return status.getSnapshot()
        } catch (error) {
          return null
        }
      }
      function runningKey() {
        var statuses = statusSnapshot()
        if (!statuses) return ''
        var ids = []
        var collect = function (entry, id) {
          if (entry && entry.running === true) ids.push(id)
        }
        if (typeof statuses.forEach === 'function') statuses.forEach(collect)
        else Object.keys(statuses).forEach(function (id) { collect(statuses[id], id) })
        return ids.sort().join(',')
      }
      function scheduleRefresh() {
        if (refreshTimer !== null || disposed) return
        refreshTimer = setTimeout(function () {
          refreshTimer = null
          if (disposed) return
          if (backend && typeof backend.refresh === 'function') backend.refresh(false).catch(function () {})
        }, 200)
      }
      // 会话开始/结束运行：快照里的 running 和 sessionIds 都会过期（新建会话不在旧 sessionIds 里，
      // 结束运行的会话仍带 running:true），刷新一次快照，装饰层才能把实时状态映射到正确的工作区。
      function onSessionStatus() {
        var key = runningKey()
        if (key !== lastRunningKey) {
          lastRunningKey = key
          scheduleRefresh()
        }
        scheduleDecorate()
      }
      function isRunning(workspace, statuses) {
        if (!workspace) return false
        var ids = workspace.sessionIds
        if (!ids) return workspace.running === true
        // 旧快照没有逐会话运行标记时退回整工作区标记（只能整体判定）。
        var snapshotRunning = Array.isArray(workspace.runningSessionIds) ? workspace.runningSessionIds : null
        var covered = false
        for (var i = 0; i < ids.length; i += 1) {
          var entry = statuses ? (typeof statuses.get === 'function' ? statuses.get(ids[i]) : statuses[ids[i]]) : null
          // 实时状态已覆盖该会话：以它为准，避免快照里残留的 running 在任务结束后仍让霓虹常驻。
          if (entry !== undefined && entry !== null) {
            covered = true
            if (entry.running === true) return true
            continue
          }
          // 实时状态还没覆盖（刚新建的会话还没进入客户端会话列表）：
          // 用快照里该会话自己的运行标记兜底，否则新会话开始时霓虹不会出现。
          if (snapshotRunning && snapshotRunning.indexOf(ids[i]) !== -1) return true
        }
        if (snapshotRunning) return false
        return covered ? false : workspace.running === true
      }
      // 原生 groupSection 的结构：工作区行 → 嵌套子工作区容器 → 会话行 → 「展开更多」按钮，
      // 会话行外面可能再包一层容器，因此不能只看直接子节点，按行自身的作用域判断归属。
      function ownedBy(row, rowRule) {
        return row.matches(rowRule + ', ' + rowRule + ' *')
      }
      // 不活跃工作区：隐藏工作区行，以及属于它的会话行与「展开更多」按钮；
      // 树形视图里嵌套的子工作区有自己的行与作用域，不受影响。
      function hideInactiveRules(workspaceId) {
        var rowRule = '[data-row-key="workspace:' + cssAttrEscape(workspaceId) + '"]'
        var scope = '[class*="_groupSection"]:has(>' + rowRule + ')'
        var rules = [rowRule + '{display:none;}']
        ;['session', 'overflow'].forEach(function (kind) {
          var owner = '[data-row-key^="' + kind + ':"]'
          rules.push(scope + ' > ' + owner + ':not(:has(' + rowRule + ')){display:none;}')
          rules.push(scope + ' > :not(' + owner + '):not(:has(>' + rowRule + ')):has(>' + owner + ':not(:has(' + rowRule + '))){display:none;}')
        })
        return rules
      }
      // 祖先链上出现别的工作区行时，说明已经跨进嵌套子工作区的作用域。
      function hasForeignRow(scope, rowRule) {
        for (var node = scope.parentNode; node && node !== d.body; node = node.parentNode) {
          if (node.nodeType !== 1) continue
          if (node.matches && node.matches(ROW_SELECTOR)) return !node.matches(rowRule)
        }
        return false
      }
      // 与 CSS 规则等价的实际节点操作：既兜住不支持 :has() 的渲染器，也让 DOM 节点自己带上
      // data-wtk-hidden，装饰层的 MutationObserver 才能在原生重渲染后立即重新隐藏。
      function syncHiddenRows(ids) {
        var targets = []
        ids.forEach(function (workspaceId) {
          var rowRule = '[data-row-key="workspace:' + cssAttrEscape(workspaceId) + '"]'
          var row = qs(d, rowRule)
          var scope = row
          while (scope && !isGroupSection(scope)) scope = scope.parentNode
          if (!scope || hasForeignRow(scope, rowRule)) return
          targets.push(row)
          // 子工作区容器（role=group）里的行属于各自的工作区，逐个判断归属；其余同级节点（会话行、展开更多等）整体属于本工作区。
          toArray(scope.children).forEach(function (child) {
            if (child === row) return
            var nested = !child.getAttribute('data-row-key') && child.getAttribute('role') === 'group'
            if (!nested) {
              targets.push(child)
              return
            }
            toArray(child.children).forEach(function (item) {
              if (!ownedBy(item, rowRule)) targets.push(item)
            })
          })
        })
        qsa(d, '[data-wtk-hidden]').forEach(function (node) {
          if (targets.indexOf(node) !== -1) return
          node.removeAttribute('data-wtk-hidden')
          if (node.style && node.style.display === 'none') node.style.display = ''
        })
        targets.forEach(function (node) {
          if (node.getAttribute('data-wtk-hidden') === null) node.setAttribute('data-wtk-hidden', '1')
          if (node.style && node.style.display !== 'none') node.style.display = 'none'
        })
      }
      function syncStyleTag(workspaces, hiddenOldIds) {
        var tag = ensureStyleTag()
        var rules = []
        var statuses = statusSnapshot()
        hiddenOldIds.forEach(function (workspaceId) {
          rules.push.apply(rules, hideInactiveRules(workspaceId))
        })
        workspaces.forEach(function (workspace) {
          if (!workspace) return
          var titleRule = '[data-row-key="workspace:' + cssAttrEscape(workspace.workspaceId) + '"] [class*="_title"]'
          if (workspace.color && isSafeColor(workspace.color)) {
            rules.push(titleRule + '{color:' + workspace.color.trim() + ';}')
          }
          // 配置了图标：隐藏原生文件夹图标，由装饰层在同一个 folder 槽位里渲染。
          if (workspaceIconSource(workspace.icon)) {
            rules.push('[data-row-key="workspace:' + cssAttrEscape(workspace.workspaceId) + '"] [class*="_folder"]>svg{display:none;}')
          }
          // 有任务执行中的工作区：标题上叠加一条横向循环扫过的霓虹光带。
          if (!isRunning(workspace, statuses)) return
          rules.push(titleRule + '{position:relative;text-shadow:0 0 6px rgba(120,220,255,.55);}')
          rules.push(titleRule + '::after{content:"";position:absolute;inset:-1px -2px;border-radius:4px;pointer-events:none;background:linear-gradient(100deg,transparent 28%,rgba(80,220,255,.25) 42%,rgba(255,255,255,.95) 50%,rgba(255,110,230,.45) 58%,transparent 72%);background-size:210% 100%;background-repeat:no-repeat;mix-blend-mode:screen;animation:wtk-neon-sweep 1.7s linear infinite;}')
        })
        var text = rules.join('\n')
        if (text === lastStyleText) return
        lastStyleText = text
        tag.textContent = text
      }
      function rowWorkspaceId(row) {
        var key = row.getAttribute('data-row-key') || ''
        return key.indexOf('workspace:') === 0 ? key.slice('workspace:'.length) : ''
      }
      var unknownRowsKey = ''
      // 原生列表里出现快照还没有的工作区（通常是刚新建）：请求一次刷新，
      // 否则这一行拿不到置顶/颜色/备注/图标装饰，右键菜单也只能走降级数据。
      function noteUnknownRows(ids) {
        var key = ids.sort().join(',')
        if (!key) {
          unknownRowsKey = ''
          return
        }
        if (key === unknownRowsKey) return
        unknownRowsKey = key
        scheduleRefresh()
      }
      function spanFor(container, kind, workspaceId) {
        var selector = '[data-wtk="' + kind + '"][data-wtk-for="' + cssAttrEscape(workspaceId) + '"]'
        return qs(container, selector)
      }
      function insertOrdered(container, node, kind) {
        // pin 的排序值是 0，不能用 || 兜底（0 为假值）。
        var order = DECO_ORDER[kind] === undefined ? 99 : DECO_ORDER[kind]
        var children = toArray(container.children)
        for (var i = 0; i < children.length; i += 1) {
          var child = children[i]
          var childKind = child.getAttribute ? child.getAttribute('data-wtk') : null
          if (!childKind) continue
          var childOrder = DECO_ORDER[childKind] === undefined ? 99 : DECO_ORDER[childKind]
          if (childOrder > order) {
            container.insertBefore(node, child)
            return
          }
        }
        container.appendChild(node)
      }
      function setSpanText(container, kind, workspaceId, text, titleText, className) {
        var existing = spanFor(container, kind, workspaceId)
        if (!text) {
          if (existing && existing.parentNode) existing.parentNode.removeChild(existing)
          return
        }
        var node = existing
        if (!node) {
          node = d.createElement('span')
          node.setAttribute('data-wtk', kind)
          node.setAttribute('data-wtk-for', workspaceId)
          insertOrdered(container, node, kind)
        }
        if (className) {
          if (node.getAttribute('class') !== className) node.setAttribute('class', className)
        } else if (node.hasAttribute && node.getAttribute('class')) {
          node.removeAttribute('class')
        }
        if (node.textContent !== text) node.textContent = text
        if (titleText) {
          if (node.getAttribute('title') !== titleText) node.setAttribute('title', titleText)
        } else if (node.hasAttribute && node.hasAttribute('title')) {
          node.removeAttribute('title')
        }
      }
      // 置顶标记：12px pushpin，品牌色，与 note/tokens/model 同一容器内，排在标题之后。
      function pinIcon() {
        var svgNode = d.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svgNode.setAttribute('width', '12')
        svgNode.setAttribute('height', '12')
        svgNode.setAttribute('viewBox', '0 0 16 16')
        svgNode.setAttribute('fill', 'currentColor')
        svgNode.setAttribute('aria-hidden', 'true')
        var path = d.createElementNS('http://www.w3.org/2000/svg', 'path')
        path.setAttribute('d', 'M9.7 1.5 14.5 6.3l-2.5.9-2.2 2.2-.5 2.9L4.9 8.1l2.9-.5 2.2-2.2Z')
        svgNode.appendChild(path)
        return svgNode
      }
      var SVG_NS = 'http://www.w3.org/2000/svg'
      // 工作区图标：与面板共用 WORKSPACE_ICON_GROUPS 的几何定义，14px 描边/实心跟随 currentColor。
      function iconDomNode(source, size) {
        var svgNode = d.createElementNS(SVG_NS, 'svg')
        svgNode.setAttribute('width', String(size))
        svgNode.setAttribute('height', String(size))
        svgNode.setAttribute('viewBox', source.viewBox)
        svgNode.setAttribute('fill', source.fill ? 'currentColor' : 'none')
        svgNode.setAttribute('stroke', source.fill ? 'none' : 'currentColor')
        if (!source.fill) {
          svgNode.setAttribute('stroke-width', '1.5')
          svgNode.setAttribute('stroke-linecap', 'round')
          svgNode.setAttribute('stroke-linejoin', 'round')
        }
        svgNode.setAttribute('aria-hidden', 'true')
        svgNode.setAttribute('focusable', 'false')
        source.shapes.forEach(function (shape) {
          var node = d.createElementNS(SVG_NS, shape[0])
          var attrs = shape[1]
          Object.keys(attrs).forEach(function (name) { node.setAttribute(name, attrs[name]) })
          svgNode.appendChild(node)
        })
        return svgNode
      }
      // 工作区图标是「替换」而不是新增：藏掉原生 folder 槽位里的 svg，在同一个槽位内渲染自建图标。
      // 原生 CSS 在 hover 时隐藏整个 folder 槽位并显示 chevron，因此替换后的图标也自动遵循该交互。
      function syncIcon(row, workspace) {
        var workspaceId = workspace.workspaceId
        var folder = qs(row, FOLDER_SELECTOR)
        var existing = folder ? spanFor(folder, 'icon', workspaceId) : null
        var source = workspaceIconSource(workspace.icon)
        if (!source || !folder) {
          if (existing && existing.parentNode) existing.parentNode.removeChild(existing)
          return
        }
        var node = existing
        if (!node) {
          node = d.createElement('span')
          node.setAttribute('data-wtk', 'icon')
          node.setAttribute('data-wtk-for', workspaceId)
          folder.appendChild(node)
        }
        var label = t(source.labelKey)
        if (node.getAttribute('title') !== label) node.setAttribute('title', label)
        if (!node.getAttribute('aria-hidden')) node.setAttribute('aria-hidden', 'true')
        if (node.getAttribute('data-wtk-icon') !== workspace.icon) {
          node.textContent = ''
          node.appendChild(iconDomNode(source, 16))
          node.setAttribute('data-wtk-icon', workspace.icon)
        }
      }
      function syncPin(container, workspace) {
        var workspaceId = workspace.workspaceId
        var existing = spanFor(container, 'pin', workspaceId)
        if (!workspace.pinned) {
          if (existing && existing.parentNode) existing.parentNode.removeChild(existing)
          return
        }
        var node = existing
        if (!node) {
          node = d.createElement('span')
          node.setAttribute('data-wtk', 'pin')
          node.setAttribute('data-wtk-for', workspaceId)
          insertOrdered(container, node, 'pin')
        }
        var label = t('pinned')
        if (node.getAttribute('title') !== label) node.setAttribute('title', label)
        if (!node.getAttribute('aria-hidden')) node.setAttribute('aria-hidden', 'true')
        if (!qs(node, 'svg')) node.appendChild(pinIcon())
      }
      function decorateRow(row, workspace, snapshot) {
        var projectText = qs(row, PROJECT_TEXT_SELECTOR)
        if (!projectText) return
        var title = qs(projectText, TITLE_SELECTOR)
        if (!title) return
        var noteText = workspace.note ? t('note.paren', { note: workspace.note }) : ''
        var modelLabel = modelDisplayName(workspace.model, snapshot)
        var modelTextValue = modelLabel ? truncate(modelLabel, 12) : ''
        syncIcon(row, workspace)
        syncPin(projectText, workspace)
        setSpanText(projectText, 'note', workspace.workspaceId, noteText, workspace.note ? workspace.note : '', '')
        setSpanText(projectText, 'model', workspace.workspaceId, modelTextValue,
          t('decorator.modelTitle') + ': ' + modelLabel, '')
      }
      // 展开 / 收起全部的图标：两个**同向** chevron（不要画成上下对称内扣的 ⌃⌄，14px 下会看成叉号 ✕）。
      function toggleIcon(expandedExists) {
        var size = 16
        var svgNode = d.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svgNode.setAttribute('width', String(size))
        svgNode.setAttribute('height', String(size))
        svgNode.setAttribute('viewBox', '0 0 16 16')
        svgNode.setAttribute('fill', 'none')
        svgNode.setAttribute('stroke', 'currentColor')
        svgNode.setAttribute('stroke-width', '1.3')
        svgNode.setAttribute('stroke-linecap', 'round')
        svgNode.setAttribute('stroke-linejoin', 'round')
        svgNode.setAttribute('aria-hidden', 'true')
        // 有展开行 → 点击会「收起全部」：两个向上的 chevron；
        // 全部收起 → 点击会「展开全部」：两个向下的 chevron。
        var paths = expandedExists
          ? ['M4.6 11.9L8 8.5l3.4 3.4', 'M4.6 7.5L8 4.1l3.4 3.4']
          : ['M4.6 4.1L8 7.5l3.4-3.4', 'M4.6 8.5L8 11.9l3.4-3.4']
        paths.forEach(function (spec) {
          var path = d.createElementNS('http://www.w3.org/2000/svg', 'path')
          path.setAttribute('d', spec)
          svgNode.appendChild(path)
        })
        return svgNode
      }
      // 按当前树状态决定按钮语义：只要还有一个工作区展开就展示「收起全部」，
      // 全部收起（或没有可展开行）时才展示「展开全部」。
      function updateToggleButton(button, expandedExists) {
        var label = expandedExists ? t('decorator.toggleCollapse') : t('decorator.toggleExpand')
        if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label)
        if (button.getAttribute('title') !== label) button.setAttribute('title', label)
        var icon = qs(button, 'svg')
        if (icon && icon.parentNode) icon.parentNode.removeChild(icon)
        button.appendChild(toggleIcon(expandedExists))
      }
      // 工具箱入口：工作区表头里紧贴搜索框左侧的图标按钮，点击打开 main keyed 面板。
      function panelEntryIcon() {
        var svgNode = d.createElementNS(SVG_NS, 'svg')
        svgNode.setAttribute('width', '16')
        svgNode.setAttribute('height', '16')
        svgNode.setAttribute('viewBox', '0 0 16 16')
        svgNode.setAttribute('fill', 'none')
        svgNode.setAttribute('stroke', 'currentColor')
        svgNode.setAttribute('stroke-width', '1.3')
        svgNode.setAttribute('stroke-linecap', 'round')
        svgNode.setAttribute('stroke-linejoin', 'round')
        svgNode.setAttribute('aria-hidden', 'true')
        svgNode.setAttribute('focusable', 'false')
        ;[
          { x: '2', y: '3', width: '12', height: '3.2', rx: '1' },
          { x: '2', y: '7.6', width: '12', height: '2.4', rx: '1' },
          { x: '2', y: '11.4', width: '8', height: '2.2', rx: '1' },
        ].forEach(function (spec) {
          var rect = d.createElementNS(SVG_NS, 'rect')
          Object.keys(spec).forEach(function (name) { rect.setAttribute(name, spec[name]) })
          svgNode.appendChild(rect)
        })
        return svgNode
      }
      function syncPanelEntry(header) {
        var searchSlot = qs(header, '[class*="_searchSlot"]')
        var existing = qs(header, 'button[data-wtk="panel-entry"]')
        // 收起态（rail）没有搜索位，不硬塞入口；展开后再补上。
        if (!searchSlot) {
          if (existing && existing.parentNode) existing.parentNode.removeChild(existing)
          return
        }
        var button = existing
        if (!button) {
          button = d.createElement('button')
          button.setAttribute('type', 'button')
          button.setAttribute('data-wtk', 'panel-entry')
          button.appendChild(panelEntryIcon())
          button.addEventListener('click', function (event) {
            if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
            try {
              if (ctx && ctx.layout && typeof ctx.layout.selectPanel === 'function') ctx.layout.selectPanel(PANEL_ID)
            } catch (error) {
              /* 布局服务不可用时忽略 */
            }
          })
          if (searchSlot.parentNode === header) header.insertBefore(button, searchSlot)
          else header.appendChild(button)
        }
        var label = t('panel.entry')
        if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label)
        if (button.getAttribute('title') !== label) button.setAttribute('title', label)
      }
      function isGroupSection(node) {
        return Boolean(node && node.getAttribute && String(node.getAttribute('class') || '').indexOf('_groupSection') !== -1)
      }
      function workspaceList() {
        var row = qs(d, ROW_SELECTOR)
        var group = row
        while (group && !isGroupSection(group)) group = group.parentNode
        if (group && group.parentNode) return group.parentNode
        var groups = qsa(d, '[class*="_groupSection"]')
        if (groups.length && groups[0].parentNode) return groups[0].parentNode
        return qs(d, '[class*="_list"]')
      }
      function syncOldToggle(oldCount) {
        var existing = qs(d, 'button[data-wtk="old-toggle"]')
        if (oldCount <= 0) {
          showOld = false
          if (existing && existing.parentNode) existing.parentNode.removeChild(existing)
          return
        }
        var button = existing
        if (!button) {
          button = d.createElement('button')
          button.setAttribute('type', 'button')
          button.setAttribute('data-wtk', 'old-toggle')
          button.addEventListener('click', function (event) {
            if (event && typeof event.preventDefault === 'function') event.preventDefault()
            if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
            showOld = !showOld
            scheduleDecorate()
          })
        }
        // 追加到工作区列表末尾（隐藏项 display:none 不占位），而不是占用区块表头。
        var container = workspaceList()
        if (!container) {
          if (button.parentNode) button.parentNode.removeChild(button)
          return
        }
        if (button.parentNode !== container || container.children[container.children.length - 1] !== button) {
          container.appendChild(button)
        }
        var label = showOld ? t('decorator.hideOld') : t('decorator.showOld', { count: oldCount })
        if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label)
        if (button.getAttribute('title') !== label) button.setAttribute('title', label)
        if (button.textContent !== label) button.textContent = label
      }
      function decorateHeaders(expandedExists) {
        var headers = qsa(d, HEADER_SELECTOR)
        headers.forEach(function (header) {
          syncPanelEntry(header)
          var button = qs(header, 'button[data-wtk="toggle-all"]')
          if (!button) {
            button = d.createElement('button')
            button.setAttribute('type', 'button')
            button.setAttribute('data-wtk', 'toggle-all')
            button.addEventListener('click', function (event) {
              if (event && typeof event.preventDefault === 'function') event.preventDefault()
              if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
              toggleAll()
            })
            // 放在「工作区」标题右侧（紧跟 sectionLabel），而不是挤到最右边盖住搜索/视图按钮
            var label = qs(header, '[class*="_sectionLabel"]')
            if (label && label.parentNode === header) header.insertBefore(button, label.nextSibling)
            else header.appendChild(button)
          }
          updateToggleButton(button, expandedExists)
        })
      }
      function isHiddenRow(row) {
        return hiddenOldSet.has(rowWorkspaceId(row))
      }
      function visibleRows() {
        return qsa(d, ROW_SELECTOR).filter(function (row) { return !isHiddenRow(row) })
      }
      function collapseState(rows) {
        var collapsed = 0
        var expanded = 0
        rows.forEach(function (row) {
          var value = row.getAttribute('aria-expanded')
          if (value === 'false') collapsed += 1
          else if (value === 'true') expanded += 1
        })
        return { collapsed: collapsed, expanded: expanded }
      }
      // 自动折叠阈值来自全局设置；0 或非法值表示关闭。
      function autoCollapseDays(snapshot) {
        var settings = snapshot && snapshot.settings
        var days = Number(settings && settings.autoCollapseDays)
        return Number.isFinite(days) && days > 0 ? days : 0
      }
      // 只按“最近一次新会话”判断；置顶工作区永不自动收起。
      function isStaleWorkspace(workspace, days, now) {
        if (!workspace || workspace.pinned) return false
        var last = Date.parse(workspace.lastSessionAt || '')
        if (Number.isNaN(last)) return false
        return now - last > days * 86400000
      }
      function decorateNow() {
        if (disposed) return
        try {
          decoratePass()
        } catch (error) {
          if (typeof report === 'function') report('decorator.pass', error)
        }
      }
      function decoratePass() {
        ensureObserver()
        var snapshot = store.get().snapshot
        var workspaces = (snapshot && snapshot.workspaces) || []
        var byId = {}
        workspaces.forEach(function (workspace) {
          if (workspace && workspace.workspaceId) byId[workspace.workspaceId] = workspace
        })
        var days = autoCollapseDays(snapshot)
        var now = Date.now()
        var statuses = statusSnapshot()
        var oldIds = []
        if (days > 0) {
          workspaces.forEach(function (workspace) {
            if (!workspace || !workspace.workspaceId) return
            if (!isStaleWorkspace(workspace, days, now)) return
            // 正在执行任务的不活跃工作区不隐藏，避免把用户正在看的工作区收走。
            if (isRunning(workspace, statuses)) return
            oldIds.push(workspace.workspaceId)
          })
        }
        hiddenOldSet = new Set(showOld ? [] : oldIds)
        syncStyleTag(workspaces, showOld ? [] : oldIds)
        syncHiddenRows(showOld ? [] : oldIds)
        var rows = qsa(d, ROW_SELECTOR)
        var unknownIds = []
        rows.forEach(function (row) {
          var workspaceId = rowWorkspaceId(row)
          var workspace = byId[workspaceId]
          if (!workspace) {
            if (workspaceId) unknownIds.push(workspaceId)
            return
          }
          decorateRow(row, workspace, snapshot)
        })
        noteUnknownRows(unknownIds)
        var state = collapseState(visibleRows())
        decorateHeaders(state.expanded > 0)
        syncOldToggle(oldIds.length)
      }
      function clickRows(rows) {
        if (toggling) return
        toggling = true
        try {
          rows.forEach(function (row) {
            row.setAttribute('data-wtk-clicking', '1')
            try {
              row.click()
            } catch (error) {
              /* 原生行不可点击时忽略 */
            }
            row.removeAttribute('data-wtk-clicking')
          })
        } finally {
          toggling = false
          scheduleDecorate()
        }
      }
      function expandAll() {
        clickRows(visibleRows().filter(function (row) { return row.getAttribute('aria-expanded') === 'false' }))
      }
      function collapseAll() {
        clickRows(visibleRows().filter(function (row) { return row.getAttribute('aria-expanded') === 'true' }))
      }
      function toggleAll() {
        if (toggling) return
        var rows = visibleRows()
        // 与按钮展示的语义保持一致：还有展开行 → 收起它们；全部已收起 → 展开全部。
        var expanded = rows.filter(function (row) { return row.getAttribute('aria-expanded') === 'true' })
        if (expanded.length) clickRows(expanded)
        else clickRows(rows.filter(function (row) { return row.getAttribute('aria-expanded') === 'false' }))
      }
      function attach() {
        if (disposed) return
        scheduleDecorate()
        if (store && typeof store.subscribe === 'function') unsubscribe = store.subscribe(scheduleDecorate)
        var uiSession = uiSessionService()
        var sessionStatus = sessionStatusOf(uiSession)
        lastRunningKey = runningKey()
        if (sessionStatus && typeof sessionStatus.subscribe === 'function') {
          statusUnsubscribe = sessionStatus.subscribe(onSessionStatus)
        }
        if (d && typeof d.addEventListener === 'function') {
          visibilityHandler = function () {
            if (!d.visibilityState || d.visibilityState === 'visible') {
              if (backend && typeof backend.refresh === 'function') backend.refresh(false).catch(function () {})
              scheduleDecorate()
            }
          }
          d.addEventListener('visibilitychange', visibilityHandler)
        }
        retryTimer = setTimeout(function () {
          retryTimer = null
          if (!observedTarget && !reportedMissing) {
            reportedMissing = true
            if (typeof report === 'function') {
              report('decorator:no-container', new Error('sidebar workspace list container not found'))
            }
            reprobeTimer = setTimeout(function () {
              reprobeTimer = null
              ensureObserver()
              scheduleDecorate()
            }, 30000)
          }
        }, 3000)
      }
      function dispose() {
        if (disposed) return
        disposed = true
        if (retryTimer !== null) clearTimeout(retryTimer)
        if (reprobeTimer !== null) clearTimeout(reprobeTimer)
        clearTimeout(refreshTimer)
        if (rafHandle !== null) {
          if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafHandle)
          else clearTimeout(rafHandle)
        }
        retryTimer = null
        reprobeTimer = null
        refreshTimer = null
        rafHandle = null
        if (unsubscribe) unsubscribe()
        unsubscribe = null
        if (statusUnsubscribe) statusUnsubscribe()
        statusUnsubscribe = null
        if (observer) observer.disconnect()
        observer = null
        observedTarget = null
        if (d && typeof d.removeEventListener === 'function' && visibilityHandler) {
          d.removeEventListener('visibilitychange', visibilityHandler)
        }
        visibilityHandler = null
        qsa(d, '[data-wtk]').forEach(function (node) {
          if (node.parentNode) node.parentNode.removeChild(node)
        })
      }
      return {
        attach: attach,
        decorateNow: decorateNow,
        dispose: dispose,
        expandAll: expandAll,
        collapseAll: collapseAll,
        toggleAll: toggleAll,
      }
    }

    // ------------------------------------------------------------ 原生工作区右键菜单
    function findWorkspace(snapshot, workspaceId) {
      var workspaces = (snapshot && snapshot.workspaces) || []
      for (var i = 0; i < workspaces.length; i += 1) {
        if (workspaces[i] && workspaces[i].workspaceId === workspaceId) return workspaces[i]
      }
      return null
    }
    function openPanelField(ctx, workspaceId, field) {
      focusChannel.set({ workspaceId: workspaceId, field: field, at: Date.now() })
      try {
        ctx.layout.selectPanel(PANEL_ID)
      } catch (error) {
        /* 面板尚未注册时静默降级 */
      }
    }
    // 菜单里的复制动作：优先 Clipboard API，失败时退回 execCommand（与原生实现一致）。
    function legacyClipboardWrite(text) {
      var focused = typeof document !== 'undefined' ? document.activeElement : null
      try {
        if (typeof document === 'undefined' || typeof document.execCommand !== 'function') return false
        var el = document.createElement('textarea')
        el.value = text
        el.setAttribute('readonly', '')
        el.style.position = 'fixed'
        el.style.left = '-9999px'
        document.body.appendChild(el)
        el.select()
        return document.execCommand('copy')
      } catch (error) {
        return false
      } finally {
        if (el && el.parentNode) el.parentNode.removeChild(el)
        if (focused && typeof focused.focus === 'function') focused.focus({ preventScroll: true })
      }
    }
    function writeClipboardText(text) {
      var nav = typeof navigator !== 'undefined' ? navigator : null
      if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
        return Promise.resolve(nav.clipboard.writeText(text)).then(function () { return true }, function () {
          return legacyClipboardWrite(text)
        })
      }
      return Promise.resolve(legacyClipboardWrite(text))
    }
    // 相对路径与原生工作区行一致：相对其父目录，即路径最后一段（去掉结尾分隔符）。
    function relativeWorkspacePath(path) {
      var text = String(path || '')
      var trimmed = text.replace(/[/\\]+$/, '')
      var parts = trimmed.split(/[/\\]/)
      return parts[parts.length - 1] || text
    }
    function copyWorkspaceText(ctx, t, text) {
      return writeClipboardText(text).then(function (ok) {
        try {
          if (ctx && ctx.contextMenus && typeof ctx.contextMenus.notify === 'function') {
            ctx.contextMenus.notify(ok ? t('workspace.pathCopied') : t('workspace.pathCopyFailed'), ok)
          }
        } catch (error) {
          /* 提示失败不影响复制结果 */
        }
      })
    }
    function workspaceMenuActions(ctx, store, backend, t, target) {
      var workspaceId = target && typeof target.workspaceId === 'string' ? target.workspaceId : ''
      if (!workspaceId) return []
      var snapshot = store.get().snapshot
      var current = findWorkspace(snapshot, workspaceId)
      // 刚新建的工作区还没进入客户端快照：菜单项不能因此消失，同时补一次事件驱动的刷新，
      // 让置顶状态和左侧装饰跟上（快照不轮询，只在挂载/可见性变化/打开面板时拉取）。
      if (!current) {
        if (backend && typeof backend.refresh === 'function') backend.refresh(false).catch(function () {})
        current = {}
      }
      var workspacePath = target && typeof target.path === 'string' ? target.path : ''
      if (!workspacePath && typeof current.path === 'string') workspacePath = current.path
      var pinned = !!current.pinned
      var actions = []
      if (pinned) {
        actions.push({
          id: 'pin-top',
          label: t('workspace.pinTop'),
          icon: { key: 'workspace.pin' },
          separatorBefore: true,
          run: function () { return backend.patchMeta(workspaceId, { pinned: true }) },
          failureLabel: t('action.failedShort'),
        })
        actions.push({
          id: 'unpin',
          label: t('workspace.unpin'),
          icon: { key: 'workspace.unpin' },
          run: function () { return backend.patchMeta(workspaceId, { pinned: false }) },
          failureLabel: t('action.failedShort'),
        })
      } else {
        actions.push({
          id: 'pin',
          label: t('workspace.pin'),
          icon: { key: 'workspace.pin' },
          separatorBefore: true,
          run: function () { return backend.patchMeta(workspaceId, { pinned: true }) },
          failureLabel: t('action.failedShort'),
        })
      }
      if (workspacePath) {
        actions.push({
          id: 'copyPath',
          label: t('workspace.copyPath'),
          icon: { key: 'workspace.copy' },
          run: function () { return copyWorkspaceText(ctx, t, workspacePath) },
        })
        actions.push({
          id: 'copyRelativePath',
          label: t('workspace.copyRelativePath'),
          icon: { key: 'workspace.copy' },
          run: function () { return copyWorkspaceText(ctx, t, relativeWorkspacePath(workspacePath)) },
        })
      }
      actions.push({
        id: 'config',
        label: t('workspace.config'),
        icon: { key: 'workspace-toolkit.icon' },
        run: function () { openPanelField(ctx, workspaceId, '') },
        failureLabel: t('action.failedShort'),
      })
      return actions
    }

    // ------------------------------------------------------------ 槽位组件
    function createPageComponent(ctx, store, backend, decorator) {
      function notify(text, ok) {
        try {
          if (ctx && ctx.contextMenus && typeof ctx.contextMenus.notify === 'function') {
            ctx.contextMenus.notify(text, ok !== false)
            return true
          }
        } catch (error) {
          /* Toast 服务不可用时静默降级 */
        }
        return false
      }
      return function Page(props) {
        var t = props.t || ctx.locale.bind(NS)
        // 原生 main 槽的容器是 `flex:1;min-height:0` 且外层 overflow:hidden，
        // 所以插件必须自己撑满高度并管理滚动，否则内容会被裁掉且无法滚动。
        return h('div', { className: 'wtk-root' },
          h('div', { className: 'wtk-scroll' },
            h(PanelPage, { store: store, backend: backend, decorator: decorator, notify: notify, t: t })))
      }
    }

    // ------------------------------------------------------------ 插件
    function apply(ctx) {
      var store = createStore()
      var backend = createBackend(ctx, store)
      // 诊断：槽位注册/装饰层失败时回传给 Host，便于在无浏览器控制时排查。
      var clientErrors = []
      var reported = false
      function noteClientError(label, error) {
        try {
          clientErrors.push({
            label: label,
            message: String((error && error.stack) || (error && error.message) || error),
          })
          // 自建路由不可达时上报也会失败，所以同时打到浏览器控制台，便于在无网络证据时排查。
          if (typeof console !== 'undefined' && typeof console.warn === 'function') {
            console.warn('[workspace-toolkit] client error:', label, error)
          }
        } catch (ignored) { /* 忽略诊断自身错误 */ }
      }
      function reportClient() {
        if (reported) return
        reported = true
        try {
          fetch(ROUTE_PREFIX + '/client-report', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              applied: true,
              errors: clientErrors,
              at: new Date().toISOString(),
              href: typeof location !== 'undefined' ? location.href : '',
            }),
            keepalive: true,
          }).catch(function () {})
        } catch (ignored) { /* 忽略上报失败 */ }
      }
      function safe(fn, label) {
        try {
          return fn()
        } catch (error) {
          noteClientError(label, error)
          return undefined
        }
      }
      // 词典 + 翻译：locale 服务不可用时组件仍可用中文兜底。
      safe(function () {
        ctx.effect(function localeDictionaries() {
          return ctx.locale.register(NS, { zh: ZH, en: EN })
        }, PKG_ID + ': locale')
      }, 'locale.register')
      var t
      try {
        t = ctx.locale.bind(NS)
      } catch (error) {
        noteClientError('locale.bind', error)
        t = function (key, params) {
          var template = ZH[key] || EN[key] || key
          if (!params) return template
          return template.replace(/\{(\w+)\}/g, function (match, name) {
            return name in params ? String(params[name]) : match
          })
        }
      }
      // 样式表：插件卸载时移除。
      safe(function () {
        ctx.effect(function stylesheet() {
          var stale = document.querySelector('style[data-plugin-css="' + STYLE_ID + '"]')
          if (stale && stale.parentNode) stale.parentNode.removeChild(stale)
          var tag = document.createElement('style')
          tag.setAttribute('data-plugin', PKG_ID)
          tag.setAttribute('data-plugin-css', STYLE_ID)
          tag.textContent = STYLE_TEXT
          document.head.appendChild(tag)
          return function removeStylesheet() {
            if (tag.parentNode) tag.parentNode.removeChild(tag)
          }
        }, PKG_ID + ': stylesheet')
      }, 'stylesheet')
      // 装饰层：只 append 自建节点，observer/timer 全部在 effect 内清理。
      var decorator = safe(function () {
        return createDecorator(ctx, store, backend, t, noteClientError)
      }, 'decorator.create')
      if (decorator) {
        safe(function () {
          ctx.effect(function decoratorLifecycle() {
            decorator.attach()
            return function stopDecorator() { decorator.dispose() }
          }, PKG_ID + ': decorator')
        }, 'decorator.effect')
      }
      if (!React || typeof React.createElement !== 'function') {
        noteClientError('react', new Error('react is unavailable; UI slots were skipped'))
        reportClient()
        return
      }
      // 后台预取一次快照，侧边栏入口不需要等面板挂载。
      backend.refresh(false).catch(function () {})
      // 1 个 main keyed 槽 + 1 个右键菜单图标 keyed 槽：入口在左侧工作区表头（装饰层按钮）。
      safe(function () {
        ctx.slots.inject('main', function () {
          return ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, createPageComponent(ctx, store, backend, decorator))
        })
      }, 'slot:main')
      // 右键菜单图标：context-menu 包声明的 keyed slot，按 action.icon.key 匹配。
      safe(function () {
        ctx.slots.inject('contextMenu.icon', function* () {
          yield ctx.slots.register({ name: 'contextMenu.icon', key: 'workspace-toolkit.icon' }, PluginGlyph)
        })
      }, 'slot:contextMenu.icon')
      // 原生工作区气泡菜单（省略号打开）：置顶 / 备注 / 标题颜色 / 模型。
      safe(function () {
        ctx.effect(function workspaceContextMenu() {
          return ctx.contextMenus.register({
            id: 'workspace-toolkit.workspace-actions',
            target: 'workspace',
            order: 110,
            resolve: function (target) { return workspaceMenuActions(ctx, store, backend, t, target) },
          })
        }, PKG_ID + ': workspace-context-menu')
      }, 'context-menu:workspace-actions')
      // 注册阶段结束后，把收集到的失败信息上报一次。
      safe(function () {
        ctx.effect(function clientErrorReporter() {
          var timer = setTimeout(reportClient, 1500)
          return function stopReporter() { clearTimeout(timer) }
        }, PKG_ID + ': client report')
      }, 'client-report')
    }
    module.exports = { name: PKG_ID, inject: inject, apply: apply }
    return module.exports
  },
})
