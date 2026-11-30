<template>
    <div class="ai">
        <!-- 顶部：状态 + 历史 -->
        <div class="ai-bar">
            <div class="ai-state">
                <i class="dot" :class="stateClass" />
                <span
                    v-if="status.configured"
                    class="state-text"
                    :title="stateText"
                >{{ stateText }}</span>
                <span v-else class="state-text">
                    {{ activeName }}还没配 API Key，去「AI 管理」填一个
                </span>
            </div>
            <div class="ai-ops">
                <span class="ops-label">模型服务</span>
                <el-select
                    v-model="providerId"
                    size="mini"
                    class="provider-select"
                    :loading="switching"
                    :disabled="switching || !providers.length"
                    placeholder="选择服务商"
                >
                    <el-option
                        v-for="p in providers"
                        :key="p.id"
                        :label="p.name"
                        :value="p.id"
                        :disabled="!p.hasKey"
                    >
                        <span class="opt-name">{{ p.name }}</span>
                        <span class="opt-model">{{ p.hasKey ? (p.model || '未配置模型') : '未填 Key' }}</span>
                    </el-option>
                </el-select>
                <el-button
                    size="mini"
                    type="text"
                    class="ops-manage"
                    @click="goManage"
                >
                    管理
                </el-button>
                <el-button
                    v-if="messages.length"
                    size="mini"
                    type="text"
                    @click="clearAll"
                >
                    清空记录
                </el-button>
            </div>
        </div>

        <!-- 空态引导 -->
        <div v-if="!hasData" class="ai-hero">
            <i class="el-icon-connection hero-icon" />
            <h3>先选择要分析的数据集</h3>
            <p class="hero-tip">
                可以选多个。多个数据集会按公共字段并成一张视图，再用「来源」字段做对比。
            </p>
        </div>

        <div v-else-if="!messages.length" class="ai-hero">
            <i class="el-icon-magic-stick hero-icon" />
            <h3>用 AI 分析「{{ datasetLabel }}」</h3>
            <p v-if="datasets.length > 1" class="hero-tip">
                已把 {{ datasets.length }} 个数据集并成一张视图，只保留公共字段；
                图例里的名字就是数据集来源。模型只出查询计划，数字由后端真算。
            </p>
            <p v-else class="hero-tip">
                模型只负责把你的问题翻译成查询计划，数字由后端在原始数据上算出来，不是编的。
            </p>
            <div class="chips">
                <button
                    v-for="q in suggestions"
                    :key="q"
                    type="button"
                    class="chip"
                    :disabled="loading"
                    @click="ask(q)"
                >
                    {{ q }}
                </button>
            </div>
        </div>

        <!-- 对话 -->
        <div v-else ref="scroller" class="ai-list">
            <div
                v-for="msg in messages"
                :key="msg.id"
                class="msg"
                :class="msg.role"
            >
                <div
                    class="bubble"
                    :class="{ 'has-chart': msg.role !== 'user' && msg.chart && msg.chart.option }"
                >
                    <p v-if="msg.role === 'user'" class="q">{{ msg.text }}</p>

                    <template v-else>
                        <p class="a">{{ msg.text || '（没有文字结论）' }}</p>

                        <p v-if="msg.warning" class="warn">
                            <i class="el-icon-warning-outline" /> {{ msg.warning }}
                        </p>

                        <div v-if="msg.chart && msg.chart.option" class="chart-wrap">
                            <div :id="chartId(msg)" class="chart" />
                            <div v-if="msg.facts && msg.facts.length" class="facts">
                                <span v-for="f in msg.facts" :key="f.label" class="fact">
                                    <em>{{ f.label }}</em>
                                    {{ formatNum(f.value) }}
                                    <small v-if="f.note">{{ f.note }}</small>
                                </span>
                            </div>
                        </div>

                        <div class="msg-ops">
                            <el-button
                                v-if="msg.chart && msg.chart.option"
                                size="mini"
                                type="primary"
                                icon="el-icon-data-board"
                                @click="toDashboard(msg)"
                            >
                                生成大屏
                            </el-button>
                            <el-button size="mini" type="text" @click="removeMsg(msg)">
                                删除
                            </el-button>
                        </div>
                    </template>
                </div>
            </div>

            <div v-if="loading" class="msg assistant">
                <div class="bubble thinking">
                    <i class="el-icon-loading" /> 正在理解问题并计算结果…
                </div>
            </div>
        </div>

        <!-- 输入 -->
        <div class="ai-input">
            <el-input
                v-model="question"
                type="textarea"
                :rows="2"
                resize="none"
                :disabled="loading || !hasData"
                :placeholder="hasData ? '问点什么，比如「销量前 10 的品牌」「近半年每月走势」「各厂商占比」' : '先在上方选择数据集'"
                @keydown.enter.native="onEnter"
            />
            <el-button
                type="primary"
                icon="el-icon-s-promotion"
                :loading="loading"
                :disabled="!hasData"
                @click="ask()"
            >
                分析
            </el-button>
        </div>
    </div>
</template>

<script>
import { aiStatus, aiAnalyze, aiProviderActivate } from '@/api/ai'
import { listAnalysis, saveAnalysis, removeAnalysis, clearAnalysis } from '@/utils/analysisStore'
import { createDashboardFromAnalysis } from '@/utils/aiDashboard'

/** 不同字段结构给不同的问题建议，问得越具体，模型给的查询计划越准 */
const SUGGEST_BY_FIELD = {
    manufacturer: '销量前 10 的品牌',
    model: '销量前 10 的车型',
    month: '最近 12 个月销量走势',
    country: '各国品牌销量占比',
}

export default {
    name: 'AiAnalysis',
    props: {
        // 选中的数据集元信息数组：{ key, label, fields, rows, kind }
        datasets: {
            type: Array,
            default: () => [],
        },
    },
    data() {
        return {
            status: {
                configured: false,
                models: [],
                primary: '',
                provider: null,
                activeId: '',
                providers: [],
            },
            switching: false,
            messages: [],
            question: '',
            loading: false,
        }
    },
    computed: {
        stateClass() {
            if (!this.status.configured) return 'off'
            return 'on'
        },
        // 下拉里可选的「后端已配好的服务商」，key 由后端保管，这里只有名称
        providers() {
            return this.status.providers || []
        },
        activeName() {
            const item = this.status.provider
            return item && item.name ? `「${item.name}」` : '当前服务商'
        },
        // 状态行：服务商 · 主模型（+ 备用数量），切换后一眼能看出现在用的是哪家。
        // 整句在这里拼好，别在模板里跨行插值——Vue 会把换行折成空格，
        // 渲染成「…:free ，挂了自动切 4 个备用」。
        stateText() {
            const name = this.status.provider && this.status.provider.name
            const model = this.status.primary
            const head = name && model ? `${name} · ${model}` : (name || model || '')
            const extra = this.status.models && this.status.models.length > 1
                ? `，挂了自动切 ${this.status.models.length - 1} 个备用`
                : ''
            return `${head}${extra}`
        },
        /**
         * 下拉的双向绑定直接落到「设为当前服务商」这个动作上。
         * getter 读后端回的真实状态，setter 只发请求不本地改值：
         * 切换失败时控件会自动弹回原来那条，不会出现界面和配置不一致。
         */
        providerId: {
            get() {
                return (this.status.provider && this.status.provider.id) || ''
            },
            set(id) {
                this.switchProvider(id)
            },
        },
        hasData() {
            return this.datasets.length > 0
        },
        datasetLabel() {
            const count = this.datasets.length
            if (!count) return ''
            if (count === 1) return this.datasets[0].label
            return `${this.datasets[0].label} 等 ${count} 个数据集`
        },
        // 多个数据集时字段取并集：公共字段会出现在每个数据集里，
        // 非公共字段模型拿不到（后端并表时已丢弃），这里只用来给问题建议
        allFields() {
            const set = new Set()
            this.datasets.forEach((item) => {
                (item.fields || []).forEach(field => set.add(field))
            })
            return [...set]
        },
        suggestions() {
            const fields = this.allFields
            const list = Object.keys(SUGGEST_BY_FIELD)
                .filter(name => fields.includes(name))
                .map(name => SUGGEST_BY_FIELD[name])
                .slice(0, 4)
            if (this.datasets.length > 1) {
                list.unshift('这些数据集之间有什么差异')
            }
            if (!list.length) {
                list.push('这些数据能看出什么结论')
            }
            return list
        },
    },
    watch: {
        /**
         * 父组件的 datasets 是异步拉回来的，组件 created 时还是空数组，
         * 模板走的是「先选择数据集」的空态，`.ai-list` 根本没渲染，
         * 这时候 renderCharts 拿不到 DOM 会静默跳过。等数据集到位后必须补画一次，
         * 否则历史记录里的图表永远空白（只提问才会顺带触发一次）。
         */
        hasData(val) {
            this.disposeCharts()
            if (val) this.$nextTick(this.renderCharts)
        },
    },
    created() {
        this.charts = new Map()
        // 每个图表容器的尺寸监听，容器变宽/变窄时让 ECharts 跟着重算，
        // 只靠 window resize 覆盖不到「侧栏折叠、气泡随文字变化」这些场景
        this.observers = new Map()
        // 容器还没布局出宽度时的重试计数，避免死循环
        this.retries = {}
        this.loadStatus()
        this.loadHistory()
    },
    mounted() {
        window.addEventListener('resize', this.resizeCharts)
        this.renderCharts()
    },
    beforeDestroy() {
        window.removeEventListener('resize', this.resizeCharts)
        this.disposeCharts()
    },
    methods: {
        loadStatus() {
            return aiStatus()
                .then((res) => {
                    this.status = {
                        ...this.status,
                        ...(res.data || {}),
                    }
                })
                .catch(() => {
                    // 后端没起来时保留老结构，至少下拉不会崩
                    this.status = {
                        configured: false,
                        models: [],
                        primary: '',
                        provider: null,
                        activeId: '',
                        providers: [],
                    }
                })
        },

        /**
         * 手动切换服务商。
         *
         * 走的是和「AI 管理」页同一个接口，切换是**全局持久化**的
         * （写进 backend/.ai-providers.json 的 activeId），
         * 所以概览页的模型探测、之后的每次分析都会跟着变。
         */
        switchProvider(id) {
            const target = this.providers.find((p) => p.id === id)
            if (!target || !id || id === this.providerId) return
            if (!target.hasKey) {
                this.$message.warning(`「${target.name}」还没填 API Key，先去「AI 管理」补上`)
                return
            }

            this.switching = true
            aiProviderActivate(id)
                .then(() => this.loadStatus())
                .then(() => {
                    this.$message.success(`已切换到「${target.name}」`)
                })
                .catch((e) => {
                    this.$message.error(e.message || '切换失败')
                })
                .finally(() => {
                    this.switching = false
                })
        },

        goManage() {
            this.$router.push({ name: 'systemAi' })
        },

        loadHistory() {
            // 历史不按数据集拆分，全部读出来展示，换数据集也不会丢
            this.messages = []
            listAnalysis().forEach((rec) => {
                if (rec.question) {
                    this.messages.push({
                        id: `${rec.id}-q`,
                        recordId: rec.id,
                        role: 'user',
                        text: rec.question,
                        createdAt: rec.createdAt,
                    })
                }
                this.messages.push({
                    id: `${rec.id}-a`,
                    recordId: rec.id,
                    role: 'assistant',
                    text: this.cleanText(rec.text),
                    chart: rec.chart || null,
                    facts: rec.facts || [],
                    model: rec.model || '',
                    question: rec.question || '',
                    createdAt: rec.createdAt,
                })
            })
            // 切数据集时旧图表挂在已销毁的 DOM 上，先统一清掉，下一帧重绘
            this.disposeCharts()
            this.$nextTick(this.renderCharts)
        },

        chartId(msg) {
            return `ai-chart-${msg.id}`
        },

        /** 清掉所有图表实例和尺寸监听（切数据集、清空、销毁时用） */
        disposeCharts() {
            if (this.observers) {
                this.observers.forEach((ob) => ob.disconnect())
                this.observers.clear()
            }
            if (this.charts) {
                this.charts.forEach((chart) => {
                    if (chart) chart.dispose()
                })
                this.charts.clear()
            }
        },

        /**
         * 容器宽度还没算出来时（比如刚切到有数据的分组、滚动区刚挂载），
         * ECharts init 会按 0 宽画出一张空图，甚至直接画不出来。
         * 下一帧再试，最多 20 帧，避免 DOM 真不存在时死循环。
         */
        scheduleRetry(id) {
            const tries = this.retries[id] || 0
            if (tries >= 20) return
            this.retries[id] = tries + 1
            window.requestAnimationFrame(() => this.renderCharts())
        },

        /** 容器尺寸一变就重算，图表跟着气泡宽度走，不会溢出到空白区域 */
        bindResize(id, el, chart) {
            this.unbindResize(id)
            if (typeof ResizeObserver === 'undefined') return
            const ob = new ResizeObserver(() => {
                if (el.clientWidth && el.clientHeight) chart.resize()
            })
            ob.observe(el)
            this.observers.set(id, ob)
        },

        unbindResize(id) {
            const ob = this.observers.get(id)
            if (ob) {
                ob.disconnect()
                this.observers.delete(id)
            }
        },

        // ECharts 实例按消息 id 存，避免同一个 DOM 被重复 init
        renderCharts() {
            this.$nextTick(() => {
                this.messages.forEach((msg) => {
                    if (msg.role !== 'assistant' || !msg.chart || !msg.chart.option) return
                    const el = document.getElementById(this.chartId(msg))
                    if (!el) return
                    if (!el.clientWidth) {
                        this.scheduleRetry(msg.id)
                        return
                    }
                    this.retries[msg.id] = 0
                    let chart = this.charts.get(msg.id)
                    // 容器被重建（v-if 切换）后旧实例还指着已移除的 DOM，要重建
                    if (chart && chart.getDom() !== el) {
                        chart.dispose()
                        this.unbindResize(msg.id)
                        chart = null
                    }
                    if (!chart) {
                        chart = this.$echarts.init(el)
                        this.charts.set(msg.id, chart)
                        this.bindResize(msg.id, el, chart)
                    }
                    chart.setOption(msg.chart.option, true)
                    chart.resize()
                })
            })
        },

        resizeCharts() {
            this.charts.forEach((chart) => {
                if (chart) chart.resize()
            })
        },

        onEnter(e) {
            // 回车发送，Shift+回车换行
            if (e.shiftKey) return
            e.preventDefault()
            this.ask()
        },

        ask(preset) {
            const text = String(preset || this.question || '').trim()
            if (!text || this.loading || !this.hasData) return

            const keys = this.datasets.map(item => item.key)
            const history = this.buildHistory()
            // 一问一答共用一个 recordId，删除时整组一起删，localStorage 也按它定位
            const recordId = `p${Date.now().toString(36)}`

            this.messages.push({
                id: `${recordId}-q`,
                recordId,
                role: 'user',
                text,
                createdAt: Date.now(),
            })
            this.question = ''
            this.loading = true
            this.scrollToBottom()

            aiAnalyze({ keys, question: text, history })
                .then((res) => {
                    const data = res.data || {}
                    const msg = {
                        id: `${recordId}-a`,
                        recordId,
                        role: 'assistant',
                        text: this.cleanText(data.text),
                        chart: data.chart || null,
                        facts: data.facts || [],
                        warning: data.warning || '',
                        model: data.model || '',
                        question: text,
                        createdAt: Date.now(),
                    }
                    this.messages.push(msg)
                    saveAnalysis({
                        id: recordId,
                        keys,
                        question: text,
                        text: msg.text,
                        chart: msg.chart,
                        facts: msg.facts,
                        model: msg.model,
                    })
                    this.$nextTick(this.renderCharts)
                })
                .catch((e) => {
                    this.messages.push({
                        id: `${recordId}-a`,
                        recordId,
                        role: 'assistant',
                        text: '',
                        warning: e.message || 'AI 分析失败',
                        createdAt: Date.now(),
                    })
                })
                .finally(() => {
                    this.loading = false
                    this.scrollToBottom()
                })
        },

        // 只带最近两轮文字进上下文，图表数据不带（避免把 prompt 撑爆）
        buildHistory() {
            return this.messages
                .filter(msg => msg.text)
                .slice(-4)
                .map(msg => ({ role: msg.role, content: msg.text }))
        },

        scrollToBottom() {
            this.$nextTick(() => {
                const el = this.$refs.scroller
                if (el) el.scrollTop = el.scrollHeight
            })
        },

        removeMsg(msg) {
            const recordId = msg.recordId || msg.id
            this.messages = this.messages.filter(item => (item.recordId || item.id) !== recordId)
            // 一问一答两个气泡共用一个 recordId，图表实例要一起清
            Array.from(this.charts.keys()).forEach((id) => {
                if (id === recordId || id.indexOf(`${recordId}-`) === 0) {
                    const chart = this.charts.get(id)
                    if (chart) chart.dispose()
                    this.charts.delete(id)
                    this.unbindResize(id)
                }
            })
            removeAnalysis(recordId)
        },

        clearAll() {
            this.$confirm('清空所有分析记录？', '提示', { type: 'warning' })
                .then(() => {
                    this.disposeCharts()
                    this.messages = []
                    clearAnalysis()
                })
                .catch(() => {})
        },

        toDashboard(msg) {
            const meta = createDashboardFromAnalysis({
                datasetLabel: this.datasetLabel || '数据集',
                question: msg.question || this.lastQuestionOf(msg),
                text: msg.text,
                chart: msg.chart,
            })
            if (!meta) {
                this.$message({ message: '生成失败：这条记录没有图表', type: 'warning' })
                return
            }
            this.$router.push({ name: 'dragHomeIndex', query: { id: meta.id } })
        },

        // 助手消息本身不存问题，往回找最近一条用户提问
        lastQuestionOf(msg) {
            const index = this.messages.indexOf(msg)
            for (let i = index - 1; i >= 0; i--) {
                if (this.messages[i].role === 'user') return this.messages[i].text
            }
            return 'AI 分析'
        },

        formatNum(value) {
            const num = Number(value)
            if (Number.isNaN(num)) return value
            if (Math.abs(num) >= 10000) return `${(num / 10000).toFixed(1)} 万`
            return num.toLocaleString()
        },

        // 模型爱在文字里写 `_dataset` 这种行内代码，气泡里没有 Markdown 渲染，
        // 反引号会原样露出来，直接去掉
        cleanText(text) {
            return String(text || '').replace(/`/g, '')
        },
    },
}
</script>

<style lang="scss" scoped>
.ai {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 480px;
}

.ai-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 2px 10px;
    border-bottom: 1px solid var(--dv-line-soft);
}

.ai-state {
    display: flex;
    align-items: center;
    flex: 1;
    min-width: 0;
    font-size: 12px;
    color: var(--dv-muted);

    .state-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .dot {
        flex: none;
        width: 7px;
        height: 7px;
        margin-right: 6px;
        border-radius: 50%;
        background: var(--dv-muted);

        &.on {
            background: var(--dv-green-2);
            box-shadow: 0 0 0 3px rgba(31, 138, 99, .15);
        }

        &.off {
            background: var(--dv-danger);
        }
    }
}

.ai-ops {
    display: flex;
    align-items: center;
    flex: none;
    gap: 8px;
    margin-left: 12px;

    .ops-label {
        font-size: 12px;
        color: var(--dv-muted);
    }

    .provider-select {
        width: 168px;
    }

    .ops-manage {
        padding: 0;
        font-size: 12px;
    }
}

/* 选项两栏：左服务商名，右主模型。span 由本组件渲染，scoped 属性照样带得上 */
.opt-name {
    float: left;
    color: var(--dv-ink);
}

.opt-model {
    float: right;
    max-width: 150px;
    margin-left: 16px;
    overflow: hidden;
    font-size: 12px;
    color: var(--dv-muted);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ai-hero {
    flex: 1;
    padding: 40px 20px;
    text-align: center;

    .hero-icon {
        font-size: 42px;
        color: var(--dv-green-2);
    }

    h3 {
        margin-top: 14px;
        font-size: 16px;
        font-weight: 600;
        color: var(--dv-ink);
    }

    .hero-tip {
        max-width: 460px;
        margin: 8px auto 0;
        font-size: 12px;
        line-height: 1.7;
        color: var(--dv-muted);
    }
}

.chips {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    max-width: 560px;
    margin: 20px auto 0;
}

.chip {
    padding: 6px 12px;
    border: 1px solid var(--dv-line);
    border-radius: 20px;
    background: var(--dv-fill);
    color: var(--dv-ink-2);
    font-family: inherit;
    font-size: 12px;
    cursor: pointer;
    transition: all .16s;

    &:hover:not(:disabled) {
        border-color: var(--dv-green-2);
        color: var(--dv-green);
        background: var(--dv-green-soft);
    }

    &:disabled {
        cursor: not-allowed;
        opacity: .6;
    }
}

.ai-list {
    flex: 1;
    max-height: 520px;
    padding: 14px 2px;
    overflow-y: auto;

    &::-webkit-scrollbar {
        width: 6px;
    }

    &::-webkit-scrollbar-thumb {
        border-radius: 3px;
        background-color: var(--dv-fill-2) !important;
    }

    &::-webkit-scrollbar-track {
        background-color: transparent !important;
    }
}

.msg {
    display: flex;
    margin-bottom: 14px;

    &.user {
        justify-content: flex-end;
    }
}

.bubble {
    max-width: 92%;
    padding: 10px 14px;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius);
    background: var(--dv-fill);
    font-size: 13px;
    line-height: 1.7;
    color: var(--dv-ink);

    /* 带图表的气泡占满整行：气泡宽度原本是收缩到文字宽度的，
       图表 100% 会跟着文字忽宽忽窄；固定成整行宽后图表尺寸才稳定 */
    &.has-chart {
        width: 100%;
        max-width: 100%;
    }

    .msg.user & {
        border-color: var(--dv-green);
        background: var(--dv-green);
        color: var(--dv-on-green);
    }
}

.q,
.a {
    white-space: pre-wrap;
    word-break: break-word;
}

.warn {
    margin-top: 8px;
    font-size: 12px;
    color: var(--dv-warn);
}

.thinking {
    color: var(--dv-muted);
}

.chart-wrap {
    margin-top: 12px;
    padding: 8px;

    /* 图表 option 是按深色大屏配的色（浅色文字/深色网格），
       这里给一块深底当「大屏预览」，否则标题和坐标轴在白底上看不清 */
    border-radius: 10px;
    background: #0b1a13;
}

.chart {
    width: 100%;
    height: 320px;
}

.facts {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    margin-top: 8px;
}

.fact {
    font-size: 12px;
    color: var(--dv-ink-2);

    em {
        margin-right: 4px;
        font-style: normal;
        color: var(--dv-muted);
    }

    small {
        margin-left: 4px;
        color: var(--dv-muted);
    }
}

.msg-ops {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
}

.ai-input {
    display: flex;
    align-items: flex-end;
    gap: 10px;
    padding-top: 12px;
    border-top: 1px solid var(--dv-line-soft);
}
</style>
