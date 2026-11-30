/**
 * 数据集仓库 —— 读 backend/data/*.json，供「数据存储」页浏览，
 * 后续搬 car 大屏时也从这里取数。
 *
 * 为什么按需加载：
 *   data/ 下 19 个文件共 19MB，全量 JSON.parse 一次约 200~400MB RSS。
 *   一次只看一个数据集，就只解一个；解完缓存住，翻页搜索不再重复 parse。
 *
 * 为什么用 LRU 而不是全缓存：
 *   用户连续点几个数据集就会顶掉内存，本机跑着还要留内存给 dev server。
 */

const fs = require('node:fs')
const path = require('node:path')

const DATA_DIR = path.join(__dirname, '..', 'data')

// 同时驻留内存的数据集个数。单个最大 6.4MB，4 个约 30MB 原始文本，够用。
const CACHE_LIMIT = 4

/** 中文标签（沿用 car 项目 DataManager.vue 的叫法） */
const LABELS = {
  brandSalesMonthly: '品牌月度销量',
  carSales: '轿车销量（快照）',
  carSalesMonthly: '轿车月度销量',
  evSales: '新能源销量（快照）',
  evSalesMonthly: '新能源月度销量',
  styleSales: '车型销量（快照）',
  styleSalesMonthly: '车型月度销量',
  suvSales: 'SUV销量（快照）',
  suvSalesMonthly: 'SUV月度销量',
  factorySales: '厂商销量（快照）',
  brandSales2020: '品牌销量 2020',
  brandSales2021: '品牌销量 2021',
  brandSales2022: '品牌销量 2022',
  brandSales2023: '品牌销量 2023',
  brandSales2024: '品牌销量 2024',
  brandSales2025: '品牌销量 2025',
  brandSales2026: '品牌销量 2026',
  world: '世界地图（TopoJSON）',
  world_geo: '世界地图（GeoJSON）',
  // 爬虫库（lib/spider.js）抓下来的当月榜单，覆盖写同名文件
  brandSalesLive: '汽车品牌销量（实时榜）',
  carSalesLive: '轿车销量（实时榜）',
  evSalesLive: '电动车销量（实时榜）',
  suvSalesLive: 'SUV销量（实时榜）',
  styleSalesLive: '车型销量（实时榜）',
}

/**
 * 数据集归属（按大屏分类）。
 *
 * 前端「数据存储」侧栏的下拉就是按这里分组的：值 = 大屏名。
 * 没在这里列出的文件一律落到 DEFAULT_GROUP，所以往 data/ 丢新文件
 * 不用改代码也能看见；想拆到别的分组，加一行 `key: '大屏名'` 即可。
 */
const DEFAULT_GROUP = '汽车销售数据分析'
const GROUPS = {
  // 例：world: '公共地图数据',
}

function groupOf(key) {
  return GROUPS[key] || DEFAULT_GROUP
}

/**
 * 只返回分组名，不解析任何数据文件（侧栏每次进页面都要调，必须轻量）。
 * 顺序：DEFAULT_GROUP 在最前，其余按 GROUPS 里出现的先后。
 */
function groups() {
  const names = []
  const seen = new Set()
  const push = (name) => {
    if (!name || seen.has(name)) return
    seen.add(name)
    names.push(name)
  }
  push(DEFAULT_GROUP)
  Object.keys(GROUPS).forEach((key) => push(GROUPS[key]))
  return names
}

/** 字段中文化，表格列头比原始 key 可读 */
const FIELD_LABELS = {
  month: '月份',
  rank: '排名',
  manufacturer: '厂商 / 品牌',
  model: '车型',
  sales: '销量',
  share: '占比',
  country: '国家',
  price: '价格',
  logo: '车标',
}

// Map 是 key → {rows, at}，按插入顺序当 LRU 用
const cache = new Map()

function keyOf(fileName) {
  return String(fileName).replace(/\.json$/i, '')
}

function fileOf(key) {
  // key 只允许字母数字下划线，直接堵死路径穿越
  if (!/^[A-Za-z0-9_-]+$/.test(key)) return null
  const abs = path.join(DATA_DIR, `${key}.json`)
  const root = path.resolve(DATA_DIR)
  if (!path.resolve(abs).startsWith(root + path.sep)) return null
  return abs
}

function touch(key, entry) {
  cache.delete(key)
  cache.set(key, entry)
  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    cache.delete(oldest)
  }
}

/** 取数据集内容（带 LRU 缓存） */
function load(key) {
  const hit = cache.get(key)
  if (hit) {
    touch(key, hit)
    return hit.rows
  }

  const file = fileOf(key)
  if (!file || !fs.existsSync(file)) return null

  const rows = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (!Array.isArray(rows)) return null // 地图那种对象结构不进表格

  touch(key, { rows, at: Date.now() })
  return rows
}

/** 扫一遍 data/ 目录出数据集清单（不加载内容，只读文件头信息） */
function catalogs() {
  if (!fs.existsSync(DATA_DIR)) return []

  return fs
    .readdirSync(DATA_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const key = keyOf(f)
      const abs = path.join(DATA_DIR, f)
      let rows = null
      let fields = null
      let kind = 'json'

      const cached = cache.get(key)
      if (cached) {
        rows = cached.rows
      } else {
        // 清单只需要行数和字段，读进来解析一次；小文件代价可忽略，
        // 大文件（styleSalesMonthly 6.4MB）解析一次约 100ms，只在首屏发生
        try {
          const parsed = JSON.parse(fs.readFileSync(abs, 'utf8'))
          if (Array.isArray(parsed)) rows = parsed
        } catch (e) {
          kind = 'broken'
        }
      }

      if (Array.isArray(rows)) {
        kind = 'table'
        fields = rows.length && rows[0] && typeof rows[0] === 'object' ? Object.keys(rows[0]) : []
      } else if (kind !== 'broken') {
        kind = 'geo'
      }

      return {
        key,
        label: LABELS[key] || key,
        group: groupOf(key),
        kind,
        rows: Array.isArray(rows) ? rows.length : null,
        fields: fields || [],
        size: fs.statSync(abs).size,
      }
    })
    .sort((a, b) => a.key.localeCompare(b.key))
}

/**
 * 分页查询。
 * @param {object} params { key, page, pageSize, keyword, field }
 * @returns {{list:Array,total:number,fields:Array,columns:Array}|null} 数据集不存在返回 null
 */
function query(params = {}) {
  const key = params.key
  const rows = load(key)
  if (rows === null) return null

  const fields = rows.length && rows[0] && typeof rows[0] === 'object' ? Object.keys(rows[0]) : []
  const columns = fields.map((f) => ({ key: f, label: FIELD_LABELS[f] || f }))

  let list = rows
  const keyword = String(params.keyword || '').trim().toLowerCase()

  if (keyword) {
    // 指定字段搜（下拉选的列），否则全字段
    if (params.field && fields.includes(params.field)) {
      list = rows.filter((r) => String(r[params.field] == null ? '' : r[params.field]).toLowerCase().includes(keyword))
    } else {
      list = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(keyword))
    }
  }

  const pageSize = Math.min(Math.max(Number(params.pageSize) || 20, 1), 200)
  const page = Math.max(Number(params.page) || 1, 1)
  const start = (page - 1) * pageSize

  return {
    list: list.slice(start, start + pageSize),
    total: list.length,
    page,
    pageSize,
    fields,
    columns,
  }
}

/** 取整个数据集（给后续搬大屏的图表组件直接喂） */
function all(key) {
  return load(key)
}

/**
 * 丢掉某个数据集的缓存。
 * 爬虫（lib/spider.js）覆盖写 data/<key>.json 之后必须调一次，
 * 否则本进程里读到的还是抓取前的旧数据。
 */
function invalidate(key) {
  cache.delete(key)
}

/**
 * 运行时补一个中文名。自定义爬虫（lib/mySpiders.js）的数据集没法预先写进
 * LABELS 常量，存盘/启动时调一次，不然「数据存储」里只显示裸露的 key。
 */
function setLabel(key, label) {
  if (!key || !label) return
  LABELS[key] = String(label)
}

module.exports = {
  catalogs, groups, query, all, invalidate, setLabel, DATA_DIR, LABELS, FIELD_LABELS, DEFAULT_GROUP,
}
