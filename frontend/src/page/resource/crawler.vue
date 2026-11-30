<template>
    <div class="fillcontain">
        <page-head
            title="爬虫库"
            desc="各数据源网站的爬虫都收在这里，选一个打开就能抓。抓下来的数据默认写进 backend/data/，可直接拿去画图、绑图表、做 AI 分析。"
        >
            <el-button
                size="small"
                icon="el-icon-refresh"
                :loading="booting"
                @click="load"
            >
                刷新
            </el-button>
        </page-head>

        <div class="contain">
            <!-- 筛选栏 -->
            <div class="toolbar">
                <el-input
                    v-model="keyword"
                    size="small"
                    placeholder="搜索爬虫名 / 站点 / 说明"
                    prefix-icon="el-icon-search"
                    clearable
                    style="width: 240px;"
                />
                <div class="cats">
                    <button
                        type="button"
                        class="cat"
                        :class="{ on: !cat }"
                        @click="cat = ''"
                    >
                        全部
                    </button>
                    <button
                        v-for="c in categories"
                        :key="c"
                        type="button"
                        class="cat"
                        :class="{ on: cat === c }"
                        @click="cat = c"
                    >
                        {{ c }}
                    </button>
                </div>
                <span class="count">共 {{ filtered.length }} 个爬虫</span>
            </div>

            <div v-loading="booting" class="grid-wrap">
                <div v-if="!booting && filtered.length === 0" class="empty">
                    {{ keyword || cat ? '没有匹配的爬虫' : '后端没返回爬虫，确认 backend 已启动' }}
                </div>

                <div class="grid">
                    <div
                        v-for="s in filtered"
                        :key="s.id"
                        class="card"
                        @click="open(s)"
                    >
                        <div class="card-top">
                            <span class="card-icon">
                                <i :class="iconOf(s)" />
                            </span>
                            <div class="card-name">
                                <h3 :title="s.name">{{ s.name }}</h3>
                                <span class="card-site">{{ domainOf(s.site) }}</span>
                            </div>
                            <el-tag
                                size="mini"
                                effect="plain"
                                :type="stateOf(s).type"
                            >
                                {{ stateOf(s).text }}
                            </el-tag>
                        </div>

                        <p class="card-desc">{{ s.desc || '（没写说明）' }}</p>

                        <div class="card-tags">
                            <span v-if="s.custom" class="chip my-chip">自定义</span>
                            <span v-if="s.category" class="chip cat-chip">{{ s.category }}</span>
                            <span class="chip">{{ s.targets.length }} 个目标</span>
                            <span class="chip">解析代码 {{ s.custom ? '自己写' : '内置' }}</span>
                        </div>

                        <div class="card-foot">
                            <span class="foot-meta">{{ footMeta(s) }}</span>
                            <div class="card-ops">
                                <template v-if="s.custom">
                                    <el-button size="mini" @click.stop="openEditor(s)">编辑</el-button>
                                    <el-button
                                        size="mini"
                                        type="danger"
                                        plain
                                        icon="el-icon-delete"
                                        title="删除"
                                        @click.stop="removeSpider(s)"
                                    />
                                </template>
                                <el-button size="mini" @click.stop="open(s)">详情</el-button>
                                <el-button
                                    size="mini"
                                    type="primary"
                                    :loading="running && cur && cur.id === s.id"
                                    :disabled="running && (!cur || cur.id !== s.id)"
                                    @click.stop="run(s, [])"
                                >
                                    抓取
                                </el-button>
                            </div>
                        </div>
                    </div>

                    <!-- 新建入口：和爬虫卡片同尺寸，排在最后 -->
                    <div class="card card-add" @click="openEditor(null)">
                        <div class="add-plus"><i class="el-icon-plus" /></div>
                        <strong>新建爬虫</strong>
                        <em>自己写解析代码，存成一条独立的爬虫文件</em>
                    </div>
                </div>
            </div>

            <p class="add-tip">
                新建的爬虫一条一个文件，落在 <code>backend/spiders/&lt;id&gt;.js</code>
                （整个目录已 gitignore）。解析代码跑在 node 的 vm 里（3 秒超时、拿不到
                <code>require</code>），改完文件刷新页面就生效，不用重启后端。要改内置爬虫（车主之家那 5 个榜）还是得动
                <code>backend/lib/spider.js</code> 的 <code>SPIDERS</code>。
            </p>
        </div>

        <!-- 详情抽屉：选中哪个爬虫就在这儿跑 -->
        <el-drawer
            :visible.sync="drawer"
            :title="cur ? cur.name : ''"
            direction="rtl"
            size="760px"
            :wrapper-closable="!running"
        >
            <div v-if="cur" class="drawer">
                <div class="d-head">
                    <a :href="cur.site" target="_blank" rel="noopener" class="d-site">{{ cur.site }}</a>
                    <el-tag size="mini" effect="plain">{{ cur.parser }}</el-tag>
                    <div class="d-head-ops">
                        <el-button v-if="cur.custom" size="mini" @click="openEditor(cur)">编辑代码</el-button>
                    </div>
                </div>
                <p class="d-desc">{{ cur.desc || '（没写说明）' }}</p>

                <div class="d-title">
                    抓取目标
                    <span class="d-sub">勾选要抓的，{{ cur.targets.length }} 个目标共用一个解析函数</span>
                </div>
                <div class="d-targets">
                    <div
                        v-for="t in cur.targets"
                        :key="t.id"
                        class="d-target"
                        :class="{ on: picked.includes(t.id) }"
                        @click="togglePick(t.id)"
                    >
                        <span class="tick" :class="{ on: picked.includes(t.id) }">
                            <i class="el-icon-check" />
                        </span>
                        <div class="d-target-main">
                            <div class="d-target-name">{{ t.name }}</div>
                            <div class="d-target-url">{{ t.url }}</div>
                            <div class="d-target-meta">{{ t.fields || '字段由解析代码决定' }}</div>
                        </div>
                        <div class="d-target-right">
                            <span class="d-target-ds">data/{{ t.dataset }}.json</span>
                            <span v-if="lastOf(cur.id, t.id)" class="d-target-last">
                                {{ lastOf(cur.id, t.id).ok ? `${lastOf(cur.id, t.id).count} 行` : '上次失败' }}
                            </span>
                        </div>
                    </div>
                </div>

                <div class="d-runbar">
                    <div class="d-runbar-item">
                        <span class="rb-label">抓取深度</span>
                        <el-select v-model="maxPages" size="small" style="width: 120px;">
                            <el-option label="全部页" :value="0" />
                            <el-option label="只抓 1 页" :value="1" />
                            <el-option label="只抓 3 页" :value="3" />
                            <el-option label="只抓 5 页" :value="5" />
                        </el-select>
                    </div>
                    <div class="d-runbar-item">
                        <span class="rb-label">保存为数据集</span>
                        <el-switch v-model="save" />
                    </div>
                    <div class="d-runbar-item right">
                        <el-button
                            size="small"
                            type="primary"
                            :loading="running"
                            :disabled="!picked.length"
                            @click="run(cur, picked)"
                        >
                            抓取选中的 {{ picked.length }} 个
                        </el-button>
                    </div>
                </div>

                <div v-if="running" class="running-tip">
                    <i class="el-icon-loading" />
                    正在逐页抓取，请稍候（5 个榜全量约 33 页，通常 15~40 秒）。
                </div>

                <template v-if="results.length">
                    <div class="d-title">
                        本次结果
                        <span class="d-sub">用时 {{ (duration / 1000).toFixed(1) }} 秒 · 保存 {{ results.filter(r => r.saved).length }} 个数据集</span>
                    </div>

                    <div v-for="r in results" :key="r.id" class="d-result">
                        <div class="d-result-head">
                            <strong>{{ r.name }}</strong>
                            <el-tag size="mini" :type="r.ok ? 'success' : 'danger'" effect="plain">
                                {{ r.ok ? '成功' : '失败' }}
                            </el-tag>
                            <span class="d-result-meta">
                                {{ r.month || '月份未知' }} · {{ r.pages }} 页 · {{ r.count }} 行<template v-if="r.total"> / 源站 {{ r.total }}</template>
                                · {{ (r.duration / 1000).toFixed(1) }} 秒
                            </span>
                            <a v-if="r.saved" href="javascript:;" class="d-result-file" @click="openDataset(r.dataset)">
                                {{ r.file }}
                            </a>
                        </div>
                        <p v-if="r.error" class="d-error">{{ r.error }}</p>
                        <!-- 列不写死：自定义爬虫的字段名由用户代码决定 -->
                        <el-table
                            v-if="r.sample && r.sample.length"
                            :data="r.sample"
                            size="mini"
                            border
                            style="width: 100%;"
                        >
                            <el-table-column
                                v-for="c in colsOf(r.sample)"
                                :key="c"
                                :prop="c"
                                :label="fieldLabel(c)"
                                :width="colWidth(c)"
                                show-overflow-tooltip
                            />
                        </el-table>
                    </div>
                </template>

                <div class="d-title">
                    运行记录
                    <span class="d-sub">后端内存记录，重启清空</span>
                </div>
                <div v-if="!records.length" class="d-empty">这个爬虫还没跑过。</div>
                <el-table v-else :data="records" size="mini" border style="width: 100%;">
                    <el-table-column label="时间" width="170">
                        <template slot-scope="scope">{{ formatTime(scope.row.at) }}</template>
                    </el-table-column>
                    <el-table-column prop="count" label="行数" width="80" />
                    <el-table-column label="耗时" width="90">
                        <template slot-scope="scope">{{ (scope.row.duration / 1000).toFixed(1) }}s</template>
                    </el-table-column>
                    <el-table-column label="保存" width="80">
                        <template slot-scope="scope">{{ scope.row.saved }} 个</template>
                    </el-table-column>
                    <el-table-column label="结果" width="80">
                        <template slot-scope="scope">
                            <span :class="scope.row.ok ? 'ok-text' : 'fail-text'">
                                {{ scope.row.ok ? '成功' : '有失败' }}
                            </span>
                        </template>
                    </el-table-column>
                </el-table>
            </div>
        </el-drawer>

        <!-- 新建 / 编辑爬虫 -->
        <el-dialog
            :visible.sync="editor"
            :title="isNew ? '新建爬虫' : `编辑爬虫 · ${form.name}`"
            width="920px"
            custom-class="spider-editor"
            :close-on-click-modal="false"
            append-to-body
        >
            <div class="ed">
                <div class="ed-sec">
                    <div class="ed-title">基本信息</div>
                    <el-form size="small" label-width="92px">
                        <el-row :gutter="12">
                            <el-col :span="12">
                                <el-form-item label="爬虫 id">
                                    <el-input v-model="form.id" :disabled="!isNew" placeholder="字母开头，如 myNews" />
                                </el-form-item>
                            </el-col>
                            <el-col :span="12">
                                <el-form-item label="名称">
                                    <el-input v-model="form.name" placeholder="卡片上显示的名字" />
                                </el-form-item>
                            </el-col>
                        </el-row>
                        <el-row :gutter="12">
                            <el-col :span="12">
                                <el-form-item label="站点">
                                    <el-input v-model="form.site" placeholder="https://example.com" />
                                </el-form-item>
                            </el-col>
                            <el-col :span="12">
                                <el-form-item label="分类">
                                    <el-input v-model="form.category" placeholder="自定义" />
                                </el-form-item>
                            </el-col>
                        </el-row>
                        <el-form-item label="说明">
                            <el-input v-model="form.desc" placeholder="一句话说明抓什么，会显示在卡片上" />
                        </el-form-item>
                    </el-form>
                </div>

                <div class="ed-sec">
                    <div class="ed-title">
                        抓取目标
                        <el-button size="mini" icon="el-icon-plus" class="ed-add" @click="addTarget">
                            加一个
                        </el-button>
                    </div>
                    <p class="ed-hint">
                        入口写相对路径（如 <code>/list.html</code>）会拼到站点上；翻页有两种：
                        入口里放 <code>{page}</code> 并填页数，或留空由页面里的
                        <code>a.next</code> 自动跟。
                    </p>
                    <div v-for="(t, i) in form.targets" :key="i" class="tg">
                        <div class="tg-head">
                            <span>目标 {{ i + 1 }}</span>
                            <el-button
                                type="text"
                                icon="el-icon-delete"
                                class="tg-del"
                                @click="form.targets.splice(i, 1)"
                            >
                                移除
                            </el-button>
                        </div>
                        <div class="tg-line">
                            <el-input v-model="t.name" size="small" placeholder="名称，如 品牌销量榜" />
                            <el-input v-model="t.entry" size="small" placeholder="入口，如 /brand.html 或 /list-{page}.html" />
                            <div class="tg-pages">
                                <el-input-number
                                    v-model="t.pages"
                                    size="small"
                                    :min="0"
                                    :max="200"
                                    controls-position="right"
                                />
                            </div>
                        </div>
                        <div class="tg-line">
                            <el-input v-model="t.dataset" size="small" placeholder="数据集 key，如 myBrandSales" />
                            <el-input v-model="t.datasetLabel" size="small" placeholder="数据集显示名（可空）" />
                            <el-input v-model="t.fields" size="small" placeholder="字段说明（可空）" />
                        </div>
                    </div>
                    <div v-if="!form.targets.length" class="ed-empty">至少留一个目标，否则保存不了。</div>
                </div>

                <div class="ed-sec">
                    <div class="ed-title">
                        解析代码
                        <span class="ed-sub">拿到 html，返回行数组；3 秒超时，跑不了 require</span>
                        <el-button
                            size="mini"
                            icon="el-icon-video-play"
                            class="ed-add"
                            :loading="testing"
                            @click="testCode"
                        >
                            用第一个目标试跑
                        </el-button>
                    </div>
                    <textarea
                        v-model="form.code"
                        class="ed-code"
                        spellcheck="false"
                        @keydown.tab="onTab"
                    />
                    <p class="ed-hint">
                        可用参数：<code>html</code> 页面源码，<code>ctx</code> =
                        <code>{ url, page, origin, absUrl() }</code>；工具函数
                        <code>plain()</code> 去标签、<code>decodeEntities()</code> 反转义。
                    </p>

                    <div v-if="testResult" class="ed-test">
                        <div class="ed-test-head">
                            抓到 {{ testResult.count }} 行 · {{ testResult.htmlSize }} 字节 · {{ testResult.elapsed }}ms
                            <a href="javascript:;" class="ed-test-url" @click="openUrl(testResult.url)">
                                {{ testResult.url }}
                            </a>
                        </div>
                        <el-table
                            v-if="testResult.sample.length"
                            :data="testResult.sample"
                            size="mini"
                            border
                            max-height="240"
                            style="width: 100%;"
                        >
                            <el-table-column
                                v-for="c in colsOf(testResult.sample)"
                                :key="c"
                                :prop="c"
                                :label="fieldLabel(c)"
                                min-width="110"
                                show-overflow-tooltip
                            />
                        </el-table>
                        <p v-else class="ed-empty">
                            一行都没解析出来。先点上面的地址看源码结构，再调正则。
                        </p>
                    </div>
                </div>
            </div>

            <span slot="footer">
                <el-button size="small" @click="editor = false">取消</el-button>
                <el-button size="small" type="primary" :loading="saving" @click="saveSpider">
                    保存
                </el-button>
            </span>
        </el-dialog>
    </div>
</template>

<script>
import PageHead from '@/components/PageHead'
import {
    spiderList,
    spiderRun,
    spiderCustomList,
    spiderCustomSave,
    spiderCustomDel,
    spiderCustomTest,
} from '@/api/crawler'
import { assetUrl } from '@/api/resource'

/** 结果表头的中文化。自定义爬虫的字段名不在这里就原样显示 */
const FIELD_LABELS = {
    month: '月份',
    rank: '排名',
    model: '车型',
    manufacturer: '品牌/厂商',
    country: '国别',
    share: '份额',
    sales: '销量',
    price: '售价（万元）',
    logo: '车标',
    name: '名称',
}

const NAME_LABELS = {
    link: '链接',
    title: '标题',
    url: '地址',
    date: '日期',
    time: '时间',
    count: '数量',
    amount: '金额',
}

export default {
    name: 'ResourceCrawler',
    components: { PageHead },
    data() {
        return {
            booting: false,
            running: false,
            spiders: [],
            categories: [],
            keyword: '',
            cat: '',
            drawer: false,
            cur: null,
            picked: [],
            maxPages: 0,
            save: true,
            last: {},
            results: [],
            duration: 0,
            history: [],

            // 新建 / 编辑
            editor: false,
            isNew: true,
            saving: false,
            testing: false,
            testResult: null,
            form: this.blankForm(),
            template: '',
        }
    },
    computed: {
        filtered() {
            const kw = this.keyword.trim().toLowerCase()
            return this.spiders.filter((s) => {
                if (this.cat && s.category !== this.cat) return false
                if (!kw) return true
                return [s.name, s.site, s.desc, s.category, ...s.targets.map(t => t.name)]
                    .join(' ')
                    .toLowerCase()
                    .includes(kw)
            })
        },
        records() {
            if (!this.cur) return []
            return this.history.filter(h => h.spiderId === this.cur.id)
        },
    },
    created() {
        this.load()
    },
    methods: {
        load() {
            this.booting = true
            spiderList()
                .then((res) => {
                    const data = res.data || {}
                    this.spiders = data.spiders || []
                    this.categories = data.categories || []
                    this.last = data.last || {}
                    this.history = data.history || []
                    // 抽屉开着的时候，把当前爬虫换成最新的一份
                    if (this.cur) {
                        const fresh = this.spiders.find(s => s.id === this.cur.id)
                        if (fresh) this.cur = fresh
                    }
                })
                .catch(() => {
                    this.spiders = []
                })
                .finally(() => {
                    this.booting = false
                })
        },

        // ---------------------------------------------------------- 卡片
        domainOf(site) {
            return String(site || '').replace(/^https?:\/\//, '').replace(/\/$/, '')
        },
        iconOf(s) {
            if (s.custom) return 'el-icon-magic-stick'
            if (s.category === '汽车销量') return 'el-icon-truck'
            return 'el-icon-link'
        },
        stateOf(s) {
            const sum = s.summary || {}
            if (!sum.crawled) return { type: 'info', text: '未抓取' }
            if (sum.failed) return { type: 'danger', text: '有失败' }
            return { type: 'success', text: '已更新' }
        },
        footMeta(s) {
            const sum = s.summary || {}
            if (!sum.crawled) return '还没抓过，点「详情」或直接抓取'
            return `上次 ${sum.rows.toLocaleString()} 行 · ${this.formatTime(sum.lastAt).slice(5)}`
        },

        // ---------------------------------------------------------- 详情
        open(s) {
            this.cur = s
            this.results = []
            this.duration = 0
            this.picked = s.targets.map(t => t.id)
            this.drawer = true
        },
        togglePick(id) {
            if (this.running) return
            const idx = this.picked.indexOf(id)
            if (idx === -1) this.picked.push(id)
            else this.picked.splice(idx, 1)
        },
        lastOf(spiderId, targetId) {
            return this.last[`${spiderId}__${targetId}`] || null
        },

        // ids 传空数组 = 该爬虫的全部榜单
        run(spider, ids) {
            if (this.running) return
            const list = Array.isArray(ids) ? ids : []
            this.running = true
            this.results = []
            this.duration = 0
            // 从卡片上直接抓时，把详情抽屉一起打开，否则进度和结果没地方看
            const changed = !this.cur || this.cur.id !== spider.id
            this.cur = spider
            if (changed) this.picked = spider.targets.map(t => t.id)
            this.drawer = true

            spiderRun({
                spiderId: spider.id,
                ids: list,
                maxPages: this.maxPages,
                save: this.save,
                sample: 8,
            })
                .then((res) => {
                    const data = res.data || {}
                    this.results = data.results || []
                    this.duration = data.duration || 0
                    const failed = this.results.filter(r => !r.ok)
                    if (failed.length) {
                        this.$message({
                            message: `${failed.length} 个目标没抓到：${failed.map(f => f.name).join('、')}`,
                            type: 'warning',
                            duration: 6000,
                        })
                    } else {
                        this.$message({
                            message: `抓取完成，共 ${this.results.reduce((s, r) => s + r.count, 0)} 行`,
                            type: 'success',
                        })
                    }
                    this.load()
                })
                .catch((e) => {
                    this.$message({
                        message: e.message || '抓取失败，确认后端已启动',
                        type: 'error',
                        duration: 6000,
                    })
                })
                .finally(() => {
                    this.running = false
                })
        },

        // ---------------------------------------------------------- 新建 / 编辑
        blankForm() {
            return {
                id: '',
                name: '',
                site: '',
                category: '自定义',
                desc: '',
                targets: [{
                    id: 't1',
                    name: '',
                    entry: '',
                    pages: 0,
                    dataset: '',
                    datasetLabel: '',
                    fields: '',
                }],
                code: '',
            }
        },
        openEditor(spider) {
            this.testResult = null
            this.testing = false
            if (!spider) {
                // 新 id 直接给一个不撞内置的，用户可以改
                this.isNew = true
                this.form = this.blankForm()
                this.form.id = `my${Date.now().toString(36).slice(-5)}`
                this.loadTemplate()
                this.editor = true
                return
            }

            this.isNew = false
            spiderCustomList()
                .then((res) => {
                    const data = res.data || {}
                    this.template = data.template || ''
                    const def = (data.spiders || []).find(s => s.id === spider.id)
                    if (!def) {
                        this.$message({ message: '这条自定义爬虫已经不存在了，刷新一下列表', type: 'warning' })
                        this.load()
                        return
                    }
                    this.form = {
                        id: def.id,
                        name: def.name,
                        site: def.site,
                        category: def.category,
                        desc: def.desc,
                        targets: (def.targets || []).map(t => ({ ...t })),
                        code: def.code,
                    }
                    this.editor = true
                })
                .catch((e) => {
                    this.$message({ message: e.message || '读取爬虫定义失败', type: 'error' })
                })
        },
        loadTemplate() {
            if (this.template) {
                this.form.code = this.template
                return
            }
            // 已经取过一次就复用，取不到就等后端给
            spiderCustomList()
                .then((res) => {
                    this.template = (res.data || {}).template || ''
                    if (!this.form.code) this.form.code = this.template
                })
                .catch(() => {})
        },
        addTarget() {
            const n = this.form.targets.length
            this.form.targets.push({
                id: `t${n + 1}`,
                name: '',
                entry: '',
                pages: 0,
                dataset: '',
                datasetLabel: '',
                fields: '',
            })
        },
        onTab(e) {
            e.preventDefault()
            const el = e.target
            const start = el.selectionStart
            const end = el.selectionEnd
            const pad = '    '
            this.form.code = `${this.form.code.slice(0, start)}${pad}${this.form.code.slice(end)}`
            this.$nextTick(() => {
                el.selectionStart = start + pad.length
                el.selectionEnd = start + pad.length
            })
        },
        testCode() {
            if (this.testing) return
            const first = this.form.targets[0]
            if (!first || !first.entry) {
                this.$message({ message: '先在第一个目标里填入口地址', type: 'warning' })
                return
            }
            this.testing = true
            this.testResult = null
            spiderCustomTest({
                code: this.form.code,
                site: this.form.site,
                entry: first.entry,
            })
                .then((res) => {
                    this.testResult = res.data || null
                })
                .catch((e) => {
                    this.$message({
                        message: e.message || '试跑失败',
                        type: 'error',
                        duration: 8000,
                    })
                })
                .finally(() => {
                    this.testing = false
                })
        },
        validateForm() {
            const f = this.form
            if (!f.id.trim()) return '爬虫 id 不能为空'
            if (!f.name.trim()) return '爬虫名称不能为空'
            if (!/^https?:\/\//i.test(f.site.trim())) return '站点地址要以 http:// 或 https:// 开头'
            if (!f.targets.length) return '至少要有一个抓取目标'
            for (let i = 0; i < f.targets.length; i++) {
                const t = f.targets[i]
                if (!t.name.trim()) return `第 ${i + 1} 个目标缺少名称`
                if (!t.entry.trim()) return `第 ${i + 1} 个目标缺少入口地址`
                if (!t.dataset.trim()) return `第 ${i + 1} 个目标缺少数据集 key`
            }
            if (!f.code.trim()) return '解析代码不能为空'
            return ''
        },
        saveSpider() {
            const err = this.validateForm()
            if (err) {
                this.$message({ message: err, type: 'warning' })
                return
            }
            if (this.saving) return
            this.saving = true
            spiderCustomSave({ ...this.form })
                .then(() => {
                    this.$message({ message: '已保存，卡片上直接能抓', type: 'success' })
                    this.editor = false
                    this.load()
                })
                .catch((e) => {
                    this.$message({
                        message: e.message || '保存失败',
                        type: 'error',
                        duration: 8000,
                    })
                })
                .finally(() => {
                    this.saving = false
                })
        },
        removeSpider(s) {
            this.$confirm(
                `删除「${s.name}」？已抓下来的数据集文件不会被删。`,
                '删除爬虫',
                { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
            )
                .then(() => spiderCustomDel(s.id))
                .then(() => {
                    this.$message({ message: '已删除', type: 'success' })
                    if (this.cur && this.cur.id === s.id) {
                        this.drawer = false
                        this.cur = null
                    }
                    this.load()
                })
                .catch(() => {})
        },

        // ---------------------------------------------------------- 杂项
        colsOf(rows) {
            if (!rows || !rows.length) return []
            return Object.keys(rows[0])
        },
        fieldLabel(key) {
            return FIELD_LABELS[key] || NAME_LABELS[key] || key
        },
        colWidth(key) {
            if (key === 'rank' || key === 'month') return 90
            if (key === 'sales' || key === 'count') return 110
            return undefined
        },
        formatTime(ts) {
            if (!ts) return ''
            const d = new Date(ts)
            const p = n => String(n).padStart(2, '0')
            return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
        },
        openDataset(key) {
            window.open(assetUrl(`data/${key}.json`), '_blank')
        },
        openUrl(url) {
            window.open(url, '_blank')
        },
    },
}
</script>

<style lang="scss" scoped>
.fillcontain {
    padding-bottom: 0;
}

.contain {
    padding: 16px;
    margin-bottom: 20px;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius-lg);
    background: var(--dv-card);
    box-shadow: var(--dv-shadow);
}

.toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
}

.cats {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.cat {
    padding: 4px 12px;
    border: 1px solid var(--dv-line);
    border-radius: 20px;
    background: var(--dv-card);
    color: var(--dv-ink-2);
    font-family: inherit;
    font-size: 12px;
    cursor: pointer;
    transition: all .16s;

    &:hover {
        border-color: var(--dv-green-2);
        color: var(--dv-green);
    }

    &.on {
        border-color: var(--dv-green);
        background: var(--dv-green-soft);
        color: var(--dv-green);
        font-weight: 600;
    }
}

.count {
    margin-left: auto;
    font-size: 12px;
    color: var(--dv-muted);
}

.grid-wrap {
    min-height: 180px;
}

.grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
    gap: 14px;
}

.card {
    display: flex;
    flex-direction: column;
    padding: 14px 16px;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius);
    background: var(--dv-card);
    cursor: pointer;
    transition: border-color .18s, box-shadow .18s, transform .18s;

    &:hover {
        border-color: var(--dv-green-2);
        box-shadow: var(--dv-shadow-lg);
        transform: translateY(-1px);
    }
}

.card-top {
    display: flex;
    align-items: flex-start;
    gap: 10px;
}

/* 新建卡片：虚线，排在网格最后 */
.card-add {
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 186px;
    border-style: dashed;
    background: transparent;
    text-align: center;

    .add-plus {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: var(--dv-green-soft);
        color: var(--dv-green);
        font-size: 20px;
    }

    strong {
        font-size: 13px;
        color: var(--dv-ink);
    }

    em {
        max-width: 230px;
        font-size: 11px;
        font-style: normal;
        line-height: 1.7;
        color: var(--dv-muted);
    }

    &:hover {
        border-color: var(--dv-green);
        background: var(--dv-green-soft);
    }
}

.card-icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    border-radius: 10px;
    background: var(--dv-green-soft);
    color: var(--dv-green);
    font-size: 19px;
}

.card-name {
    flex: 1;
    min-width: 0;

    h3 {
        overflow: hidden;
        font-size: 14px;
        font-weight: 700;
        color: var(--dv-ink);
        text-overflow: ellipsis;
        white-space: nowrap;
    }
}

.card-site {
    display: block;
    margin-top: 2px;
    overflow: hidden;
    font-family: Consolas, Monaco, monospace;
    font-size: 11px;
    color: var(--dv-muted);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.card-desc {
    height: 44px;
    margin-top: 10px;
    overflow: hidden;
    font-size: 12px;
    line-height: 1.7;
    color: var(--dv-muted);
}

.card-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 10px;
}

.chip {
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--dv-fill);
    color: var(--dv-ink-2);
    font-size: 11px;
}

.cat-chip {
    background: var(--dv-gold-soft);
    color: var(--dv-gold);
}

.my-chip {
    background: var(--dv-green-soft);
    color: var(--dv-green);
}

.card-foot {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px dashed var(--dv-line-soft);
}

.foot-meta {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: 11px;
    color: var(--dv-muted);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.card-ops {
    display: flex;
    flex: none;
    gap: 6px;
}

.add-tip {
    margin-top: 18px;
    padding: 10px 12px;
    border: 1px dashed var(--dv-line);
    border-radius: var(--dv-radius);
    font-size: 12px;
    line-height: 1.7;
    color: var(--dv-muted);

    code {
        padding: 1px 5px;
        border-radius: 4px;
        background: var(--dv-fill);
        font-family: Consolas, Monaco, monospace;
        font-size: 11px;
        color: var(--dv-ink-2);
    }
}

.empty {
    padding: 70px 0;
    font-size: 13px;
    color: var(--dv-muted);
    text-align: center;
}

/* ---------------------------------------------------------------- 抽屉 */
.drawer {
    padding: 0 20px 24px;
}

.d-head {
    display: flex;
    align-items: center;
    gap: 10px;
}

.d-head-ops {
    margin-left: auto;
}

.d-site {
    font-family: Consolas, Monaco, monospace;
    font-size: 12px;
    color: var(--dv-green);
    text-decoration: none;

    &:hover {
        text-decoration: underline;
    }
}

.d-desc {
    margin-top: 8px;
    font-size: 12px;
    line-height: 1.8;
    color: var(--dv-muted);
}

.d-title {
    margin: 18px 0 10px;
    font-size: 13px;
    font-weight: 600;
    color: var(--dv-ink);
}

.d-sub {
    margin-left: 8px;
    font-size: 11px;
    font-weight: 400;
    color: var(--dv-muted);
}

.d-targets {
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius);
    overflow: hidden;
}

.d-target {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-bottom: 1px solid var(--dv-line-soft);
    cursor: pointer;
    transition: background .16s;

    &:last-child {
        border-bottom: 0;
    }

    &:hover {
        background: var(--dv-fill);
    }

    &.on {
        background: var(--dv-green-soft);
    }
}

.tick {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    border: 1px solid var(--dv-line);
    border-radius: 4px;
    background: var(--dv-card);
    color: transparent;
    font-size: 11px;

    &.on {
        border-color: var(--dv-green);
        background: var(--dv-green);
        color: #fff;
    }
}

.d-target-main {
    flex: 1;
    min-width: 0;
}

.d-target-name {
    font-size: 13px;
    font-weight: 600;
    color: var(--dv-ink);
}

.d-target-url {
    margin-top: 2px;
    overflow: hidden;
    font-family: Consolas, Monaco, monospace;
    font-size: 11px;
    color: var(--dv-green);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.d-target-meta {
    margin-top: 2px;
    font-size: 11px;
    color: var(--dv-muted);
}

.d-target-right {
    flex: none;
    text-align: right;
}

.d-target-ds {
    display: block;
    font-family: Consolas, Monaco, monospace;
    font-size: 11px;
    color: var(--dv-muted);
}

.d-target-last {
    display: block;
    margin-top: 2px;
    font-size: 11px;
    color: var(--dv-gold);
}

.d-runbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 16px;
    margin-top: 14px;
    padding: 12px 14px;
    border: 1px solid var(--dv-line-soft);
    border-radius: var(--dv-radius);
    background: var(--dv-fill);
}

.d-runbar-item {
    display: flex;
    align-items: center;
    gap: 8px;

    &.right {
        margin-left: auto;
    }
}

.rb-label {
    font-size: 12px;
    color: var(--dv-ink-2);
}

.running-tip {
    margin-top: 12px;
    padding: 10px 14px;
    border: 1px solid var(--dv-gold);
    border-radius: var(--dv-radius);
    background: var(--dv-gold-soft);
    font-size: 12px;
    color: var(--dv-ink-2);
}

.d-result {
    margin-bottom: 12px;
    padding: 12px;
    border: 1px solid var(--dv-line-soft);
    border-radius: var(--dv-radius);
}

.d-result-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;

    strong {
        font-size: 13px;
        color: var(--dv-ink);
    }
}

.d-result-meta {
    font-size: 12px;
    color: var(--dv-muted);
}

.d-result-file {
    font-size: 12px;
    color: var(--dv-green);
}

.d-error {
    margin-bottom: 8px;
    font-size: 12px;
    color: var(--dv-danger);
}

.d-empty {
    padding: 24px 0;
    font-size: 12px;
    color: var(--dv-muted);
    text-align: center;
}

.ok-text {
    color: var(--dv-green);
}

.fail-text {
    color: var(--dv-danger);
}
</style>

<style lang="scss">
/* 对话框挂到 body 上，scoped 管不到，单独写一份 */
.spider-editor {
    .el-dialog__body {
        max-height: 72vh;
        overflow-y: auto;
    }
}

.ed-sec {
    padding-bottom: 4px;
    margin-bottom: 14px;
    border-bottom: 1px dashed #e6e9ef;
}

.ed-sec:last-child {
    margin-bottom: 0;
    border-bottom: 0;
}

.ed-title {
    display: flex;
    align-items: center;
    margin-bottom: 8px;
    font-size: 13px;
    font-weight: 600;
    color: #1f2937;
}

.ed-sub {
    margin-left: 8px;
    font-size: 11px;
    font-weight: 400;
    color: #8a94a6;
}

.ed-add {
    margin-left: auto;
}

.ed-hint {
    margin: -2px 0 8px;
    font-size: 11px;
    line-height: 1.8;
    color: #8a94a6;

    code {
        padding: 1px 5px;
        border-radius: 4px;
        background: #f1f3f7;
        font-family: Consolas, Monaco, monospace;
        font-size: 11px;
        color: #4b5563;
    }
}

.ed-empty {
    padding: 12px 0;
    font-size: 12px;
    color: #9aa3b2;
}

/* 目标行 */
.tg {
    padding: 10px 12px;
    margin-bottom: 8px;
    border: 1px solid #e6e9ef;
    border-radius: 8px;
    background: #fafbfd;
}

.tg-head {
    display: flex;
    align-items: center;
    margin-bottom: 8px;
    font-size: 12px;
    font-weight: 600;
    color: #4b5563;
}

.tg-del {
    margin-left: auto;
}

.tg-line {
    display: flex;
    gap: 8px;
    margin-bottom: 8px;

    &:last-child {
        margin-bottom: 0;
    }

    .el-input {
        flex: 1;
    }
}

.tg-pages {
    flex: none;
    width: 110px;

    .el-input-number {
        width: 100%;
        line-height: normal;
    }
}

/* 代码框：深色，等宽，tab 由 keydown 处理 */
.ed-code {
    display: block;
    width: 100%;
    height: 300px;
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

.ed-test {
    margin-top: 10px;
    padding: 10px 12px;
    border: 1px solid #cfe8da;
    border-radius: 8px;
    background: #f4fbf7;
}

.ed-test-head {
    margin-bottom: 8px;
    font-size: 12px;
    color: #2f6b4c;
}

.ed-test-url {
    margin-left: 8px;
    font-family: Consolas, Monaco, monospace;
    color: #2f9e63;
    text-decoration: none;

    &:hover {
        text-decoration: underline;
    }
}
</style>
