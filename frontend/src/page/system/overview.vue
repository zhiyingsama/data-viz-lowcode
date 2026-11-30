<template>
    <div class="fillcontain">
        <page-head title="概览配置">
            <template #desc>
                首页「概览」的欢迎语、指标卡、面板显隐、额外区块都由这份代码决定。改完点保存，回概览刷新即可；
                没配过就是内置默认内容，配置写错只会让概览退回默认，不会白屏。
            </template>
            <el-button size="small" icon="el-icon-refresh-left" :loading="loading" @click="reload">重新加载</el-button>
            <el-button size="small" icon="el-icon-refresh" @click="restore">恢复默认</el-button>
            <el-button size="small" type="primary" :loading="saving" @click="save">保存</el-button>
        </page-head>

        <div class="cfg-status">
            <span class="tag" :class="custom ? 'is-custom' : 'is-default'">
                {{ custom ? '已自定义' : '内置默认' }}
            </span>
            <span v-if="updatedAt" class="note">上次保存 {{ formatTime(updatedAt) }}</span>
            <span class="note">保存在后端 <code>backend/overview.config.js</code>，不随仓库提交</span>
        </div>

        <div class="cfg-body">
            <div class="cfg-editor">
                <div class="ed-head">
                    <span>配置代码</span>
                    <em>module.exports = { ... } · 可以写函数 · 后端存盘前会求值校验</em>
                </div>

                <textarea
                    v-model="code"
                    class="ed-code"
                    aria-label="概览配置代码"
                    spellcheck="false"
                    @keydown.tab="onTab"
                    @input="error = ''"
                />

                <p v-if="error" class="ed-error">
                    <i class="el-icon-warning-outline" />
                    {{ error }}
                </p>
                <ul v-else-if="warnings.length" class="ed-warn">
                    <li v-for="w in warnings" :key="w">{{ w }}</li>
                </ul>
                <p v-else class="ed-hint">
                    Ctrl + S 也能保存（要先把光标从代码框里移出来，避免和浏览器冲突）。
                </p>
            </div>

            <aside class="cfg-help">
                <section>
                    <h4>ctx：可读的实时数据</h4>
                    <ul>
                        <li><code>ctx.now</code> 当前时间（Date）</li>
                        <li><code>ctx.userName</code> / <code>ctx.greeting</code> 用户名、问候语</li>
                        <li><code>ctx.dashboards</code> 大屏数组（<code>.length</code> 是数量）</li>
                        <li><code>ctx.assets</code> 素材数组</li>
                        <li><code>ctx.catalogs</code> 数据集数组</li>
                        <li><code>ctx.rows</code> 可查询数据总行数</li>
                        <li><code>ctx.usedComponents</code> 已用组件数</li>
                        <li><code>ctx.libraryTotal</code> 组件库总数</li>
                    </ul>
                </section>

                <section>
                    <h4>kpis：指标卡（最多 8 张）</h4>
                    <p>
                        字段：<code>label</code> <code>unit</code> <code>icon</code>
                        <code>color</code> <code>soft</code> <code>sub</code>
                        <code>value</code> <code>from</code> <code>format</code>
                    </p>
                    <p>
                        <code>from</code> 取数：dashboards、assets、catalogs、rows、
                        usedComponents、libraryTotal；也可以
                        <code>value: (ctx) =&gt; ...</code> 自己算，
                        <code>format: 'number'</code> 会加千分位。
                    </p>
                </section>

                <section>
                    <h4>panels：面板显隐</h4>
                    <p>
                        <code>resume</code> 继续编辑 · <code>composition</code> 组件构成 ·
                        <code>feed</code> 近期改动 · <code>crawler</code> 爬虫状态 ·
                        <code>ai</code> AI 状态 · <code>storage</code> 资源快照
                    </p>
                    <p>写 <code>false</code> 隐藏，不写默认显示；一行里关掉一块，另一块会自动铺满。</p>
                </section>

                <section>
                    <h4>blocks：额外区块</h4>
                    <p>
                        <code>{ title, span, html }</code>，<code>span</code> 只认 12 / 8 / 4，
                        按顺序追加在页面最下面。<code>html</code> 原样渲染，可以用
                        <code>--dv-ink</code>、<code>--dv-muted</code>、<code>--dv-card</code> 这些主题变量。
                    </p>
                </section>

                <p class="cfg-tip">
                    配置里允许写函数，所以真正的求值发生在浏览器里。它跑在本机自己的浏览器中，
                    不是安全沙箱 —— 别把来路不明的代码粘进来。
                </p>
            </aside>
        </div>
    </div>
</template>

<script>
import PageHead from '@/components/PageHead'
import { overviewConfigGet, overviewConfigSave, overviewConfigReset } from '@/api/overview'
import { evaluateConfig, normalizeConfig, PANELS } from '@/utils/overviewConfig'

/** 校验用的一份假数据，形状和概览页的 configCtx 一致 */
const SAMPLE_CTX = {
    now: new Date(),
    userName: '示例用户',
    greeting: '早上好',
    dashboards: [{}, {}],
    assets: [{}],
    catalogs: [{}, {}, {}],
    rows: 12000,
    usedComponents: 9,
    libraryTotal: 53,
}

export default {
    name: 'OverviewConfig',
    components: { PageHead },
    data() {
        return {
            code: '',
            custom: false,
            updatedAt: 0,
            loading: false,
            saving: false,
            error: '',
            warnings: [],
        }
    },
    computed: {},
    created() {
        this.reload()
        window.addEventListener('keydown', this.onKeydown)
    },
    beforeDestroy() {
        window.removeEventListener('keydown', this.onKeydown)
    },
    methods: {
        reload() {
            this.loading = true
            overviewConfigGet()
                .then((res) => {
                    const data = res.data || {}
                    this.code = data.code || ''
                    this.custom = !!data.custom
                    this.updatedAt = data.updatedAt || 0
                    this.error = ''
                    this.warnings = []
                })
                .catch((e) => {
                    this.error = `读不到配置，确认后端已启动：${e.message || e}`
                })
                .finally(() => {
                    this.loading = false
                })
        },

        /** 本地先跑一遍：语法错、返回的不是对象，都在这里拦掉，不提交给后端 */
        checkLocally() {
            try {
                const conf = normalizeConfig(evaluateConfig(this.code, SAMPLE_CTX))
                const hidden = PANELS.filter((key) => conf.panels[key] === false)
                return {
                    ok: true,
                    summary: `${conf.kpis.length} 张指标卡 · ${hidden.length ? `隐藏 ${hidden.join('、')}` : '全部面板显示'} · ${conf.blocks.length} 个自定义区块`,
                }
            } catch (e) {
                return { ok: false, error: e.message || '代码执行出错' }
            }
        },

        save() {
            if (this.saving) {
                return
            }
            const local = this.checkLocally()
            if (!local.ok) {
                this.error = local.error
                this.warnings = []
                this.$message.warning('代码没跑通，先修一下再保存')
                return
            }

            this.saving = true
            this.error = ''
            overviewConfigSave({ code: this.code })
                .then((res) => {
                    const data = res.data || {}
                    this.custom = true
                    this.updatedAt = data.updatedAt || Date.now()
                    this.warnings = data.warnings || []
                    this.$message.success(`已保存 · ${local.summary}`)
                })
                .catch((e) => {
                    this.error = e.message || '保存失败，确认后端已启动'
                })
                .finally(() => {
                    this.saving = false
                })
        },

        restore() {
            this.$confirm('恢复默认会删掉后端保存的配置文件，概览页回到内置内容。继续？', '恢复默认', {
                type: 'warning',
                confirmButtonText: '恢复默认',
                cancelButtonText: '取消',
            })
                .then(() => overviewConfigReset())
                .then((res) => {
                    const data = res.data || {}
                    this.code = data.code || ''
                    this.custom = false
                    this.updatedAt = 0
                    this.error = ''
                    this.warnings = []
                    this.$message.success('已恢复默认')
                })
                .catch(() => {})
        },

        // 代码框里 Tab 插 4 个空格，别把焦点跳走
        onTab(e) {
            e.preventDefault()
            const el = e.target
            const start = el.selectionStart
            const end = el.selectionEnd
            const pad = '    '
            this.code = `${this.code.slice(0, start)}${pad}${this.code.slice(end)}`
            this.$nextTick(() => {
                el.selectionStart = start + pad.length
                el.selectionEnd = start + pad.length
            })
        },

        onKeydown(e) {
            if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 's') {
                e.preventDefault()
                this.save()
            }
        },

        formatTime(ts) {
            if (!ts) {
                return ''
            }
            return new Date(ts).toLocaleString('zh-CN', { hour12: false })
        },
    },
}
</script>

<style lang="scss" scoped>
.cfg-status {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 14px;
    font-size: 12px;
    color: var(--dv-muted);

    code {
        padding: 1px 5px;
        border-radius: 4px;
        background: var(--dv-fill);
        font-family: var(--dv-mono);
        font-size: 11px;
    }

    .tag {
        padding: 2px 8px;
        border-radius: 20px;
        font-size: 11px;
    }

    .tag.is-custom {
        background: var(--dv-green-soft);
        color: var(--dv-green);
    }

    .tag.is-default {
        background: var(--dv-fill-2);
        color: var(--dv-muted);
    }
}

.cfg-body {
    display: flex;
    align-items: flex-start;
    gap: 16px;
}

.cfg-editor {
    flex: 1;
    min-width: 0;
    padding: 16px 18px 18px;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius-lg);
    background: var(--dv-card);
    box-shadow: var(--dv-shadow);
}

.ed-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 10px;

    span {
        font-size: 15px;
        font-weight: 600;
        color: var(--dv-ink);
    }

    em {
        font-size: 11px;
        font-style: normal;
        color: var(--dv-muted);
    }
}

/* 深色代码框，和爬虫库的编辑器保持一致的手感 */
.ed-code {
    display: block;
    width: 100%;
    height: 560px;
    padding: 12px 14px;
    border: 1px solid #2a3140;
    border-radius: 8px;
    background: #1e2430;
    color: #e2e8f0;
    font-family: Consolas, Monaco, 'Courier New', monospace;
    font-size: 12px;
    line-height: 1.65;
    white-space: pre;
    overflow: auto;
    resize: vertical;
    outline: none;
    tab-size: 4;

    &:focus {
        border-color: #35a86b;
    }
}

.ed-error,
.ed-warn,
.ed-hint {
    margin-top: 10px;
    padding: 8px 12px;
    border-radius: 8px;
    font-size: 12px;
    line-height: 1.7;
}

.ed-error {
    border: 1px solid var(--dv-danger-soft);
    background: var(--dv-danger-soft);
    color: var(--dv-danger);
}

.ed-warn {
    border: 1px solid var(--dv-gold-soft);
    background: var(--dv-gold-soft);
    color: var(--dv-warn);
}

.ed-hint {
    background: var(--dv-fill);
    color: var(--dv-muted);
}

.cfg-help {
    flex: 0 0 320px;
    padding: 16px 18px;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius-lg);
    background: var(--dv-card);
    box-shadow: var(--dv-shadow);

    section + section {
        margin-top: 16px;
    }

    h4 {
        margin-bottom: 6px;
        font-size: 13px;
        font-weight: 600;
        color: var(--dv-ink);
    }

    ul {
        padding-left: 16px;
        font-size: 12px;
        line-height: 1.9;
        color: var(--dv-muted);
    }

    p {
        font-size: 12px;
        line-height: 1.8;
        color: var(--dv-muted);

        & + p {
            margin-top: 4px;
        }
    }

    code {
        padding: 1px 4px;
        border-radius: 4px;
        background: var(--dv-fill);
        color: var(--dv-ink-2);
        font-family: var(--dv-mono);
        font-size: 11px;
    }
}

.cfg-tip {
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid var(--dv-line-soft);
    font-size: 11px;
    line-height: 1.7;
    color: var(--dv-muted);
}

@media (max-width: 1280px) {
    .cfg-body {
        flex-direction: column;
    }

    .cfg-help {
        flex: none;
        width: 100%;
    }
}
</style>
