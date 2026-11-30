/**
 * 采集任务表（演示用内存实现）。
 *
 * 这个仓库里没有真正的爬虫 —— 这里只维护一份任务状态，让「爬虫运行状态」
 * 卡片有真实接口可读。run() 只把任务标成 running，过 RUN_MS 后自动变成功、
 * 累加行数，全程不发任何网络请求，重启服务即回到种子状态。
 *
 * 接真爬虫时，替换 run() 的实现即可，status() 的形状不用改。
 */

/** 模拟一次采集要跑多久（毫秒） */
const RUN_MS = 4000

const day = 24 * 60 * 60 * 1000

function atHour(hour, offsetDays = 0) {
    const d = new Date()
    d.setHours(hour, 0, 0, 0)
    d.setDate(d.getDate() + offsetDays)
    return d.getTime()
}

/** 下一次凌晨 2 点 */
function nextDaily(hour = 2) {
    const now = Date.now()
    const today = atHour(hour)
    return today > now ? today : atHour(hour, 1)
}

let seq = 0
const makeId = () => `c${++seq}`

const tasks = [
    {
        id: makeId(),
        name: '品牌月度销量',
        source: '汽车销量榜',
        dataset: 'brandSalesMonthly',
        cron: '每天 02:00',
        enabled: true,
        status: 'success',
        lastRun: atHour(2) - day,
        duration: 12400,
        rows: 1860,
        delta: 0,
        error: '',
    },
    {
        id: makeId(),
        name: '轿车月度销量',
        source: '乘联会',
        dataset: 'carSalesMonthly',
        cron: '每天 02:10',
        enabled: true,
        status: 'success',
        lastRun: atHour(2) - day,
        duration: 9800,
        rows: 2430,
        delta: 0,
        error: '',
    },
    {
        id: makeId(),
        name: '新能源月度销量',
        source: '乘联会',
        dataset: 'evSalesMonthly',
        cron: '每天 02:20',
        enabled: true,
        status: 'failed',
        lastRun: Date.now() - 3 * 60 * 60 * 1000,
        duration: 2100,
        rows: 1180,
        delta: 0,
        error: '源站返回 503，下次重试',
    },
    {
        id: makeId(),
        name: 'SUV 月度销量',
        source: '汽车销量榜',
        dataset: 'suvSalesMonthly',
        cron: '每天 02:30',
        enabled: true,
        status: 'success',
        lastRun: Date.now() - 26 * 60 * 60 * 1000,
        duration: 7600,
        rows: 940,
        delta: 0,
        error: '',
    },
    {
        id: makeId(),
        name: '车型销量快照',
        source: '汽车之家',
        dataset: 'styleSales',
        cron: '每 6 小时',
        enabled: false,
        status: 'paused',
        lastRun: Date.now() - 2 * day,
        duration: 5400,
        rows: 620,
        delta: 0,
        error: '',
    },
    {
        id: makeId(),
        name: '世界地图边界',
        source: 'DataV.GeoAtlas',
        dataset: 'world_geo',
        cron: '每周一 03:00',
        enabled: true,
        status: 'success',
        lastRun: Date.now() - 5 * day,
        duration: 33000,
        rows: 177,
        delta: 0,
        error: '',
    },
]

/** 运行中的任务到点自动收尾 —— 没有定时器，靠每次读状态时结算 */
function settle(task) {
    if (task.status !== 'running') {
        return
    }
    if (Date.now() - task.startedAt < RUN_MS) {
        return
    }
    task.status = 'success'
    task.lastRun = Date.now()
    task.duration = RUN_MS
    task.rows += task.delta
    task.error = ''
    task.delta = 0
    task.startedAt = 0
}

function decorate(task) {
    return {
        id: task.id,
        name: task.name,
        source: task.source,
        dataset: task.dataset,
        cron: task.cron,
        enabled: task.enabled,
        status: task.status,
        lastRun: task.lastRun || 0,
        duration: task.duration || 0,
        rows: task.rows,
        delta: task.delta || 0,
        error: task.error,
        nextRun: task.enabled && task.status !== 'running' ? nextDaily(2) : 0,
    }
}

/** 总览 + 明细 */
function status() {
    tasks.forEach(settle)
    const summary = {
        total: tasks.length,
        running: tasks.filter((t) => t.status === 'running').length,
        success: tasks.filter((t) => t.status === 'success').length,
        failed: tasks.filter((t) => t.status === 'failed').length,
        paused: tasks.filter((t) => t.status === 'paused').length,
        rows: tasks.reduce((sum, t) => sum + t.rows, 0),
        lastRun: tasks.reduce((max, t) => Math.max(max, t.lastRun || 0), 0),
    }
    return { summary, tasks: tasks.map(decorate) }
}

/** 立刻跑一次。返回 false 表示任务不存在或已停用。 */
function run(id) {
    const task = tasks.find((t) => t.id === id)
    if (!task || !task.enabled) {
        return null
    }
    if (task.status === 'running') {
        return decorate(task)
    }
    task.status = 'running'
    task.startedAt = Date.now()
    task.delta = 80 + Math.floor(Math.random() * 900)
    task.error = ''
    return decorate(task)
}

/** 启用 / 停用 */
function toggle(id) {
    const task = tasks.find((t) => t.id === id)
    if (!task) {
        return null
    }
    task.enabled = !task.enabled
    if (!task.enabled) {
        task.status = 'paused'
        task.startedAt = 0
        task.delta = 0
    } else {
        task.status = 'success'
        task.error = ''
    }
    return decorate(task)
}

module.exports = { status, run, toggle, RUN_MS }
