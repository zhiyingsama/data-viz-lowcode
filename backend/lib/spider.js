/**
 * 爬虫库 —— 内置爬虫注册在这里，用户自己写的在 backend/spiders/*.js（见 lib/mySpiders.js）。
 *
 * 内置的只有一条：车主之家 xl.16888.com 的汽车销量榜。
 * 想加一家网站：要么在「资源 → 爬虫库 → 新建爬虫」页面上写（推荐，独立文件、
 * 不用重启后端），要么往本文件的 SPIDERS 里加一个对象（写死进仓库，跟着代码走）。
 *
 * 两者在 allSpiders() 里合并，卡片、抓取、数据集、运行记录只有一套逻辑。
 *
 * 每个爬虫的形状：
 *   id        唯一标识（前端用它定位）
 *   name      显示名
 *   site      源站首页（卡片上展示、可点开）
 *   category  分类，前端拿来筛
 *   desc      一句人话说明抓什么
 *   parser    解析器标识（展示用，说明「为什么这几个页面能共用一个爬虫」）
 *   targets   榜单/页面清单，每项 { id, name, entry, pages?, kind, dataset, datasetLabel, fields }
 *   parse     可选，自定义解析函数 (html, ctx) => { columns, headers, rows }；
 *             不写就用默认的 xl-table-def 表格解析器
 *   custom    自定义爬虫才有（由 mySpiders.spiders() 打上）
 *
 * 关于车主之家这 5 个榜单为什么合并成一个：
 *   「汽车品牌销量 / 家用轿车 / 电动车 / SUV / 车型」5 个页面是同一套模板 ——
 *   同一个 <table class="xl-table-def">、同一个分页组件（`.xl-data-pageing` 的
 *   `a.next`），差别只在表头文案。所以一个解析器按 <th> 文本自动认列，
 *   5 个入口共用；页面上呈现为「1 个爬虫 + 5 个榜单目标」。
 *
 * 字段沿用 backend/data 里已有数据集的口径（尽量别改，改了两边就对不上）：
 *   品牌页 -> { month, rank, manufacturer, sales, share, country, logo }
 *   车型页 -> { month, rank, model, sales, manufacturer, price }
 *
 * 抓完默认写 backend/data/<dataset>.json，并让 datasets 的 LRU 缓存失效，
 * 这样「数据存储」和「AI 分析」马上就能看到新抓的数据。
 *
 * 爬虫礼节：串行 + 每页间隔 250ms，一页一个请求，不并发轰炸源站。
 */

const https = require('node:https')
const zlib = require('node:zlib')
const fs = require('node:fs')
const path = require('node:path')
const datasets = require('./datasets')
const mySpiders = require('./mySpiders')
const { decodeEntities, plain, toAbs } = require('./html')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const PAGE_DELAY = 250
const TIMEOUT = 15000
const HISTORY_LIMIT = 20

// ---------------------------------------------------------------- 爬虫注册表

/** 车主之家：5 个销量榜，页面同构，共用一个解析器 */
const XL16888_TARGETS = [
    {
        id: 'brand',
        name: '汽车品牌销量',
        entry: '/brand.html',
        kind: 'brand',
        dataset: 'brandSalesLive',
        datasetLabel: '汽车品牌销量（实时榜）',
        fields: '品牌 / 国别 / 销量 / 份额',
    },
    {
        id: 'car',
        name: '轿车销量',
        entry: '/car.html',
        kind: 'style',
        dataset: 'carSalesLive',
        datasetLabel: '轿车销量（实时榜）',
        fields: '车型 / 厂商 / 销量 / 售价',
    },
    {
        id: 'ev',
        name: '电动车销量',
        entry: '/ev.html',
        kind: 'style',
        dataset: 'evSalesLive',
        datasetLabel: '电动车销量（实时榜）',
        fields: '车型 / 厂商 / 销量 / 售价',
    },
    {
        id: 'suv',
        name: 'SUV 销量',
        entry: '/suv.html',
        kind: 'style',
        dataset: 'suvSalesLive',
        datasetLabel: 'SUV销量（实时榜）',
        fields: '车型 / 厂商 / 销量 / 售价',
    },
    {
        id: 'style',
        name: '车型销量',
        entry: '/style.html',
        kind: 'style',
        dataset: 'styleSalesLive',
        datasetLabel: '车型销量（实时榜）',
        fields: '车型 / 厂商 / 销量 / 售价',
    },
]

const SPIDERS = [
    {
        id: 'xl16888',
        name: '车主之家 · 汽车销量榜',
        site: 'https://xl.16888.com',
        origin: 'https://xl.16888.com',
        category: '汽车销量',
        desc: '抓汽车品牌、轿车、电动车、SUV、车型 5 个销量榜的当期排名，含车型、厂商、销量、售价（品牌榜另有国别和份额）。',
        parser: 'table.xl-table-def 通用解析器',
        parse: null, // 用默认解析器
        targets: XL16888_TARGETS,
    },
]

/** 兼容旧引用 */
const SPIDER = SPIDERS[0]
const TARGETS = SPIDERS[0].targets
const ORIGIN = SPIDERS[0].origin

/** 内置 + 用户在「爬虫库」页里新建的（lib/mySpiders.js） */
function allSpiders() {
  return SPIDERS.concat(mySpiders.spiders())
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** GET 一个页面，返回 utf8 文本。跟随最多 3 次跳转，支持 gzip/deflate/br。 */
function requestText(url, redirects = 0) {
    return new Promise((resolve, reject) => {
        const req = https.get(url, {
            headers: {
                'User-Agent': UA,
                Accept: 'text/html,application/xhtml+xml',
                'Accept-Language': 'zh-CN,zh;q=0.9',
            },
            timeout: TIMEOUT,
        }, (res) => {
            const { statusCode, headers } = res

            if ([301, 302, 303, 307, 308].includes(statusCode)) {
                res.resume()
                if (redirects >= 3) {
                    reject(new Error('跳转次数过多'))
                    return
                }
                const next = new URL(headers.location, url).href
                requestText(next, redirects + 1).then(resolve).catch(reject)
                return
            }

            if (statusCode !== 200) {
                res.resume()
                reject(new Error(`源站返回 ${statusCode}`))
                return
            }

            const chunks = []
            res.on('data', (c) => chunks.push(c))
            res.on('end', () => {
                let buf = Buffer.concat(chunks)
                const enc = String(headers['content-encoding'] || '').toLowerCase()
                try {
                    if (enc.includes('br')) buf = zlib.brotliDecompressSync(buf)
                    else if (enc.includes('gzip')) buf = zlib.gunzipSync(buf)
                    else if (enc.includes('deflate')) buf = zlib.inflateSync(buf)
                } catch (e) {
                    // 解压失败就按原文处理，交给解析器判断
                }
                resolve(buf.toString('utf8'))
            })
        })
        req.on('timeout', () => {
            req.destroy(new Error('请求超时'))
        })
        req.on('error', reject)
    })
}

/** 带一次重试的请求 —— 源站偶发 5xx 不该让整榜失败 */
async function fetchPage(url) {
    try {
        return await requestText(url)
    } catch (e) {
        await sleep(500)
        return requestText(url)
    }
}

function normalizeUrl(src) {
    return toAbs(src, ORIGIN)
}

/**
 * 表头文案 → 字段名。按顺序匹配，命中即止。
 * 「车型相关」「汽车品牌相关」这种操作列不参与取数。
 */
const COLUMN_RULES = [
    { test: /排名/, key: 'rank', type: 'int' },
    { test: /logo/i, key: 'logo', type: 'img' },
    { test: /车型|^名称$/, key: 'model', type: 'text' },
    { test: /厂商/, key: 'manufacturer', type: 'text' },
    { test: /品牌名称|品牌$/, key: 'manufacturer', type: 'text' },
    { test: /国别/, key: 'country', type: 'text' },
    { test: /份额|占比/, key: 'share', type: 'text' },
    { test: /销量/, key: 'sales', type: 'int' },
    { test: /售价|价格/, key: 'price', type: 'text' },
]

function classifyHeader(text) {
    const t = String(text).trim()
    if (!t) return null
    if (/相关|操作|链接|更多/.test(t)) return null
    for (const rule of COLUMN_RULES) {
        if (rule.test.test(t)) return { key: rule.key, type: rule.type }
    }
    return null
}

/** 从标题里取月份：「汽车品牌销量排行榜 (2026.09)」→ 2026-09 */
function parseMonth(html) {
    const head = html.match(/xl-level-head[\s\S]{0,200}?\((\d{4})\.(\d{1,2})\)/)
    if (head) return `${head[1]}-${String(head[2]).padStart(2, '0')}`
    const date = html.match(/data-date="(\d{4}-\d{2})"/)
    return date ? date[1] : ''
}

/** 页面上的总条数，用来核对是否抓全 */
function parseTotal(html) {
    const m = html.match(/共\s*(\d+)\s*条数据/)
    return m ? Number(m[1]) : null
}

/**
 * 默认解析器：解析车主之家销量表格。
 * 表头顺序和每行 <td> 顺序一一对应，所以按索引映射即可，
 * 不用去关心 td 的 class（品牌页和车型页的 class 用法并不完全一样）。
 */
function parseRankTable(html) {
    const table = html.match(/<table[^>]*xl-table-def[^>]*>[\s\S]*?<\/table>/i)
    if (!table) return { columns: [], rows: [] }
    const tableHtml = table[0]

    const headers = []
    const thRe = /<th[^>]*>([\s\S]*?)<\/th>/gi
    let m = thRe.exec(tableHtml)
    while (m) {
        headers.push(plain(m[1]))
        m = thRe.exec(tableHtml)
    }

    const columns = headers.map(classifyHeader)

    const rows = []
    const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi
    let tr = trRe.exec(tableHtml)
    while (tr) {
        const body = tr[1]
        if (/<th/i.test(body)) {
            tr = trRe.exec(tableHtml)
            continue
        }

        const cells = []
        const tdRe = /<td[^>]*>([\s\S]*?)<\/td>/gi
        let td = tdRe.exec(body)
        while (td) {
            const inner = td[1]
            const img = inner.match(/<img[^>]*src="([^"]+)"/i)
            cells.push({
                text: plain(inner),
                img: img ? normalizeUrl(img[1]) : '',
            })
            td = tdRe.exec(body)
        }

        if (!cells.length) {
            tr = trRe.exec(tableHtml)
            continue
        }

        const row = {}
        columns.forEach((col, i) => {
            if (!col || !cells[i]) return
            const cell = cells[i]
            if (col.type === 'img') {
                if (cell.img) row[col.key] = cell.img
                return
            }
            if (col.type === 'int') {
                const n = Number(String(cell.text).replace(/[^\d.-]/g, ''))
                row[col.key] = Number.isFinite(n) ? n : 0
                return
            }
            row[col.key] = cell.text
        })

        // 一行里必须既有人名又有销量，否则是空行/广告行
        const who = row.model || row.manufacturer
        if (who && typeof row.sales === 'number') rows.push(row)
        tr = trRe.exec(tableHtml)
    }

    return { columns: columns.filter(Boolean).map((c) => c.key), headers, rows }
}

/** 从分页组件里取「下一页」；没有就返回空串 */
function nextPageUrl(html, currentUrl) {
    const m = html.match(/<a[^>]*class="[^"]*\bnext\b[^"]*"[^>]*href="([^"]+)"/i)
        || html.match(/<a[^>]*href="([^"]+)"[^>]*class="[^"]*\bnext\b[^"]*"/i)
    if (!m) return ''
    const next = new URL(decodeEntities(m[1]), currentUrl).href
    return next === currentUrl ? '' : next
}

/**
 * target 的完整地址（卡片上要展示）。
 * 这里用字符串拼接而不是 new URL()：自定义爬虫的 entry 里可能带 {page} 占位符，
 * URL 构造器会把花括号编码成 %7B%7D，后面的替换就失效了。
 */
function targetUrl(spider, target) {
    const entry = String(target.entry || '')
    if (/^https?:\/\//i.test(entry)) return entry
    const origin = String(spider.origin || spider.site || '').replace(/\/+$/, '')
    return `${origin}/${entry.replace(/^\/+/, '')}`
}

/**
 * 自定义爬虫可以写「模板翻页」：entry 里放 {page}，pages 填总页数。
 * 返回空数组表示不做模板翻页，走页面里的 a.next 探测。
 */
function templateUrls(spider, target) {
    const n = Math.max(0, Number(target.pages) || 0)
    if (n <= 1 || !/\{page\}/.test(String(target.entry || ''))) return []
    const base = targetUrl(spider, target)
    const urls = []
    for (let i = 1; i <= n; i++) urls.push(base.replace(/\{page\}/g, String(i)))
    return urls
}

/** 抓一个榜单（首页 + 按需翻页） */
async function crawl(spider, target, opts = {}) {
    const started = Date.now()
    const maxPages = Math.max(0, Number(opts.maxPages) || 0)
    const parse = spider.parse || parseRankTable
    const rows = []
    const visited = new Set()

    const urls = templateUrls(spider, target)
    const origin = spider.origin || spider.site || ''
    const ctx = {
        origin,
        url: '',
        page: 1,
        absUrl: (src) => toAbs(src, origin),
    }

    let url = urls.length ? urls[0] : targetUrl(spider, target)
    let pages = 0
    let month = ''
    let total = null
    let error = ''

    while (url && !visited.has(url)) {
        if (maxPages && pages >= maxPages) break
        visited.add(url)

        let html
        try {
            html = await fetchPage(url)
        } catch (e) {
            error = e.message || '请求失败'
            break
        }

        ctx.url = url
        ctx.page = pages + 1

        let parsed
        try {
            // await 一下：自定义爬虫把 parse 写成 async 也能跑
            parsed = await parse(html, ctx)
        } catch (e) {
            // 用户代码抛错时不要整轮抓取崩掉，把文案带回去给页面看
            error = e.message || '解析失败'
            break
        }

        if (!parsed.rows.length) {
            error = error || '未解析到数据行（页面结构可能变了）'
            break
        }

        if (!month) month = parsed.month || (spider.custom ? '' : parseMonth(html))
        // 「共 N 条数据」是车主之家模板特有的文案，自定义爬虫不猜总数
        if (total === null && !spider.custom) total = parseTotal(html)
        parsed.rows.forEach((r) => rows.push(r))

        pages += 1
        if (urls.length) {
            url = urls[pages] || ''
        } else {
            const next = nextPageUrl(html, url)
            if (!next) break
            url = next
            await sleep(PAGE_DELAY)
        }
    }

    // 每页的排名都是 1..50，跨页拼起来必须重排，否则榜单里有 5 个第 1 名
    rows.forEach((r, i) => { r.rank = i + 1 })

    const out = rows.map((r) => (month ? { month, ...r } : { ...r }))

    return {
        id: target.id,
        name: target.name,
        url: targetUrl(spider, target),
        dataset: target.dataset,
        datasetLabel: target.datasetLabel,
        month,
        pages,
        total,
        count: out.length,
        complete: total === null ? true : out.length >= total,
        duration: Date.now() - started,
        ok: out.length > 0,
        error,
        rows: out,
    }
}

/** 写进 backend/data/<dataset>.json，并让 datasets 的缓存失效 */
function saveDataset(target, rows) {
    if (!rows.length) return ''
    const dir = datasets.DATA_DIR
    fs.mkdirSync(dir, { recursive: true })
    // key 只允许字母数字下划线，和 datasets.fileOf 的校验保持一致
    if (!/^[A-Za-z0-9_-]+$/.test(target.dataset)) throw new Error('数据集 key 不合法')
    const file = path.join(dir, `${target.dataset}.json`)
    fs.writeFileSync(file, JSON.stringify(rows), 'utf8')
    datasets.invalidate(target.dataset)
    // 自定义爬虫的数据集在 datasets.LABELS 里没有条目，这里补一个中文名，
    // 否则「数据存储」里只显示 key
    if (target.datasetLabel) datasets.setLabel(target.dataset, target.datasetLabel)
    return `${target.dataset}.json`
}

/** 启动时把自定义爬虫的数据集中文名登记进 datasets，页面刷新就能看到 */
function registerLabels() {
    mySpiders.list().forEach((s) => {
        s.targets.forEach((t) => {
            if (t.datasetLabel) datasets.setLabel(t.dataset, t.datasetLabel)
        })
    })
}

const history = []
const lastResults = {}
let running = null

/** 上次抓取的 key：多爬虫可能撞名，带上爬虫 id */
const lastKey = (spiderId, targetId) => `${spiderId}__${targetId}`

/** 卡片上的汇总数字 */
function summaryOf(spider) {
    const last = spider.targets
        .map((t) => lastResults[lastKey(spider.id, t.id)])
        .filter(Boolean)
    return {
        targets: spider.targets.length,
        crawled: last.length,
        rows: last.reduce((sum, r) => sum + (r.count || 0), 0),
        failed: last.filter((r) => !r.ok).length,
        lastAt: last.reduce((max, r) => Math.max(max, r.at || 0), 0),
    }
}

/**
 * 跑一个爬虫（可只跑其中部分榜单）。
 * @param {object} params { spiderId, ids: string[], maxPages: number, save: boolean, sample: number }
 */
async function run(params = {}) {
    const all = allSpiders()
    const spider = all.find((s) => s.id === params.spiderId) || SPIDERS[0]
    const ids = Array.isArray(params.ids) && params.ids.length
        ? params.ids
        : spider.targets.map((t) => t.id)
    const targets = spider.targets.filter((t) => ids.includes(t.id))
    if (!targets.length) {
        const err = new Error('没有匹配的榜单')
        err.status = 400
        throw err
    }
    if (running) {
        const err = new Error('上一轮抓取还没结束，请稍后再试')
        err.status = 429
        throw err
    }

    const sampleSize = Math.min(Math.max(Number(params.sample) || 8, 1), 50)
    const started = Date.now()
    running = { spiderId: spider.id, ids: targets.map((t) => t.id) }

    const results = []
    try {
        for (const target of targets) {
            const result = await crawl(spider, target, { maxPages: params.maxPages })
            if (result.ok && params.save !== false) {
                try {
                    result.file = saveDataset(target, result.rows)
                    result.saved = !!result.file
                } catch (e) {
                    result.saved = false
                    result.saveError = e.message
                }
            }
            results.push({
                ...result,
                rows: undefined,
                sample: result.rows.slice(0, sampleSize),
            })

            // 每个榜单留一份摘要，前端刷新后还能看到「上次抓到多少」
            lastResults[lastKey(spider.id, target.id)] = {
                at: Date.now(),
                month: result.month,
                pages: result.pages,
                total: result.total,
                count: result.count,
                complete: result.complete,
                ok: result.ok,
                error: result.error,
                dataset: result.dataset,
                saved: !!result.saved,
                duration: result.duration,
            }
        }
    } finally {
        running = null
    }

    const record = {
        at: Date.now(),
        spiderId: spider.id,
        spiderName: spider.name,
        duration: Date.now() - started,
        ids: targets.map((t) => t.id),
        count: results.reduce((sum, r) => sum + r.count, 0),
        saved: results.filter((r) => r.saved).length,
        ok: results.every((r) => r.ok),
    }
    history.unshift(record)
    if (history.length > HISTORY_LIMIT) history.length = HISTORY_LIMIT

    return {
        at: record.at,
        spiderId: spider.id,
        duration: record.duration,
        saved: record.saved,
        results,
    }
}

/** 爬虫库页面要的目录信息 + 最近记录 */
function info() {
    const all = allSpiders()
    return {
        spiders: all.map((s) => ({
            id: s.id,
            name: s.name,
            site: s.site,
            origin: s.origin || s.site,
            category: s.category,
            desc: s.desc,
            parser: s.parser,
            custom: !!s.custom,
            targets: s.targets.map((t) => ({
                id: t.id,
                name: t.name,
                url: targetUrl(s, t),
                dataset: t.dataset,
                datasetLabel: t.datasetLabel,
                fields: t.fields,
                pages: t.pages || 0,
            })),
            summary: summaryOf(s),
        })),
        categories: all.map((s) => s.category).filter((c, i, arr) => c && arr.indexOf(c) === i),
        history: history.slice(),
        last: { ...lastResults },
        running: running ? { ...running } : null,
    }
}

// ---------------------------------------------------------------- 自定义爬虫

/** 内置爬虫的 id，保存自定义爬虫时不能占用 */
const reservedIds = () => SPIDERS.map((s) => s.id)

/** 页面上「新建/编辑爬虫」用的原始定义（含代码） */
function customList() {
    return {
        spiders: mySpiders.list(),
        template: mySpiders.TEMPLATE,
        categories: allSpiders().map((s) => s.category).filter((c, i, arr) => c && arr.indexOf(c) === i),
        // 手改坏了的文件（比如语法错误），页面上提示一下，别让人以为是丢数据了
        broken: mySpiders.brokenList(),
        dir: 'backend/spiders',
    }
}

function customSave(input) {
    const row = mySpiders.save(input, reservedIds())
    registerLabels()
    return row
}

function customRemove(id) {
    const def = mySpiders.find(id)
    mySpiders.remove(id)
    // 顺手清掉这个爬虫的运行摘要，否则删了以后历史还在
    if (def) def.targets.forEach((t) => { delete lastResults[lastKey(id, t.id)] })
    return { id, deleted: 1 }
}

/**
 * 试跑解析代码：真去抓一页，把用户代码喂给它，回前 20 行。
 * 不写数据集，不动 lastResults —— 这是「预览」，不是抓取。
 */
async function testParse(params = {}) {
    const code = String(params.code || '')
    const site = String(params.site || '')
    const entry = String(params.entry || '')
    if (!code.trim()) {
        const err = new Error('解析代码不能为空')
        err.status = 400
        throw err
    }
    if (!/^https?:\/\//i.test(site)) {
        const err = new Error('先填一个 http(s) 开头的站点地址，试跑要用它补全入口路径')
        err.status = 400
        throw err
    }
    if (!entry.trim()) {
        const err = new Error('先填目标入口地址')
        err.status = 400
        throw err
    }

    const origin = (() => {
        const u = new URL(site)
        return `${u.protocol}//${u.host}`
    })()
    const spider = { id: `__test_${Date.now()}`, origin, site, code }
    // 这里也会跑一遍语法检查，错误直接抛给前端
    const parse = mySpiders.createParser(spider)

    const target = { entry }
    const url = targetUrl(spider, target).replace(/\{page\}/g, '1')
    const started = Date.now()

    let html
    try {
        html = await fetchPage(url)
    } catch (e) {
        const err = new Error(`抓取 ${url} 失败：${e.message || '请求失败'}`)
        err.status = 502
        throw err
    }

    const parsed = parse(html, { origin, url, page: 1 })
    return {
        url,
        columns: parsed.columns,
        count: parsed.rows.length,
        month: parsed.month,
        sample: parsed.rows.slice(0, 20),
        htmlSize: html.length,
        elapsed: Date.now() - started,
    }
}

module.exports = {
    info, run, crawl, parseRankTable, SPIDERS, SPIDER, TARGETS, ORIGIN, lastKey,
    allSpiders, registerLabels,
    customList, customSave, customRemove, testParse,
}
