/**
 * AI 服务商（provider）配置。
 *
 * 为什么单独存一个 JSON，而不是全塞进 .env.local：
 *   .env.local 是人工维护、带大段注释的文件，程序去改写它很容易把注释和顺序搅乱；
 *   而 key 又不能落到前端（前端是静态 SPA，写进代码就等于公开）。
 *   折中方案：页面只跟 6166 说话，后端把 key 落进 backend/.ai-providers.json（已在 .gitignore）。
 *
 * 约定：
 *   - 所有 provider 都按 OpenAI 兼容协议接：POST {baseUrl}/chat/completions、GET {baseUrl}/models。
 *     OpenRouter、DeepSeek、智谱、硅基流动、Ollama 都满足，所以不需要为每家写适配器。
 *   - 内置的 openrouter 允许 apiKey 留空，留空时回退读 .env.local 的 OPENROUTER_API_KEY，
 *     这样老配置一行不用迁移也能继续跑。
 *   - key 只以 hasKey / keyTail 的形式回给前端，原文永不出后端。
 */

const fs = require('node:fs')
const path = require('node:path')

const FILE = path.join(__dirname, '..', '.ai-providers.json')
const BUILTIN_ID = 'openrouter'

// 默认模型链，只在 .env.local 没写的时候兜底
const DEFAULT_MODEL = 'nvidia/nemotron-3.5-super-vl:free'
const DEFAULT_FALLBACKS = [
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'google/gemma-4-26b-a4b-it:free',
  'nvidia/nemotron-3.5-lightning:free',
  'google/gemma-4-31b-it:free',
]

// ---------------------------------------------------------------- 环境变量

const ENV_FILE = path.join(__dirname, '..', '.env.local')

function parseEnvFile(file) {
  const conf = {}
  let raw = ''
  try {
    raw = fs.readFileSync(file, 'utf8')
  } catch (e) {
    return conf
  }
  raw.split(/\r?\n/).forEach((line) => {
    const text = line.trim()
    if (!text || text.startsWith('#')) return
    const idx = text.indexOf('=')
    if (idx === -1) return
    const key = text.slice(0, idx).trim()
    let value = text.slice(idx + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    conf[key] = value
  })
  return conf
}

/** 环境变量优先于 .env.local，方便临时覆盖 */
function envConfig() {
  const file = parseEnvFile(ENV_FILE)
  const pick = (name, fallback) => process.env[name] || file[name] || fallback
  return {
    apiKey: pick('OPENROUTER_API_KEY', ''),
    model: pick('AI_MODEL', DEFAULT_MODEL),
    fallbacks: String(pick('AI_FALLBACK_MODELS', DEFAULT_FALLBACKS.join(',')))
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean),
  }
}

// ---------------------------------------------------------------- 读写

/**
 * 统一 Base URL 形态：去掉尾斜杠。
 * 用户经常把完整的 /chat/completions 也贴进来，这里顺手剥掉，
 * 免得拼成 /chat/completions/chat/completions。
 */
function normalizeBaseUrl(url) {
  return String(url || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/+$/, '')
}

function baseConfig() {
  return {
    activeId: BUILTIN_ID,
    providers: [
      {
        id: BUILTIN_ID,
        name: 'OpenRouter',
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: '',
        model: '',
        fallbacks: [],
        builtin: true,
        note: '内置。key 留空时读 backend/.env.local 的 OPENROUTER_API_KEY',
      },
    ],
  }
}

function normalizeProvider(raw) {
  return {
    id: String(raw.id),
    name: String(raw.name || raw.id),
    baseUrl: normalizeBaseUrl(raw.baseUrl),
    apiKey: String(raw.apiKey || ''),
    model: String(raw.model || '').trim(),
    fallbacks: Array.isArray(raw.fallbacks)
      ? raw.fallbacks.map((m) => String(m).trim()).filter(Boolean)
      : [],
    builtin: raw.id === BUILTIN_ID,
    note: String(raw.note || ''),
  }
}

/** 读配置。文件缺失/损坏都退化成只剩内置那条，不让页面直接炸 */
function load() {
  let raw = null
  try {
    raw = JSON.parse(fs.readFileSync(FILE, 'utf8'))
  } catch (e) {
    raw = null
  }

  if (!raw || !Array.isArray(raw.providers) || !raw.providers.length) return baseConfig()

  const providers = raw.providers
    .filter((p) => p && p.id && p.baseUrl)
    .map(normalizeProvider)

  // 内置换算条目兜底：老文件里没有、或者被手动删了，都自动补回来
  if (!providers.some((p) => p.id === BUILTIN_ID)) {
    providers.unshift(baseConfig().providers[0])
  }

  const activeId = providers.some((p) => p.id === raw.activeId)
    ? raw.activeId
    : providers[0].id

  return { activeId, providers }
}

function saveConfig(cfg) {
  fs.writeFileSync(FILE, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8')
  return cfg
}

// ---------------------------------------------------------------- 解析

/**
 * 把一条 provider 配置展开成「真正生效的」值。
 * 内置那条的 key / 模型可以留空，留空就走 .env.local。
 */
function expand(provider) {
  const env = envConfig()
  const isBuiltin = provider.id === BUILTIN_ID
  const apiKey = provider.apiKey || (isBuiltin ? env.apiKey : '')
  const model = provider.model || (isBuiltin ? env.model : '')
  const fallbacks = provider.fallbacks.length
    ? provider.fallbacks
    : (isBuiltin ? env.fallbacks : [])

  // 主模型 + 备用链去重，保持顺序
  const models = [model, ...fallbacks]
    .filter((m, i, arr) => m && arr.indexOf(m) === i)

  return {
    id: provider.id,
    name: provider.name,
    baseUrl: normalizeBaseUrl(provider.baseUrl),
    apiKey,
    primary: model || models[0] || '',
    models,
    builtin: isBuiltin,
    note: provider.note || '',
    keyFromEnv: !provider.apiKey && !!apiKey,
    openrouter: /(^|\/\/|\.)openrouter\.ai/i.test(provider.baseUrl),
  }
}

/** 给前端看的脱敏视图 */
function maskOf(provider) {
  const item = expand(provider)
  return {
    id: item.id,
    name: item.name,
    baseUrl: item.baseUrl,
    hasKey: !!item.apiKey,
    keyTail: item.apiKey ? item.apiKey.slice(-4) : '',
    keyFromEnv: item.keyFromEnv,
    model: item.primary,
    fallbacks: item.models.filter((m) => m !== item.primary),
    builtin: item.builtin,
    note: item.note,
  }
}

/** 当前生效的 provider（可传 id 取指定那条） */
function resolve(id) {
  const cfg = load()
  const target = cfg.providers.find((p) => p.id === (id || cfg.activeId)) || cfg.providers[0]
  return expand(target)
}

/** 管理页列表 */
function list() {
  const cfg = load()
  return {
    activeId: cfg.activeId,
    providers: cfg.providers.map(maskOf),
    env: {
      hasKey: !!envConfig().apiKey,
      file: 'backend/.env.local',
    },
  }
}

// ---------------------------------------------------------------- 改配置

function fail(msg) {
  const err = new Error(msg)
  err.status = 400
  return err
}

function makeId(name) {
  const slug = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 18)
  return `${slug || 'provider'}-${Date.now().toString(36).slice(-4)}`
}

/**
 * 新增或更新一条 provider。
 * apiKey 传空串且是编辑已有条目时，表示「不修改」，避免前端回显掩码再写回去。
 */
function upsert(input = {}) {
  const cfg = load()
  const name = String(input.name || '').trim()
  const baseUrl = normalizeBaseUrl(input.baseUrl)
  if (!name) throw fail('服务商名称不能为空')
  if (!/^https?:\/\//i.test(baseUrl)) throw fail('Base URL 必须以 http:// 或 https:// 开头')

  const model = String(input.model || '').trim()
  if (input.id === BUILTIN_ID && !model) {
    // 内置条目允许留空（回退 .env.local），新加的必须给个模型名
  } else if (!model) {
    throw fail('主模型名不能为空')
  }

  const fallbacks = (Array.isArray(input.fallbacks) ? input.fallbacks : [])
    .map((m) => String(m).trim())
    .filter((m) => m && m !== model)

  const index = cfg.providers.findIndex((p) => p.id === input.id)
  const key = String(input.apiKey || '').trim()

  if (index !== -1) {
    const old = cfg.providers[index]
    cfg.providers[index] = normalizeProvider({
      ...old,
      name,
      baseUrl,
      model,
      fallbacks,
      // 留空 = 保留原 key；内置条目允许清空，清空后自动回退 .env.local
      apiKey: key || old.apiKey,
      note: String(input.note || old.note || ''),
    })
  } else {
    cfg.providers.push(normalizeProvider({
      id: makeId(name),
      name,
      baseUrl,
      apiKey: key,
      model,
      fallbacks,
      note: String(input.note || ''),
    }))
  }

  saveConfig(cfg)
  return list()
}

function remove(id) {
  if (!id) throw fail('缺少 id')
  if (id === BUILTIN_ID) throw fail('内置的 OpenRouter 条目不能删除')
  const cfg = load()
  const next = cfg.providers.filter((p) => p.id !== id)
  if (next.length === cfg.providers.length) throw fail('服务商不存在')
  // 删掉的正好是当前用的那条 → 切回内置，别让 AI 分析直接没 key
  saveConfig({
    activeId: cfg.activeId === id ? next[0].id : cfg.activeId,
    providers: next,
  })
  return list()
}

function activate(id) {
  const cfg = load()
  const target = cfg.providers.find((p) => p.id === id)
  if (!target) throw fail('服务商不存在')
  const item = expand(target)
  if (!item.apiKey) throw fail(`「${target.name}」还没有填 API Key，补上再设为当前`)
  if (!item.models.length) throw fail(`「${target.name}」还没有填模型名`)
  saveConfig({ ...cfg, activeId: id })
  return list()
}

module.exports = {
  FILE,
  BUILTIN_ID,
  envConfig,
  normalizeBaseUrl,
  list,
  resolve,
  upsert,
  remove,
  activate,
}
