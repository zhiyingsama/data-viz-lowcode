/**
 * 用户自定义爬虫 —— 「资源 → 爬虫库 → 新建爬虫」在页面上写的那份代码存在这里。
 *
 * 为什么一爬虫一个文件，而不是继续往 lib/spider.js 的 SPIDERS 里加：
 *   1. SPIDERS 是模块级数组字面量，加条目本身不影响运行速度（只在启动时求值一次），
 *      但所有爬虫挤在一个文件里，改一条就得重启、git diff 也糊成一团；
 *   2. 拆分后每条爬虫独立加载，某一条写坏了只跳过它自己，不会拖垮整个爬虫库；
 *   3. 解析函数按需编译 + 按文件 mtime 缓存，没被用到的爬虫一次都不会执行。
 *
 * 落盘位置：backend/spiders/<id>.js（整个目录 gitignore，属于本机资产）。
 * 文件格式就是普通 node 模块，可以直接用编辑器打开改：
 *
 *   module.exports = {
 *       id, name, site, category, desc,
 *       targets: [{ id, name, entry, pages, dataset, datasetLabel, fields }],
 *       parse: function (html, ctx) { ... },
 *   }
 *
 * 页面保存时会整份重写这个文件，所以手改可以，但改完再点保存就以页面为准了。
 * 后端用 vm 加载而不是 require：不污染 require.cache，改文件刷新页面就生效，
 * 不用重启后端，也不会因为某个文件写错把进程搞崩。
 *
 * 安全边界（重要）：
 *   用户代码会真的在 node 进程里执行。这是本机开发工具，作者和用户是同一个人，
 *   所以不做黑名单那一套。但至少约束住：
 *     1. 在 vm 里跑，拿不到 require / process / fs；
 *     2. 每次执行带 3 秒 timeout，死循环不会把后端卡死；
 *     3. 返回值要经过 normalizeParseOutput，只保留普通对象行，不把任意结构写进数据集。
 *   不要把它当成「可以跑不可信第三方脚本」的沙箱 —— vm 不是安全边界。
 */

const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { decodeEntities, plain, toAbs } = require('./html')

/** 一爬虫一文件，全部放这个目录 */
const DIR = path.join(__dirname, '..', 'spiders')

/** 单次执行的时间上限（死循环保护） */
const TIMEOUT = 3000
/** 单个目标最多收多少行，防止用户代码里写死循环 push */
const MAX_ROWS = 20000

const ID_RE = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/
const DATASET_RE = /^[A-Za-z0-9_-]{1,64}$/

const bad = (msg) => {
  const e = new Error(msg)
  e.status = 400
  return e
}

// ---------------------------------------------------------------- 沙箱

const noopConsole = { log: () => {}, warn: () => {}, error: () => {} }

/** 文件求值用：给一个假的 module.exports，拿回定义对象 */
const MODULE_SANDBOX = {
  URL,
  decodeEntities,
  plain,
  toAbs,
  // 文件里的 parse 也可以在 ctx 之外直接调 absUrl()，拿到的是不带 origin 的兜底版本；
  // 想要按源站补全相对地址，用 ctx.absUrl()（由 spider.js 注入）。
  absUrl: (src) => toAbs(src, ''),
  console: noopConsole,
}

function evaluate(text, filename) {
  const sandbox = {
    ...MODULE_SANDBOX,
    module: { exports: {} },
    exports: {},
  }
  sandbox.exports = sandbox.module.exports
  const script = new vm.Script(text, { filename })
  script.runInNewContext(sandbox, { timeout: TIMEOUT })
  return sandbox.module.exports
}

/** 暴露给用户代码的少量工具函数 */
const HELPERS = { decodeEntities, plain }

function cellValue(v) {
  if (v === null || v === undefined) return ''
  const t = typeof v
  if (t === 'string' || t === 'number' || t === 'boolean') return v
  return String(v)
}

/**
 * 把用户 return 的东西收拾成 { columns, rows, month }。
 * 允许两种写法：直接 return rows 数组，或 return { columns, rows }。
 */
function normalizeParseOutput(out) {
  let rows = []
  let columns = []
  let month = ''

  if (Array.isArray(out)) {
    rows = out
  } else if (out && typeof out === 'object') {
    rows = Array.isArray(out.rows) ? out.rows : []
    if (Array.isArray(out.columns)) {
      columns = out.columns.filter((c) => typeof c === 'string' && c)
    }
    if (typeof out.month === 'string') month = out.month
  }

  const clean = rows
    .filter((r) => r && typeof r === 'object' && !Array.isArray(r))
    .slice(0, MAX_ROWS)
    .map((r) => {
      const o = {}
      Object.keys(r).forEach((k) => { o[k] = cellValue(r[k]) })
      return o
    })

  if (!columns.length && clean.length) columns = Object.keys(clean[0])
  return { columns, rows: clean, month }
}

/** 把一段「函数源码」包成可执行的 parse(html, ctx) */
function wrapCode(code) {
  return `(\n${code}\n)`
}

/**
 * 试跑用：把一段用户代码（函数表达式源码）编成 parse(html, ctx)。
 * 每次调用都重新 runInNewContext，所以 timeout 对函数体同样生效。
 */
function createParser(record) {
  const code = String(record.code || '')
  let script
  try {
    script = new vm.Script(wrapCode(code) + '( __html, __ctx )', {
      filename: `spider-${record.id || 'custom'}.js`,
    })
  } catch (e) {
    throw bad(`解析代码语法错误：${e.message}`)
  }
  const origin = record.origin || ''
  return (html, ctx = {}) => {
    const sandbox = {
      __html: String(html == null ? '' : html),
      __ctx: ctx,
      URL,
      ...HELPERS,
      absUrl: (src) => toAbs(src, ctx.origin || origin),
      console: noopConsole,
    }
    let out
    try {
      out = script.runInNewContext(sandbox, { timeout: TIMEOUT })
    } catch (e) {
      throw bad(`解析代码执行出错：${e.message}`)
    }
    return normalizeParseOutput(out)
  }
}

// ---------------------------------------------------------------- 文件读写

/** 解析结果（含 mtime 缓存）：file -> { mtimeMs, size, def } */
const fileCache = new Map()

const fileOf = (id) => path.join(DIR, `${id}.js`)

function listFiles() {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => /\.js$/i.test(f) && !f.startsWith('_'))
      .map((f) => path.join(DIR, f))
  } catch (e) {
    return []
  }
}

/** 校验一份定义的基本形状，返回编译好的对象 */
function shape(def, file) {
  if (!def || typeof def !== 'object') throw bad(`${path.basename(file)} 没有 module.exports`)
  if (!ID_RE.test(String(def.id || ''))) throw bad(`${path.basename(file)} 的 id 不合法`)
  if (!Array.isArray(def.targets) || !def.targets.length) throw bad(`${path.basename(file)} 没有 targets`)
  if (typeof def.parse !== 'function') throw bad(`${path.basename(file)} 没有 parse 函数`)
  return def
}

function loadFile(file) {
  const stat = fs.statSync(file)
  const hit = fileCache.get(file)
  if (hit && hit.mtimeMs === stat.mtimeMs && hit.size === stat.size) return hit

  const text = fs.readFileSync(file, 'utf8')
  const def = shape(evaluate(text, file), file)
  const entry = { mtimeMs: stat.mtimeMs, size: stat.size, def }
  fileCache.set(file, entry)
  return entry
}

/** 读所有爬虫，坏文件跳过（不因一条写错让整页打不开） */
function loadAll() {
  const out = []
  listFiles().forEach((file) => {
    try {
      out.push({ file, def: loadFile(file).def })
    } catch (e) {
      // 记在内存里给 info 用，页面不因它 500
      broken.set(path.basename(file), e.message)
    }
  })
  return out
}

const broken = new Map()

// ---------------------------------------------------------------- 校验

function normalizeTarget(t, i, usedIds) {
  const label = `第 ${i + 1} 个目标`
  const id = String(t.id || `t${i + 1}`).trim()
  if (!ID_RE.test(id)) throw bad(`${label}的 id 不合法（字母开头，字母数字下划线短横）`)
  if (usedIds.has(id)) throw bad(`${label}的 id「${id}」重复了`)
  usedIds.add(id)

  const name = String(t.name || '').trim()
  if (!name) throw bad(`${label}缺少名称`)

  const entry = String(t.entry || '').trim()
  if (!entry) throw bad(`${label}缺少入口地址`)

  const dataset = String(t.dataset || '').trim()
  if (!DATASET_RE.test(dataset)) throw bad(`${label}的数据集 key 不合法（字母数字下划线短横）`)

  return {
    id,
    name,
    entry,
    // >1 且 entry 里有 {page} 时，按模板拼页；否则沿用页面里的 a.next 翻页
    pages: Math.max(0, Number(t.pages) || 0),
    dataset,
    datasetLabel: String(t.datasetLabel || name).trim(),
    fields: String(t.fields || '').trim(),
  }
}

function normalizeDef(input = {}) {
  const id = String(input.id || '').trim()
  if (!ID_RE.test(id)) throw bad('爬虫 id 只能字母开头，含字母数字下划线短横，最长 40 字符')

  const name = String(input.name || '').trim()
  if (!name) throw bad('爬虫名称不能为空')

  const site = String(input.site || '').trim()
  if (!/^https?:\/\//i.test(site)) throw bad('站点地址要以 http:// 或 https:// 开头')

  let origin
  try {
    const u = new URL(site)
    origin = `${u.protocol}//${u.host}`
  } catch (e) {
    throw bad('站点地址不合法')
  }

  const code = String(input.code || '').trim()
  if (!code) throw bad('解析代码不能为空')

  const list = Array.isArray(input.targets) ? input.targets.filter(Boolean) : []
  if (!list.length) throw bad('至少要有一个抓取目标')

  const usedIds = new Set()
  const usedDatasets = new Set()
  const targets = list.map((t, i) => {
    const target = normalizeTarget(t, i, usedIds)
    if (usedDatasets.has(target.dataset)) throw bad(`数据集 key「${target.dataset}」重复了`)
    usedDatasets.add(target.dataset)
    return target
  })

  return {
    id,
    name,
    site,
    origin,
    category: String(input.category || '自定义').trim() || '自定义',
    desc: String(input.desc || '').trim(),
    targets,
    code,
  }
}

// ---------------------------------------------------------------- 文件文本

const q = (s) => `'${String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '\\n')}'`

/** 把定义渲染成一个可直接阅读/手改的 .js 文件 */
function renderFile(def) {
  const targets = def.targets
    .map((t) => `        {
            id: ${q(t.id)},
            name: ${q(t.name)},
            entry: ${q(t.entry)},
            pages: ${t.pages || 0},
            dataset: ${q(t.dataset)},
            datasetLabel: ${q(t.datasetLabel)},
            fields: ${q(t.fields)},
        },`)
    .join('\n')

  return `/**
 * 自定义爬虫：${def.name}
 * 由「资源 → 爬虫库 → 新建爬虫」生成，也可以直接改这个文件。
 * 改完不用重启后端，刷新页面就生效；在页面上点保存会整份覆盖本文件。
 */
module.exports = {
    id: ${q(def.id)},
    name: ${q(def.name)},
    site: ${q(def.site)},
    category: ${q(def.category)},
    desc: ${q(def.desc)},
    targets: [
${targets}
    ],

    /**
     * 每个目标都会调用一次。
     * @param {string} html 页面源码
     * @param {object} ctx  { url, page, origin, absUrl(相对地址) }
     * @returns {Array|{columns:string[],rows:Array}} 行数组，或带 columns 的对象
     * 可用工具：plain() 去标签、decodeEntities() 反转义、ctx.absUrl() 补全地址
     */
    parse: ${def.code},
}
`
}

/** 把函数源码去掉模板带来的整体缩进，回填到编辑器里 */
function dedent(src) {
  const text = String(src || '')
  const lines = text.split('\n')
  let min = Infinity
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue
    const indent = lines[i].match(/^[\t ]*/)[0].length
    if (indent < min) min = indent
  }
  if (!Number.isFinite(min) || min === 0) return text
  return [lines[0]]
    .concat(lines.slice(1).map((l) => l.slice(Math.min(min, l.match(/^[\t ]*/)[0].length))))
    .join('\n')
}

// ---------------------------------------------------------------- 对外接口

/** 页面列表用：元信息 + 解析函数源码 */
function list() {
  return loadAll().map(({ def }) => ({
    id: def.id,
    name: def.name,
    site: def.site,
    origin: def.origin || '',
    category: def.category || '自定义',
    desc: def.desc || '',
    targets: def.targets.map((t) => ({ ...t })),
    code: dedent(def.parse.toString()),
  }))
}

/** spider.js 用：编译成和内置爬虫同构的对象。
 *  parse 外面包一层 normalizeParseOutput —— 文件里作者可以直接 return 行数组，
 *  和「试跑」保持同一套宽松约定。 */
function spiders() {
  return loadAll().map(({ def }) => ({
    ...def,
    origin: def.origin || String(def.site || '').replace(/\/+$/, ''),
    parser: def.parser || '自定义解析函数',
    custom: true,
    parse: async (html, ctx) => normalizeParseOutput(await def.parse(html, ctx || {})),
  }))
}

function find(id) {
  const row = loadAll().find(({ def }) => def.id === id)
  return row ? { ...row.def } : null
}

const brokenList = () => [...broken.entries()].map(([file, error]) => ({ file, error }))

/**
 * 新增或覆盖一条爬虫（一爬虫一文件）。
 * 写入前先求值一遍生成的文件，保证落盘的代码一定能被加载回来。
 */
function save(input, reservedIds = []) {
  const def = normalizeDef(input)

  if (reservedIds.includes(def.id)) {
    throw bad(`id「${def.id}」已被内置爬虫占用，换一个`)
  }

  const file = fileOf(def.id)
  const text = renderFile(def)

  try {
    shape(evaluate(text, file), file)
  } catch (e) {
    throw bad(`生成的爬虫文件无法执行：${e.message}`)
  }

  fs.mkdirSync(DIR, { recursive: true })
  fs.writeFileSync(file, text, 'utf8')
  fileCache.delete(file)
  broken.delete(path.basename(file))

  return { ...def, file: path.basename(file) }
}

function remove(id) {
  const file = fileOf(id)
  if (!fs.existsSync(file)) throw bad('爬虫不存在')
  fs.unlinkSync(file)
  fileCache.delete(file)
  broken.delete(path.basename(file))
  return { id, deleted: 1 }
}

/** 新建对话框里的初始代码。
 *  故意写成「探针」：先把表格每一行的每个单元格原样抓出来，字段名用 c1、c2…，
 *  跑一次就能看到真实内容，再照着改成自己要的字段名。
 *  一上来就猜语义（rank/sales）在别的站点上会全解析成 0，反而看不出问题在哪。 */
const TEMPLATE = `function (html, ctx) {
    // 每个抓取目标都会调用一次。参数：
    //   html  页面源码
    //   ctx   { url, page, origin, absUrl(相对地址) }
    // 返回行数组，或 { columns, rows }。行是普通对象，字段名随你定，
    // 会原样写进 backend/data/<数据集key>.json。
    // 可用工具：plain(片段) 去标签、decodeEntities() 反转义、ctx.absUrl() 补全地址。

    const rows = []
    const trRe = /<tr[^>]*>([\\s\\S]*?)<\\/tr>/gi
    const tdRe = /<td[^>]*>([\\s\\S]*?)<\\/td>/gi

    let tr = trRe.exec(html)
    while (tr) {
        const cells = []
        let td = tdRe.exec(tr[1])
        while (td) {
            cells.push(plain(td[1]))
            td = tdRe.exec(tr[1])
        }
        if (cells.length) rows.push(cells)
        tr = trRe.exec(html)
    }

    // c1、c2… 只是占位字段名，按试跑结果改成你自己的（如 rank、name、sales）
    return rows.map((cells) => {
        const row = {}
        cells.forEach((text, i) => { row['c' + (i + 1)] = text })
        return row
    })
}`

module.exports = {
  list,
  spiders,
  find,
  save,
  remove,
  createParser,
  normalizeParseOutput,
  brokenList,
  TEMPLATE,
  DIR,
}
