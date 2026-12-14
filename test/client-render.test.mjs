// 极简 client 渲染 / 幂等测试。
//
// 不依赖 jsdom、不依赖真实 React：用 20 行 React mock 和一个支持
// appendChild/querySelector（class 片段与属性选择器）的假 DOM，验证：
//   - 模块形态与 apply 生命周期内注册的槽位
//   - 追加式装饰层的幂等性（重复 decorate 不重复节点）与颜色 style 规则
//   - settings / overview 的渲染与空数据降级，右键菜单动作，追加式装饰层
//   - locale 词典与 JSON 的 key 完整性
// 运行：node test/client-render.test.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const clientPath = path.join(root, 'client.js')
const zhPath = path.join(root, 'locale/zh.json')
const enPath = path.join(root, 'locale/en.json')

// ------------------------------------------------------------ 假 DOM

const SELECTOR_RE = /\[([a-zA-Z0-9_:-]+)(?:([*^$]?=)"([^"]*)")?\]/g

// 只支持装饰层实际用到的 :has()：父元素自身带选择器时要求存在满足条件的子元素，
// 追加在属性后面的 :has() 表示「祖先/自身链上存在满足条件的元素」。
function matchesHas(el, selector) {
  const [scope, child] = String(selector).slice(':has('.length, -1).split(/\s*>\s*/)
  const wanted = child || scope
  let current = el
  while (current) {
    if (matches(current, scope)) {
      const candidates = child ? (current.children || []) : [current]
      if (candidates.some((candidate) => matches(candidate, wanted))) return true
    }
    current = current.parentNode
  }
  return false
}

// 复合选择器（子选择器之间的部分）按顶层拆分：`:has()` 括号内的 ">" 与 "[...]" 不属于当前元素。
function parseSelector(selector) {
  return String(selector || '').split(',').map((part) => {
    const segments = []
    let buffer = ''
    let depth = 0
    let brackets = 0
    for (let i = 0; i < part.length; i += 1) {
      const ch = part[i]
      if (ch === '[') brackets += 1
      else if (ch === ']') brackets -= 1
      else if (part.startsWith(':has(', i)) { depth += 1; i += 4; buffer += ':has('; continue }
      else if (depth > 0 && ch === '(') depth += 1
      else if (depth > 0 && ch === ')') depth -= 1
      if (depth === 0 && brackets === 0 && ch === '>') { segments.push(buffer); buffer = ''; continue }
      buffer += ch
    }
    segments.push(buffer)
    const text = segments[segments.length - 1].trim()
    const tagMatch = text.match(/^([a-zA-Z][a-zA-Z0-9-]*)/)
    const attrs = []
    SELECTOR_RE.lastIndex = 0
    let match = SELECTOR_RE.exec(text)
    while (match) {
      attrs.push({ name: match[1], op: match[2] || '', value: match[3] })
      match = SELECTOR_RE.exec(text)
    }
    const has = []
    let hasDepth = 0
    let start = -1
    for (let i = 0; i < text.length; i += 1) {
      if (text.startsWith(':has(', i)) { hasDepth = 1; start = i; i += 4; continue }
      if (hasDepth > 0 && text[i] === '(') hasDepth += 1
      else if (hasDepth > 0 && text[i] === ')') {
        hasDepth -= 1
        if (hasDepth === 0) { has.push(text.slice(start, i + 1)); start = -1 }
      }
    }
    return { tag: tagMatch ? tagMatch[1].toUpperCase() : null, attrs, has }
  })
}

function attrValue(el, name) {
  return el.attributes[name] === undefined ? null : el.attributes[name]
}

function matchesCompound(el, compound) {
  if (compound.tag && el.tagName !== compound.tag) return false
  for (const selector of compound.has || []) if (!matchesHas(el, selector)) return false
  for (const attr of compound.attrs) {
    const value = attrValue(el, attr.name)
    if (attr.op === '') {
      if (value === null) return false
    } else if (attr.op === '=') {
      if (value !== attr.value) return false
    } else if (attr.op === '*=') {
      if (value === null || !String(value).includes(attr.value)) return false
    } else if (attr.op === '^=') {
      if (value === null || !String(value).startsWith(attr.value)) return false
    } else if (attr.op === '$=') {
      if (value === null || !String(value).endsWith(attr.value)) return false
    }
  }
  return true
}

function matches(el, selector) {
  const compounds = parseSelector(selector)
  return compounds.some((compound) => matchesCompound(el, compound))
}

class FakeElement {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase()
    this.nodeType = 1
    this.attributes = {}
    this.children = []
    this.parentNode = null
    this.style = {}
    this._text = ''
    this.__onclick = null
    this.__listeners = {}
  }

  get textContent() {
    if (this.children.length) return this.children.map((child) => child.textContent).join('')
    return this._text
  }

  set textContent(value) {
    this._text = value === null || value === undefined ? '' : String(value)
    this.children.forEach((child) => { child.parentNode = null })
    this.children = []
  }

  get firstElementChild() { return this.children[0] || null }

  setAttribute(name, value) { this.attributes[name] = String(value) }
  getAttribute(name) { return this.attributes[name] === undefined ? null : this.attributes[name] }
  hasAttribute(name) { return this.attributes[name] !== undefined }
  removeAttribute(name) { delete this.attributes[name] }
  set className(value) { this.setAttribute('class', value) }
  get className() { return this.attributes.class || '' }

  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child)
    child.parentNode = this
    this.children.push(child)
    return child
  }

  insertBefore(child, reference) {
    if (child.parentNode) child.parentNode.removeChild(child)
    const index = reference ? this.children.indexOf(reference) : -1
    child.parentNode = this
    if (index < 0) this.children.push(child)
    else this.children.splice(index, 0, child)
    return child
  }

  removeChild(child) {
    const index = this.children.indexOf(child)
    if (index >= 0) this.children.splice(index, 1)
    child.parentNode = null
    return child
  }

  addEventListener(type, handler) {
    this.__listeners[type] = this.__listeners[type] || []
    this.__listeners[type].push(handler)
    if (type === 'click') this.__onclick = handler
  }

  removeEventListener(type, handler) {
    const list = this.__listeners[type] || []
    const index = list.indexOf(handler)
    if (index >= 0) list.splice(index, 1)
    if (type === 'click' && this.__onclick === handler) this.__onclick = null
  }

  click() {
    if (typeof this.__onclick === 'function') {
      this.__onclick({ type: 'click', target: this, preventDefault() {}, stopPropagation() {} })
    }
  }

  contains(node) {
    let current = node
    while (current) {
      if (current === this) return true
      current = current.parentNode
    }
    return false
  }

  getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 } }

  matches(selector) { return matches(this, selector) }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null
  }

  querySelectorAll(selector) {
    const out = []
    const walk = (node) => {
      node.children.forEach((child) => {
        if (matches(child, selector)) out.push(child)
        walk(child)
      })
    }
    walk(this)
    return out
  }
}

class FakeDocument {
  constructor() {
    this.head = new FakeElement('head')
    this.body = new FakeElement('body')
    this.visibilityState = 'visible'
    this.__listeners = {}
  }

  createElement(tag) { return new FakeElement(tag) }
  createElementNS(_namespace, tag) { return new FakeElement(tag) }

  addEventListener(type, handler) {
    this.__listeners[type] = this.__listeners[type] || []
    this.__listeners[type].push(handler)
  }

  removeEventListener(type, handler) {
    const list = this.__listeners[type] || []
    const index = list.indexOf(handler)
    if (index >= 0) list.splice(index, 1)
  }

  querySelector(selector) { return this.querySelectorAll(selector)[0] || null }

  querySelectorAll(selector) {
    const out = []
    const roots = [this.head, this.body]
    roots.forEach((node) => {
      if (matches(node, selector)) out.push(node)
      out.push(...node.querySelectorAll(selector))
    })
    return out
  }
}

// ------------------------------------------------------------ React mock（最小重渲染运行时）

let effectCleanups = []
let currentInstance = null
let currentSession = null

function sameDeps(a, b) {
  if (!a || !b) return false
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) if (!Object.is(a[i], b[i])) return false
  return true
}

const ReactMock = {
  Fragment: Symbol('Fragment'),
  createElement(type, props, ...children) {
    const merged = Object.assign({}, props || {})
    const kids = []
    children.forEach((child) => {
      if (Array.isArray(child)) kids.push(...child)
      else if (child !== undefined) kids.push(child)
    })
    merged.children = kids.length ? kids : (merged.children === undefined ? null : merged.children)
    return { type, props: merged }
  },
  useState(initial) {
    const instance = currentInstance
    const index = instance.hookIndex
    instance.hookIndex += 1
    if (!(index in instance.hooks)) instance.hooks[index] = typeof initial === 'function' ? initial() : initial
    const setState = (value) => {
      const next = typeof value === 'function' ? value(instance.hooks[index]) : value
      if (Object.is(instance.hooks[index], next)) return
      instance.hooks[index] = next
      scheduleRender(instance.session)
    }
    return [instance.hooks[index], setState]
  },
  useEffect(fn, deps) {
    const instance = currentInstance
    const index = instance.hookIndex
    instance.hookIndex += 1
    currentSession.pendingEffects.push({
      instance, index, fn,
      deps: Array.isArray(deps) ? deps.slice() : null,
    })
  },
  useLayoutEffect(fn, deps) { ReactMock.useEffect(fn, deps) },
  useMemo(fn, deps) {
    const instance = currentInstance
    const index = instance.hookIndex
    instance.hookIndex += 1
    const previous = instance.hooks[index]
    if (previous && Array.isArray(deps) && sameDeps(previous.deps, deps)) return previous.value
    const value = fn()
    instance.hooks[index] = { value, deps: Array.isArray(deps) ? deps.slice() : null }
    return value
  },
  useCallback(fn, deps) { return ReactMock.useMemo(() => fn, deps) },
  useRef(initial) {
    const instance = currentInstance
    const index = instance.hookIndex
    instance.hookIndex += 1
    if (!(index in instance.hooks)) instance.hooks[index] = { current: initial }
    return instance.hooks[index]
  },
  useSyncExternalStore(subscribe, getSnapshot) {
    const value = getSnapshot()
    const instance = currentInstance
    const index = instance.hookIndex
    instance.hookIndex += 1
    currentSession.pendingEffects.push({
      instance,
      index: 'subscribe:' + index,
      deps: [],
      fn() { return subscribe(() => scheduleRender(instance.session)) },
    })
    return value
  },
}

function scheduleRender(session) {
  if (!session || session.scheduled) return
  session.scheduled = true
  setTimeout(() => {
    session.scheduled = false
    rerender(session)
  }, 0)
}

function applyProps(el, props) {
  Object.keys(props || {}).forEach((key) => {
    const value = props[key]
    if (key === 'children' || key === 'key') return
    if (key === 'ref') {
      if (value && typeof value === 'object') value.current = el
      else if (typeof value === 'function') value(el)
      return
    }
    if (key === 'style' || key === 'dangerouslySetInnerHTML') return
    if (key === 'className') { el.setAttribute('class', value || ''); return }
    if (key === 'onClick') { el.__onclick = value; return }
    if (key === 'onChange' || key === 'onBlur' || key === 'onKeyDown' || key === 'onInput' || key === 'onPointerDown' || key === 'onPointerUp') {
      el.__listeners[key] = value
      return
    }
    if (value === true) { el.setAttribute(key, ''); return }
    if (value === false || value === null || value === undefined) return
    el.setAttribute(key, String(value))
  })
}

function renderChildren(session, children, parent, path) {
  if (children === null || children === undefined || children === false || children === true) return
  if (Array.isArray(children)) {
    children.forEach((child, index) => renderElement(session, child, parent, path + '/' + index))
    return
  }
  renderElement(session, children, parent, path + '/0')
}

function renderElement(session, element, parent, path) {
  const doc = session.doc
  if (element === null || element === undefined || element === false || element === true) return
  if (Array.isArray(element)) {
    element.forEach((child, index) => renderElement(session, child, parent, path + '/' + index))
    return
  }
  if (typeof element === 'string' || typeof element === 'number') {
    const text = doc.createElement('#text')
    text.textContent = String(element)
    parent.appendChild(text)
    return
  }
  if (element.type === ReactMock.Fragment) {
    renderChildren(session, element.props && element.props.children, parent, path + '/#')
    return
  }
  if (typeof element.type === 'function') {
    const key = 'c:' + path + ':' + (element.type.name || 'anonymous')
    let instance = session.instances.get(key)
    if (!instance) {
      instance = { hooks: [], hookIndex: 0, effects: {}, session }
      session.instances.set(key, instance)
    }
    instance.session = session
    instance.hookIndex = 0
    const savedInstance = currentInstance
    const savedSession = currentSession
    currentInstance = instance
    currentSession = session
    let output
    try {
      output = element.type(Object.assign({}, element.props || {}))
    } finally {
      currentInstance = savedInstance
      currentSession = savedSession
    }
    renderElement(session, output, parent, path + '/' + element.type.name)
    return
  }
  const el = doc.createElement(element.type)
  applyProps(el, element.props || {})
  renderChildren(session, element.props && element.props.children, el, path + '/' + element.type)
  parent.appendChild(el)
}

function flushEffects(session) {
  const pending = session.pendingEffects
  session.pendingEffects = []
  pending.forEach((entry) => {
    const instance = entry.instance
    const previous = instance.effects[entry.index]
    if (previous && entry.deps && previous.deps && sameDeps(previous.deps, entry.deps)) return
    if (previous && typeof previous.cleanup === 'function') {
      try { previous.cleanup() } catch (ignored) { /* 清理失败忽略 */ }
    }
    let cleanup = null
    try { cleanup = entry.fn() } catch (ignored) { /* effect 抛错不中断渲染 */ }
    instance.effects[entry.index] = {
      deps: entry.deps ? entry.deps.slice() : null,
      cleanup: typeof cleanup === 'function' ? cleanup : null,
    }
    if (typeof cleanup === 'function') effectCleanups.push(cleanup)
  })
}

function rerender(session) {
  session.host.textContent = ''
  session.pendingEffects = []
  renderElement(session, session.element, session.host, '')
  flushEffects(session)
}

function render(component, props, doc) {
  const host = doc.createElement('div')
  const session = {
    doc,
    host,
    element: null,
    instances: new Map(),
    pendingEffects: [],
    scheduled: false,
  }
  session.element = ReactMock.createElement(component, props)
  renderElement(session, session.element, host, '')
  flushEffects(session)
  return host
}

function settle(times) {
  const rounds = times || 8
  let promise = Promise.resolve()
  for (let i = 0; i < rounds; i += 1) {
    promise = promise.then(() => new Promise((resolve) => setTimeout(resolve, 0)))
  }
  return promise
}

// ------------------------------------------------------------ 测试工具

const checks = []
let failed = 0

function check(name, condition, detail) {
  const ok = !!condition
  checks.push({ name, ok, detail })
  if (!ok) {
    failed += 1
    console.log('FAIL', name, detail === undefined ? '' : detail)
  }
}

function findButtonByText(node, text) {
  const buttons = node.querySelectorAll('button')
  for (const button of buttons) {
    if (button.textContent.indexOf(text) >= 0) return button
  }
  return null
}

// ------------------------------------------------------------ 加载 client.js

const source = fs.readFileSync(clientPath, 'utf8')
const exportLine = '    module.exports = { name: PKG_ID, inject: inject, apply: apply }'
const internalsLine = '    module.exports = { name: PKG_ID, inject: inject, apply: apply, __internals: { createStore: createStore, createBackend: createBackend, createDecorator: createDecorator, createPageComponent: createPageComponent, workspaceMenuActions: workspaceMenuActions, STYLE_TEXT: STYLE_TEXT, formatCompact: formatCompact, formatInt: formatInt, isSafeColor: isSafeColor, WORKSPACE_ICON_GROUPS: WORKSPACE_ICON_GROUPS, WORKSPACE_ICON_KEYS: WORKSPACE_ICON_KEYS, ZH: ZH, EN: EN } }'
check('client.js has the expected export line', source.includes(exportLine))

let captured = null
const fakeWindow = { __ModuleLoader__: { load(definition) { captured = definition } } }
const moduleRequire = (spec) => {
  if (spec === 'react') return ReactMock
  throw new Error('unexpected require: ' + spec)
}
const factorySource = source.replace(exportLine, internalsLine)
new Function('window', 'require', factorySource)(fakeWindow, moduleRequire)
const exported = captured.factory(moduleRequire)
const internals = exported.__internals

check('module shape name', exported.name === '@ylhsweet/dsh-workspace-toolkit')
check('inject list', Array.isArray(exported.inject) && exported.inject.join(',') === 'slots,locale,layout,contextMenus,uiSession,uiSession.sessionStatus')
check('apply is exported', typeof exported.apply === 'function')
check('no sidebar.workspaces registration in client.js', source.indexOf('sidebar.workspaces') === -1)

// ------------------------------------------------------------ locale

const zh = internals.ZH
const en = internals.EN
const zhJson = JSON.parse(fs.readFileSync(zhPath, 'utf8'))
const enJson = JSON.parse(fs.readFileSync(enPath, 'utf8'))

const zhJsonKeys = Object.keys(zhJson).filter((key) => key !== 'meta')
const enJsonKeys = Object.keys(enJson).filter((key) => key !== 'meta')
check('locale json zh/en keys are paired', zhJsonKeys.join('|') === enJsonKeys.join('|'))
check('inline ZH/EN keys are paired', Object.keys(zh).join('|') === Object.keys(en).join('|'))
check('locale json carries every inline key', Object.keys(zh).every((key) => zhJson[key] !== undefined && enJson[key] !== undefined))

const iconDir = path.join(root, 'icons')
const iconFiles = fs.readdirSync(iconDir).filter((name) => name.endsWith('.svg')).sort()
const iconKeys = internals.WORKSPACE_ICON_KEYS
check('icons ship the built-in set', iconFiles.join(',') === iconKeys.map((key) => key + '.svg').sort().join(','), iconFiles.join(','))
iconKeys.forEach((key) => {
  const group = internals.WORKSPACE_ICON_GROUPS.find((entry) => entry.key === key)
  const file = fs.readFileSync(path.join(iconDir, key + '.svg'), 'utf8')
  const attrsMatch = group.shapes.every((shape) => Object.keys(shape[1]).every((name) => file.includes(name + '="' + shape[1][name] + '"')))
  check('icon file matches inline geometry: ' + key, file.includes('viewBox="' + group.viewBox + '"') && attrsMatch)
})

const usedKeys = new Set()
const keyRe = /\bt\('([a-zA-Z0-9_.]+)'/g
let keyMatch = keyRe.exec(source)
while (keyMatch) { usedKeys.add(keyMatch[1]); keyMatch = keyRe.exec(source) }
;['tokens.input', 'tokens.output', 'tokens.total', 'tokens.cacheRead', 'tokens.cacheWrite', 'tokens.reasoning', 'tokens.sessions'].forEach((key) => usedKeys.add(key))
;['icon.github', 'icon.gerrit', 'icon.gitlab', 'icon.dsh', 'icon.openSource', 'icon.company'].forEach((key) => usedKeys.add(key))
const missingKeys = [...usedKeys].filter((key) => typeof zh[key] !== 'string' || typeof en[key] !== 'string')
check('all t() keys exist in zh and en', missingKeys.length === 0, missingKeys.join(','))

function makeT(dict) {
  return (key, params) => {
    const template = dict[key] === undefined ? key : dict[key]
    if (!params) return template
    return template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
  }
}
const t = makeT(zh)

// ------------------------------------------------------------ fixture

const SNAPSHOT = {
  ok: true,
  version: 2,
  settings: { showSidebarEntry: true, autoCollapseDays: 0, autoContinueOnRateLimit: false, autoContinueDelaySeconds: 5 },
  workspaces: [
    {
      workspaceId: 'ws-a',
      path: '/tmp/a',
      title: '主项目',
      pinned: true,
      note: '核心',
      color: '#2fb67c',
      icon: 'github',
      model: { provider: 'deepseek', model: 'deepseek-chat' },
      usage: { inputTokens: 800, outputTokens: 200, totalTokens: 1234, cacheReadTokens: 234, cacheWriteTokens: 0, reasoningTokens: 0, sessions: 3 },
      sessionCount: 3,
    },
    {
      workspaceId: 'ws-b',
      path: '/tmp/b',
      title: '旁支',
      pinned: false,
      note: '',
      color: '',
      icon: '',
      model: null,
      usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0, sessions: 0 },
      sessionCount: 0,
    },
  ],
  models: {
    providers: [
      { id: 'deepseek', name: 'DeepSeek', models: [{ id: 'deepseek-chat', name: 'DeepSeek Chat' }, { id: 'deepseek-reasoner', name: 'DeepSeek R1' }] },
    ],
  },
  defaultModel: { provider: 'deepseek', model: 'deepseek-chat' },
  usageAt: '2026-11-11T06:00:00.000Z',
  customProviders: {
    available: true,
    entryId: 'llm-pi-ai',
    providers: [
      {
        route: 'co-claw',
        displayName: 'Co-Claw (公司 MaaS)',
        api: 'openai-completions',
        baseURL: 'https://maas.example.com/model-cop/co-claw/v1',
        headers: { 'X-UAC-APP-ID': '1234567890', 'X-Emp-No': '0000000000' },
        models: [{ id: 'co-claw', name: 'co-claw', contextWindow: 256000, maxTokens: 16384, input: ['text'] }],
        apiKeyEnv: 'CO_CLAW_API_KEY',
        apiKeyEnvExplicit: true,
        keyConfigured: true,
      },
    ],
  },
}

const snapshotResponse = () => ({ ok: true, status: 200, json: async () => SNAPSHOT })

function cloneJson(value) { return JSON.parse(JSON.stringify(value)) }

const fetchCalls = []
globalThis.fetch = async (url, options) => {
  const opts = options || {}
  const call = { url, options: opts }
  fetchCalls.push(call)
  const method = opts.method || 'GET'
  const body = opts.body ? JSON.parse(opts.body) : null
  call.body = body
  if (url.indexOf('/workspace-toolkit/providers/test') >= 0) {
    return {
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        route: body && body.route,
        url: 'https://example.test/v1/chat/completions',
        status: 200,
        latencyMs: 812,
        detail: 'model=DeepSeek-V4-Flash-0731',
      }),
    }
  }
  if (url.indexOf('/workspace-toolkit/providers') >= 0) {
    if (method === 'POST') {
      const patch = (body && body.patch) || {}
      const route = body && body.route
      if (patch.delete === true) {
        SNAPSHOT.customProviders.providers = SNAPSHOT.customProviders.providers.filter((provider) => provider.route !== route)
        return { ok: true, status: 200, json: async () => ({ ok: true, route, removed: true, customProviders: cloneJson(SNAPSHOT.customProviders) }) }
      }
      const providers = SNAPSHOT.customProviders.providers.slice()
      const index = providers.findIndex((provider) => provider.route === route)
      const merged = {
        route,
        displayName: patch.displayName || '',
        api: patch.api || 'openai-completions',
        baseURL: patch.baseURL || '',
        headers: cloneJson(patch.headers || {}),
        models: cloneJson(patch.models || []),
        apiKeyEnv: patch.apiKeyEnv || 'CO_CLAW_API_KEY',
        apiKeyEnvExplicit: true,
        keyConfigured: true,
      }
      if (index >= 0) providers[index] = merged
      else providers.push(merged)
      SNAPSHOT.customProviders.providers = providers
      return { ok: true, status: 200, json: async () => ({ ok: true, route, removed: false, customProviders: cloneJson(SNAPSHOT.customProviders) }) }
    }
    return { ok: true, status: 200, json: async () => cloneJson(SNAPSHOT.customProviders) }
  }
  return snapshotResponse()
}

// ------------------------------------------------------------ apply 生命周期

const doc = new FakeDocument()
globalThis.document = doc
globalThis.MutationObserver = class {
  observe() {}
  disconnect() {}
}
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0)
globalThis.cancelAnimationFrame = (handle) => clearTimeout(handle)

const registered = []
const injected = []
const cleanups = []
const menuRegistrations = []
const sessionStatuses = new Map()
const sessionStatusListeners = new Set()
const menuNotices = []
const sessionStatus = {
  getSnapshot() { return sessionStatuses },
  subscribe(listener) {
    sessionStatusListeners.add(listener)
    return () => { sessionStatusListeners.delete(listener) }
  },
}
const panelOpens = []
const applyCtx = {
  effect(fn) {
    const cleanup = fn()
    cleanups.push(cleanup)
    return () => {}
  },
  locale: {
    register() { return () => {} },
    bind() { return t },
  },
  slots: {
    inject(name, callback) {
      injected.push(name)
      const disposer = callback()
      return disposer || (() => {})
    },
    register(options) {
      registered.push(options)
      return () => {}
    },
  },
  layout: { selectPanel(id) { panelOpens.push(id) } },
  contextMenus: {
    register(input) { menuRegistrations.push(input); return () => {} },
    notify(text, ok) { menuNotices.push({ text, ok }) },
  },
  uiSession: { sessionStatus },
}

exported.apply(applyCtx)

check('apply injects exactly 2 slots', injected.length === 2, injected.join(','))
check('apply injects the documented slots', injected.join(',') === 'main,contextMenu.icon')
check('apply no longer injects settings sections', injected.every((name) => name !== 'settings.section' && name !== 'settings.section.icon'))
const registeredNames = registered.map((options) => options.name)
check('apply registers the main keyed slot entry', registered.length === 1, registeredNames.join(','))
check('no sidebar.workspaces registration', registeredNames.every((name) => name !== 'sidebar.workspaces'))
const mainEntry = registered.find((options) => options.name === 'main')
check('main keyed slot', mainEntry && mainEntry.key === 'workspace-toolkit')
check('apply registers effects (ctx.effect used)', cleanups.length >= 3)

// ------------------------------------------------------------ 工作区右键菜单

await new Promise((resolve) => setTimeout(resolve, 0))
check('context menu registered once', menuRegistrations.length === 1)
const menuRegistration = menuRegistrations[0] || {}
check('context menu id/target/order', menuRegistration.id === 'workspace-toolkit.workspace-actions' && menuRegistration.target === 'workspace' && menuRegistration.order === 110)
const pinnedActions = typeof menuRegistration.resolve === 'function'
  ? menuRegistration.resolve({ workspaceId: 'ws-a', path: '/tmp/a', displayTitle: '主项目' })
  : []
const pinnedIds = pinnedActions.map((action) => action.id).join(',')
check('workspace menu returns pin-top + unpin + copy actions + config for pinned workspace', pinnedIds === 'pin-top,unpin,copyPath,copyRelativePath,config', pinnedIds)
check('pinned workspace top action pins to front', pinnedActions[0] && pinnedActions[0].label === '置顶到最前' && pinnedActions[0].icon && pinnedActions[0].icon.key === 'workspace.pin' && pinnedActions[0].separatorBefore === true)
check('pinned workspace second action unpins', pinnedActions[1] && pinnedActions[1].label === '取消置顶' && pinnedActions[1].icon && pinnedActions[1].icon.key === 'workspace.unpin')
check('copy path action copies the absolute workspace path', pinnedActions[2] && pinnedActions[2].label === '复制路径' && pinnedActions[2].icon && pinnedActions[2].icon.key === 'workspace.copy')
check('copy relative path action uses the workspace folder name', pinnedActions[3] && pinnedActions[3].label === '复制相对路径' && pinnedActions[3].icon && pinnedActions[3].icon.key === 'workspace.copy')
check('config entry opens the panel', pinnedActions[4] && pinnedActions[4].label === '工作区配置' && pinnedActions[4].icon && pinnedActions[4].icon.key === 'workspace-toolkit.icon')
check('config entry has no color submenu', pinnedActions[4] && pinnedActions[4].children === undefined)
const noTargetActions = typeof menuRegistration.resolve === 'function' ? menuRegistration.resolve({ displayTitle: 'x' }) : null
check('workspace menu without workspaceId returns empty', Array.isArray(noTargetActions) && noTargetActions.length === 0)
const menuStore = internals.createStore()
menuStore.set({ phase: 'ready', error: '', snapshot: SNAPSHOT })
const menuBackend = { patchMeta: () => Promise.resolve(SNAPSHOT) }
const unpinnedActions = internals.workspaceMenuActions({}, menuStore, menuBackend, t, { workspaceId: 'ws-b' })
check('unpinned workspace pin action pins', unpinnedActions[0] && unpinnedActions[0].label === '置顶工作区' && unpinnedActions[0].icon.key === 'workspace.pin')
// 刚新建、还没进入快照的工作区：菜单不能整体消失，并补一次事件驱动的快照刷新。
const unknownMenuRefresh = []
const unknownMenuBackend = {
  patchMeta: () => Promise.resolve(SNAPSHOT),
  refresh: () => { unknownMenuRefresh.push('refresh'); return Promise.resolve(SNAPSHOT) },
}
const newWorkspaceActions = internals.workspaceMenuActions({}, menuStore, unknownMenuBackend, t, { workspaceId: 'ws-new', path: '/tmp/new' })
const newWorkspaceIds = newWorkspaceActions.map((action) => action.id).join(',')
check('menu keeps pin + copy + config for a workspace missing from the snapshot', newWorkspaceIds === 'pin,copyPath,copyRelativePath,config', newWorkspaceIds)
check('unknown workspace is offered as unpinned', newWorkspaceActions[0] && newWorkspaceActions[0].label === '置顶工作区')
check('menu requests one snapshot refresh for an unknown workspace', unknownMenuRefresh.length === 1)
check('menu without a refresh backend still resolves actions', internals.workspaceMenuActions({}, menuStore, menuBackend, t, { workspaceId: 'ws-new', path: '/tmp/new' }).length === 4)

// 复制动作：绝对路径原样写入，相对路径写工作区文件夹名（相对父目录）。
const navDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
const clipboardWrites = []
const notices = []
Object.defineProperty(globalThis, 'navigator', {
  value: { clipboard: { writeText: async (text) => { clipboardWrites.push(text) } } },
  configurable: true,
})
const copyCtx = { contextMenus: { notify(text, ok) { notices.push({ text, ok }) } } }
const copyActions = internals.workspaceMenuActions(copyCtx, menuStore, menuBackend, t, { workspaceId: 'ws-b', path: '/tmp/b/' })
await copyActions.find((action) => action.id === 'copyPath').run()
await copyActions.find((action) => action.id === 'copyRelativePath').run()
check('copy path writes the absolute path', clipboardWrites[0] === '/tmp/b/')
check('copy relative path writes the folder name', clipboardWrites[1] === 'b')
check('copy actions notify success', notices.length === 2 && notices.every((notice) => notice.ok === true && notice.text === '已复制路径'))
if (navDescriptor) Object.defineProperty(globalThis, 'navigator', navDescriptor)
else delete globalThis.navigator

// ------------------------------------------------------------ backend

const store = internals.createStore()
const backend = internals.createBackend(applyCtx, store)

async function runBackendChecks() {
  await backend.refresh(true)
  check('snapshot refresh reads store', store.get().snapshot && store.get().snapshot.ok === true)
  check('snapshot usage url', fetchCalls.some((call) => call.url === '/workspace-toolkit/snapshot?usage=1'))
  const before = fetchCalls.length
  await backend.patchMeta('ws-a', { note: 'x' })
  const call = fetchCalls[before]
  const body = call && call.options && call.options.body ? JSON.parse(call.options.body) : null
  check('patchMeta posts /meta body', call.url === '/workspace-toolkit/meta' && body && body.workspaceId === 'ws-a' && body.patch.note === 'x')
  check('post response applies snapshot', store.get().snapshot && store.get().snapshot.ok === true)
}
await runBackendChecks()

store.set({ phase: 'ready', error: '', snapshot: SNAPSHOT })

// ------------------------------------------------------------ 面板渲染（main keyed slot）

const decoratorStub = { expandAll() {}, collapseAll() {} }
const PanelPage = internals.createPageComponent(applyCtx, store, backend, decoratorStub)
const panelHost = render(PanelPage, { t }, doc)
const panelText = panelHost.textContent
check('panel renders title', panelText.includes('工作区工具箱'))
check('panel renders kicker', panelText.includes('WORKSPACE TOOLKIT'))
check('panel renders three tabs', panelHost.querySelectorAll('[data-wtk-tab]').length === 3)
check('panel defaults to the workspaces tab', panelHost.querySelector('[data-wtk-tab="workspaces"]').getAttribute('data-active') === 'true')
check('panel fills native main area with its own scroller', panelHost.querySelectorAll('[class*="wtk-root"]').length === 1 && panelHost.querySelectorAll('[class*="wtk-scroll"]').length === 1)
check('panel renders workspace list', panelHost.querySelectorAll('[data-wtk-pick]').length === 2)
check('panel selects the first workspace', panelHost.querySelector('[data-wtk-pick="ws-a"]').getAttribute('data-active') === 'true')
const autoDaysInput = panelHost.querySelector('[data-wtk-auto-days]')
check('panel renders auto-collapse setting', autoDaysInput !== null && autoDaysInput.getAttribute('value') === '0')
const autoDaysBefore = fetchCalls.length
autoDaysInput.__listeners.onChange({ target: { value: '14' } })
await settle(1)
panelHost.querySelector('[data-wtk-auto-save]').click()
await settle(4)
const autoCollapseCall = fetchCalls.slice(autoDaysBefore).find((call) => call.url === '/workspace-toolkit/settings')
check('auto-collapse setting posts days', autoCollapseCall !== undefined && autoCollapseCall.body && autoCollapseCall.body.patch.autoCollapseDays === 14)
check('auto-collapse success uses the shared toast', menuNotices.some((notice) => notice.text === '已保存' && notice.ok === true))
check('auto-collapse success does not render an inline notice', panelHost.querySelector('[data-wtk-auto-notice="true"]') === null)
const autoContinueEnabledInput = panelHost.querySelector('[data-wtk-auto-continue-enabled]')
const autoContinueSecondsInput = panelHost.querySelector('[data-wtk-auto-continue-seconds]')
check('panel renders auto-continue controls', autoContinueEnabledInput !== null && autoContinueSecondsInput !== null && autoContinueSecondsInput.getAttribute('value') === '5')
check('auto-continue checkbox starts unchecked when disabled', autoContinueEnabledInput.getAttribute('checked') === null)
const autoContinueBefore = fetchCalls.length
autoContinueEnabledInput.__listeners.onChange({ target: { checked: true } })
await settle(1)
autoContinueSecondsInput.__listeners.onChange({ target: { value: '12' } })
await settle(1)
panelHost.querySelector('[data-wtk-auto-continue-save]').click()
await settle(4)
const autoContinueCall = fetchCalls.slice(autoContinueBefore).find((call) => call.url === '/workspace-toolkit/settings')
check('auto-continue setting posts switch and delay', autoContinueCall !== undefined && autoContinueCall.body
  && autoContinueCall.body.patch.autoContinueOnRateLimit === true && autoContinueCall.body.patch.autoContinueDelaySeconds === 12)
panelHost.querySelector('[data-wtk-auto-continue-seconds]').__listeners.onChange({ target: { value: '-3' } })
await settle(1)
const autoContinueBeforeInvalid = fetchCalls.length
panelHost.querySelector('[data-wtk-auto-continue-save]').click()
await settle(2)
check('auto-continue invalid delay does not post', fetchCalls.length === autoContinueBeforeInvalid)
check('auto-continue invalid delay shows error text', panelHost.querySelector('[data-wtk-auto-continue]').textContent.includes('请输入 0–3600 之间的秒数'))
let detailBlock = panelHost.querySelector('[data-wtk-ws="ws-a"]')
check('detail renders the selected workspace', detailBlock !== null && detailBlock.textContent.includes('主项目') && detailBlock.textContent.includes('/tmp/a'))
check('detail renders the note input value', detailBlock.querySelector('[data-wtk-field="note"]').getAttribute('value') === '核心')
check('detail renders the model select value', detailBlock.querySelector('[data-wtk-field="model"]').getAttribute('value') === 'm:deepseek/deepseek-chat')
check('detail renders token chips', detailBlock.textContent.includes('合计 1,234') && detailBlock.textContent.includes('会话数 3'))
check('detail renders icon choices', detailBlock.querySelectorAll('button[class*="wtk-icon-choice"]').length === 7)
check('detail marks the current workspace icon', detailBlock.querySelector('button[data-active="true"][title="GitHub"]') !== null)
const detailIcon = detailBlock.querySelector('[class*="wtk-ws-icon"]')
check('detail renders the workspace icon glyph', detailIcon !== null && detailIcon.querySelectorAll('svg').length === 1)
const detailSwatches = detailBlock.querySelectorAll('button[class*="wtk-swatch"]')
check('detail renders 8 preset swatches + custom', detailSwatches.length === 9)
check('detail has no color text input', detailBlock.querySelector('[data-wtk-field="color-input"]') === null)
check('detail renders pin-to-front for pinned workspace', findButtonByText(detailBlock, '置顶到最前') !== null)

const customSwatch = detailBlock.querySelector('button[data-wtk-swatch="custom"]')
check('custom color swatch uses the conic style', customSwatch !== null && customSwatch.className.includes('wtk-swatch-custom'))
customSwatch.click()
await settle(2)
let colorPop = panelHost.querySelector('[data-wtk-field="color-pop"]')
check('custom swatch opens the color picker bubble', colorPop !== null && colorPop.querySelector('[data-wtk-field="color-square"]') !== null && colorPop.querySelectorAll('input[type="range"]').length === 1)
const colorSquare = colorPop.querySelector('[data-wtk-field="color-square"]')
colorSquare.__listeners.onPointerDown({ preventDefault() {}, clientX: 50, clientY: 0 })
await settle(2)
colorPop = panelHost.querySelector('[data-wtk-field="color-pop"]')
check('color square picks hue and saturation', colorPop.textContent.includes('#00b6b6'))
const valueSlider = colorPop.querySelector('input[data-wtk-channel="v"]')
;(doc.__listeners.mousedown || []).slice(-1)[0]({ target: valueSlider })
await settle(1)
check('clicking inside the picker keeps it open', panelHost.querySelector('[data-wtk-field="color-pop"]') !== null)
valueSlider.__listeners.onChange({ target: { value: '50' } })
await settle(2)
colorPop = panelHost.querySelector('[data-wtk-field="color-pop"]')
check('value slider updates the preview', colorPop.textContent.includes('#008080'))
colorPop.querySelector('button[data-wtk-apply="true"]').click()
await settle(3)
check('picker apply posts the hex color', fetchCalls.some((call) => call.url === '/workspace-toolkit/meta' && JSON.parse(call.options.body).patch.color === '#008080'))
check('picker closes after apply', panelHost.querySelector('[data-wtk-field="color-pop"]') === null)

panelHost.querySelector('[data-wtk-ws="ws-a"]').querySelector('button[title="开源项目"]').click()
await settle(2)
check('icon choice posts an icon patch', fetchCalls.some((call) => call.url === '/workspace-toolkit/meta' && call.options && JSON.parse(call.options.body).patch.icon === 'open-source'))
panelHost.querySelector('[data-wtk-ws="ws-a"]').querySelector('button[title="GitHub"]').click()
await settle(2)
check('clicking the active icon clears it', fetchCalls.some((call) => call.url === '/workspace-toolkit/meta' && call.options && JSON.parse(call.options.body).patch.icon === ''))

panelHost.querySelector('[data-wtk-pick="ws-b"]').click()
await settle(2)
detailBlock = panelHost.querySelector('[data-wtk-ws="ws-b"]')
check('picking another workspace swaps the detail', detailBlock !== null && detailBlock.textContent.includes('旁支') && panelHost.querySelectorAll('[data-wtk-ws]').length === 1)
check('unconfigured workspace follows the current model', detailBlock.querySelector('[data-wtk-field="model"]').getAttribute('value') === 'follow')

// ------------------------------------------------------------ 用量标签页

panelHost.querySelector('[data-wtk-tab="usage"]').click()
await settle(2)
const usageText = panelHost.textContent
check('usage tab renders summary', usageText.includes('全局汇总'))
check('usage tab renders compact total', usageText.includes('1.2k'))
check('usage tab renders model cell', usageText.includes('deepseek/deepseek-chat'))
check('usage tab renders table total row', usageText.includes('合计'))
check('usage tab renders six columns', panelHost.querySelectorAll('th').length === 6)

// ------------------------------------------------------------ 自定义供应商 UI

panelHost.querySelector('[data-wtk-tab="providers"]').click()
await settle(10)
const providersCard = panelHost.querySelector('[data-wtk-providers="true"]')
check('providers tab renders the provider section', providersCard !== null)
check('providers tab renders provider row', panelHost.querySelectorAll('[data-provider="co-claw"]').length === 1)
check('provider row shows display name + route', providersCard.textContent.includes('Co-Claw (公司 MaaS)') && providersCard.textContent.includes('co-claw'))
const keyDot = providersCard.querySelector('[data-on="true"]')
check('provider key dot reflects configured key', keyDot !== null && (keyDot.getAttribute('title') || '').indexOf('CO_CLAW_API_KEY') >= 0)
check('provider row shows models count and api chip', providersCard.textContent.includes('1 个模型') && providersCard.textContent.includes('OpenAI Chat Completions'))

let providerBlock = panelHost.querySelector('[data-provider="co-claw"]')
providerBlock.querySelector('[data-provider-edit="true"]').click()
await settle(4)
providerBlock = panelHost.querySelector('[data-provider="co-claw"]')
check('edit opens inline provider form', providerBlock.querySelector('[data-wtk-provider-form="true"]') !== null)
check('form renders header rows from snapshot', providerBlock.querySelectorAll('[data-provider-header-row="true"]').length === 2)
check('form renders model row from snapshot', providerBlock.querySelectorAll('[data-provider-model-row="true"]').length === 1)
const routeInput = providerBlock.querySelector('[data-provider-field="route"]')
check('route input is locked while editing', routeInput && routeInput.getAttribute('disabled') !== null)
const beforeProviders = fetchCalls.length
providerBlock.querySelector('[data-provider-add-header="true"]').click()
await settle(3)
providerBlock = panelHost.querySelector('[data-provider="co-claw"]')
check('adding header row grows form', providerBlock.querySelectorAll('[data-provider-header-row="true"]').length === 3)
providerBlock.querySelector('[data-provider-save="true"]').click()
await settle(8)
const saveCalls = fetchCalls.slice(beforeProviders).filter((call) => call.url === '/workspace-toolkit/providers' && call.options.method === 'POST')
const saveCall = saveCalls[0]
check('save posts /providers exactly once', saveCalls.length === 1)
check('save body has route and patch headers/models', !!saveCall && saveCall.body.route === 'co-claw' && saveCall.body.patch.headers['X-Emp-No'] === '0000000000' && saveCall.body.patch.headers['X-UAC-APP-ID'] === '1234567890' && saveCall.body.patch.models[0].id === 'co-claw' && saveCall.body.patch.models[0].contextWindow === 256000)
check('save feedback shown', panelHost.textContent.includes('已保存，模型目录稍后刷新'))

providerBlock = panelHost.querySelector('[data-provider="co-claw"]')
const beforeTest = fetchCalls.length
providerBlock.querySelector('[data-provider-test="true"]').click()
await settle(8)
const testCall = fetchCalls.slice(beforeTest).find((call) => call.url === '/workspace-toolkit/providers/test')
check('test posts /providers/test with first model', !!testCall && testCall.body.route === 'co-claw' && testCall.body.model === 'co-claw')
check('test renders detail line', panelHost.textContent.includes('812ms · model=DeepSeek-V4-Flash-0731'))

providerBlock = panelHost.querySelector('[data-provider="co-claw"]')
providerBlock.querySelector('[data-provider-delete="true"]').click()
await settle(3)
providerBlock = panelHost.querySelector('[data-provider="co-claw"]')
check('delete asks for inline confirmation', providerBlock.querySelector('[data-provider-confirm-delete="true"]') !== null && providerBlock.querySelector('[data-provider-delete="true"]') === null)
const beforeDelete = fetchCalls.length
providerBlock.querySelector('[data-provider-confirm-delete="true"]').click()
await settle(8)
const deleteCall = fetchCalls.slice(beforeDelete).find((call) => call.url === '/workspace-toolkit/providers' && call.options.method === 'POST')
check('delete posts patch.delete=true', !!deleteCall && deleteCall.body.route === 'co-claw' && deleteCall.body.patch.delete === true)
check('delete feedback + row removed', panelHost.textContent.includes('已删除，模型目录稍后刷新') && panelHost.querySelectorAll('[data-provider="co-claw"]').length === 0)

const beforeInvalid = fetchCalls.length
panelHost.querySelector('[data-provider-add="true"]').click()
await settle(3)
const newForm = panelHost.querySelector('[data-wtk-provider-form="true"]')
check('add provider opens empty form', newForm !== null && newForm.querySelectorAll('[data-provider-model-row="true"]').length === 1)
newForm.querySelector('[data-provider-save="true"]').click()
await settle(3)
const invalidPosts = fetchCalls.slice(beforeInvalid).filter((call) => call.url === '/workspace-toolkit/providers' && call.options.method === 'POST').length
check('invalid form blocks request and shows validation', invalidPosts === 0 && panelHost.textContent.indexOf('请填写合法的供应商 ID') >= 0)

SNAPSHOT.customProviders = { available: false, entryId: 'llm-pi-ai', providers: [] }
store.set({ phase: 'ready', error: '', snapshot: SNAPSHOT })
await settle(6)
check('unavailable provider UI renders disabled notice', panelHost.textContent.includes('当前宿主未提供 configEditor 服务') && panelHost.querySelector('[data-provider-add="true"]') === null)

// ------------------------------------------------------------ 空数据降级

const emptySnapshot = Object.assign({}, SNAPSHOT, { workspaces: [], usageAt: null })
store.set({ phase: 'ready', error: '', snapshot: emptySnapshot })
const emptyPanel = render(PanelPage, { t }, doc)
check('empty panel shows the empty workspace state', emptyPanel.textContent.includes('还没有工作区。'))
check('empty panel shows the pick hint', emptyPanel.textContent.includes('从左侧选择一个工作区进行配置。'))

let expandCalls = 0
let collapseCalls = 0
decoratorStub.expandAll = () => { expandCalls += 1 }
decoratorStub.collapseAll = () => { collapseCalls += 1 }
{
  const host = render(PanelPage, { t }, doc)
  const button = findButtonByText(host, '展开全部')
  if (button) button.click()
  check('panel expand button calls decorator', expandCalls === 1)
  const collapse = findButtonByText(host, '收起全部')
  if (collapse) collapse.click()
  check('panel collapse button calls decorator', collapseCalls === 1)
}

// ------------------------------------------------------------ 装饰层（假原生树）

const nativeDoc = new FakeDocument()
const nativeRows = {}
const clickCounts = {}
const listArea = nativeDoc.createElement('div')
listArea.setAttribute('class', 'NSkPbW_listArea')
const header = nativeDoc.createElement('div')
header.setAttribute('class', 'NSkPbW_sectionHeader')
const sectionLabel = nativeDoc.createElement('span')
sectionLabel.setAttribute('class', 'NSkPbW_sectionLabel')
sectionLabel.textContent = '工作区'
header.appendChild(sectionLabel)
const searchSlot = nativeDoc.createElement('div')
searchSlot.setAttribute('class', 'NSkPbW_searchSlot')
header.appendChild(searchSlot)
const headerActions = nativeDoc.createElement('span')
headerActions.setAttribute('class', 'NSkPbW_headerActions')
header.appendChild(headerActions)
listArea.appendChild(header)
const group = nativeDoc.createElement('div')
group.setAttribute('class', 'NSkPbW_groupSection')
const list = nativeDoc.createElement('div')
list.setAttribute('class', 'NSkPbW_list')
list.appendChild(group)
listArea.appendChild(list)

// 与 DSH 0.3 原生结构一致：每个工作区一个 groupSection，内含工作区行、嵌套子工作区容器、
// 会话行与「展开更多」按钮。
function makeRow(id, expanded, parent) {
  const row = nativeDoc.createElement('div')
  row.setAttribute('role', 'treeitem')
  row.setAttribute('data-row-key', 'workspace:' + id)
  row.setAttribute('class', 'wh7htW_projectRow')
  row.setAttribute('aria-expanded', expanded ? 'true' : 'false')
  row.__onclick = () => {
    clickCounts[id] = (clickCounts[id] || 0) + 1
    row.setAttribute('aria-expanded', row.getAttribute('aria-expanded') === 'true' ? 'false' : 'true')
  }
  const folder = nativeDoc.createElement('span')
  folder.setAttribute('class', 'wh7htW_slot wh7htW_folder')
  folder.appendChild(nativeDoc.createElementNS('http://www.w3.org/2000/svg', 'svg'))
  row.appendChild(folder)
  const projectText = nativeDoc.createElement('span')
  projectText.setAttribute('class', 'wh7htW_projectText')
  const title = nativeDoc.createElement('span')
  title.setAttribute('class', 'wh7htW_title')
  title.textContent = 'Workspace ' + id
  projectText.appendChild(title)
  const actions = nativeDoc.createElement('span')
  actions.setAttribute('class', 'wh7htW_rowActions')
  row.appendChild(projectText)
  row.appendChild(actions)
  parent.appendChild(row)
  nativeRows[id] = row
  return row
}

const sessionRows = {}
const overflowButtons = {}

function makeSessionRow(workspaceId, sessionId, parent) {
  const row = nativeDoc.createElement('div')
  row.setAttribute('role', 'treeitem')
  row.setAttribute('data-row-key', 'session:' + sessionId)
  row.setAttribute('class', 'wh7htW_sessionRow')
  row.appendChild(nativeDoc.createElement('span'))
  parent.appendChild(row)
  sessionRows[sessionId] = row
  return row
}

function makeOverflowButton(workspaceId, parent) {
  const button = nativeDoc.createElement('button')
  button.setAttribute('type', 'button')
  button.setAttribute('data-row-key', 'overflow:' + workspaceId)
  button.setAttribute('class', 'wh7htW_sessionOverflowButton')
  button.textContent = '显示更多会话'
  parent.appendChild(button)
  overflowButtons[workspaceId] = button
  return button
}

// 每个工作区一个 groupSection，与原生列表一致。
const groups = { 'ws-a': group }
groups['ws-b'] = nativeDoc.createElement('div')
groups['ws-b'].setAttribute('class', 'NSkPbW_groupSection')
list.appendChild(groups['ws-b'])
makeRow('ws-a', true, groups['ws-a'])
makeRow('ws-b', false, groups['ws-b'])
makeSessionRow('ws-a', 's-a1', groups['ws-a'])
makeSessionRow('ws-a', 's-a2', groups['ws-a'])
makeOverflowButton('ws-a', groups['ws-a'])
makeSessionRow('ws-b', 's-b1', groups['ws-b'])
makeOverflowButton('ws-b', groups['ws-b'])
nativeDoc.body.appendChild(listArea)

const reportCalls = []
const decoStore = internals.createStore()
decoStore.set({ phase: 'ready', error: '', snapshot: SNAPSHOT })
let refreshCount = 0
const decoBackend = { refresh: async () => { refreshCount += 1; return SNAPSHOT } }
const decorator = internals.createDecorator(applyCtx, decoStore, decoBackend, t, (label, error) => reportCalls.push(label), nativeDoc)

function spansFor(id) {
  return nativeRows[id].querySelectorAll('[data-wtk]')
}

decorator.decorateNow()
const folderSlot = nativeRows['ws-a'].querySelector('[class*="_folder"]')
check('decorator mounts the icon inside the native folder slot', folderSlot.querySelectorAll('span[data-wtk="icon"]').length === 1)
check('decorator icon span has svg and label', folderSlot.querySelector('span[data-wtk="icon"]').querySelectorAll('svg').length === 1 && folderSlot.querySelector('span[data-wtk="icon"]').getAttribute('title') === 'GitHub')
check('decorator appends pin span for pinned workspace', nativeRows['ws-a'].querySelectorAll('span[data-wtk="pin"]').length === 1)
check('decorator pin span has svg and title', nativeRows['ws-a'].querySelector('span[data-wtk="pin"]').querySelectorAll('svg').length === 1 && nativeRows['ws-a'].querySelector('span[data-wtk="pin"]').getAttribute('title') === '已置顶')
check('decorator appends note span', nativeRows['ws-a'].querySelectorAll('span[data-wtk="note"]').length === 1)
check('decorator note text', nativeRows['ws-a'].querySelector('span[data-wtk="note"]').textContent === '（核心）')
check('decorator never appends tokens span', nativeRows['ws-a'].querySelectorAll('span[data-wtk="tokens"]').length === 0)
check('decorator model span uses model display name', nativeRows['ws-a'].querySelector('span[data-wtk="model"]').textContent === 'DeepSeek Ch…')
const decoKinds = nativeRows['ws-a'].querySelectorAll('[data-wtk]').map((node) => node.getAttribute('data-wtk')).join(',')
check('decorator order icon→pin→note→model', decoKinds === 'icon,pin,note,model', decoKinds)
check('decorator has no token chip style', !internals.STYLE_TEXT.includes('span[data-wtk="tokens"]{'))
check('decorator pin style present', internals.STYLE_TEXT.includes('span[data-wtk="pin"]{'))
check('decorator adds toggle-all button', header.querySelectorAll('button[data-wtk="toggle-all"]').length === 1)
const entryButton = header.querySelector('button[data-wtk="panel-entry"]')
check('decorator adds the panel entry button', entryButton !== null && entryButton.querySelectorAll('svg').length === 1)
check('panel entry has locale label', entryButton.getAttribute('aria-label') === '工作区工具箱' && entryButton.getAttribute('title') === '工作区工具箱')
check('panel entry sits left of the search slot', header.children.indexOf(entryButton) === header.children.indexOf(searchSlot) - 1)
entryButton.click()
check('panel entry opens the main panel', panelOpens.length === 1 && panelOpens[0] === 'workspace-toolkit')
check('decorator leaves empty row untouched', spansFor('ws-b').length === 0)
const styleTag = nativeDoc.querySelectorAll('style[data-wtk="styles"]')
check('decorator owns one style tag', styleTag.length === 1)
check('decorator color rule for ws-a', ((styleTag[0] && styleTag[0].textContent) || '').includes('[data-row-key="workspace:ws-a"] [class*="_title"]{color:#2fb67c;}'))
check('decorator hides the native folder svg', ((styleTag[0] && styleTag[0].textContent) || '').includes('[data-row-key="workspace:ws-a"] [class*="_folder"]>svg{display:none;}'))
check('unconfigured workspace keeps its native folder svg', !((styleTag[0] && styleTag[0].textContent) || '').includes('workspace:ws-b"] [class*="_folder"]'))
check('decorator no duplicate color rule', ((styleTag[0] && styleTag[0].textContent) || '').split('[data-row-key="workspace:ws-a"] [class*="_title"]{color:#2fb67c;}').length === 2)

decorator.decorateNow()
check('decorate twice keeps 4 spans', spansFor('ws-a').length === 4)
check('decorate twice keeps one toggle button', header.querySelectorAll('button[data-wtk="toggle-all"]').length === 1)
check('decorate twice keeps one panel entry', header.querySelectorAll('button[data-wtk="panel-entry"]').length === 1)

// 原生列表里出现快照还没有的工作区（刚新建）：装饰层补一次快照刷新，且同一行不重复刷新。
const unpublishedGroup = nativeDoc.createElement('div')
unpublishedGroup.setAttribute('class', 'NSkPbW_groupSection')
list.appendChild(unpublishedGroup)
const unpublishedRow = makeRow('ws-c', false, unpublishedGroup)
const refreshesBeforeUnknown = refreshCount
decorator.decorateNow()
await new Promise((resolve) => setTimeout(resolve, 260))
check('decorator refreshes the snapshot for a row missing from it', refreshCount === refreshesBeforeUnknown + 1, String(refreshCount - refreshesBeforeUnknown))
const refreshesAfterUnknown = refreshCount
decorator.decorateNow()
await new Promise((resolve) => setTimeout(resolve, 260))
check('decorator does not refresh twice for the same unknown row', refreshCount === refreshesAfterUnknown)
check('unknown row stays undecorated until the snapshot has it', spansFor('ws-c').length === 0)
unpublishedGroup.removeChild(unpublishedRow)
list.removeChild(unpublishedGroup)
delete nativeRows['ws-c']
decorator.decorateNow()

decoStore.set({
  phase: 'ready',
  error: '',
  snapshot: Object.assign({}, SNAPSHOT, {
    workspaces: [Object.assign({}, SNAPSHOT.workspaces[0], { note: '新核心', icon: 'gitlab' }), Object.assign({}, SNAPSHOT.workspaces[1], { usage: { inputTokens: 0, outputTokens: 0, totalTokens: 2000, cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0, sessions: 1 } })],
  }),
})
decorator.decorateNow()
check('decorator updates note text in place', nativeRows['ws-a'].querySelector('span[data-wtk="note"]').textContent === '（新核心）')
const swappedIcon = nativeRows['ws-a'].querySelector('span[data-wtk="icon"]')
check('decorator swaps the icon in place', nativeRows['ws-a'].querySelectorAll('span[data-wtk="icon"]').length === 1 && swappedIcon.getAttribute('data-wtk-icon') === 'gitlab' && swappedIcon.getAttribute('title') === 'GitLab')
check('decorator keeps no tokens span after usage update', nativeRows['ws-b'].querySelectorAll('span[data-wtk="tokens"]').length === 0)
check('decorator still 4 spans after update', spansFor('ws-a').length === 4)
check('decorator still one color rule', nativeDoc.querySelector('style[data-wtk="styles"]').textContent.split('[data-row-key="workspace:ws-a"] [class*="_title"]{color:#2fb67c;}').length === 2)

decoStore.set({
  phase: 'ready',
  error: '',
  snapshot: Object.assign({}, SNAPSHOT, {
    workspaces: [Object.assign({}, SNAPSHOT.workspaces[0], { note: '', color: '', icon: '', model: null, pinned: false, usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0, sessions: 0 } }), SNAPSHOT.workspaces[1]],
  }),
})
decorator.decorateNow()
check('decorator removes cleared spans', spansFor('ws-a').length === 0)
check('decorator clears color rules', nativeDoc.querySelector('style[data-wtk="styles"]').textContent === '')

// 恢复数据后测试 toggle-all：ws-a 已展开、ws-b 收起 → 展示「收起全部」，点击只收起 ws-a
decoStore.set({ phase: 'ready', error: '', snapshot: SNAPSHOT })
decorator.decorateNow()
const toggleButton = header.querySelector('button[data-wtk="toggle-all"]')
check('toggle-all shows collapse while any row expanded', toggleButton.getAttribute('aria-label') === '收起全部工作区')
// 图标必须是两个同向 chevron（同向才不会在 16px 下看成叉号 ✕），展开态向上
const collapsePaths = toggleButton.querySelectorAll('path').map((node) => node.getAttribute('d'))
check('toggle-all collapse icon has two chevrons', collapsePaths.length === 2)
check('toggle-all collapse chevrons point the same way', collapsePaths.every((d) => d.includes('l3.4 3.4')))
toggleButton.click()
check('toggle-all clicks only expanded row', clickCounts['ws-a'] === 1 && !clickCounts['ws-b'])
check('toggle-all collapsed ws-a', nativeRows['ws-a'].getAttribute('aria-expanded') === 'false')
decorator.decorateNow()
const toggleButton2 = header.querySelector('button[data-wtk="toggle-all"]')
check('toggle-all shows expand once every row collapsed', toggleButton2.getAttribute('aria-label') === '展开全部工作区')
const expandPaths = toggleButton2.querySelectorAll('path').map((node) => node.getAttribute('d'))
check('toggle-all expand chevrons point the same way', expandPaths.length === 2 && expandPaths.every((d) => d.includes('l3.4-3.4')))
toggleButton2.click()
check('toggle-all expands both rows', nativeRows['ws-a'].getAttribute('aria-expanded') === 'true' && nativeRows['ws-b'].getAttribute('aria-expanded') === 'true')

// 自动折叠：超过阈值没有新会话的未置顶工作区从左侧列表隐藏；置顶与执行中的除外。
const staleAt = new Date(Date.now() - 30 * 86400000).toISOString()
const staleSnapshot = Object.assign({}, SNAPSHOT, {
  settings: Object.assign({}, SNAPSHOT.settings, { autoCollapseDays: 7 }),
  workspaces: [
    Object.assign({}, SNAPSHOT.workspaces[0], { lastSessionAt: staleAt, running: false, runningSessionIds: [], sessionIds: [] }),
    Object.assign({}, SNAPSHOT.workspaces[1], { lastSessionAt: staleAt, pinned: false, running: false, runningSessionIds: [], sessionIds: [] }),
  ],
})
const staleStyleText = () => {
  const tag = nativeDoc.querySelector('style[data-wtk="styles"]')
  return tag ? tag.textContent : ''
}
decoStore.set({ phase: 'ready', error: '', snapshot: staleSnapshot })
decorator.decorateNow()
check('auto-collapse hides a stale unpinned workspace row', staleStyleText().includes('[data-row-key="workspace:ws-b"]{display:none;}'))
check('auto-collapse hides the stale workspace session rows', staleStyleText().includes('[class*="_groupSection"]:has(>[data-row-key="workspace:ws-b"]) > [data-row-key^="session:"]:not(:has([data-row-key="workspace:ws-b"])){display:none;}'))
check('auto-collapse hides the stale workspace rows in the DOM', sessionRows['s-b1'].style.display === 'none' && overflowButtons['ws-b'].style.display === 'none' && nativeRows['ws-b'].style.display === 'none')
check('auto-collapse keeps the active workspace rows visible', nativeRows['ws-a'].style.display !== 'none' && sessionRows['s-a1'].style.display !== 'none' && sessionRows['s-a2'].style.display !== 'none' && overflowButtons['ws-a'].style.display !== 'none')
check('hidden rows are marked for the observer', sessionRows['s-b1'].getAttribute('data-wtk-hidden') === '1' && sessionRows['s-a1'].getAttribute('data-wtk-hidden') === null)
check('auto-collapse skips a pinned stale workspace', !staleStyleText().includes('[data-row-key="workspace:ws-a"]{display:none;}'))
const oldToggle = nativeDoc.querySelector('button[data-wtk="old-toggle"]')
check('old-toggle reports hidden inactive workspaces', oldToggle !== null && oldToggle.textContent === '显示不活跃工作区（1）')
check('old-toggle sits at the end of the workspace list', oldToggle.parentNode === list && list.children[list.children.length - 1] === oldToggle)
check('old-toggle is not rendered in the section header', header.querySelector('button[data-wtk="old-toggle"]') === null)
oldToggle.click()
decorator.decorateNow()
check('old-toggle reveals hidden workspaces', !staleStyleText().includes('[data-row-key="workspace:ws-b"]{display:none;}'))
check('old-toggle restores the stale workspace rows in the DOM', sessionRows['s-b1'].style.display !== 'none' && overflowButtons['ws-b'].style.display !== 'none' && nativeRows['ws-b'].style.display !== 'none' && sessionRows['s-b1'].getAttribute('data-wtk-hidden') === null)
check('old-toggle switches to the hide label', nativeDoc.querySelector('button[data-wtk="old-toggle"]').textContent === '隐藏不活跃工作区')
nativeDoc.querySelector('button[data-wtk="old-toggle"]').click()
decorator.decorateNow()
check('old-toggle hides the stale workspaces again', staleStyleText().includes('[data-row-key="workspace:ws-b"]{display:none;}') && sessionRows['s-b1'].style.display === 'none')
decoStore.set({ phase: 'ready', error: '', snapshot: Object.assign({}, staleSnapshot, {
  workspaces: [
    Object.assign({}, staleSnapshot.workspaces[0], { pinned: false, running: true, runningSessionIds: ['s1'], sessionIds: ['s1'] }),
    staleSnapshot.workspaces[1],
  ],
}) })
decorator.decorateNow()
check('auto-collapse leaves a running workspace visible', !staleStyleText().includes('[data-row-key="workspace:ws-a"]{display:none;}'))
check('auto-collapse still hides the idle stale workspace', staleStyleText().includes('[data-row-key="workspace:ws-b"]{display:none;}'))

// 树形视图：ws-b 的 groupSection 里嵌套着 ws-c 的 groupSection，隐藏 ws-b 不能连带隐藏子工作区。
const childGroup = nativeDoc.createElement('div')
childGroup.setAttribute('class', 'NSkPbW_groupSection')
const childRow = makeRow('ws-c', false, childGroup)
const childSession = makeSessionRow('ws-c', 's-c1', childGroup)
groups['ws-b'].insertBefore(childGroup, sessionRows['s-b1'])
decoStore.set({ phase: 'ready', error: '', snapshot: Object.assign({}, staleSnapshot, {
  workspaces: [staleSnapshot.workspaces[0], staleSnapshot.workspaces[1],
    Object.assign({}, SNAPSHOT.workspaces[0], { workspaceId: 'ws-c', pinned: false, lastSessionAt: new Date().toISOString(), running: false, runningSessionIds: [], sessionIds: [] })],
}) })
decorator.decorateNow()
check('auto-collapse keeps a nested child workspace visible', childRow.style.display !== 'none' && childSession.style.display !== 'none' && childRow.getAttribute('data-wtk-hidden') === null)
check('auto-collapse still hides the stale parent inside the tree', nativeRows['ws-b'].style.display === 'none' && sessionRows['s-b1'].style.display === 'none')
groups['ws-b'].removeChild(childGroup)
delete nativeRows['ws-c']
delete sessionRows['s-c1']

const liveSnapshot = Object.assign({}, SNAPSHOT, {
  workspaces: [
    Object.assign({}, SNAPSHOT.workspaces[0], { sessionIds: ['s1'], running: false, runningSessionIds: [] }),
    Object.assign({}, SNAPSHOT.workspaces[1], { sessionIds: [], running: false, runningSessionIds: [] }),
  ],
})
decoStore.set({ phase: 'ready', error: '', snapshot: liveSnapshot })
sessionStatuses.set('s1', { running: true })
decorator.decorateNow()
const neonStyle = nativeDoc.querySelector('style[data-wtk="styles"]').textContent
check('decorator adds neon sweep for a running session', neonStyle.includes('[data-row-key="workspace:ws-a"] [class*="_title"]::after') && neonStyle.includes('animation:wtk-neon-sweep'))
check('neon keyframes live in the plugin stylesheet', internals.STYLE_TEXT.includes('@keyframes wtk-neon-sweep'))
check('neon rule only targets the running workspace', neonStyle.split('animation:wtk-neon-sweep').length === 2)
sessionStatuses.delete('s1')
decorator.decorateNow()
check('decorator removes neon sweep when the task ends', !nativeDoc.querySelector('style[data-wtk="styles"]').textContent.includes('wtk-neon-sweep'))
decoStore.set({ phase: 'ready', error: '', snapshot: Object.assign({}, liveSnapshot, {
  workspaces: [Object.assign({}, liveSnapshot.workspaces[0], { running: true, runningSessionIds: ['s1'] }), liveSnapshot.workspaces[1]],
}) })
sessionStatuses.set('s1', { running: false })
decorator.decorateNow()
check('live idle status clears a stale snapshot running flag', !nativeDoc.querySelector('style[data-wtk="styles"]').textContent.includes('wtk-neon-sweep'))
// 新会话刚开始执行：主机快照已把它标成 running，但客户端会话列表还没收到该会话的实时状态。
decoStore.set({ phase: 'ready', error: '', snapshot: Object.assign({}, liveSnapshot, {
  workspaces: [Object.assign({}, liveSnapshot.workspaces[0], { sessionIds: ['s1', 's2'], running: true, runningSessionIds: ['s2'] }), liveSnapshot.workspaces[1]],
}) })
decorator.decorateNow()
check('snapshot per-session running covers a session the live map has not seen yet', nativeDoc.querySelector('style[data-wtk="styles"]').textContent.includes('animation:wtk-neon-sweep'))
sessionStatuses.set('s2', { running: false })
decorator.decorateNow()
check('live idle status of the new session clears the snapshot fallback', !nativeDoc.querySelector('style[data-wtk="styles"]').textContent.includes('wtk-neon-sweep'))

decorator.attach()
const refreshesBeforeStart = refreshCount
sessionStatuses.set('s1', { running: true })
sessionStatusListeners.forEach((listener) => listener())
await settle(4)
check('session status subscription repaints the neon sweep', nativeDoc.querySelector('style[data-wtk="styles"]').textContent.includes('animation:wtk-neon-sweep'))
await new Promise((resolve) => setTimeout(resolve, 260))
check('session start refreshes the snapshot so a new session maps to its workspace', refreshCount === refreshesBeforeStart + 1)
sessionStatuses.set('s1', { running: false })
sessionStatusListeners.forEach((listener) => listener())
await settle(4)
check('session status subscription clears the neon sweep at task end', !nativeDoc.querySelector('style[data-wtk="styles"]').textContent.includes('wtk-neon-sweep'))
await new Promise((resolve) => setTimeout(resolve, 260))
check('session end refreshes the stale snapshot running flag', refreshCount === refreshesBeforeStart + 2)


decorator.dispose()
check('decorator dispose removes own nodes', nativeDoc.querySelectorAll('[data-wtk]').length === 0)
check('decorator dispose clears style tag', nativeDoc.querySelectorAll('style[data-wtk="styles"]').length === 0)

// ------------------------------------------------------------ 缺少 sessionStatus 注入时装饰仍要完成

const throwingCtx = Object.assign({}, applyCtx, {
  uiSession: Object.defineProperty({}, 'sessionStatus', {
    get() { throw new Error('cannot get property "uiSession.sessionStatus" without inject') },
  }),
})
const fallbackDecorator = internals.createDecorator(throwingCtx, decoStore, decoBackend, t, (label) => reportCalls.push(label), nativeDoc)
let attachThrew = false
try {
  fallbackDecorator.attach()
} catch (error) {
  attachThrew = true
}
check('attach survives a uiSession.sessionStatus access that throws', attachThrew === false)
fallbackDecorator.decorateNow()
const fallbackEntry = header.querySelector('button[data-wtk="panel-entry"]')
check('decorator still mounts the panel entry without session status', Boolean(fallbackEntry))
check('decorator still decorates rows without session status', nativeRows['ws-a'].querySelectorAll('span[data-wtk="pin"]').length === 1)
fallbackDecorator.dispose()

// ------------------------------------------------------------ 清理

cleanups.forEach((cleanup) => { if (typeof cleanup === 'function') cleanup() })
effectCleanups.forEach((cleanup) => { if (typeof cleanup === 'function') cleanup() })
delete globalThis.document
delete globalThis.MutationObserver
delete globalThis.requestAnimationFrame
delete globalThis.cancelAnimationFrame
delete globalThis.fetch

// ------------------------------------------------------------ 输出

console.log('')
console.log(checks.filter((item) => !item.ok).length === 0 ? 'RESULT: ALL CLIENT CHECKS PASSED' : 'RESULT: CLIENT CHECKS FAILED')
console.log(`${checks.length} checks, failed ${failed}`)
process.exitCode = failed === 0 ? 0 : 1
