import { longService } from '@/utils/axios'

/**
 * AI 数据分析接口。
 *
 * 走 longService 而不是默认实例：默认实例 5 秒超时，AI 一次要几十秒。
 * key 只在后端（backend/.env.local），这里发出去的请求里没有任何密钥。
 */

/** 后端是否配了 key、当前用哪些模型 */
export function aiStatus() {
    return longService({ url: '/ai/status', method: 'get' })
}

/**
 * 一次分析。
 * @param {{key:string, question:string, history?:Array<{role:string,content:string}>}} params
 * @returns 后端信封 { code, msg, data: { text, chart, facts, model, warning } }
 */
export function aiAnalyze(params) {
    return longService({ url: '/ai/analyze', method: 'post', data: params })
}

/**
 * 逐个探测模型链：能不能请求、延迟多少、吞吐多少。
 * 一次探测会对每个模型发一条极短请求，免费额度有限，别频繁点。
 */
export function aiProbe() {
    return longService({ url: '/ai/probe', method: 'post' })
}

// ---------------------------------------------------------------- 服务商管理
// key 仍然只在后端：保存时写进 backend/.ai-providers.json，列表只回末四位。

/** 服务商列表 + 当前生效的是哪条 */
export function aiProviderList() {
    return longService({ url: '/ai/providers', method: 'get' })
}

/** 新增/更新一条；apiKey 留空表示保留原 key */
export function aiProviderSave(data) {
    return longService({ url: '/ai/providers/save', method: 'post', data })
}

export function aiProviderDel(id) {
    return longService({ url: '/ai/providers/del', method: 'post', data: { id } })
}

export function aiProviderActivate(id) {
    return longService({ url: '/ai/providers/activate', method: 'post', data: { id } })
}

/** 真发一次极短请求测连通性；可带表单里还没保存的值 */
export function aiProviderTest(data) {
    return longService({ url: '/ai/providers/test', method: 'post', data })
}

/** 拉服务商的模型清单（GET {baseUrl}/models） */
export function aiProviderModels(params) {
    return longService({ url: '/ai/providers/models', method: 'get', params })
}
