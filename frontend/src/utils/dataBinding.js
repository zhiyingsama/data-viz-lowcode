/**
 * 图表「连接数据」的核心逻辑 —— 让图表直接吃后端数据集，不用手填数字。
 *
 * 绑定配置存在组件的 propValue.dataBinding 上，跟着大屏一起落盘：
 *   { dataset, datasetLabel, dimension, metrics: [], series, agg, sort, limit }
 *
 * 为什么这里不直接 import @/api/resource：
 *   编辑器和预览页走 axios(能连后端)，但导出的查看器(src/viewer)是脱离本站的，
 *   一旦 import 进来就会把 axios、router、store 全打进 viewer 包，还会在 file:// 下
 *   发起注定失败的请求。所以取数函数由外部注入(setRowLoader)，
 *   查看器只往缓存里塞数据(seedRows)然后跑同一套聚合。
 *
 * 结果写回组件的哪个字段由 applyBindResult() 按组件类型决定，
 * 组件本身完全不知道自己被绑定了 —— 它们读到的仍然是普通的 propValue。
 */

/** 数据集整表缓存：key -> rows。编辑器里多个图表绑同一个数据集时只发一次请求 */
const ROWS_CACHE = new Map()

/** 取数函数，默认没有 —— 由 main.js 注入(只有编辑器/预览需要真的联网) */
let rowLoader = null

/** 标签用大白话：同一组里有多行数字时，怎么合并成一个数 */
export const AGG_OPTIONS = [
    { value: 'sum', label: '加起来' },
    { value: 'avg', label: '取平均' },
    { value: 'count', label: '数个数' },
    { value: 'max', label: '取最大' },
    { value: 'min', label: '取最小' },
]

export const SORT_OPTIONS = [
    { value: 'none', label: '保持原顺序' },
    { value: 'desc', label: '从大到小' },
    { value: 'asc', label: '从小到大' },
]

/** 空绑定，属性面板初始化用 */
export function emptyBinding() {
    return {
        dataset: '',
        datasetLabel: '',
        dimension: '',
        metrics: [],
        series: '',
        agg: 'sum',
        sort: 'none',
        limit: 0,
    }
}

/** 这个组件是否接了数据 */
export function hasBinding(component) {
    const b = component && component.propValue && component.propValue.dataBinding
    return !!(b && b.dataset && b.dimension && Array.isArray(b.metrics) && b.metrics.length)
}

/** 绑定的一句话描述，属性面板和导出提示用（尽量口语，不出现「维度/指标/聚合」） */
export function bindingSummary(binding) {
    if (!binding || !binding.dataset) {
        return ''
    }
    const agg = (AGG_OPTIONS.find(o => o.value === binding.agg) || {}).label || binding.agg
    const metrics = (binding.metrics || []).join('、')
    const name = binding.datasetLabel || binding.dataset
    const parts = [`按「${binding.dimension}」分类`, `「${metrics}」${agg}`]
    if (binding.series) {
        parts.push(`再按「${binding.series}」拆开`)
    }
    return `${name}：${parts.join('，')}`
}

// ---------------------------------------------------------------- 取数与缓存

/** 注入取数实现 @param {(key:string)=>Promise<Array>} fn */
export function setRowLoader(fn) {
    rowLoader = fn
}

/** 查看器/离线导出用：把已经打包好的数据直接放进缓存，不发请求 */
export function seedRows(map) {
    if (!map || typeof map !== 'object') {
        return
    }
    Object.keys(map).forEach((key) => {
        if (Array.isArray(map[key])) {
            ROWS_CACHE.set(key, map[key])
        }
    })
}

export function clearRows() {
    ROWS_CACHE.clear()
}

export function cachedRows(key) {
    return ROWS_CACHE.has(key) ? ROWS_CACHE.get(key) : null
}

/** 取整表数据(带缓存)。没有注入 loader 时抛错，由调用方决定是否静默 */
export async function fetchRows(key) {
    if (!key) {
        throw new Error('没有选择数据集')
    }
    if (ROWS_CACHE.has(key)) {
        return ROWS_CACHE.get(key)
    }
    if (typeof rowLoader !== 'function') {
        throw new Error('当前环境取不到数据集')
    }
    const rows = await rowLoader(key)
    const list = Array.isArray(rows) ? rows : []
    ROWS_CACHE.set(key, list)
    return list
}

// ---------------------------------------------------------------- 聚合

function cellText(v) {
    if (v === null || v === undefined) {
        return ''
    }
    return String(v)
}

function toNumber(v) {
    if (v === null || v === undefined || v === '') {
        return null
    }
    if (typeof v === 'number') {
        return Number.isFinite(v) ? v : null
    }
    const n = Number(v)
    return Number.isFinite(n) ? n : null
}

function round2(n) {
    return Math.round(n * 100) / 100
}

/**
 * 按绑定把原始行聚合成图表能直接用的形状。
 *
 * @param {Array} rows 数据集整表
 * @param {Object} binding 绑定配置
 * @returns {{labels: string[], series: Array<{name:string, data:number[]}>}}
 */
export function aggregateRows(rows, binding) {
    const dim = binding && binding.dimension
    const metricList = ((binding && binding.metrics) || []).filter(Boolean)
    const seriesField = (binding && binding.series) || ''
    const agg = (binding && binding.agg) || 'sum'
    const result = { labels: [], series: [] }

    if (!dim || !metricList.length) {
        return result
    }

    let labels = []
    const labelSeen = new Set()
    const seriesOrder = []
    // 系列名 -> Map(label -> {sum,cnt,max,min})
    const groups = new Map()

    const bucketOf = (byLabel, label) => {
        let bucket = byLabel.get(label)
        if (!bucket) {
            bucket = {
                sum: metricList.map(() => 0),
                cnt: metricList.map(() => 0),
                max: metricList.map(() => null),
                min: metricList.map(() => null),
            }
            byLabel.set(label, bucket)
        }
        return bucket
    }

    const sourceRows = rows || []
    sourceRows.forEach((row) => {
        if (!row || typeof row !== 'object') {
            return
        }
        const label = cellText(row[dim])
        if (label === '') {
            return
        }
        const seriesName = seriesField ? cellText(row[seriesField]) : ''

        if (!labelSeen.has(label)) {
            labelSeen.add(label)
            labels.push(label)
        }
        if (!groups.has(seriesName)) {
            groups.set(seriesName, new Map())
            seriesOrder.push(seriesName)
        }
        const bucket = bucketOf(groups.get(seriesName), label)

        metricList.forEach((field, i) => {
            const n = toNumber(row[field])
            if (n === null) {
                return
            }
            bucket.cnt[i] += 1
            bucket.sum[i] += n
            if (bucket.max[i] === null || n > bucket.max[i]) {
                bucket.max[i] = n
            }
            if (bucket.min[i] === null || n < bucket.min[i]) {
                bucket.min[i] = n
            }
        })
    })

    const pick = (bucket, i) => {
        if (!bucket) {
            return 0
        }
        switch (agg) {
            case 'avg':
                return bucket.cnt[i] ? round2(bucket.sum[i] / bucket.cnt[i]) : 0
            case 'count':
                return bucket.cnt[i]
            case 'max':
                return bucket.max[i] === null ? 0 : round2(bucket.max[i])
            case 'min':
                return bucket.min[i] === null ? 0 : round2(bucket.min[i])
            default:
                return round2(bucket.sum[i])
        }
    }

    seriesOrder.forEach((seriesName) => {
        const byLabel = groups.get(seriesName)
        metricList.forEach((field, i) => {
            // 只有拆分系列时才把系列名拼进图例，否则指标字段名就是图例
            let name = field
            if (seriesField) {
                name = metricList.length > 1 && seriesName ? `${seriesName}·${field}` : (seriesName || field)
            }
            result.series.push({
                name,
                data: labels.map(label => pick(byLabel.get(label), i)),
            })
        })
    })

    // 排序按第一个系列的值来 —— 排行榜类图表最常用
    const sort = (binding && binding.sort) || 'none'
    if (sort !== 'none' && result.series.length) {
        const base = result.series[0].data
        const order = labels.map((_, i) => i)
        order.sort((a, b) => (sort === 'asc' ? base[a] - base[b] : base[b] - base[a]))
        labels = order.map(i => labels[i])
        result.series.forEach((s) => {
            s.data = order.map(i => s.data[i])
        })
    }

    const limit = Number((binding && binding.limit) || 0)
    if (limit > 0 && labels.length > limit) {
        labels = labels.slice(0, limit)
        result.series.forEach((s) => {
            s.data = s.data.slice(0, limit)
        })
    }

    result.labels = labels
    return result
}

// ---------------------------------------------------------------- 写回组件

/** 柱形/折线图：x 轴吃 labels，每个系列对应一个 editableTab */
function applyChart(p, result) {
    if (!p.data) {
        p.data = {}
    }
    const data = p.data
    data.x = result.labels.slice()

    const oldTabs = Array.isArray(data.editableTabs) ? data.editableTabs : []
    const template = oldTabs[0] || {}
    const tabs = result.series.map((s, i) => {
        const old = oldTabs[i] || template
        return {
            ...old,
            name: s.name,
            index: String(i + 1),
            type: old.type || 'bar',
            itemStyle: { ...(old.itemStyle || { color: '', barBorderRadius: [0, 0, 0, 0] }) },
            markPoint: old.markPoint || { data: [] },
            markLine: old.markLine || { data: [] },
            data: s.data.slice(),
        }
    })
    data.editableTabs = tabs

    if (p.style && p.style.legend) {
        // 原代码把整个 tab 对象塞进 legend.data，ECharts 只认名字，这里统一成字符串
        p.style.legend.data = tabs.map(t => t.name)
    }
    return true
}

function applyPie(p, result) {
    const series = p.series && p.series[0]
    if (!series) {
        return false
    }
    const first = result.series[0]
    series.data = result.labels.map((name, i) => ({ name, value: first ? first.data[i] : 0 }))
    if (p.legend) {
        p.legend.data = result.labels.slice()
    }
    return true
}

const PIE_LIKE = ['pie', 'funnel', 'gauge', 'liquidFill', 'wordCloud', 'map', 'geo']

function isCategoryAxis(axis) {
    return !!axis && typeof axis === 'object' && (!axis.type || axis.type === 'category')
}

/** 直接粘贴 option 的图表：改 xAxis.data 和各 series.data */
function applyEChartsCode(p, result) {
    let option
    try {
        option = JSON.parse(p.code)
    } catch (e) {
        return false
    }
    if (!option || typeof option !== 'object') {
        return false
    }

    const axes = Array.isArray(option.xAxis) ? option.xAxis : [option.xAxis]
    axes.forEach((axis) => {
        if (isCategoryAxis(axis)) {
            axis.data = result.labels.slice()
        }
    })

    let list = Array.isArray(option.series) ? option.series : []
    const firstType = list[0] && list[0].type
    // 模板只有一个系列但绑了多个指标：按指标复制系列，类型/样式沿用模板
    if (list.length === 1 && result.series.length > 1 && PIE_LIKE.indexOf(firstType) === -1) {
        list = result.series.map(s => ({ ...list[0], name: s.name, data: s.data.slice() }))
        option.series = list
    }

    list.forEach((s, i) => {
        if (!s || typeof s !== 'object') {
            return
        }
        const src = result.series[i] || result.series[0]
        if (!src) {
            return
        }
        if (PIE_LIKE.indexOf(s.type) !== -1) {
            s.data = result.labels.map((name, k) => ({ name, value: src.data[k] }))
            return
        }
        s.data = src.data.slice()
        if (!s.name) {
            s.name = src.name
        }
    })

    const hasPie = list.some(s => PIE_LIKE.indexOf(s.type) !== -1)
    if (option.legend && !hasPie) {
        option.legend.data = list.map(s => s.name).filter(Boolean)
    }

    p.code = JSON.stringify(option, null, 2)
    return true
}

/** DataV 的几款图表：config 是 JSON 文本，改里面的 data/number */
const DV_DATA_TAGS = ['DvScrollRankingBoard', 'DvCapsuleChart', 'DvActiveRingChart', 'DvConicalColumnChart']

function applyDvWidget(p, result) {
    let config
    try {
        config = JSON.parse(p.config)
    } catch (e) {
        return false
    }
    if (!config || typeof config !== 'object') {
        return false
    }
    const first = result.series[0]
    const values = first ? first.data : []

    if (p.dvTag === 'DvDigitalFlop') {
        const total = values.reduce((sum, v) => sum + (Number(v) || 0), 0)
        config.number = [round2(total)]
    } else if (DV_DATA_TAGS.indexOf(p.dvTag) !== -1) {
        config.data = result.labels.map((name, i) => ({ name, value: values[i] || 0 }))
    } else {
        return false
    }
    p.config = JSON.stringify(config, null, 2)
    return true
}

/**
 * 把聚合结果写回组件。不认识的组件类型返回 false，调用方据此报「这个组件不支持」。
 */
export function applyBindResult(component, result) {
    const p = component && component.propValue
    if (!p || !result) {
        return false
    }
    switch (component.component) {
        case 'Chart':
            return applyChart(p, result)
        case 'Pie':
        case 'PieY':
            return applyPie(p, result)
        case 'EChartsCode':
            return applyEChartsCode(p, result)
        case 'DvWidget':
            return applyDvWidget(p, result)
        default:
            return false
    }
}

/** 单个组件：拉数据 → 聚合 → 写回 */
export async function resolveComponent(component) {
    if (!hasBinding(component)) {
        return false
    }
    const binding = component.propValue.dataBinding
    const rows = await fetchRows(binding.dataset)
    return applyBindResult(component, aggregateRows(rows, binding))
}

/**
 * 批量解析（打开大屏 / 预览 / 导出时调）。
 * 失败不抛错：保留组件里上一次写好的数据，不至于整块大屏白屏。
 *
 * @returns {Promise<{total:number, ok:number, failed:number, errors:string[]}>}
 */
export async function resolveAll(components) {
    const list = (components || []).filter(hasBinding)
    const stat = { total: list.length, ok: 0, failed: 0, errors: [] }
    if (!list.length) {
        return stat
    }

    const keys = []
    list.forEach((c) => {
        const key = c.propValue.dataBinding.dataset
        if (keys.indexOf(key) === -1) {
            keys.push(key)
        }
    })
    await Promise.all(keys.map(key => fetchRows(key).catch((e) => {
        stat.errors.push(`${key}: ${e && e.message ? e.message : e}`)
    })))

    list.forEach((component) => {
        const binding = component.propValue.dataBinding
        const rows = cachedRows(binding.dataset)
        if (!rows) {
            stat.failed++
            return
        }
        try {
            if (applyBindResult(component, aggregateRows(rows, binding))) {
                stat.ok++
            } else {
                stat.failed++
            }
        } catch (e) {
            stat.failed++
            stat.errors.push(`${binding.dataset}: ${e && e.message ? e.message : e}`)
        }
    })
    return stat
}

/** 画布里所有绑定用到哪些数据集（导出时据此挑要打包的文件） */
export function collectDatasetKeys(components) {
    const keys = []
    const list = components || []
    list.forEach((c) => {
        if (hasBinding(c)) {
            const key = c.propValue.dataBinding.dataset
            if (keys.indexOf(key) === -1) {
                keys.push(key)
            }
        }
    })
    return keys
}
