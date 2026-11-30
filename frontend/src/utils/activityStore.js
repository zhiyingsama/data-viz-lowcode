/**
 * 系统改动流水（本地）。
 *
 * 「近期改动」卡片读这里 —— 它记的是**整个系统内容**的变动：大屏的新建/保存/
 * 重命名/复制/删除、素材上传删除、采集任务执行，而不是编辑器内部的撤销历史
 * （那是 snapshot 模块的事）。
 *
 * 只存在 localStorage，不上后端：自用场景够用，也不会因为后端没起就丢记录。
 * 同类同目标的操作在 5 分钟内合并成一条（带 count），否则拖一次组件保存三次
 * 就能把列表刷满。
 */

const KEY = 'activityLog'
const MAX = 120
const MERGE_WINDOW = 5 * 60 * 1000

function read() {
    try {
        const raw = window.localStorage.getItem(KEY)
        const list = raw ? JSON.parse(raw) : []
        return Array.isArray(list) ? list : []
    } catch (e) {
        return []
    }
}

function write(list) {
    try {
        window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)))
    } catch (e) {
        // 配额满了就丢掉最旧的一半再写一次，日志不该挡着正常保存
        try {
            window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, Math.floor(MAX / 2))))
        } catch (e2) {
            /* 实在写不进去就算了 */
        }
    }
}

function newId() {
    return `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

/**
 * 记一条改动。
 * @param {object} input
 * @param {string} input.type   机器可读的类型，见 ACTIVITY_META 的 key
 * @param {string} input.title  一句话描述，直接展示在列表里
 * @param {string} [input.detail] 次要说明
 * @param {string} [input.target] 合并用的目标标识（一般是大屏 id / 素材名）
 * @param {string} [input.link]  点击要跳的路由名
 * @param {object} [input.query] 跳转带的 query
 */
export function recordActivity({ type, title, detail = '', target = '', link = '', query = null }) {
    const list = read()
    const now = Date.now()
    const head = list[0]
    if (
        head
        && head.type === type
        && head.target === target
        && now - (head.at || 0) < MERGE_WINDOW
    ) {
        head.at = now
        head.title = title
        head.detail = detail
        head.count = (head.count || 1) + 1
        write(list)
        return
    }
    list.unshift({
        id: newId(),
        type,
        title,
        detail,
        target,
        link,
        query,
        count: 1,
        at: now,
    })
    write(list)
}

/** 最近的改动，默认 8 条 */
export function listActivity(limit = 8) {
    return read().slice(0, limit)
}

export function countActivity() {
    return read().length
}

export function clearActivity() {
    try {
        window.localStorage.removeItem(KEY)
    } catch (e) {
        /* ignore */
    }
}

/** 图标与配色，页面直接用，避免在模板里堆 if */
export const ACTIVITY_META = {
    'dashboard.create': { icon: 'el-icon-plus', color: 'var(--dv-green-2)' },
    'dashboard.save': { icon: 'el-icon-folder-checked', color: 'var(--dv-green)' },
    'dashboard.rename': { icon: 'el-icon-edit', color: 'var(--dv-blue)' },
    'dashboard.duplicate': { icon: 'el-icon-document-copy', color: 'var(--dv-violet)' },
    'dashboard.remove': { icon: 'el-icon-delete', color: 'var(--dv-danger)' },
    'asset.upload': { icon: 'el-icon-upload2', color: 'var(--dv-gold)' },
    'asset.remove': { icon: 'el-icon-delete', color: 'var(--dv-danger)' },
    'crawler.run': { icon: 'el-icon-refresh', color: 'var(--dv-warn)' },
}
