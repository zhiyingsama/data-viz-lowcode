import request, { longService } from '@/utils/axios'

/**
 * 采集任务（后端 lib/crawler.js 是内存实现，不会真的抓数据）。
 * 返回 res.data = { summary, tasks }。
 */
export function crawlerStatus() {
    return request({ url: '/crawler/status', method: 'get' })
}

/** 立刻跑一次。任务停用时后端回 4004，拦截器会弹提示。 */
export function crawlerRun(id) {
    return request({ url: '/crawler/run', method: 'post', data: { id } })
}

/** 启用 / 停用 */
export function crawlerToggle(id) {
    return request({ url: '/crawler/toggle', method: 'post', data: { id } })
}

// ---------------------------------------------------------------- 爬虫库（真爬虫）
// 注意和上面三个是两套：上面读的是 lib/crawler.js 的内存模拟任务表，
// 下面两个接的是 lib/spider.js，会真的去 xl.16888.com 抓。

/** 爬虫定义 + 每个榜单上次抓到的摘要 + 运行记录（不含抓取到的行数据） */
export function spiderList() {
    return request({ url: '/crawler/spiders', method: 'get' })
}

/**
 * 抓一个或多个销量榜。
 *
 * 后端会去 https://xl.16888.com 逐页抓取，5 个榜全量约 33 个页面、15~40 秒，
 * 默认实例的 5 秒 timeout 必挂，所以必须走 longService（120 秒）。
 * params: { ids: string[], maxPages: number(0=全部), save: boolean, sample: number }
 */
export function spiderRun(params) {
    return longService({ url: '/crawler/spiders/run', method: 'post', data: params })
}

// ---------------------------------------------------------------- 自定义爬虫
// 用户在页面上写的爬虫存 backend/.my-spiders.json（已 gitignore），
// 解析代码在 node 的 vm 里跑，3 秒超时。抓取逻辑和内置爬虫共用一套。

/** 原始定义（含解析代码），新建/编辑对话框用 */
export function spiderCustomList() {
    return request({ url: '/crawler/spiders/custom', method: 'get' })
}

/** 新增或覆盖。后端会校验 id / 数据集 key / 代码语法，出错回 400 */
export function spiderCustomSave(spider) {
    return request({ url: '/crawler/spiders/custom/save', method: 'post', data: { spider } })
}

export function spiderCustomDel(id) {
    return request({ url: '/crawler/spiders/custom/del', method: 'post', data: { id } })
}

/** 试跑：真抓一页，把代码喂给它，回前 20 行。不写数据集 */
export function spiderCustomTest(params) {
    return longService({ url: '/crawler/spiders/custom/test', method: 'post', data: params })
}
