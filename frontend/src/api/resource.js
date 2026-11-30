import request from '@/utils/axios'

/**
 * 看板资源配置相关的接口。
 *
 * 素材 URL 返回的是相对路径（assets/xxx.png），前端按 axios 的 baseURL 拼成
 * 绝对地址再用 —— 写死 host 的话换端口/换域名就全废了。
 * 拼接逻辑集中在 assetUrl()，别散到各组件里。
 */

export function assetUrl(path) {
    if (!path) return ''
    if (/^(https?:)?\/\//.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
        return path
    }
    const base = request.defaults && request.defaults.baseURL
        ? request.defaults.baseURL
        : '/'
    // baseURL 是 http://localhost:6166/（带尾斜杠），这里保证只留一个
    return base.replace(/\/+$/, '') + '/' + String(path).replace(/^\/+/, '')
}

// ---------------------------------------------------------------- 素材库
export function assetList(params) {
    return request({ url: '/asset/list', method: 'post', data: params })
}

/**
 * 上传一张素材。
 * @param {object} input { name: 原文件名, dataUrl: base64 data URL }
 */
export function assetUpload(input) {
    return request({ url: '/asset/upload', method: 'post', data: input })
}

export function assetDel(params) {
    return request({ url: '/asset/del', method: 'post', data: params })
}

// ---------------------------------------------------------------- 数据集
/** 数据集分组名（按大屏分类，侧栏「数据存储」下拉用） */
export function dataGroups() {
    return request({ url: '/data/groups', method: 'get' })
}

/** 数据集清单（key/label/行数/字段），不带数据内容 */
export function dataCatalogs(params) {
    return request({ url: '/data/catalogs', method: 'post', data: params })
}

/** 分页查询单个数据集，最多返回 200 行 */
export function dataQuery(params) {
    return request({ url: '/data/query', method: 'post', data: params })
}

/** 整表数据，给图表组件用（后端有 LRU 缓存） */
export function dataGet(params) {
    return request({ url: '/data/get', method: 'get', params })
}
