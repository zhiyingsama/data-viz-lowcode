/**
 * 概览页配置 —— 「系统 → 概览配置」页面上写的那份代码存在这里。
 *
 * 为什么是「一份代码」而不是一堆表单字段：
 *   概览页要做的事都是「文案 + 取哪个数 + 显不显示哪块 + 额外加一块 HTML」，
 *   用表单拼出所有组合，字段会比代码还长。直接写 module.exports = {...} 更短，
 *   也能写函数（value: (ctx) => ctx.dashboards.length）和日期判断。
 *
 * 落盘位置：backend/overview.config.js（已 gitignore，属于本机资产）。
 * 文件格式就是普通 node 模块，可以用编辑器直接改：
 *
 *   module.exports = {
 *       hero: { eyebrow, title, subtitle },
 *       kpis: [{ label, unit, icon, color, soft, value|from, sub }],
 *       panels: { resume, composition, feed, crawler, ai, storage },
 *       blocks: [{ title, span, html }],
 *   }
 *
 * 这份文件只在保存时被 vm 求值做校验，运行时真正的求值发生在浏览器里
 * （前端 utils/overviewConfig.js），因为配置里允许写函数，函数没法走 JSON 传输。
 *
 * 安全边界：vm 不是安全沙箱。这是本机自用工具，作者和用户是同一个人，
 * 只约束「2 秒超时 + 没有 require/process/fs」，别拿它跑不可信脚本。
 */

const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const FILE = path.join(__dirname, '..', 'overview.config.js')

/** 配置文件体积上限，防止手滑贴进一整份数据集 */
const MAX_BYTES = 256 * 1024
/** 求值超时（死循环保护） */
const TIMEOUT = 2000

/** 概览页能认的数据源。前端 utils/overviewConfig.js 的 SOURCES 必须和这里一致 */
const SOURCES = ['dashboards', 'assets', 'catalogs', 'rows', 'usedComponents', 'libraryTotal']
/** 概览页上的六个面板，键名与前端 show() 一致 */
const PANELS = ['resume', 'composition', 'feed', 'crawler', 'ai', 'storage']

const bad = (msg) => {
  const e = new Error(msg)
  e.status = 400
  return e
}

/** 新建/恢复默认时填进编辑器的样板。故意把每种能力都演一遍 */
const DEFAULT_CODE = `/**
 * 概览页配置 —— 改完点保存，回「概览」刷新就能看到。
 * 这里能写普通 JS，包括函数；拿到的 ctx 是：
 *   { now, userName, greeting, dashboards, assets, catalogs, rows, usedComponents, libraryTotal }
 * 任何一块写错都只影响它自己，整页不会白屏（错误会回落到内置默认值）。
 */
module.exports = {
    // 顶部欢迎区。{greeting} / {user} / {date} 会被替换
    hero: {
        eyebrow: '工作台 · 概览',
        title: '{greeting}，{user}',
        subtitle: '把数据变成一块能看的大屏：拖组件、绑数据集，导出成独立 HTML，脱离本系统也能打开。',
    },

    // 指标卡，最多 8 张。value 写死，或者用 from 从数据里取：
    // dashboards / assets / catalogs / rows / usedComponents / libraryTotal
    // 也可以写成函数：value: (ctx) => ctx.dashboards.length
    kpis: [
        {
            label: '我的大屏',
            unit: '块',
            icon: 'el-icon-data-board',
            color: 'var(--dv-green)',
            soft: 'var(--dv-green-soft)',
            from: 'dashboards',
            sub: (ctx) => (ctx.dashboards ? \`已用 \${ctx.usedComponents} 个组件\` : '还没有大屏'),
        },
        {
            label: '背景素材',
            unit: '张',
            icon: 'el-icon-picture-outline',
            color: 'var(--dv-gold)',
            soft: 'var(--dv-gold-soft)',
            from: 'assets',
            sub: '本机 / 后端素材库',
        },
        {
            label: '数据集',
            unit: '个',
            icon: 'el-icon-coin',
            color: 'var(--dv-blue)',
            soft: 'var(--dv-blue-soft)',
            from: 'catalogs',
            sub: (ctx) => (ctx.catalogs ? '后端 car 销量库' : '后端未连接'),
        },
        {
            label: '可查询数据',
            unit: '行',
            icon: 'el-icon-s-data',
            color: 'var(--dv-warn)',
            soft: 'var(--dv-gold-soft)',
            from: 'rows',
            sub: (ctx) => \`跨 \${ctx.catalogs} 个数据集\`,
        },
    ],

    // 六个面板的显隐。false 的那块整块不渲染
    panels: {
        resume: true,        // 继续编辑
        composition: true,   // 组件构成环形图
        feed: true,          // 近期改动
        crawler: true,       // 爬虫运行状态
        ai: true,            // AI 运行状态
        storage: true,       // 资源快照
    },

    // 额外加的自定义区块，按顺序追加在最后。span 取 12 / 8 / 4（12 栅格）
    // html 会原样插入页面，可以用 --dv-ink / --dv-muted / --dv-card 这些主题变量
    blocks: [
        // {
        //     title: '业务提示',
        //     span: 12,
        //     html: '<p>把 <code>blocks</code> 里的注释打开，就能在这里放自己写的内容。</p>',
        // },
    ],
}
`

// ---------------------------------------------------------------- 求值校验

const noopConsole = { log: () => {}, warn: () => {}, error: () => {} }

/**
 * 在一个干净上下文里跑一遍配置代码，拿 module.exports。
 * 只用于校验，返回值本身不会被序列化（里面可能有函数）。
 */
function evaluate(text) {
  const sandbox = {
    module: { exports: {} },
    exports: {},
    console: noopConsole,
    Date,
    Math,
    JSON,
    Number,
    String,
    Array,
    Object,
  }
  sandbox.exports = sandbox.module.exports
  let script
  try {
    script = new vm.Script(text, { filename: 'overview.config.js' })
  } catch (e) {
    throw bad(`语法错误：${e.message}`)
  }
  try {
    script.runInNewContext(sandbox, { timeout: TIMEOUT })
  } catch (e) {
    throw bad(`执行出错：${e.message}`)
  }
  return sandbox.module.exports
}

const isFn = (v) => typeof v === 'function'

/** 校验配置的形状，返回 warnings（不阻断保存，只提示） */
function check(conf) {
  if (!conf || typeof conf !== 'object' || Array.isArray(conf)) {
    throw bad('配置文件必须 module.exports = { ... } 一个对象')
  }

  const warnings = []
  const known = ['hero', 'kpis', 'panels', 'blocks']
  Object.keys(conf).forEach((k) => {
    if (known.indexOf(k) === -1) warnings.push(`多余的字段「${k}」会被忽略`)
  })

  if (conf.hero && typeof conf.hero !== 'object') {
    warnings.push('hero 应该是对象')
  }

  if (conf.kpis !== undefined) {
    if (!Array.isArray(conf.kpis)) throw bad('kpis 必须是数组')
    if (conf.kpis.length > 8) warnings.push('kpis 超过 8 张，后面的概览页不会显示')
    conf.kpis.forEach((k, i) => {
      if (!k || typeof k !== 'object') {
        warnings.push(`kpis[${i}] 不是对象`)
        return
      }
      if (!k.label) warnings.push(`kpis[${i}] 缺少 label`)
      if (k.from && SOURCES.indexOf(k.from) === -1) {
        warnings.push(`kpis[${i}] 的 from「${k.from}」不认识，可用：${SOURCES.join(' / ')}`)
      }
      if (k.value === undefined && !k.from) warnings.push(`kpis[${i}] 既没有 value 也没有 from`)
    })
  }

  if (conf.panels !== undefined) {
    if (!conf.panels || typeof conf.panels !== 'object') throw bad('panels 必须是对象')
    Object.keys(conf.panels).forEach((k) => {
      if (PANELS.indexOf(k) === -1) warnings.push(`panels 里的「${k}」不是已知面板，会被忽略`)
    })
  }

  if (conf.blocks !== undefined) {
    if (!Array.isArray(conf.blocks)) throw bad('blocks 必须是数组')
    conf.blocks.forEach((b, i) => {
      if (!b || typeof b !== 'object') {
        warnings.push(`blocks[${i}] 不是对象`)
        return
      }
      if (!b.html) warnings.push(`blocks[${i}] 没有 html`)
      if (b.span !== undefined && [12, 8, 4].indexOf(Number(b.span)) === -1) {
        warnings.push(`blocks[${i}] 的 span 只认 12 / 8 / 4，已按 12 处理`)
      }
    })
  }

  // 函数型字段的返回值没法在这里预演（依赖浏览器里的 ctx），只提示一下
  const hasFn = (conf.kpis || []).some((k) => k && (isFn(k.value) || isFn(k.sub)))
  if (hasFn) warnings.push('kpis 里有函数字段，实际结果以概览页为准')

  return warnings
}

// ---------------------------------------------------------------- 对外接口

/** 读当前配置。文件不存在时回默认样板 */
function read() {
  let code = DEFAULT_CODE
  let custom = false
  let updatedAt = 0
  try {
    const stat = fs.statSync(FILE)
    code = fs.readFileSync(FILE, 'utf8')
    custom = true
    updatedAt = stat.mtimeMs
  } catch (e) {
    // 没配过，用默认
  }
  return { code, custom, updatedAt, defaultCode: DEFAULT_CODE }
}

/** 保存。先求值一遍，保证落盘的代码一定能跑通 */
function save(input) {
  const code = String((input && input.code) || '')
  if (!code.trim()) throw bad('代码不能为空；想恢复默认请点「恢复默认」')
  if (Buffer.byteLength(code, 'utf8') > MAX_BYTES) {
    throw bad(`配置超过 ${MAX_BYTES / 1024}KB，太长了`)
  }

  const warnings = check(evaluate(code))
  fs.writeFileSync(FILE, code, 'utf8')

  const stat = fs.statSync(FILE)
  return { size: stat.size, updatedAt: stat.mtimeMs, warnings }
}

/** 恢复默认：删掉文件，概览页回落到内置默认 */
function reset() {
  try {
    fs.unlinkSync(FILE)
  } catch (e) {
    // 本来就没有，直接成功
  }
  return { code: DEFAULT_CODE, custom: false, updatedAt: 0, defaultCode: DEFAULT_CODE }
}

module.exports = {
  read,
  save,
  reset,
  check,
  evaluate,
  SOURCES,
  PANELS,
  FILE,
  DEFAULT_CODE,
}
