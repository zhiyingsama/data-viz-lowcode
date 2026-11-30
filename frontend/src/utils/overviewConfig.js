/**
 * 概览页配置的解析工具（前端侧）。
 *
 * 配置的原文存在后端 backend/overview.config.js（「系统 → 概览配置」页保存），
 * 但真正的求值在这里做 —— 因为配置里允许写函数（value/sub 可以是 (ctx) => ...），
 * 而函数没法通过 JSON 从后端传过来，只能拿到源码在前端自己跑。
 *
 * 三个约定：
 *   1. 配置只有一份 ctx：{ now, userName, greeting, dashboards, assets, catalogs,
 *      rows, usedComponents, libraryTotal }，键名和后端 lib/overviewConfig.js 的 SOURCES 对齐；
 *   2. 任何异常都不往外抛 —— 概览页是首页，宁可整页退回内置样式，也不能白屏；
 *   3. 没配过（后端 custom=false）时概览页完全走原来的硬编码逻辑，这里的 DEFAULT_CONFIG
 *      只在「配了但读/求值失败」时兜底。
 */

/** 可用的数据源，与后端 SOURCES 保持一致 */
export const SOURCES = {
    dashboards: (ctx) => ctx.dashboards.length,
    assets: (ctx) => ctx.assets.length,
    catalogs: (ctx) => ctx.catalogs.length,
    rows: (ctx) => ctx.rows,
    usedComponents: (ctx) => ctx.usedComponents,
    libraryTotal: (ctx) => ctx.libraryTotal,
}

/** 概览页的六个面板 */
export const PANELS = ['resume', 'composition', 'feed', 'crawler', 'ai', 'storage']

/** 求值失败时的兜底：和页面内置逻辑一致的一份最小配置 */
export const DEFAULT_CONFIG = {
    hero: {
        eyebrow: '工作台 · 概览',
        title: '{greeting}，{user}',
        subtitle: '把数据变成一块能看的大屏：拖组件、绑数据集，导出成独立 HTML，脱离本系统也能打开。',
    },
    kpis: [
        {
            label: '我的大屏',
            unit: '块',
            icon: 'el-icon-data-board',
            color: 'var(--dv-green)',
            soft: 'var(--dv-green-soft)',
            from: 'dashboards',
            sub: '本机浏览器存储',
        },
        {
            label: '背景素材',
            unit: '张',
            icon: 'el-icon-picture-outline',
            color: 'var(--dv-gold)',
            soft: 'var(--dv-gold-soft)',
            from: 'assets',
            sub: '后端素材库',
        },
        {
            label: '数据集',
            unit: '个',
            icon: 'el-icon-coin',
            color: 'var(--dv-blue)',
            soft: 'var(--dv-blue-soft)',
            from: 'catalogs',
            sub: '后端 car 销量库',
        },
        {
            label: '可查询数据',
            unit: '行',
            icon: 'el-icon-s-data',
            color: 'var(--dv-warn)',
            soft: 'var(--dv-gold-soft)',
            from: 'rows',
            sub: '跨全部数据集',
        },
    ],
    panels: { resume: true, composition: true, feed: true, crawler: true, ai: true, storage: true },
    blocks: [],
}

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v)

/**
 * 执行配置代码，返回 module.exports。
 * 代码写法与后端磁盘上的文件完全一致：module.exports = { ... }。
 */
export function evaluateConfig(code, ctx) {
    // eslint-disable-next-line no-new-func
    const factory = new Function(
        'ctx',
        `const module = { exports: {} }
const exports = module.exports
${code}
return module.exports`,
    )
    return factory(ctx)
}

/** 把任意形状的配置收拾成模板能直接吃的结构 */
export function normalizeConfig(raw) {
    if (!isObj(raw)) {
        throw new Error('配置必须导出对象：module.exports = { ... }')
    }

    const hero = isObj(raw.hero) ? raw.hero : DEFAULT_CONFIG.hero
    const panels = isObj(raw.panels) ? raw.panels : {}
    const kpis = Array.isArray(raw.kpis) ? raw.kpis.filter(isObj).slice(0, 8) : DEFAULT_CONFIG.kpis
    const blocks = Array.isArray(raw.blocks) ? raw.blocks.filter(isObj).slice(0, 12) : []

    return {
        hero: {
            eyebrow: hero.eyebrow || '',
            title: hero.title || '',
            subtitle: hero.subtitle || '',
        },
        kpis,
        // 未写的面板默认显示，只有明确写 false 才隐藏
        panels: PANELS.reduce((map, key) => {
            map[key] = panels[key] !== false
            return map
        }, {}),
        blocks: blocks.map((b) => ({
            title: b.title || '',
            span: [12, 8, 4].indexOf(Number(b.span)) === -1 ? 12 : Number(b.span),
            html: String(b.html || ''),
        })),
    }
}

/** {greeting} / {user} / {date} 占位符替换 */
export function fillPlaceholders(text, ctx) {
    if (!text) {
        return ''
    }
    const d = ctx.now
    const pad = (n) => String(n).padStart(2, '0')
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    return String(text)
        .replace(/\{greeting\}/g, ctx.greeting || '')
        .replace(/\{user\}/g, ctx.userName || '访客')
        .replace(/\{date\}/g, date)
}

/** 把 kpis 配置解析成可渲染的卡片数据；单张出错就跳过它，不影响其他卡 */
export function resolveKpis(list, ctx) {
    const out = []
    const items = list || []
    items.forEach((item, i) => {
        try {
            let value
            if (typeof item.value === 'function') {
                value = item.value(ctx)
            } else if (item.value !== undefined) {
                value = item.value
            } else if (item.from && SOURCES[item.from]) {
                value = SOURCES[item.from](ctx)
            } else {
                value = 0
            }
            if (item.format === 'number') {
                value = Number(value || 0).toLocaleString('zh-CN')
            }
            out.push({
                key: `${item.label || 'kpi'}-${i}`,
                label: item.label || '',
                unit: item.unit || '',
                icon: item.icon || 'el-icon-s-data',
                color: item.color || 'var(--dv-green)',
                soft: item.soft || 'var(--dv-green-soft)',
                value: value === undefined || value === null ? '' : value,
                sub: typeof item.sub === 'function' ? item.sub(ctx) : (item.sub || ''),
            })
        } catch (e) {
            // 单张卡算错了就跳过，别把整个概览拖黑
        }
    })
    return out
}
