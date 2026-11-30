/**
 * 大屏资产库（本地存储版）。
 *
 * 这里是「我的大屏」唯一的数据出入口，页面和编辑器都不要直接碰 localStorage。
 *
 * 存储结构：
 *   localStorage['dashboards']        —— 列表元信息（名称/缩略图/尺寸/时间），小、读得频繁
 *   localStorage['dashboard:<id>']   —— 单个大屏的画布数据，大、只在打开时读
 *
 * 拆成两层是因为列表页要一次拿全部，而画布数据每份几十 KB 到几百 KB，
 * 塞在一起的话每次保存都要重写整张表，很容易撞 localStorage 的 5MB 配额。
 *
 * 旧版本只有「一块画布」（canvasData / canvasStyle 两个键）。首次访问会把它
 * 迁移成一条大屏记录，旧键保留不删，出问题还能手工找回。
 */

import { recordActivity } from './activityStore'

const META_KEY = 'dashboards'
const LEGACY_DATA_KEY = 'canvasData'
const LEGACY_STYLE_KEY = 'canvasStyle'

const payloadKey = id => `dashboard:${id}`

let seeded = false

function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
}

function readJSON(key, fallback) {
    try {
        const raw = window.localStorage.getItem(key)
        if (!raw) {
            return fallback
        }
        return JSON.parse(raw)
    } catch (e) {
        return fallback
    }
}

function writeJSON(key, value) {
    window.localStorage.setItem(key, JSON.stringify(value))
}

function newId() {
    return `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

/** 新建大屏时的画布默认值。不写死任何图片地址 —— 旧版的 xingkong.png 早就删了。 */
export function defaultCanvasStyle() {
    return {
        width: 1920,
        height: 1080,
        scale: 100,
        color: '#000',
        opacity: 1,
        background: 'rgba(0, 0, 0, 0)',
        fontSize: 14,
        backgroundColor: '#000',
        url: '',
    }
}

function readMetas() {
    const metas = readJSON(META_KEY, [])
    return Array.isArray(metas) ? metas : []
}

function writeMetas(metas) {
    writeJSON(META_KEY, metas)
}

function buildMeta(id, name, payload) {
    const style = payload.canvasStyleData || defaultCanvasStyle()
    const components = payload.componentData || []
    const now = Date.now()
    return {
        id,
        name,
        thumb: '',
        width: style.width || 1920,
        height: style.height || 1080,
        count: components.length,
        createdAt: now,
        updatedAt: now,
    }
}

/**
 * 把旧版单画布数据迁移成一条大屏记录。可重复调用，只在第一次真正生效。
 * 迁移完写上 `dashboards: []` 作为「已完成」的标记，所以空列表也不会重复迁移。
 */
export function ensureSeed() {
    if (seeded) {
        return
    }
    seeded = true

    if (Array.isArray(readJSON(META_KEY, null))) {
        return
    }

    const legacyData = readJSON(LEGACY_DATA_KEY, null)
    if (!legacyData) {
        writeMetas([])
        return
    }

    const payload = {
        componentData: Array.isArray(legacyData) ? legacyData : [],
        canvasStyleData: readJSON(LEGACY_STYLE_KEY, defaultCanvasStyle()),
    }
    const meta = buildMeta(newId(), '我的第一个大屏', payload)
    // 旧数据没有更新时间的概念，用创建时间兜底，免得列表排序时跳到最末
    writeJSON(payloadKey(meta.id), payload)
    writeMetas([meta])
}

/** 全部大屏，按最近编辑倒序 */
export function listDashboards() {
    ensureSeed()
    return readMetas()
        .slice()
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
}

export function getMeta(id) {
    ensureSeed()
    if (!id) {
        return null
    }
    const meta = readMetas().find(item => item.id === id)
    return meta ? { ...meta } : null
}

/** 读画布数据。返回的是深拷贝，调用方随便改都不会污染存储。 */
export function loadDashboard(id) {
    ensureSeed()
    if (!id) {
        return null
    }
    const payload = readJSON(payloadKey(id), null)
    if (!payload) {
        return null
    }
    return {
        componentData: payload.componentData || [],
        canvasStyleData: { ...defaultCanvasStyle(), ...(payload.canvasStyleData || {}) },
    }
}

export function createDashboard({ name, componentData, canvasStyleData } = {}) {
    ensureSeed()
    const payload = {
        componentData: clone(componentData || []),
        canvasStyleData: { ...defaultCanvasStyle(), ...(canvasStyleData || {}) },
    }
    const meta = buildMeta(newId(), name || suggestName(), payload)
    writeJSON(payloadKey(meta.id), payload)
    writeMetas([meta, ...readMetas()])
    recordActivity({
        type: 'dashboard.create',
        title: `新建了「${meta.name}」`,
        detail: `${meta.width}×${meta.height}`,
        target: meta.id,
        link: 'dragHomeIndex',
        query: { id: meta.id },
    })
    return { ...meta }
}

/**
 * 保存画布。thumb 传空字符串时保留原有缩略图 —— 截图失败不该把已有封面弄丢。
 * 配额超限会抛异常，由调用方提示用户。
 */
export function saveDashboard(id, { componentData, canvasStyleData, thumb } = {}) {
    ensureSeed()
    const metas = readMetas()
    const index = metas.findIndex(item => item.id === id)
    if (index === -1) {
        return null
    }

    const payload = {
        componentData: clone(componentData || []),
        canvasStyleData: { ...defaultCanvasStyle(), ...(canvasStyleData || {}) },
    }
    writeJSON(payloadKey(id), payload)

    const meta = metas[index]
    meta.updatedAt = Date.now()
    meta.count = payload.componentData.length
    meta.width = payload.canvasStyleData.width
    meta.height = payload.canvasStyleData.height
    const prevThumb = meta.thumb
    if (thumb) {
        meta.thumb = thumb
    }
    try {
        writeMetas(metas)
    } catch (e) {
        // 960px 的封面比旧版 480px 大好几倍，大屏多了可能撞 5MB 配额。
        // 退回旧封面再写一次 —— 宁可封面糊一点，也不能让整块大屏保存失败。
        if (!thumb) {
            throw e
        }
        meta.thumb = prevThumb
        writeMetas(metas)
    }
    recordActivity({
        type: 'dashboard.save',
        title: `保存了「${meta.name}」`,
        detail: `${meta.count} 个组件 · ${meta.width}×${meta.height}`,
        target: id,
        link: 'dragHomeIndex',
        query: { id },
    })
    return { ...meta }
}

export function renameDashboard(id, name) {
    ensureSeed()
    const next = String(name || '').trim()
    if (!next) {
        return null
    }
    const metas = readMetas()
    const target = metas.find(item => item.id === id)
    if (!target) {
        return null
    }
    // 重命名不动 updatedAt，否则改个名字就把大屏顶到「最近编辑」第一位，很反直觉
    const oldName = target.name
    target.name = next
    writeMetas(metas)
    recordActivity({
        type: 'dashboard.rename',
        title: `「${oldName}」改名为「${next}」`,
        target: id,
        link: 'dragHomeIndex',
        query: { id },
    })
    return { ...target }
}

export function duplicateDashboard(id) {
    ensureSeed()
    const source = getMeta(id)
    const payload = loadDashboard(id)
    if (!source || !payload) {
        return null
    }
    const copy = buildMeta(newId(), `${source.name} 副本`, payload)
    copy.thumb = source.thumb || ''
    writeJSON(payloadKey(copy.id), payload)
    writeMetas([copy, ...readMetas()])
    recordActivity({
        type: 'dashboard.duplicate',
        title: `复制出「${copy.name}」`,
        detail: `源自「${source.name}」`,
        target: copy.id,
        link: 'dragHomeIndex',
        query: { id: copy.id },
    })
    return { ...copy }
}

export function removeDashboard(id) {
    ensureSeed()
    const metas = readMetas()
    const target = metas.find(item => item.id === id)
    const next = metas.filter(item => item.id !== id)
    if (next.length === metas.length) {
        return false
    }
    writeMetas(next)
    // 画布数据单独存，也要一起清，否则删掉的大屏会一直占着几 MB
    window.localStorage.removeItem(payloadKey(id))
    recordActivity({
        type: 'dashboard.remove',
        title: `删除了「${target ? target.name : id}」`,
        target: id,
    })
    return true
}

/** 取一个没被用过的默认名字：未命名大屏 1 / 2 / 3 ... */
export function suggestName() {
    ensureSeed()
    const used = new Set(readMetas().map(item => item.name))
    let n = 1
    while (used.has(`未命名大屏 ${n}`)) {
        n++
    }
    return `未命名大屏 ${n}`
}

// ------------------------------------------------------------ 导出大屏的临时预览
//
// 「我的大屏 → 本地目录」里点开一个导出的文件夹时,磁盘句柄只在那一个页面有效,
// 预览页(新标签页)根本拿不到文件。所以这里把导出的画布数据搬进 localStorage,
// 预览页凭一个短 key 取回来渲染。
//
// 这些键不属于「我的大屏」资产:不会出现在列表里,也不会写进 dashboards 元信息。
// 每次写入顺手只留最近几份,免得长期使用把 5MB 配额吃光。

const EXPORTED_PREFIX = 'exported:'
const EXPORTED_KEEP = 5

export function saveExportedPreview({ componentData, canvasStyleData, datasets } = {}) {
    const key = `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    const payload = {
        componentData: clone(componentData || []),
        canvasStyleData: { ...defaultCanvasStyle(), ...(canvasStyleData || {}) },
        datasets: datasets || null,
        savedAt: Date.now(),
    }
    writeJSON(EXPORTED_PREFIX + key, payload)
    pruneExportedPreviews()
    return key
}

export function loadExportedPreview(key) {
    if (!key) {
        return null
    }
    const payload = readJSON(EXPORTED_PREFIX + key, null)
    if (!payload) {
        return null
    }
    return {
        componentData: payload.componentData || [],
        canvasStyleData: { ...defaultCanvasStyle(), ...(payload.canvasStyleData || {}) },
        datasets: payload.datasets || null,
    }
}

export function removeExportedPreview(key) {
    if (key) {
        window.localStorage.removeItem(EXPORTED_PREFIX + key)
    }
}

function pruneExportedPreviews() {
    try {
        const keys = []
        for (let i = 0; i < window.localStorage.length; i++) {
            const k = window.localStorage.key(i)
            if (k && k.indexOf(EXPORTED_PREFIX) === 0) {
                keys.push(k)
            }
        }
        keys
            .map(k => ({ k, at: (readJSON(k, null) || {}).savedAt || 0 }))
            .sort((a, b) => b.at - a.at)
            .slice(EXPORTED_KEEP)
            .forEach(({ k }) => window.localStorage.removeItem(k))
    } catch (e) {
        // localStorage 不可用时无所谓,预览数据本来就是个缓存
    }
}
