/**
 * AI 数据分析（OpenAI 兼容透传）。
 *
 * 服务商 / key / 模型链由 lib/aiProviders.js 管理（「系统 → AI 管理」页维护），
 * 这里只负责按当前生效的那条发请求。
 *
 * 为什么 key 只能放后端：
 *   前端是纯静态 SPA，打包出来的 dist 里任何字符串用户都能在 devtools 看到。
 *   key 一旦进前端代码就等于公开，所以只在这里读，浏览器只跟 6166 说话。
 *
 * 为什么不让模型直接吐数字：
 *   把 19MB 的原始数据塞进 prompt 不现实，让模型自己「算」出来的数字又是编的。
 *   这里让模型只输出**查询计划**（按哪个字段分组、算什么、怎么过滤），
 *   真正的聚合由后端在原始数据上跑，图表里的每个数字都来自真实数据。
 *
 * 模型降级：
 *   Flint（recursive/flint-v1.0:free）上游经常 503 no upstreams available，
 *   所以配一条模型链，遇到 5xx/429/超时就换下一个；401/403 是 key 的问题，
 *   换模型也没用，直接抛出去。
 */

const datasets = require('./datasets')
const aiProviders = require('./aiProviders')

const TIMEOUT_MS = 90 * 1000

// 探针：概览页「AI 运行状态」逐个试一遍模型。
// 免费额度按**请求次数**算（50 次/天），token 多给几个不额外扣，所以宁可放宽：
// lightning 这类纯 reasoning 模型答两个字也要先想约 190 个 token，
// 给 128 会让它 100% 被判失败（实测 max_tokens=4096 时 3.1s 正常返回「可用」）。
const PROBE_TIMEOUT_MS = 20 * 1000
const PROBE_MAX_TOKENS = 512
const PROBE_PROMPT = '只回复两个字：可用'

// 免费额度余量。这是账户信息接口，不算模型请求，不消耗每日次数。
const KEY_URL = 'https://openrouter.ai/api/v1/auth/key'

/** 图表配色：和后台主题一致（深绿 / 强调绿 / 金色 + 几个区分色） */
const PALETTE = ['#1f8a63', '#c9a03d', '#4c7fb8', '#8a63b3', '#c94f35', '#5fa88c', '#b8862b', '#7f9fb8']

// ---------------------------------------------------------------- 配置

/**
 * 当前生效的服务商。
 *
 * key / 模型链不在本文件里硬编码：用户在「系统 → AI 管理」页加的每一条
 * 都落在 backend/.ai-providers.json，内置 OpenRouter 的 key 留空时回退 .env.local。
 */
function activeProvider() {
  return aiProviders.resolve()
}

/** 给前端「设置」用：只说配没配，不回显 key 本身 */
async function status() {
  const provider = activeProvider()
  // 顺带把可选清单给前端：AI 分析页的「手动切换」下拉要拿它渲染。
  // 这里同样只回名称/主模型/hasKey，key 原文永不出后端。
  const { activeId, providers: all } = aiProviders.list()
  return {
    configured: !!provider.apiKey && provider.models.length > 0,
    models: provider.models,
    primary: provider.primary,
    provider: {
      id: provider.id,
      name: provider.name,
      baseUrl: provider.baseUrl,
      hasKey: !!provider.apiKey,
    },
    activeId,
    providers: all.map((p) => ({
      id: p.id,
      name: p.name,
      model: p.model,
      hasKey: !!p.hasKey,
      builtin: !!p.builtin,
      active: p.id === activeId,
    })),
    configFile: 'backend/.ai-providers.json',
    // 只有 OpenRouter 有免费额度这个说法，别的服务商不查
    quota: provider.openrouter && provider.apiKey ? await freeQuota(provider.apiKey) : null,
  }
}

// ---------------------------------------------------------------- 模型调用

function timeoutSignal(ms) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  return { signal: controller.signal, done: () => clearTimeout(timer) }
}

/**
 * 发一次 chat/completions。
 * baseUrl 由调用方给（不同服务商地址不同），统一按 OpenAI 兼容协议拼。
 */
async function callModel({ baseUrl, apiKey, model, messages, temperature, maxTokens, timeoutMs = TIMEOUT_MS }) {
  const { signal, done } = timeoutSignal(timeoutMs)
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  }
  if (/openrouter\.ai/i.test(baseUrl)) {
    // OpenRouter 建议带上来源标识，便于在后台看用量
    headers['HTTP-Referer'] = 'http://localhost:8080'
    headers['X-Title'] = 'DATA-VIZ'
  }
  try {
    let res
    try {
      res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages,
          temperature,
          max_tokens: maxTokens,
        }),
        signal,
      })
    } catch (e) {
      // fetch 的网络层错误只有一句「fetch failed」，对着界面看不出该改哪里
      const err = new Error(
        e.name === 'AbortError'
          ? `模型 ${model} 请求超时（${Math.round(timeoutMs / 1000)} 秒）`
          : `连不上 ${baseUrl}，检查地址拼写、网络，或该服务是否在运行`
      )
      err.detail = String(e.message || '')
      throw err
    }

    const text = await res.text()

    if (!res.ok) {
      const err = new Error(`模型 ${model} 返回 ${res.status}`)
      err.status = res.status
      // 只有 key 本身的问题才值得中断整条链；400 也可能是上游 provider 的
      // 地区限制/参数不兼容，换一个模型经常能过，继续往下试
      err.fatal = res.status === 401 || res.status === 403
      // 留够长度才能完整 JSON.parse 出上游原因，反正只在本地用
      err.detail = text.slice(0, 2000)
      throw err
    }

    let data = null
    try {
      data = JSON.parse(text)
    } catch (e) {
      throw new Error(`模型 ${model} 返回了非 JSON 响应`)
    }

    const content = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : ''
    if (!content) {
      const err = new Error(`模型 ${model} 返回了空内容（token 可能被思考过程占满）`)
      err.detail = text.slice(0, 800)
      throw err
    }
    return { content, model, usage: data.usage || null }
  } finally {
    done()
  }
}

/** 按模型链依次尝试，第一个成功就返回 */
async function chat(messages, { temperature = 0.2, maxTokens = 1400 } = {}) {
  const provider = activeProvider()
  if (!provider.apiKey) {
    const err = new Error(
      `「${provider.name}」还没有配置 API Key，去「系统 → AI 管理」填一个`
    )
    err.status = 401
    err.fatal = true
    throw err
  }
  if (!provider.models.length) {
    const err = new Error(`「${provider.name}」还没有配置模型名，去「系统 → AI 管理」补上`)
    err.status = 401
    err.fatal = true
    throw err
  }

  const errors = []

  for (let i = 0; i < provider.models.length; i++) {
    try {
      return await callModel({
        baseUrl: provider.baseUrl,
        apiKey: provider.apiKey,
        model: provider.models[i],
        messages,
        temperature,
        maxTokens,
      })
    } catch (e) {
      errors.push(`${provider.models[i]}: ${e.status || ''} ${e.message}`)
      if (e.fatal) break
    }
  }

  const err = new Error(`所有模型都失败了。${errors.join(' | ')}`)
  err.status = 502
  throw err
}

// ---------------------------------------------------------------- 模型探针

/**
 * 从 OpenRouter 的错误体里抠出最内层那条 message。
 * 外层永远是 "Provider returned error"，真正有用的（地区限制、限流原因）
 * 藏在 metadata.raw 的 JSON 字符串里，所以取最后一条。
 */
function upstreamMessage(detail) {
  const raw = String(detail || '')

  // metadata.raw 有两种形态：上游给了 JSON（400 地区限制）就是一段 JSON 字符串，
  // 上游只给了人话（429 限流）就是纯文本。两种都要认。
  const pickRaw = (body) => {
    const meta = body && body.error && body.error.metadata
    const inner = meta && meta.raw
    if (typeof inner !== 'string' || !inner.trim()) return ''

    try {
      const parsed = JSON.parse(inner)
      const msg = parsed && parsed.error && parsed.error.message
      if (msg) return String(msg)
    } catch (e) {
      // 不是 JSON，就是一句可直接展示的话，去掉后面的「怎么办」部分
      return inner.split(/\s+Please\s+/)[0].trim()
    }
    return inner.trim()
  }

  try {
    const body = JSON.parse(raw)
    const inner = pickRaw(body)
    if (inner) return inner
    return (body && body.error && body.error.message) || ''
  } catch (e) {
    // detail 被截断或者不是 JSON，退回按字符串抓，引号可能被转义过
    const plain = raw.replace(/\\"/g, '"')
    const hits = [...plain.matchAll(/"message"\s*:\s*"([^"]{1,160})"/g)]
    return hits.length ? hits[hits.length - 1][1] : ''
  }
}

/**
 * 试一个模型的可用性，顺带量延迟和吞吐。
 *
 * 吞吐按「生成的 token 数 / 总耗时」估，包含排队和首 token 等待，数值偏保守，
 * 只适合横向比较，别当基准测试看。
 */
async function probeOne({ baseUrl, apiKey, model }) {
  const started = Date.now()
  try {
    const reply = await callModel({
      baseUrl,
      apiKey,
      model,
      messages: [{ role: 'user', content: PROBE_PROMPT }],
      temperature: 0,
      maxTokens: PROBE_MAX_TOKENS,
      timeoutMs: PROBE_TIMEOUT_MS,
    })
    const latencyMs = Date.now() - started
    const tokens = (reply.usage && reply.usage.completion_tokens) || 0
    return {
      model,
      ok: true,
      latencyMs,
      tokens,
      tps: tokens ? Number((tokens / (latencyMs / 1000)).toFixed(1)) : null,
      reply: String(reply.content || '').trim().slice(0, 20),
    }
  } catch (e) {
    // 上游文案经常以模型名开头，而列表里已经显示了模型名，去掉免得重复
    let reason = String(upstreamMessage(e.detail) || e.message || '请求失败')
    if (reason.startsWith(model)) {
      reason = reason.slice(model.length).replace(/^[\s:：-]+/, '')
    }
    return {
      model,
      ok: false,
      latencyMs: Date.now() - started,
      status: e.status || 0,
      error: reason.slice(0, 140),
    }
  }
}

/**
 * 读账户的免费额度余量。
 *
 * 走的是账户信息接口（/auth/key），不是模型接口，所以**不消耗**每日 50 次。
 * 拿不到就返回 null，面板上不显示，别让这块拖累探测结果。
 */
async function freeQuota(apiKey) {
  try {
    const res = await fetch(KEY_URL, { headers: { Authorization: `Bearer ${apiKey}` } })
    if (!res.ok) return null
    const body = await res.json()
    const q = body && body.data && body.data.free_model_daily_requests
    if (!q) return null
    return { used: q.used, limit: q.limit, remaining: q.remaining }
  } catch (e) {
    return null
  }
}

/**
 * 探测整条模型链。
 *
 * 并发跑，总耗时约等于最慢的那个；连点刷新会复用同一次探测，
 * 避免手快点几下就把每日免费额度（50 次）耗掉一大半。
 */
let probeTask = null

function probe() {
  const provider = activeProvider()
  if (!provider.apiKey) {
    const err = new Error(`「${provider.name}」还没有配置 API Key，去「系统 → AI 管理」填一个`)
    err.status = 401
    throw err
  }
  if (!provider.models.length) {
    const err = new Error(`「${provider.name}」还没有配置模型名，去「系统 → AI 管理」补上`)
    err.status = 401
    throw err
  }
  if (probeTask) return probeTask

  probeTask = Promise.all([
    Promise.all(provider.models.map((model) => probeOne({
      baseUrl: provider.baseUrl,
      apiKey: provider.apiKey,
      model,
    }))),
    // 只有 OpenRouter 有「每日免费额度」这个说法，别家不查
    provider.openrouter ? freeQuota(provider.apiKey) : Promise.resolve(null),
  ])
    .then(([models, quota]) => ({
      at: Date.now(),
      models,
      quota,
      provider: { id: provider.id, name: provider.name },
      okCount: models.filter((item) => item.ok).length,
      total: models.length,
    }))
    .finally(() => {
      probeTask = null
    })
  return probeTask
}

// ---------------------------------------------------------------- 服务商管理

function badRequest(msg) {
  const err = new Error(msg)
  err.status = 400
  return err
}

/**
 * 管理页「测试连接」用。
 * baseUrl / apiKey / model 都允许覆盖已存配置，这样表单还没保存就能先试一次。
 */
function draftOf(input = {}) {
  const saved = input.id ? aiProviders.resolve(input.id) : null
  const baseUrl = aiProviders.normalizeBaseUrl(input.baseUrl || (saved && saved.baseUrl) || '')
  const apiKey = String(input.apiKey || '').trim() || (saved && saved.apiKey) || ''
  const model = String(input.model || '').trim() || (saved && saved.primary) || ''

  if (!baseUrl) throw badRequest('先填 Base URL')
  if (!/^https?:\/\//i.test(baseUrl)) throw badRequest('Base URL 必须以 http:// 或 https:// 开头')
  if (!apiKey) throw badRequest('先填 API Key')
  return { baseUrl, apiKey, model }
}

/** 试一条：真的发一次极短请求，回延迟和回复内容 */
async function testModel(input = {}) {
  const draft = draftOf(input)
  if (!draft.model) throw badRequest('先填模型名')
  return probeOne(draft)
}

/**
 * 拉服务商的模型清单（GET {baseUrl}/models）。
 * 不是所有兼容实现都支持，失败就当参考信息，不拦截保存。
 */
async function listModels(input = {}) {
  const { baseUrl, apiKey } = draftOf(input)
  const { signal, done } = timeoutSignal(PROBE_TIMEOUT_MS)
  try {
    let res
    try {
      res = await fetch(`${baseUrl}/models`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal,
      })
    } catch (e) {
      throw new Error(`连不上 ${baseUrl}，检查地址拼写、网络，或该服务是否在运行`)
    }
    const text = await res.text()
    if (!res.ok) {
      const err = new Error(upstreamMessage(text) || `拉取模型列表失败：${res.status}`)
      err.status = res.status
      throw err
    }

    let body = null
    try {
      body = JSON.parse(text)
    } catch (e) {
      throw new Error('模型列表接口返回了非 JSON 响应')
    }

    const rows = body && (body.data || body.models) ? (body.data || body.models) : body
    const ids = (Array.isArray(rows) ? rows : [])
      .map((row) => (typeof row === 'string' ? row : row && (row.id || row.name)))
      .filter(Boolean)
      .map(String)
    return ids.filter((id, i) => ids.indexOf(id) === i).sort()
  } finally {
    done()
  }
}

/** 管理页用的接口集合，server.js 直接挂这几个 */
const providers = {
  list: () => aiProviders.list(),
  save: (input) => aiProviders.upsert(input),
  remove: (id) => aiProviders.remove(id),
  activate: (id) => aiProviders.activate(id),
  test: (input) => testModel(input),
  models: (input) => listModels(input),
}

// ---------------------------------------------------------------- 数据集画像

function isDateField(name, values) {
  if (/^(month|date|time|year|day|week)$/i.test(name)) return true
  if (!values.length) return false
  return values.every((v) => /^\d{4}(-\d{1,2}){0,2}$/.test(String(v)))
}

/**
 * 只取「够模型理解结构」的信息，不把整表塞进 prompt。
 * 分类字段给最常见的几个取值（模型据此知道 manufacturer 里有「大众」），
 * 数值字段给范围，日期字段给起止。
 */
/**
 * 单个字段的画像。
 * 分类字段给最常见的几个取值（模型据此知道 manufacturer 里有「大众」），
 * 数值字段给范围，日期字段给起止。
 */
function fieldOf(name, values) {
  const label = datasets.FIELD_LABELS[name] || name
  if (!values.length) {
    return { name, label, type: 'category', distinct: 0, top: [] }
  }

  const numeric = values.every((v) => typeof v === 'number')
  if (numeric) {
    return {
      name,
      label,
      type: 'number',
      min: Math.min(...values),
      max: Math.max(...values),
    }
  }

  const strings = values.map((v) => String(v))
  if (isDateField(name, strings)) {
    const sorted = strings.slice().sort()
    return {
      name,
      label,
      type: 'date',
      from: sorted[0],
      to: sorted[sorted.length - 1],
    }
  }

  // 分类字段：按出现次数取前 12 个，够模型认出实体，又不至于把 prompt 撑爆
  const counter = new Map()
  strings.forEach((v) => counter.set(v, (counter.get(v) || 0) + 1))
  const top = [...counter.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([v]) => v)
  return { name, label, type: 'category', distinct: counter.size, top }
}

function describeFields(sample, names) {
  return names.map((name) => {
    const values = sample
      .map((r) => r[name])
      .filter((v) => v !== null && v !== undefined && v !== '')
    return fieldOf(name, values)
  })
}

/** 取数据集元信息 */
function metaOf(key) {
  return datasets.catalogs().find((item) => item.key === key) || null
}

function profile(key) {
  const meta = metaOf(key)
  if (!meta) return null
  if (meta.kind !== 'table') return { ...meta, unsupported: true }

  const rows = datasets.all(key)
  if (!rows || !rows.length) return { ...meta, unsupported: true }

  return {
    key,
    label: meta.label,
    rows: rows.length,
    fields: describeFields(rows.slice(0, 300), meta.fields || []),
  }
}

// ---------------------------------------------------------------- 多数据集并表

const MERGED_LIMIT = 3
const mergedCache = new Map()

/**
 * 把多个数据集并成一张视图。
 *
 * 只保留公共字段（取交集），再注入一个 `_dataset` 字段记来源。
 * 这样「2020 vs 2021 各品牌销量」这类问题可以变成
 * dimension=manufacturer、series=_dataset，由后端真算，不用模型编。
 *
 * 字段不取并集是因为并集会产生大量空值：轿车表没有 month，
 * 月度表没有 model，混在一起模型很容易拿空字段分组，结果全 0。
 * 被丢掉的字段会写进 profile.dropped，提示词里明确告诉模型不要引用。
 */
function mergeDatasets(keys) {
  const sig = keys.slice().sort().join('|')
  const hit = mergedCache.get(sig)
  if (hit) {
    mergedCache.delete(sig)
    mergedCache.set(sig, hit)
    return hit
  }

  const sources = []
  keys.forEach((key) => {
    const meta = metaOf(key)
    if (!meta || meta.kind !== 'table') return
    const rows = datasets.all(key)
    if (!Array.isArray(rows) || !rows.length) return
    sources.push({ meta, rows })
  })
  if (!sources.length) return null

  const common = (sources[0].meta.fields || []).filter((name) => (
    sources.every(({ meta }) => (meta.fields || []).includes(name))
  ))

  const rows = []
  const sample = []
  sources.forEach(({ meta, rows: list }) => {
    list.forEach((row, index) => {
      const out = { _dataset: meta.label }
      common.forEach((name) => {
        out[name] = row[name]
      })
      rows.push(out)
      // 每个数据集各取前 200 行做画像，避免一张 4 万行的表把统计带偏
      if (index < 200) sample.push(out)
    })
  })

  const result = {
    rows,
    sample,
    common,
    sources: sources.map(({ meta }) => ({
      key: meta.key,
      label: meta.label,
      rows: meta.rows,
      fields: meta.fields || [],
    })),
    dropped: sources
      .map(({ meta }) => ({
        label: meta.label,
        fields: (meta.fields || []).filter((name) => !common.includes(name)),
      }))
      .filter((item) => item.fields.length),
  }

  mergedCache.set(sig, result)
  while (mergedCache.size > MERGED_LIMIT) {
    mergedCache.delete(mergedCache.keys().next().value)
  }
  return result
}

/** 统一入口：1 个走原路径，多个走并表 */
function profileMany(keys) {
  const unique = [...new Set((keys || []).filter(Boolean))]
  if (!unique.length) return null
  if (unique.length === 1) return profile(unique[0])

  const merged = mergeDatasets(unique)
  if (!merged) return null

  const labels = merged.sources.map((item) => item.label)
  return {
    key: unique.join('+'),
    label: `${labels[0]} 等 ${labels.length} 个数据集`,
    rows: merged.rows.length,
    merged: true,
    common: merged.common,
    sources: merged.sources,
    dropped: merged.dropped,
    fields: describeFields(merged.sample, ['_dataset', ...merged.common]),
  }
}

function rowsOf(keys) {
  const unique = [...new Set((keys || []).filter(Boolean))]
  if (!unique.length) return null
  if (unique.length === 1) return datasets.all(unique[0])
  const merged = mergeDatasets(unique)
  return merged ? merged.rows : null
}

// ---------------------------------------------------------------- 查询计划执行

function matchFilter(row, filter) {
  if (!filter || !filter.field) return true
  const cell = row[filter.field]
  const value = filter.value
  switch (filter.op) {
    case 'eq':
      return String(cell) === String(value)
    case 'neq':
      return String(cell) !== String(value)
    case 'in':
      return Array.isArray(value) && value.map(String).includes(String(cell))
    case 'contains':
      return String(cell == null ? '' : cell).includes(String(value))
    case 'gte':
      return Number(cell) >= Number(value) || String(cell) >= String(value)
    case 'lte':
      return Number(cell) <= Number(value) || String(cell) <= String(value)
    case 'between':
      return (
        Array.isArray(value) &&
        value.length === 2 &&
        String(cell) >= String(value[0]) &&
        String(cell) <= String(value[1])
      )
    default:
      return true
  }
}

function aggregate(list, metric, agg) {
  if (agg === 'count') return list.length
  const nums = list
    .map((r) => Number(r[metric]))
    .filter((n) => !Number.isNaN(n))
  if (!nums.length) return 0
  if (agg === 'avg') return nums.reduce((a, b) => a + b, 0) / nums.length
  if (agg === 'max') return Math.max(...nums)
  if (agg === 'min') return Math.min(...nums)
  return nums.reduce((a, b) => a + b, 0)
}

/**
 * 按查询计划聚合，返回 { labels, series:[{name,data}], total }。
 * 计划字段：dimension / metric / agg / filter / series / limit / sort
 *
 * rows 由调用方给：单数据集就是整表，多数据集是并表后的行（带 _dataset）。
 */
function runQueryRows(rows, plan) {
  if (!Array.isArray(rows)) return null

  const dimension = plan && plan.dimension
  const metric = plan && plan.metric
  const agg = (plan && plan.agg) || 'sum'
  const filters = Array.isArray(plan && plan.filter)
    ? plan.filter
    : plan && plan.filter
      ? [plan.filter]
      : []
  const limit = Math.min(Math.max(Number(plan && plan.limit) || 10, 1), 30)
  const seriesField = plan && plan.series && plan.series !== 'null' ? plan.series : null
  const sort = (plan && plan.sort) === 'asc' ? 'asc' : 'desc'

  if (!dimension) return null

  const matched = rows.filter((row) => filters.every((f) => matchFilter(row, f)))
  if (!matched.length) return { labels: [], series: [], total: 0, matched: 0 }

  // 分组：dimension -> seriesValue -> rows
  const groups = new Map()
  matched.forEach((row) => {
    const dim = String(row[dimension] == null ? '未知' : row[dimension])
    if (!groups.has(dim)) groups.set(dim, new Map())
    const bucket = groups.get(dim)
    const sv = seriesField ? String(row[seriesField] == null ? '未知' : row[seriesField]) : ''
    if (!bucket.has(sv)) bucket.set(sv, [])
    bucket.get(sv).push(row)
  })

  // 维度排序：日期按时间正序，分类按合计值排
  const dims = [...groups.keys()]
  const isDateDim = /^(month|date|time|year|day|week)$/i.test(dimension)
  if (isDateDim) {
    dims.sort((a, b) => (a > b ? 1 : -1))
  } else {
    const totals = new Map()
    dims.forEach((dim) => {
      let sum = 0
      groups.get(dim).forEach((list) => {
        sum += aggregate(list, metric, agg)
      })
      totals.set(dim, sum)
    })
    dims.sort((a, b) => (sort === 'asc' ? totals.get(a) - totals.get(b) : totals.get(b) - totals.get(a)))
  }

  const picked = isDateDim ? dims : dims.slice(0, limit)

  // 系列名：取出现次数最多的几个，保证顺序稳定
  let seriesNames = ['']
  if (seriesField) {
    const counter = new Map()
    matched.forEach((row) => {
      const sv = String(row[seriesField] == null ? '未知' : row[seriesField])
      counter.set(sv, (counter.get(sv) || 0) + 1)
    })
    seriesNames = [...counter.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([v]) => v)
  }

  const series = seriesNames.map((name) => ({
    name: name || (metric ? `${metric}` : '数量'),
    data: picked.map((dim) => {
      const bucket = groups.get(dim)
      if (!bucket) return 0
      const list = seriesField ? bucket.get(name) || [] : [].concat(...bucket.values())
      const value = aggregate(list, metric, agg)
      return agg === 'avg' ? Number(value.toFixed(2)) : Math.round(value)
    }),
  }))

  const total = series.reduce(
    (sum, s) => sum + s.data.reduce((a, b) => a + b, 0),
    0
  )

  return { labels: picked, series, total, matched: matched.length }
}

/** 单数据集版本，保留给外部调用 */
function runQuery(key, plan) {
  const rows = datasets.all(key)
  return rows ? runQueryRows(rows, plan) : null
}

// ---------------------------------------------------------------- ECharts option

function buildOption({ type, title, labels, series }) {
  const multi = series.length > 1
  const base = {
    color: PALETTE,
    title: {
      text: title || '',
      left: 'center',
      top: 10,
      textStyle: { color: '#e8efe9', fontSize: 15, fontWeight: 600 },
    },
    tooltip: { trigger: type === 'pie' ? 'item' : 'axis' },
    legend: multi
      ? {
        bottom: 4,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: '#9fb3a8', fontSize: 11 },
      }
      : undefined,
  }

  if (type === 'pie') {
    return {
      ...base,
      legend: undefined,
      series: [
        {
          type: 'pie',
          radius: ['38%', '62%'],
          center: ['50%', '56%'],
          itemStyle: { borderColor: 'rgba(0,0,0,.35)', borderWidth: 1 },
          label: { color: '#c9d6cf', fontSize: 11, formatter: '{b}\n{d}%' },
          labelLine: { lineStyle: { color: 'rgba(255,255,255,.25)' } },
          data: labels.map((name, i) => ({ name, value: series[0].data[i] })),
        },
      ],
    }
  }

  return {
    ...base,
    grid: { left: 12, right: 20, top: 56, bottom: multi ? 44 : 16, containLabel: true },
    xAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: 'rgba(255,255,255,.18)' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#9fb3a8',
        fontSize: 11,
        rotate: labels.length > 8 ? 35 : 0,
        hideOverlap: true,
      },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisLabel: { color: '#9fb3a8', fontSize: 11 },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,.08)' } },
    },
    series: series.map((s, i) => ({
      name: s.name,
      type: type === 'line' ? 'line' : 'bar',
      smooth: type === 'line',
      symbolSize: 6,
      barMaxWidth: 28,
      itemStyle: {
        color: PALETTE[i % PALETTE.length],
        borderRadius: type === 'line' ? 0 : [3, 3, 0, 0],
      },
      areaStyle:
        type === 'line' && !multi
          ? { color: 'rgba(31,138,99,.18)' }
          : undefined,
      data: s.data,
    })),
  }
}

// ---------------------------------------------------------------- 提示词

function systemPrompt(prof) {
  const fieldLines = prof.fields
    .map((f) => {
      if (f.type === 'number') return `- ${f.name}（${f.label}，数值）范围 ${f.min} ~ ${f.max}`
      if (f.type === 'date') return `- ${f.name}（${f.label}，日期）从 ${f.from} 到 ${f.to}`
      return `- ${f.name}（${f.label}，分类）共 ${f.distinct} 个取值，例如：${f.top.slice(0, 8).join('、')}`
    })
    .join('\n')

  const mergeNote = prof.merged
    ? `\n本次分析把 ${prof.sources.length} 个数据集合并成了一张视图，只保留它们的公共字段。\n`
      + `- 来源：${prof.sources.map((s) => `${s.label}（${s.rows} 行）`).join('、')}\n`
      + '- 额外字段 `_dataset`（分类）表示这一行来自哪个数据集，取值就是上面的来源名。\n'
      + '- 要做跨数据集对比时，把 `_dataset` 填进 series，dimension 用业务字段（比如 manufacturer）。\n'
      + (prof.dropped.length
        ? `- 为了能并表，以下非公共字段被丢弃了，**不要引用**：${prof.dropped.map((d) => `${d.label} 的 ${d.fields.join('、')}`).join('；')}。\n`
        : '')
    : ''

  return `你是「DATA-VIZ」大屏系统的数据分析助手，负责把用户的自然语言问题翻译成一次数据查询。

当前数据集：【${prof.label}】，共 ${prof.rows} 行。
字段：
${fieldLines}
${mergeNote}
你**只能**输出一个 JSON 对象，不要 Markdown 代码块，不要任何额外文字。格式：
{
  "text": "中文分析结论，2~4 句，说清趋势/排名/差异",
  "chart": {
    "type": "line" | "bar" | "pie" | "barCompare",
    "title": "图表标题，10 字以内",
    "query": {
      "dimension": "作为横轴/分类的字段名",
      "metric": "要统计的数值字段名",
      "agg": "sum" | "avg" | "count" | "max",
      "filter": [{ "field": "字段名", "op": "eq" | "in" | "gte" | "lte" | "between" | "contains", "value": "值" }],
      "series": "要拆成多条系列的字段名，没有就填 null",
      "limit": 10,
      "sort": "desc" | "asc"
    }
  }
}

规则：
1. **不要输出任何数字形式的 labels/values**。所有数值由后端在原始数据上计算，你只给查询计划。
2. 问「趋势 / 走势 / 每个月」→ dimension 用日期字段，type 用 line。
3. 问「排名 / 前 N / 谁最多」→ dimension 用分类字段，type 用 bar，sort 用 desc，limit 填 10。
4. 问「占比 / 构成 / 分布」→ type 用 pie，dimension 用分类字段。
5. 问「A 和 B 对比 / 两条线」→ 用 filter 的 in 圈定这两个值，series 填 dimension 之外的那个分类字段；若只是同维度两个实体，则 dimension 用分类字段、series 填 null、filter 用 in。
6. dimension 必须是上面列出的字段名，不要自造。
7. limit 默认 10，最大 30。日期维度会自动按时间正序、不受 limit 截断。
8. 用户问题与数据无关时，chart 填 null，只在 text 里说明。
9. 多数据集合并时，问「不同数据集之间对比 / 谁高谁低」→ dimension 用业务分类字段，series 用 \`_dataset\`，type 用 barCompare。`
}

function parseJSON(text) {
  if (!text) return null
  let body = String(text).trim()
  // 兼容模型不听话套了 ```json 的情况
  const fence = body.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fence) body = fence[1].trim()
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) return null
  try {
    return JSON.parse(body.slice(start, end + 1))
  } catch (e) {
    return null
  }
}

function normalizeType(type, dimension, prof) {
  const field = prof.fields.find((f) => f.name === dimension)
  const isDate = field && field.type === 'date'
  if (type === 'line' || type === 'pie' || type === 'barCompare') return type
  return isDate ? 'line' : 'bar'
}

/** 给图表下面那行「关键数字」，全部由后端算，不经过模型 */
function buildFacts({ labels, series }) {
  if (!labels.length || !series.length) return []
  // 多系列（比如按 _dataset 拆开对比）时要把每条线都算进来，
  // 只看 series[0] 会把合计算成「只有第一年」的数
  const pairs = []
  series.forEach((s) => {
    s.data.forEach((value, i) => {
      pairs.push({
        label: series.length > 1 ? `${s.name} · ${labels[i]}` : labels[i],
        value,
      })
    })
  })
  if (!pairs.length) return []
  const sorted = pairs.slice().sort((a, b) => b.value - a.value)
  const total = pairs.reduce((sum, item) => sum + item.value, 0)
  const facts = [
    { label: '合计', value: total },
    { label: '最高', value: sorted[0].value, note: sorted[0].label },
  ]
  if (sorted.length > 1) {
    facts.push({ label: '最低', value: sorted[sorted.length - 1].value, note: sorted[sorted.length - 1].label })
  }
  return facts
}

// ---------------------------------------------------------------- 对外入口

/**
 * 一次分析：模型出查询计划 -> 后端算数 -> 组装 ECharts option。
 * @param {{key?:string, keys?:string[], question:string, history?:Array<{role:string,content:string}>}} params
 *   key 是单数据集（旧调用），keys 是多数据集；两个都给时 keys 优先。
 */
async function analyze({ key, keys, question, history } = {}) {
  const text = String(question || '').trim()
  if (!text) {
    const err = new Error('问题不能为空')
    err.status = 400
    throw err
  }

  const selected = (Array.isArray(keys) && keys.length ? keys : [key]).filter(Boolean)
  if (!selected.length) {
    const err = new Error('还没有选择数据集')
    err.status = 400
    throw err
  }

  const prof = profileMany(selected)
  if (!prof) {
    const err = new Error(`数据集不存在: ${selected.join(', ')}`)
    err.status = 404
    throw err
  }
  if (prof.unsupported) {
    const err = new Error(`「${prof.label}」不是行数据（地图/结构数据），没法做统计分析`)
    err.status = 400
    throw err
  }
  // 多数据集并表只保留公共字段，交集为空等于没有可用字段，
  // 早点拦下来，别让模型对着一个空壳字段表瞎编查询计划
  if (prof.merged && (!prof.common || !prof.common.length)) {
    const err = new Error(
      `所选 ${prof.sources.length} 个数据集没有公共字段，没法并表分析。`
      + `换个组合，或者一次只选一个数据集。`
    )
    err.status = 400
    throw err
  }

  const messages = [
    { role: 'system', content: systemPrompt(prof) },
    ...(Array.isArray(history) ? history.slice(-6) : [])
      .filter((m) => m && m.content && (m.role === 'user' || m.role === 'assistant'))
      .map((m) => ({ role: m.role, content: String(m.content).slice(0, 2000) })),
    { role: 'user', content: text },
  ]

  const reply = await chat(messages)
  let parsed = parseJSON(reply.content)

  // 模型没按格式来：把它自己的输出丢回去让它修一次，还不行就只回文本
  if (!parsed) {
    const repair = await chat([
      ...messages,
      { role: 'assistant', content: reply.content },
      { role: 'user', content: '上面不是合法 JSON。请只输出那个 JSON 对象，不要任何解释。' },
    ])
    parsed = parseJSON(repair.content)
    if (!parsed) {
      return {
        text: String(reply.content || '').trim(),
        chart: null,
        facts: [],
        model: reply.model,
        warning: '模型没有返回可用的图表计划，本次只给文字结论',
      }
    }
  }

  const answer = String(parsed.text || '').trim()
  const spec = parsed.chart

  if (!spec || !spec.query) {
    return { text: answer, chart: null, facts: [], model: reply.model }
  }

  const plan = spec.query
  const dimension = plan.dimension
  if (!dimension || !prof.fields.some((f) => f.name === dimension)) {
    return {
      text: answer,
      chart: null,
      facts: [],
      model: reply.model,
      warning: `模型给的维度字段「${dimension || '空'}」不在数据集里`,
    }
  }

  const result = runQueryRows(rowsOf(selected), plan)
  if (!result || !result.labels.length) {
    return {
      text: answer,
      chart: null,
      facts: [],
      model: reply.model,
      warning: '按这个条件没查到数据，试试放宽筛选',
    }
  }

  const type = normalizeType(spec.type, dimension, prof)
  const title = String(spec.title || prof.label).slice(0, 24)

  return {
    text: answer,
    model: reply.model,
    chart: {
      type,
      title,
      labels: result.labels,
      series: result.series,
      option: buildOption({ type, title, labels: result.labels, series: result.series }),
    },
    facts: buildFacts(result),
    query: plan,
    matched: result.matched,
  }
}

module.exports = {
  analyze,
  status,
  probe,
  profile,
  profileMany,
  runQuery,
  runQueryRows,
  chat,
  providers,
}
