/**
 * AI 分析记录（localStorage）。
 *
 * 统一存一份，不再按数据集拆分：每条记录自带 `keys`（参与分析的数据集 key 数组）。
 * 这样换数据集后，之前的问答记录还在，不会「选了别的数据就没历史了」。
 *
 * 为什么不用后端：这些是「本机浏览器里的提问记录」，和「开发记录」一样属于
 * 本地资产；后端重启就丢反而更合理。要跨设备再考虑落库。
 */

const KEY = 'aiAnalysis'
const LIMIT = 30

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
        window.localStorage.setItem(KEY, JSON.stringify(list))
    } catch (e) {
        // 配额满了就算了，记录不是关键路径，别让它把分析流程弄崩
    }
}

/** 所有历史记录，最新在前 */
export function listAnalysis() {
    return read()
}

/** 存一条，返回新记录。record 应带 keys / question / text / chart / facts / model / createdAt */
export function saveAnalysis(record) {
    const item = {
        id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        createdAt: Date.now(),
        ...record,
    }
    const list = [item, ...read()].slice(0, LIMIT)
    write(list)
    return item
}

export function removeAnalysis(id) {
    const list = read().filter((item) => item.id !== id)
    write(list)
    return list
}

export function clearAnalysis() {
    window.localStorage.removeItem(KEY)
}
