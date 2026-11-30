import request from '@/utils/axios'

/**
 * 概览页配置（「系统 → 概览配置」）。
 * 读回来的是源码文本，不是求值结果 —— 配置里允许写函数，前端自己求值。
 */
export function overviewConfigGet() {
    return request({ url: '/overview/config', method: 'get' })
}

export function overviewConfigSave(params) {
    return request({ url: '/overview/config/save', method: 'post', data: params })
}

export function overviewConfigReset() {
    return request({ url: '/overview/config/reset', method: 'post' })
}
