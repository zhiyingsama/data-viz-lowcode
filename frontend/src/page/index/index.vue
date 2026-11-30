<template>
    <div class="fillcontain overview">
        <!-- 配置读/求值失败时才出现：页面继续用内置默认内容，不白屏 -->
        <p v-if="confError" class="conf-error">
            <i class="el-icon-warning-outline" />
            概览配置没生效，下面显示的是内置默认内容：{{ confError }}
            <router-link to="/system/overview">去修改</router-link>
        </p>

        <!-- 顶部欢迎区 -->
        <header class="hero">
            <div class="hero-text">
                <p v-if="heroView.eyebrow" class="eyebrow">{{ heroView.eyebrow }}</p>
                <h1>{{ heroView.title }}</h1>
                <p class="sub">{{ heroView.subtitle }}</p>
            </div>
        </header>

        <!-- 指标卡：默认是下面 stats 里那四张；配了 overview.config.js 就按配置渲染 -->
        <section class="kpis">
            <article v-for="item in statsView" :key="item.key || item.label" class="kpi">
                <div class="kpi-top">
                    <p class="kpi-label">{{ item.label }}</p>
                    <span class="kpi-icon" :style="{ color: item.color, background: item.soft }">
                        <i :class="item.icon" />
                    </span>
                </div>
                <p class="kpi-value">
                    {{ item.value }}<span class="kpi-unit">{{ item.unit }}</span>
                </p>
                <p class="kpi-sub">
                    <i class="dot" :style="{ background: item.color }" />{{ item.sub }}
                </p>
            </article>
        </section>

        <!-- 继续编辑：最近一块大屏的缩略图 + 主操作 -->
        <section v-if="show('resume') || show('composition')" class="rows">
            <article v-if="show('resume')" class="panel" :class="pairSpan('resume', 'composition', 8)">
                <div v-if="latest" class="resume">
                    <div
                        class="resume-thumb"
                        title="打开编辑器"
                        @click="edit(latest)"
                    >
                        <img v-if="latest.thumb" :src="latest.thumb" :alt="latest.name" />
                        <div v-else class="resume-blank">
                            <i class="el-icon-data-board" />
                        </div>
                    </div>

                    <div class="resume-side">
                        <div class="resume-block is-name">
                            <p class="resume-name" :title="latest.name">{{ latest.name }}</p>
                            <p class="resume-meta">
                                {{ latest.width }}×{{ latest.height }} ·
                                {{ latest.count || 0 }} 个组件 ·
                                {{ formatTime(latest.updatedAt) }}编辑
                            </p>
                        </div>
                        <!-- 三个操作贴在 300 高度容器的底边，名字块吃掉上方空间 -->
                        <div class="resume-actions">
                            <div class="resume-block">
                                <el-button
                                    type="primary"
                                    size="small"
                                    icon="el-icon-plus"
                                    @click="createDashboard"
                                >
                                    新建大屏
                                </el-button>
                            </div>
                            <div class="resume-block">
                                <el-button
                                    size="small"
                                    icon="el-icon-edit-outline"
                                    :title="latest.name"
                                    @click="edit(latest)"
                                >
                                    继续编辑「{{ latest.name }}」
                                </el-button>
                            </div>
                            <div class="resume-block">
                                <el-button
                                    type="danger"
                                    plain
                                    size="small"
                                    icon="el-icon-delete"
                                    @click="removeLatest"
                                >
                                    删除此大屏
                                </el-button>
                            </div>
                        </div>
                    </div>
                </div>

                <div v-else class="resume is-empty">
                    <div class="resume-thumb">
                        <div class="resume-blank">
                            <i class="el-icon-data-board" />
                        </div>
                    </div>

                    <div class="resume-side">
                        <div class="resume-block">
                            <p class="resume-name">还没有大屏</p>
                            <p class="resume-meta">
                                从一块空白画布开始，拖几个组件进来就是一块大屏
                            </p>
                        </div>
                        <div class="resume-block">
                            <el-button
                                type="primary"
                                size="small"
                                icon="el-icon-plus"
                                @click="createDashboard"
                            >
                                新建大屏
                            </el-button>
                        </div>
                        <div class="resume-block">
                            <el-button
                                size="small"
                                icon="el-icon-data-board"
                                @click="go('dashboardList')"
                            >
                                查看我的大屏
                            </el-button>
                        </div>
                    </div>
                </div>
            </article>

            <article v-if="show('composition')" class="panel" :class="pairSpan('composition', 'resume', 4)">
                <div class="panel-head">
                    <h3>组件构成</h3>
                    <span class="panel-note">{{ composition.length }} 个模块 · {{ libraryTotal }} 个组件</span>
                </div>

                <div v-if="libraryTotal" class="donut-wrap">
                    <svg class="donut" viewBox="0 0 340 208">
                        <circle class="donut-track" :cx="donutCx" :cy="donutCy" :r="donutR" />
                        <g :transform="`rotate(-90 ${donutCx} ${donutCy})`">
                            <circle
                                v-for="seg in donutSegments"
                                :key="seg.label"
                                class="donut-seg"
                                :cx="donutCx"
                                :cy="donutCy"
                                :r="donutR"
                                :stroke="seg.color"
                                :stroke-dasharray="`${seg.len} ${donutCirc - seg.len}`"
                                :stroke-dashoffset="seg.offset"
                            />
                        </g>
                        <g v-for="tag in donutLabels" :key="tag.label" class="donut-tag">
                            <polyline
                                :points="`${tag.startX},${tag.startY} ${tag.elbowX},${tag.labelY} ${tag.lineX},${tag.labelY}`"
                                :stroke="tag.color"
                            />
                            <!-- 线端同色圆点，和原图例的配色一一对应 -->
                            <circle
                                class="donut-dot"
                                :cx="tag.dotX"
                                :cy="tag.labelY - 8"
                                :r="3"
                                :fill="tag.color"
                            />
                            <text
                                :x="tag.labelX"
                                :y="tag.labelY - 4"
                                :text-anchor="tag.side > 0 ? 'start' : 'end'"
                            >
                                <tspan class="donut-name">{{ tag.label }}</tspan>
                                <tspan class="donut-val" :x="tag.labelX" dy="13">{{ tag.count }} 个 · {{ tag.percent }}%</tspan>
                            </text>
                        </g>
                        <text class="donut-center-label" :x="donutCx" :y="donutCy - 2">组件库</text>
                        <text class="donut-center-value" :x="donutCx" :y="donutCy + 20">{{ libraryTotal }}</text>
                    </svg>
                </div>
                <p v-else class="panel-empty">组件注册表里还没有组件</p>
            </article>
        </section>

        <!-- 近期改动 + 爬虫运行状态 -->
        <section v-if="show('feed') || show('crawler')" class="rows">
            <article v-if="show('feed')" class="panel" :class="pairSpan('feed', 'crawler', 8)">
                <div class="panel-head">
                    <h3>近期改动</h3>
                    <div class="seg">
                        <button
                            type="button"
                            :class="{ on: feed === 'dev' }"
                            @click="feed = 'dev'"
                        >
                            开发记录
                        </button>
                        <button
                            type="button"
                            :class="{ on: feed === 'me' }"
                            @click="feed = 'me'"
                        >
                            我的操作
                        </button>
                    </div>
                </div>

                <p class="feed-note">
                    <template v-if="feed === 'dev'">
                        整个系统做过的增删改，来自
                        <code>src/data/changelog.js</code>，共 {{ changelogTotal }} 条
                    </template>
                    <template v-else>你在本机的操作流水，只存在浏览器里</template>
                </p>

                <ul v-if="feed === 'dev'" class="timeline">
                    <li v-for="item in changelog" :key="item.id">
                        <span class="tl-icon" :style="{ color: typeMeta[item.type].color }">
                            <i :class="typeMeta[item.type].icon" />
                        </span>
                        <div class="tl-body">
                            <p class="tl-title">
                                <em class="tl-type" :class="'is-' + item.type">
                                    {{ typeMeta[item.type].label }}
                                </em>
                                {{ item.title }}
                            </p>
                            <p class="tl-meta">
                                {{ item.date }} · {{ item.phase }} · {{ item.area
                                }}<template v-if="item.detail"> · {{ item.detail }}</template>
                            </p>
                        </div>
                    </li>
                </ul>

                <ul v-else-if="activity.length" class="timeline">
                    <li v-for="item in activity" :key="item.id">
                        <span class="tl-icon" :style="{ color: metaOf(item).color }">
                            <i :class="metaOf(item).icon" />
                        </span>
                        <div class="tl-body">
                            <p class="tl-title">
                                {{ item.title }}
                                <em v-if="item.count > 1" class="tl-count">×{{ item.count }}</em>
                            </p>
                            <p class="tl-meta">
                                {{ formatTime(item.at) }}<template v-if="item.detail"> · {{ item.detail }}</template>
                            </p>
                        </div>
                        <button
                            v-if="item.link"
                            type="button"
                            class="tl-open"
                            title="打开"
                            @click="openActivity(item)"
                        >
                            <i class="el-icon-arrow-right" />
                        </button>
                    </li>
                </ul>
                <p v-else class="panel-empty">还没有操作记录，新建或保存一块大屏就会出现在这里</p>
            </article>

            <article v-if="show('crawler')" class="panel" :class="pairSpan('crawler', 'feed', 4)">
                <div class="panel-head">
                    <h3>爬虫运行状态</h3>
                    <button type="button" class="link-btn" @click="fetchCrawler()">
                        刷新
                    </button>
                </div>

                <p v-if="crawlerDown" class="panel-empty">
                    后端没起来（localhost:6166），采集任务状态读不到
                </p>

                <template v-else>
                    <div class="crawler-sum">
                        <span class="cs-item">
                            <i class="dot is-running" />运行中 {{ crawlerSummary.running }}
                        </span>
                        <span class="cs-item">
                            <i class="dot is-success" />成功 {{ crawlerSummary.success }}
                        </span>
                        <span class="cs-item">
                            <i class="dot is-failed" />失败 {{ crawlerSummary.failed }}
                        </span>
                    </div>

                    <ul class="crawler-list">
                        <li v-for="task in crawlerTasks" :key="task.id">
                            <span class="st" :class="'is-' + task.status">
                                {{ statusText(task.status) }}
                            </span>
                            <div class="c-info">
                                <strong>{{ task.name }}</strong>
                                <small>
                                    {{ task.cron }} · 累计 {{ formatNumber(task.rows) }} 行
                                    <template v-if="task.error"> · <em class="err">{{ task.error }}</em></template>
                                </small>
                            </div>
                            <button
                                type="button"
                                class="run"
                                :title="task.enabled ? '立即运行' : '任务已停用'"
                                :disabled="!task.enabled || task.status === 'running'"
                                @click="runTask(task)"
                            >
                                <i class="el-icon-refresh" :class="{ spin: task.status === 'running' }" />
                            </button>
                        </li>
                    </ul>
                </template>
            </article>
        </section>

        <!-- AI 运行状态 + 资源快照 -->
        <section v-if="show('ai') || show('storage')" class="rows">
            <article v-if="show('ai')" class="panel" :class="pairSpan('ai', 'storage', 8)">
                <div class="panel-head">
                    <h3>AI 运行状态</h3>
                    <div class="probe-head">
                        <span v-if="aiProviderName" class="panel-note">
                            当前：{{ aiProviderName }}
                        </span>
                        <span
                            v-if="aiQuota"
                            class="panel-note probe-quota"
                            :class="{ 'is-low': aiQuota.remaining <= 5 }"
                        >
                            今日额度 {{ aiQuota.remaining }}/{{ aiQuota.limit }}
                        </span>
                        <span v-if="aiProbeAt" class="panel-note">检测于 {{ formatTime(aiProbeAt) }}</span>
                        <button
                            type="button"
                            class="link-btn probe-refresh"
                            :class="{ 'is-loading': aiProbing }"
                            :disabled="aiProbing"
                            @click="runProbe"
                        >
                            <i class="el-icon-refresh" />
                            {{ aiProbing ? '检测中…' : '刷新' }}
                        </button>
                    </div>
                </div>

                <p v-if="aiProbeError" class="panel-empty">{{ aiProbeError }}</p>

                <ul v-else-if="aiModels.length" class="probe-list">
                    <li v-for="item in aiModels" :key="item.model">
                        <span
                            class="st"
                            :class="item.ok === true ? 'is-success' : item.ok === false ? 'is-failed' : 'is-idle'"
                        >
                            {{ item.ok === true ? '可用' : item.ok === false ? '失败' : '未测' }}
                        </span>
                        <div class="p-info">
                            <strong>{{ modelLabel(item.model) }}</strong>
                            <small>{{ item.model }}</small>
                        </div>
                        <div class="p-metrics">
                            <template v-if="item.ok">
                                <span class="p-metric"><b>{{ item.latencyMs }}</b> ms</span>
                                <span class="p-metric"><b>{{ item.tps === null ? '—' : item.tps }}</b> tok/s</span>
                            </template>
                            <span v-else-if="item.ok === false" class="p-error" :title="item.error">
                                {{ item.error }}
                            </span>
                            <span v-else class="p-metric p-idle">点「刷新」检测</span>
                        </div>
                    </li>
                </ul>

                <p v-else class="panel-empty">
                    还没有读到模型配置，确认后端（localhost:6166）已启动
                </p>
            </article>

            <article v-if="show('storage')" class="panel" :class="pairSpan('storage', 'ai', 4)">
                <div class="panel-head">
                    <h3>资源快照</h3>
                    <span class="panel-note">本机浏览器存储</span>
                </div>

                <div class="storage">
                    <div class="storage-head">
                        <span>画布与素材占用</span>
                        <strong>{{ storage.used }} / 5 MB</strong>
                    </div>
                    <div class="storage-bar">
                        <i :style="{ width: storage.percent + '%' }" />
                    </div>
                    <p class="storage-tip">{{ storage.tip }}</p>
                </div>

                <ul class="snap">
                    <li v-for="row in snapshot" :key="row.label" @click="go(row.name)">
                        <i :class="row.icon" />
                        <span class="snap-name">{{ row.label }}</span>
                        <span class="snap-val">{{ row.value }}</span>
                    </li>
                </ul>
            </article>
        </section>

        <!-- 配置里 blocks 写的自定义区块，按顺序追加在最后，html 原样渲染 -->
        <section v-if="customBlocks.length" class="rows">
            <article
                v-for="(blk, i) in customBlocks"
                :key="'blk-' + i"
                class="panel"
                :class="'span-' + blk.span"
            >
                <div v-if="blk.title" class="panel-head">
                    <h3>{{ blk.title }}</h3>
                </div>
                <!-- 配置里的 html 就是让用户自己写的，本机自用，不做过滤 -->
                <!-- eslint-disable-next-line vue/no-v-html -->
                <div class="block-html" v-html="blk.html" />
            </article>
        </section>
    </div>
</template>

<script>
import { listDashboards, createDashboard, removeDashboard, suggestName } from '@/utils/dashboardStore'
import { listActivity, ACTIVITY_META } from '@/utils/activityStore'
import { CHANGELOG } from '@/data/changelog'
import { assetList, dataCatalogs } from '@/api/resource'
import { crawlerStatus, crawlerRun } from '@/api/crawler'
import { aiStatus, aiProbe } from '@/api/ai'
import { overviewConfigGet } from '@/api/overview'
import {
    evaluateConfig,
    normalizeConfig,
    resolveKpis,
    fillPlaceholders,
} from '@/utils/overviewConfig'

// 开发记录的类型徽标。数据文件里只写 type，样式在这里统一，改配色只改这一处。
const TYPE_META = {
    add: { label: '新增', icon: 'el-icon-plus', color: 'var(--dv-green-2)' },
    remove: { label: '删减', icon: 'el-icon-delete', color: 'var(--dv-danger)' },
    change: { label: '调整', icon: 'el-icon-edit', color: 'var(--dv-blue)' },
    fix: { label: '修复', icon: 'el-icon-warning-outline', color: 'var(--dv-warn)' },
}

/**
 * 组件构成的数据源 = 组件库自己，而不是「大屏里用了多少」。
 *
 * require.context 把 custom-component 下每个 <分组>/index.js 都收进来，
 * 所以：往已有注册表里加组件、或者新建一个分组注册表，这里都会自动跟着变，
 * 不用回来改首页。只读注册表里的元信息（component/label），不碰 .vue 实现。
 */
const registryCtx = require.context('../../custom-component', true, /^\.\/[^/]+\/index\.js$/)

// 已知分组的展示名与配色；新加的注册表目录不在表里时，用目录名 + 调色板兜底
const MODULE_META = {
    busunessConponents: { label: '图表', color: 'var(--dv-green)' },
    basicComponents: { label: '基础', color: 'var(--dv-gold)' },
    borderBox: { label: '边框', color: 'var(--dv-warn)' },
    decoration: { label: '装饰', color: 'var(--dv-blue)' },
}
const MODULE_ORDER = ['busunessConponents', 'basicComponents', 'borderBox', 'decoration']
const PALETTE = ['var(--dv-green)', 'var(--dv-gold)', 'var(--dv-warn)', 'var(--dv-blue)', 'var(--dv-violet)', 'var(--dv-green-2)', 'var(--dv-danger)', 'var(--dv-muted)']

// 注册表的默认导出有两种形状：数组，或 { eCharts, list_yujing } 这样的分组对象
function registryItems(mod) {
    const data = mod && mod.__esModule ? mod.default : mod
    if (Array.isArray(data)) return data
    if (!data || typeof data !== 'object') return []
    return Object.keys(data).reduce(
        (all, key) => all.concat(Array.isArray(data[key]) ? data[key] : []),
        [],
    )
}

// 注册表里可能有完全重复的条目，按「组件名 + 展示名」去重；
// 同名但标签不同的预设（DvWidget 那一批）仍然各算一项，和左栏能拖的条目数对齐。
function uniqueItems(list) {
    const seen = new Set()
    return list.filter((item) => {
        if (!item || !item.component) return false
        const key = `${item.component}|${item.label || ''}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
    })
}

function buildModules() {
    const modules = registryCtx.keys().map((key, i) => {
        const dir = key.replace(/^\.\//, '').replace(/\/index\.js$/, '')
        const meta = MODULE_META[dir] || {}
        const items = uniqueItems(registryItems(registryCtx(key)))
        return {
            key: dir,
            label: meta.label || dir,
            color: meta.color || PALETTE[i % PALETTE.length],
            count: items.length,
        }
    }).filter((m) => m.count)

    // 已知分组按固定顺序排（图表/基础/边框/装饰），新分组排在后面
    const rank = (m) => {
        const idx = MODULE_ORDER.indexOf(m.key)
        return idx === -1 ? MODULE_ORDER.length : idx
    }
    return modules.sort((a, b) => rank(a) - rank(b))
}

const LIB_MODULES = buildModules()

const DONUT_CX = 170
const DONUT_CY = 104
const DONUT_R = 44
const DONUT_CIRC = 2 * Math.PI * DONUT_R

export default {
    name: 'Overview',
    data() {
        return {
            dashboards: [],
            assets: [],
            catalogs: [],
            activity: [],
            feed: 'dev', // 'dev' 开发记录 | 'me' 我的操作
            changelog: CHANGELOG,
            typeMeta: TYPE_META,
            crawlerSummary: { running: 0, success: 0, failed: 0 },
            crawlerTasks: [],
            crawlerDown: false,
            crawlerTimer: 0,
            aiModels: [],
            aiProbing: false,
            aiProbeAt: 0,
            aiProbeError: '',
            aiQuota: null,
            aiProviderName: '',
            storageChars: 0,
            // 概览页配置（backend/overview.config.js 的内容，运行时在浏览器里求值）。
            // null = 没配过，页面走下面 stats 那套内置逻辑，行为和以前完全一致。
            conf: null,
            confError: '',
            donutCx: DONUT_CX,
            donutCy: DONUT_CY,
            donutR: DONUT_R,
            donutCirc: DONUT_CIRC,
        }
    },
    computed: {
        userName() {
            return this.$store.state.user.name
                || window.sessionStorage.getItem('userName')
                || '访客'
        },
        greeting() {
            const h = new Date().getHours()
            if (h < 6) {
                return '凌晨好'
            }
            if (h < 12) {
                return '早上好'
            }
            if (h < 14) {
                return '中午好'
            }
            if (h < 18) {
                return '下午好'
            }
            return '晚上好'
        },
        // 组件库里一共有多少种组件（= 环形图总数），跟着注册表走
        libraryTotal() {
            return LIB_MODULES.reduce((sum, m) => sum + m.count, 0)
        },
        // 所有大屏里实际用了多少个组件，只给 KPI 副标题用，别和上面的口径混
        usedComponents() {
            return this.dashboards.reduce((sum, item) => sum + (item.count || 0), 0)
        },
        changelogTotal() {
            return CHANGELOG.length
        },
        totalRows() {
            return this.catalogs.reduce((sum, item) => sum + (item.rows || 0), 0)
        },
        assetsSize() {
            const bytes = this.assets.reduce((sum, item) => sum + (item.size || 0), 0)
            return bytes / 1024 / 1024
        },
        stats() {
            const createdThisMonth = this.dashboards.filter((item) => {
                const d = new Date(item.createdAt || 0)
                const now = new Date()
                return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
            }).length
            return [
                {
                    label: '我的大屏',
                    value: this.dashboards.length,
                    unit: '块',
                    icon: 'el-icon-data-board',
                    color: 'var(--dv-green)',
                    soft: 'var(--dv-green-soft)',
                    sub: this.dashboards.length
                        ? `本月新增 ${createdThisMonth} 块 · ${this.usedComponents} 个组件`
                        : '还没有大屏',
                },
                {
                    label: '背景素材',
                    value: this.assets.length,
                    unit: '张',
                    icon: 'el-icon-picture-outline',
                    color: 'var(--dv-gold)',
                    soft: 'var(--dv-gold-soft)',
                    sub: this.assets.length ? `共 ${this.assetsSize.toFixed(1)} MB` : '还没上传素材',
                },
                {
                    label: '数据集',
                    value: this.catalogs.length,
                    unit: '个',
                    icon: 'el-icon-coin',
                    color: 'var(--dv-blue)',
                    soft: 'var(--dv-blue-soft)',
                    sub: this.catalogs.length ? '后端 car 销量库' : '后端未连接',
                },
                {
                    label: '可查询数据',
                    value: this.formatNumber(this.totalRows),
                    unit: '行',
                    icon: 'el-icon-s-data',
                    color: 'var(--dv-warn)',
                    soft: 'var(--dv-gold-soft)',
                    sub: this.catalogs.length
                        ? `跨 ${this.catalogs.length} 个数据集`
                        : '等待后端返回',
                },
            ]
        },
        composition() {
            return LIB_MODULES.map((m) => ({ label: m.label, color: m.color, count: m.count }))
        },
        donutSegments() {
            const total = this.libraryTotal || 1
            let acc = 0
            return this.composition.map((g) => {
                const len = (g.count / total) * DONUT_CIRC
                const seg = {
                    ...g,
                    len,
                    offset: -acc,
                    percent: Math.round((g.count / total) * 100),
                }
                acc += len
                return seg
            })
        },
        // 引导线标签：按扇区中点的左右分侧，同侧再做最小间距推挤，
        // 避免两个小分组挨得太近时两行文字叠在一起。
        donutLabels() {
            const total = this.libraryTotal || 1
            let acc = 0
            const items = this.composition.map((g) => {
                const span = (g.count / total) * 360
                const mid = ((acc + span / 2 - 90) * Math.PI) / 180
                acc += span
                const cos = Math.cos(mid)
                const sin = Math.sin(mid)
                const side = cos >= 0 ? 1 : -1
                return {
                    ...g,
                    percent: Math.round((g.count / total) * 100),
                    side,
                    startX: DONUT_CX + cos * (DONUT_R + 10),
                    startY: DONUT_CY + sin * (DONUT_R + 10),
                    elbowX: DONUT_CX + side * 70,
                    lineX: DONUT_CX + side * 76,
                    dotX: DONUT_CX + side * 84,
                    labelX: DONUT_CX + side * 90,
                    labelY: DONUT_CY + sin * 76,
                }
            })

            const gap = 30
            const minY = 18
            const maxY = DONUT_CY * 2 - 18
            const sides = [1, -1]
            sides.forEach((side) => {
                const group = items
                    .filter((it) => it.side === side)
                    .sort((a, b) => a.labelY - b.labelY)
                let prev = minY - gap
                group.forEach((it) => {
                    it.labelY = Math.max(it.labelY, prev + gap)
                    prev = it.labelY
                })
                const overflow = prev - maxY
                if (overflow > 0) {
                    group.forEach((it) => {
                        it.labelY -= overflow
                    })
                }
            })
            return items
        },
        // 最近编辑的那一块 —— dashboards 已按 updatedAt 倒序
        latest() {
            return this.dashboards[0] || null
        },
        storage() {
            const bytes = this.storageChars * 2
            const quota = 5 * 1024 * 1024
            const percent = Math.min(100, (bytes / quota) * 100)
            let tip = '空间充足'
            if (percent > 85) {
                tip = '快满了，删掉几块不常用的大屏能腾出空间'
            } else if (percent > 60) {
                tip = '占用过半，注意缩略图和素材的体积'
            }
            return {
                used: (bytes / 1024 / 1024).toFixed(2),
                percent: percent < 1 && bytes > 0 ? 1 : Math.round(percent),
                tip,
            }
        },
        snapshot() {
            return [
                { label: '大屏', value: `${this.dashboards.length} 块`, icon: 'el-icon-data-board', name: 'dashboardList' },
                { label: '背景素材', value: `${this.assets.length} 张`, icon: 'el-icon-picture-outline', name: 'resourceAssets' },
                { label: '数据集', value: `${this.catalogs.length} 个`, icon: 'el-icon-coin', name: 'resourceDatasets' },
                { label: '操作日志', value: '查看', icon: 'el-icon-tickets', name: 'logList' },
            ]
        },
        /** 配置求值用的上下文，键名和后端 lib/overviewConfig.js 的 SOURCES 对齐 */
        configCtx() {
            return {
                now: new Date(),
                userName: this.userName,
                greeting: this.greeting,
                dashboards: this.dashboards,
                assets: this.assets,
                catalogs: this.catalogs,
                rows: this.totalRows,
                usedComponents: this.usedComponents,
                libraryTotal: this.libraryTotal,
            }
        },
        heroView() {
            const hero = this.conf && this.conf.hero
            if (!hero) {
                return {
                    eyebrow: '工作台 · 概览',
                    title: `${this.greeting}，${this.userName || '访客'}`,
                    subtitle: '把数据变成一块能看的大屏：拖组件、绑数据集，导出成独立 HTML，脱离本系统也能打开。',
                }
            }
            const ctx = this.configCtx
            return {
                eyebrow: fillPlaceholders(hero.eyebrow, ctx),
                title: fillPlaceholders(hero.title, ctx),
                subtitle: fillPlaceholders(hero.subtitle, ctx),
            }
        },
        // 配了 kpis 就按配置算，没配沿用下面 stats 那张内置表
        statsView() {
            if (!this.conf) {
                return this.stats
            }
            return resolveKpis(this.conf.kpis, this.configCtx)
        },
        customBlocks() {
            return this.conf ? this.conf.blocks : []
        },
    },
    created() {
        this.load()
        this.loadAiModels()
        this.loadConfig()
    },
    beforeDestroy() {
        this.clearCrawlerTimer()
    },
    methods: {
        load() {
            this.dashboards = listDashboards()
            this.activity = listActivity(12)
            this.storageChars = this.readStorageChars()

            assetList({})
                .then((res) => {
                    this.assets = res.data || []
                })
                .catch(() => {})

            dataCatalogs({})
                .then((res) => {
                    this.catalogs = res.data || []
                })
                .catch(() => {})

            this.fetchCrawler()
        },

        readStorageChars() {
            let chars = 0
            try {
                for (let i = 0; i < window.localStorage.length; i++) {
                    const key = window.localStorage.key(i)
                    chars += key.length + (window.localStorage.getItem(key) || '').length
                }
            } catch (e) {
                return 0
            }
            return chars
        },

        /**
         * 读概览配置。没配过（custom=false）就保持 conf=null，页面走内置逻辑。
         * 求值/解析失败也只提示一行，不拦页面 —— 概览是首页，不能因为一段配置白屏。
         */
        loadConfig() {
            overviewConfigGet()
                .then((res) => {
                    const data = res.data || {}
                    if (!data.custom) {
                        this.conf = null
                        return
                    }
                    try {
                        this.conf = normalizeConfig(evaluateConfig(data.code, this.configCtx))
                        this.confError = ''
                    } catch (e) {
                        this.conf = null
                        this.confError = e && e.name === 'SyntaxError'
                            ? `代码有语法错误：${e.message}`
                            : (e.message || '配置代码执行出错')
                    }
                })
                .catch(() => {
                    // 后端没起来 / 接口 404：静默用内置内容，和别的接口一致
                    this.conf = null
                })
        },

        /** 面板是否显示。没配置时全开 */
        show(key) {
            if (!this.conf) {
                return true
            }
            return this.conf.panels[key] !== false
        },

        /** 一行两块的栅格：另一块被关掉时这一块铺满 12 列，不留半截空行 */
        pairSpan(self, other, ownSpan) {
            if (!this.show(self)) {
                return ''
            }
            return this.show(other) ? `span-${ownSpan}` : 'span-12'
        },

        // 只读配置里的模型名单：不打模型，不消耗免费额度
        loadAiModels() {
            aiStatus()
                .then((res) => {
                    const models = (res.data && res.data.models) || []
                    this.aiModels = models.map((model) => ({ model, ok: null }))
                    this.aiQuota = (res.data && res.data.quota) || null
                    this.aiProviderName = (res.data && res.data.provider && res.data.provider.name) || ''
                })
                .catch(() => {
                    this.aiModels = []
                })
        },

        // 每点一次刷新 = 每个模型各发 1 次极短请求（免费池 50 次/天，一次刷新占 5 次）
        runProbe() {
            if (this.aiProbing) {
                return
            }
            this.aiProbing = true
            this.aiProbeError = ''
            aiProbe()
                .then((res) => {
                    const data = res.data || {}
                    this.aiModels = data.models || []
                    this.aiProbeAt = data.at || Date.now()
                    this.aiQuota = data.quota || this.aiQuota
                    this.aiProviderName = (data.provider && data.provider.name) || this.aiProviderName
                })
                .catch((e) => {
                    this.aiProbeError = e.message || '探测失败，确认后端已启动'
                })
                .finally(() => {
                    this.aiProbing = false
                })
        },

        // nvidia/nemotron-3.5-lightning:free → nemotron-3.5-lightning
        modelLabel(model) {
            const tail = String(model || '').split('/').pop()
            return tail.replace(/:free$/, '')
        },

        fetchCrawler() {
            crawlerStatus()
                .then((res) => {
                    const data = res.data || {}
                    this.crawlerSummary = data.summary || this.crawlerSummary
                    this.crawlerTasks = data.tasks || []
                    this.crawlerDown = false
                    this.scheduleCrawler()
                })
                .catch(() => {
                    this.crawlerDown = true
                    this.clearCrawlerTimer()
                })
        },

        // 有任务在跑才轮询，跑完就停 —— 常驻定时器没必要
        scheduleCrawler() {
            this.clearCrawlerTimer()
            if (this.crawlerSummary.running > 0) {
                this.crawlerTimer = window.setTimeout(() => {
                    this.fetchCrawler()
                }, 1500)
            }
        },

        clearCrawlerTimer() {
            if (this.crawlerTimer) {
                window.clearTimeout(this.crawlerTimer)
                this.crawlerTimer = 0
            }
        },

        runTask(task) {
            crawlerRun(task.id)
                .then(() => {
                    this.$message.success(`「${task.name}」开始采集`)
                    this.fetchCrawler()
                })
                .catch(() => {})
        },

        statusText(status) {
            return {
                running: '运行中',
                success: '成功',
                failed: '失败',
                paused: '停用',
            }[status] || status
        },

        metaOf(item) {
            return ACTIVITY_META[item.type] || { icon: 'el-icon-info', color: 'var(--dv-muted)' }
        },

        openActivity(item) {
            if (!item.link) {
                return
            }
            this.$router.push({ name: item.link, query: item.query || {} })
        },

        createDashboard() {
            this.$prompt('给这块大屏起个名字，之后随时可以改。', '新建大屏', {
                inputValue: suggestName(),
                inputPattern: /\S/,
                inputErrorMessage: '名字不能为空',
                confirmButtonText: '创建并打开',
                cancelButtonText: '取消',
            })
                .then(({ value }) => {
                    this.edit(createDashboard({ name: value }))
                })
                .catch(() => {})
        },

        edit(item) {
            this.$router.push({ name: 'dragHomeIndex', query: { id: item.id } })
        },

        // 删的永远是「最近编辑」那一块，删完列表和本机占用都要跟着刷新
        removeLatest() {
            const item = this.latest
            if (!item) {
                return
            }
            this.$confirm(`删除大屏「${item.name}」？删除后无法恢复。`, '删除确认', {
                type: 'warning',
                confirmButtonText: '删除',
                cancelButtonText: '取消',
            })
                .then(() => {
                    removeDashboard(item.id)
                    this.dashboards = listDashboards()
                    this.activity = listActivity(12)
                    this.storageChars = this.readStorageChars()
                    this.$message.success('已删除')
                })
                .catch(() => {})
        },

        go(name) {
            this.$router.push({ name })
        },

        formatNumber(value) {
            return Number(value || 0).toLocaleString('zh-CN')
        },

        formatTime(ts) {
            if (!ts) {
                return '—'
            }
            const diff = Date.now() - ts
            if (diff < 60 * 1000) {
                return '刚刚'
            }
            if (diff < 60 * 60 * 1000) {
                return `${Math.floor(diff / (60 * 1000))} 分钟前`
            }
            if (diff < 24 * 60 * 60 * 1000) {
                return `${Math.floor(diff / (60 * 60 * 1000))} 小时前`
            }
            const d = new Date(ts)
            const pad = n => String(n).padStart(2, '0')
            if (d.toDateString() === new Date().toDateString()) {
                return `今天 ${pad(d.getHours())}:${pad(d.getMinutes())}`
            }
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
        },
    },
}
</script>

<style lang="scss" scoped>
.overview {
    padding-top: 20px;
}

/* ---------------- 欢迎区 ---------------- */
.hero {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 14px;
    margin-bottom: 18px;

    .eyebrow {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: .14em;
        color: var(--dv-muted);
        text-transform: uppercase;
    }

    h1 {
        margin-top: 6px;
        font-size: 26px;
        font-weight: 700;
        letter-spacing: .01em;
        color: var(--dv-ink);
    }

    .sub {
        max-width: 620px;
        margin-top: 8px;
        font-size: 13px;
        line-height: 1.7;
        color: var(--dv-muted);
    }
}

/* ---------------- 指标卡 ---------------- */
.kpis {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
    margin-bottom: 16px;
}

.kpi {
    padding: 16px 18px;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius-lg);
    background: var(--dv-card);
    box-shadow: var(--dv-shadow);

    &-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    &-label {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: .12em;
        color: var(--dv-muted);
        text-transform: uppercase;
    }

    &-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        border-radius: 9px;
        font-size: 15px;
    }

    &-value {
        margin-top: 10px;
        font-family: var(--dv-mono);
        font-size: 26px;
        font-weight: 700;
        line-height: 1.1;
        color: var(--dv-ink);
    }

    &-unit {
        margin-left: 4px;
        font-family: inherit;
        font-size: 12px;
        font-weight: 400;
        color: var(--dv-muted);
    }

    &-sub {
        display: flex;
        align-items: center;
        margin-top: 8px;
        font-size: 12px;
        color: var(--dv-muted);
    }
}

.dot {
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-right: 6px;
    border-radius: 50%;
}

/* ---------------- 面板通用 ---------------- */
.rows {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: 16px;
    margin-bottom: 16px;
}

.span-8 {
    grid-column: span 8;
}

.span-4 {
    grid-column: span 4;
}

/* 同行另一块被配置关掉时，剩下那块铺满 —— 见 pairSpan() */
.span-12 {
    grid-column: span 12;
}

/* 配置读取/求值失败时的提示条，正常情况不出现 */
.conf-error {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 14px;
    padding: 8px 12px;
    border: 1px solid var(--dv-warn-line, rgba(201, 160, 61, .35));
    border-radius: var(--dv-radius);
    background: var(--dv-gold-soft);
    font-size: 12px;
    color: var(--dv-warn);

    a {
        margin-left: auto;
        color: var(--dv-green);
    }
}

/* 配置里 blocks 的 html 原样渲染，基础排版兜一下；
   v-html 出来的节点没有 scoped 的 data-v 属性，子选择器必须走 ::v-deep */
.block-html {
    font-size: 13px;
    line-height: 1.75;
    color: var(--dv-ink-2);

    ::v-deep(p + p) {
        margin-top: 8px;
    }

    ::v-deep(a) {
        color: var(--dv-green);
    }

    ::v-deep(code) {
        padding: 1px 5px;
        border-radius: 4px;
        background: var(--dv-fill);
        font-family: var(--dv-mono);
        font-size: 11px;
    }

    ::v-deep(ul),
    ::v-deep(ol) {
        padding-left: 18px;
    }

    ::v-deep(img) {
        max-width: 100%;
    }
}

.panel {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 16px 18px 18px;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius-lg);
    background: var(--dv-card);
    box-shadow: var(--dv-shadow);

    &-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 14px;

        h3 {
            font-size: 15px;
            font-weight: 600;
            color: var(--dv-ink);
        }
    }

    &-note {
        font-size: 11px;
        color: var(--dv-muted);
    }

    &-link {
        font-size: 12px;
        color: var(--dv-muted);

        &:hover {
            color: var(--dv-green);
        }
    }

    &-empty {
        padding: 26px 0;
        font-size: 12px;
        color: var(--dv-muted);
        text-align: center;

        a {
            color: var(--dv-green);
            cursor: pointer;
        }
    }
}

.link-btn {
    padding: 0;
    border: none;
    background: transparent;
    color: var(--dv-green);
    font-size: 12px;
    cursor: pointer;

    &:hover {
        color: var(--dv-green-2);
    }
}

/* ---------------- 继续编辑 ---------------- */
.resume {
    display: flex;
    flex: 1;
    align-items: stretch;
    gap: 20px;
    min-height: 300px;

    &-thumb {
        position: relative;
        flex: 1;
        min-width: 0;
        overflow: hidden;
        border-radius: var(--dv-radius);
        background: #1b1f2a;
        cursor: pointer;

        img {
            position: absolute;
            top: 0;
            left: 0;
            display: block;
            width: 100%;
            height: 100%;
            object-fit: cover;
            transition: transform .3s;
        }

        &:hover img {
            transform: scale(1.02);
        }
    }

    &-blank {
        position: absolute;
        top: 0;
        left: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        font-size: 34px;
        color: #4a5163;
    }

    &-side {
        display: flex;
        flex: 0 0 320px;
        flex-direction: column;
        justify-content: space-evenly;
        min-width: 0;
    }

    // 有内容时改成分上下两段：名字块吃掉剩余高度，操作区被顶到容器底边。
    // 空态只有两块内容，继续用 space-evenly 均匀铺开。
    &:not(.is-empty) {
        .resume-side {
            justify-content: flex-start;
        }

        .resume-block.is-name {
            flex: 1;
            height: auto;
            min-height: 0;
            padding-bottom: 25px;
        }
    }

    // 三个操作之间的间距沿用原来 space-evenly 的 25px
    &-actions {
        display: flex;
        flex: none;
        flex-direction: column;
        gap: 25px;

        .resume-block {
            height: 44px;
            min-height: 44px;
        }
    }

    // 四块内容各占 14.1% 高度，剩余空间由 space-evenly 均分成 5 份，
    // 内容 : 空白 ≈ 1 : 0.618（黄金比），高度变化时比例不散
    &-block {
        display: flex;
        flex: 0 0 auto;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 14.1%;
        min-height: 44px;
        min-width: 0;
    }

    &-name {
        // 最多两行（1.3 × 2），长名字换行显示，不再一行截断
        max-width: 100%;
        max-height: 2.6em;
        overflow: hidden;
        font-size: 20px;
        font-weight: 600;
        line-height: 1.3;
        color: var(--dv-ink);
        text-align: center;
        overflow-wrap: anywhere;
    }

    &-meta {
        max-width: 100%;
        margin-top: 4px;
        font-size: 13px;
        line-height: 1.4;
        color: var(--dv-muted);
        text-align: center;
    }

    ::v-deep(.el-button) {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        margin-left: 0;
        padding: 0 12px;
        overflow: hidden;
        font-size: 14px;

        i {
            font-size: 15px;
        }

        span {
            display: inline-block;
            max-width: 100%;
            overflow: hidden;
            vertical-align: middle;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }

    &.is-empty {
        .resume-thumb {
            background: var(--dv-line-soft);
            cursor: default;
        }

        .resume-blank {
            color: var(--dv-line);
        }
    }
}

/* ---------------- 环形图 ---------------- */
.donut-wrap {
    width: 100%;
    max-width: 460px;
    margin: 0 auto;
}

.donut {
    display: block;
    width: 100%;
    height: auto;

    &-track {
        fill: none;
        stroke: var(--dv-line-soft);
        stroke-width: 13;
    }

    &-seg {
        fill: none;
        stroke-width: 13;
        stroke-linecap: butt;
        transition: stroke-dasharray .3s ease;
    }

    &-tag polyline {
        fill: none;
        stroke-width: 1;
        opacity: .5;
    }

    /* 引导线末端的图例色点：不透明度拉满，比线更醒目 */
    &-dot {
        stroke: var(--dv-card);
        stroke-width: .8;
    }

    &-name {
        font-size: 12px;
        font-weight: 500;
        fill: var(--dv-ink);
    }

    &-val {
        font-size: 11px;
        fill: var(--dv-muted);
    }

    &-center-label {
        font-size: 10px;
        letter-spacing: .12em;
        fill: var(--dv-muted);
        text-anchor: middle;
    }

    &-center-value {
        font-family: var(--dv-mono);
        font-size: 20px;
        fill: var(--dv-ink);
        text-anchor: middle;
    }
}

/* ---------------- 近期改动 ---------------- */
.seg {
    display: flex;
    padding: 2px;
    border-radius: 8px;
    background: var(--dv-fill);

    button {
        padding: 3px 10px;
        border: none;
        border-radius: 6px;
        background: transparent;
        color: var(--dv-muted);
        font-size: 11px;
        cursor: pointer;
        transition: background .16s, color .16s;

        &:hover {
            color: var(--dv-ink-2);
        }

        &.on {
            background: var(--dv-card);
            color: var(--dv-ink);
            box-shadow: var(--dv-shadow);
        }
    }
}

.feed-note {
    margin: -6px 0 6px;
    font-size: 11px;
    color: var(--dv-muted);

    code {
        padding: 1px 5px;
        border-radius: 4px;
        background: var(--dv-fill);
        color: var(--dv-ink-2);
        font-family: var(--dv-mono);
        font-size: 10px;
    }
}

.timeline {
    flex: 1;

    /* 开发记录有二十多条，固定高度内部滚动，卡片不会被撑高 */
    max-height: 302px;
    padding-right: 4px;
    overflow-x: hidden;
    overflow-y: auto;

    &::-webkit-scrollbar {
        width: 6px;
    }

    /* scrollBar.scss 里有条全局的 ::-webkit-scrollbar-thumb !important，这里必须压过去 */
    &::-webkit-scrollbar-thumb {
        border-radius: 3px;
        background-color: var(--dv-fill-2) !important;
    }

    &::-webkit-scrollbar-track {
        background-color: transparent !important;
    }

    li {
        display: flex;
        align-items: flex-start;
        padding: 9px 0;

        & + li {
            border-top: 1px solid var(--dv-line-soft);
        }
    }

    .tl-icon {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 26px;
        margin-right: 10px;
        border-radius: 8px;
        background: var(--dv-fill);
        font-size: 13px;
    }

    .tl-body {
        flex: 1;
        min-width: 0;
    }

    .tl-title {
        overflow: hidden;
        font-size: 13px;
        color: var(--dv-ink);
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* 开发记录的类型徽标：新增 / 删减 / 调整 / 修复 */
    .tl-type {
        display: inline-block;
        margin-right: 6px;
        padding: 0 5px;
        border-radius: 4px;
        font-size: 10px;
        font-style: normal;
        line-height: 16px;
        vertical-align: 1px;

        &.is-add {
            background: var(--dv-green-soft);
            color: var(--dv-green);
        }

        &.is-remove {
            background: var(--dv-danger-soft);
            color: var(--dv-danger);
        }

        &.is-change {
            background: var(--dv-blue-soft);
            color: var(--dv-blue);
        }

        &.is-fix {
            background: var(--dv-gold-soft);
            color: var(--dv-warn);
        }
    }

    .tl-count {
        margin-left: 6px;
        padding: 0 5px;
        border-radius: 20px;
        background: var(--dv-green-soft);
        color: var(--dv-green);
        font-size: 10px;
        font-style: normal;
    }

    .tl-meta {
        margin-top: 3px;
        font-size: 11px;
        color: var(--dv-muted);
    }

    .tl-open {
        flex: none;
        margin-left: 8px;
        padding: 2px 4px;
        border: none;
        background: transparent;
        color: var(--dv-muted);
        cursor: pointer;

        &:hover {
            color: var(--dv-green);
        }
    }
}

/* ---------------- 爬虫状态 ---------------- */
.crawler-sum {
    display: flex;
    flex-wrap: wrap;
    margin-bottom: 10px;
    font-size: 12px;
    color: var(--dv-muted);

    .cs-item {
        display: flex;
        align-items: center;
        margin-right: 14px;
    }

    .dot.is-running {
        background: var(--dv-gold);
    }

    .dot.is-success {
        background: var(--dv-green-2);
    }

    .dot.is-failed {
        background: var(--dv-danger);
    }
}

.crawler-list {
    flex: 1;

    li {
        display: flex;
        align-items: center;
        padding: 8px 0;

        & + li {
            border-top: 1px solid var(--dv-line-soft);
        }
    }

    .st {
        flex: none;
        width: 46px;
        padding: 2px 0;
        border-radius: 5px;
        font-size: 10px;
        text-align: center;

        &.is-running {
            background: var(--dv-gold-soft);
            color: var(--dv-warn);
        }

        &.is-success {
            background: var(--dv-green-soft);
            color: var(--dv-green);
        }

        &.is-failed {
            background: var(--dv-danger-soft);
            color: var(--dv-danger);
        }

        &.is-paused {
            background: var(--dv-fill);
            color: var(--dv-muted);
        }
    }

    .c-info {
        flex: 1;
        min-width: 0;
        margin: 0 8px;

        strong {
            display: block;
            overflow: hidden;
            font-size: 12px;
            font-weight: 500;
            color: var(--dv-ink);
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        small {
            display: block;
            margin-top: 2px;
            overflow: hidden;
            font-size: 10px;
            color: var(--dv-muted);
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .err {
            color: var(--dv-danger);
            font-style: normal;
        }
    }

    .run {
        flex: none;
        width: 24px;
        height: 24px;
        border: 1px solid var(--dv-line);
        border-radius: 7px;
        background: var(--dv-card);
        color: var(--dv-muted);
        font-size: 12px;
        cursor: pointer;

        &:hover:not(:disabled) {
            border-color: var(--dv-green);
            color: var(--dv-green);
        }

        &:disabled {
            opacity: .45;
            cursor: not-allowed;
        }

        .spin {
            display: inline-block;
            animation: dv-spin 1s linear infinite;
        }
    }
}

@keyframes dv-spin {
    from {
        transform: rotate(0);
    }

    to {
        transform: rotate(360deg);
    }
}

/* ---------------- AI 运行状态 ---------------- */
.probe-head {
    display: flex;
    align-items: center;
    gap: 12px;
}

.probe-quota {
    &.is-low {
        color: var(--dv-danger);
    }
}

.probe-refresh {
    i {
        margin-right: 2px;
    }

    &.is-loading i {
        display: inline-block;
        animation: dv-spin 1s linear infinite;
    }

    &:disabled {
        opacity: .6;
        cursor: not-allowed;
    }
}

.probe-list {
    flex: 1;

    li {
        display: flex;
        align-items: center;
        padding: 9px 0;

        & + li {
            border-top: 1px solid var(--dv-line-soft);
        }
    }

    .st {
        flex: none;
        width: 46px;
        padding: 2px 0;
        border-radius: 5px;
        font-size: 10px;
        text-align: center;

        &.is-success {
            background: var(--dv-green-soft);
            color: var(--dv-green);
        }

        &.is-failed {
            background: var(--dv-danger-soft);
            color: var(--dv-danger);
        }

        &.is-idle {
            background: var(--dv-fill);
            color: var(--dv-muted);
        }
    }

    .p-info {
        flex: 1;
        min-width: 0;
        margin: 0 10px;

        strong {
            display: block;
            overflow: hidden;
            font-size: 12px;
            font-weight: 500;
            color: var(--dv-ink);
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        small {
            display: block;
            margin-top: 2px;
            overflow: hidden;
            font-family: var(--dv-mono);
            font-size: 10px;
            color: var(--dv-muted);
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }

    .p-metrics {
        display: flex;
        flex: none;
        align-items: center;
        gap: 12px;
        font-size: 11px;
        color: var(--dv-muted);
    }

    .p-metric {
        b {
            font-family: var(--dv-mono);
            font-size: 13px;
            font-weight: 600;
            color: var(--dv-ink);
        }
    }

    .p-idle {
        font-size: 11px;
        color: var(--dv-muted);
    }

    .p-error {
        max-width: 280px;
        overflow: hidden;
        color: var(--dv-danger);
        text-overflow: ellipsis;
        white-space: nowrap;
    }
}

/* ---------------- 资源快照 ---------------- */
.storage {
    padding: 12px 14px;
    border-radius: var(--dv-radius);
    background: var(--dv-fill);

    &-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 12px;
        color: var(--dv-muted);

        strong {
            font-family: var(--dv-mono);
            font-size: 12px;
            color: var(--dv-ink);
        }
    }

    &-bar {
        height: 6px;
        margin: 9px 0 8px;
        overflow: hidden;
        border-radius: 20px;
        background: var(--dv-fill-2);

        i {
            display: block;
            height: 100%;
            border-radius: 20px;
            background: linear-gradient(90deg, var(--dv-green) 0%, var(--dv-green-2) 100%);
        }
    }

    &-tip {
        font-size: 11px;
        color: var(--dv-muted);
    }
}

.snap {
    flex: 1;
    margin-top: 12px;

    li {
        display: flex;
        align-items: center;
        padding: 8px 0;
        font-size: 12px;
        cursor: pointer;

        & + li {
            border-top: 1px solid var(--dv-line-soft);
        }

        &:hover .snap-name {
            color: var(--dv-green);
        }

        > i {
            width: 16px;
            margin-right: 8px;
            color: var(--dv-muted);
        }
    }

    &-name {
        flex: 1;
        color: var(--dv-ink-2);
    }

    &-val {
        font-family: var(--dv-mono);
        color: var(--dv-ink);
    }
}

/* ---------------- 响应式 ---------------- */
@media (max-width: 1280px) {
    .kpis {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .span-8,
    .span-4 {
        grid-column: span 12;
    }
}

@media (max-width: 720px) {
    .kpis {
        grid-template-columns: minmax(0, 1fr);
    }

    .hero h1 {
        font-size: 22px;
    }
}
</style>
