<template>
    <div class="fillcontain">
        <div class="contain">
            <div class="wrap">
                <!-- 左：数据集清单（按大屏分组） -->
                <aside class="side">
                    <div class="side-title">
                        <span>{{ group || '全部数据' }}</span>
                        <em>{{ catalogLoading ? '…' : `${list.length} 个` }}</em>
                    </div>
                    <div v-loading="catalogLoading" class="side-list">
                        <template v-for="g in groupedList">
                            <p v-if="!group" :key="'g-' + g.name" class="side-group">
                                {{ g.name }}
                            </p>
                            <div
                                v-for="ds in g.items"
                                :key="ds.key"
                                class="side-item"
                                :class="{ active: ds.key === curKey, geo: ds.kind !== 'table' }"
                                @click="pick(ds)"
                            >
                                <div class="side-name" :title="ds.label">{{ ds.label }}</div>
                                <div class="side-meta">
                                    <template v-if="ds.kind === 'table'">{{ ds.rows.toLocaleString() }} 行</template>
                                    <template v-else>地图数据</template>
                                    · {{ formatSize(ds.size) }}
                                </div>
                            </div>
                        </template>
                        <div v-if="!catalogLoading && list.length === 0" class="side-empty">
                            {{ group ? `「${group}」下还没有数据集` : 'backend/data 下没有数据集' }}
                        </div>
                    </div>
                </aside>

                <!-- 右：表格 -->
                <section class="main">
                    <div class="main-bar">
                        <div class="main-title">
                            {{ cur ? cur.label : '数据存储' }}
                            <span v-if="cur && cur.kind === 'table'" class="main-count">共 {{ total.toLocaleString() }} 条</span>
                        </div>
                        <div class="main-ops">
                            <el-select
                                v-model="field"
                                size="small"
                                placeholder="全部字段"
                                clearable
                                style="width: 130px;"
                                @change="search"
                            >
                                <el-option label="全部字段" value="" />
                                <el-option
                                    v-for="c in columns"
                                    :key="c.key"
                                    :label="c.label"
                                    :value="c.key"
                                />
                            </el-select>
                            <el-input
                                v-model="keyword"
                                size="small"
                                placeholder="搜索"
                                prefix-icon="el-icon-search"
                                clearable
                                style="width: 200px;"
                                @keyup.enter.native="search"
                                @clear="search"
                            />
                            <el-button size="small" type="primary" @click="search">查询</el-button>
                        </div>
                    </div>

                    <div v-loading="loading" class="table-wrap">
                        <div v-if="cur && cur.kind !== 'table'" class="geo-note">
                            <i class="el-icon-info" />
                            <p>{{ cur.label }} 是地图几何数据，不是行数据，无法用表格浏览。</p>
                            <p class="geo-url">{{ geoUrl }}</p>
                            <el-button size="mini" @click="openRaw">打开原始 JSON</el-button>
                        </div>

                        <div v-else-if="rows.length === 0 && !loading" class="empty">
                            {{ keyword ? '没有匹配的记录' : '暂无数据' }}
                        </div>

                        <template v-else>
                            <el-table :data="rows" border stripe size="mini" style="width: 100%;">
                                <el-table-column
                                    type="index"
                                    label="#"
                                    width="60"
                                    :index="rowIndex"
                                />
                                <el-table-column
                                    v-for="c in columns"
                                    :key="c.key"
                                    :prop="c.key"
                                    :label="c.label"
                                    min-width="110"
                                    show-overflow-tooltip
                                >
                                    <template slot-scope="scope">
                                        {{ cell(scope.row[c.key]) }}
                                    </template>
                                </el-table-column>
                            </el-table>

                            <div class="pager">
                                <el-pagination
                                    background
                                    layout="total, sizes, prev, pager, next, jumper"
                                    :total="total"
                                    :page-sizes="[20, 50, 100, 200]"
                                    :page-size="pageSize"
                                    :current-page.sync="page"
                                    @current-change="fetch"
                                    @size-change="onSize"
                                />
                            </div>
                        </template>
                    </div>
                </section>
            </div>
        </div>
    </div>
</template>

<script>
import { dataCatalogs, dataQuery } from '@/api/resource'

export default {
    name: 'ResourceDatasets',
    data() {
        return {
            catalogs: [],
            catalogLoading: false,
            group: '', // 当前分组（= 所属大屏），空串表示全部数据
            curKey: '',
            columns: [],
            rows: [],
            total: 0,
            page: 1,
            pageSize: 20,
            keyword: '',
            field: '',
            loading: false,
        }
    },
    computed: {
        cur() {
            return this.catalogs.find(d => d.key === this.curKey) || null
        },
        // 当前分组下的数据集；group 为空就是全部
        list() {
            if (!this.group) return this.catalogs
            return this.catalogs.filter(d => d.group === this.group)
        },
        // 按所属大屏分组，顺序跟随后端返回的清单
        groupedList() {
            const out = []
            const index = new Map()
            this.list.forEach((ds) => {
                const name = ds.group || '未分组'
                if (!index.has(name)) {
                    index.set(name, { name, items: [] })
                    out.push(index.get(name))
                }
                index.get(name).items.push(ds)
            })
            return out
        },
        geoUrl() {
            return `/data/${this.curKey}.json`
        },
    },
    watch: {
        // 侧栏切换分组只改 query，组件不会重建，得自己跟着换
        '$route.query.group': function (val) {
            const next = val || ''
            if (next === this.group) return
            this.group = next
            this.pickFirst()
        },
    },
    mounted() {
        this.group = this.$route.query.group || ''
        this.loadCatalogs()
    },
    methods: {
        formatSize(bytes) {
            if (!bytes && bytes !== 0) return ''
            if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)}MB`
            if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)}KB`
            return `${bytes}B`
        },
        // 表格里的对象/数组值直接渲染会变成 [object Object]
        cell(v) {
            if (v === null || v === undefined) return ''
            if (typeof v === 'object') return JSON.stringify(v)
            return String(v)
        },
        // 行号要跨页连续，否则每页都从 1 开始看着像没翻页
        rowIndex(index) {
            return (this.page - 1) * this.pageSize + index + 1
        },

        loadCatalogs() {
            this.catalogLoading = true
            dataCatalogs({})
                .then((res) => {
                    this.catalogs = res.data || []
                    this.pickFirst()
                })
                .catch(() => {
                    this.catalogs = []
                    this.pickFirst()
                })
                .finally(() => {
                    this.catalogLoading = false
                })
        },

        // 切分组后默认选第一个能进表格的数据集
        pickFirst() {
            const first = this.list.find(d => d.kind === 'table') || this.list[0]
            if (first) {
                this.pick(first)
                return
            }
            // 分组里没数据就把右侧清空，别留着上一个分组的表
            this.curKey = ''
            this.rows = []
            this.total = 0
            this.columns = []
        },

        pick(ds) {
            if (ds.kind !== 'table') {
                // 地图数据不进表格，直接切过去展示提示
                this.curKey = ds.key
                this.rows = []
                this.total = 0
                this.columns = []
                return
            }
            const changed = this.curKey !== ds.key
            this.curKey = ds.key
            if (changed) {
                this.page = 1
                this.keyword = ''
                this.field = ''
            }
            this.fetch()
        },

        search() {
            this.page = 1
            this.fetch()
        },
        onSize(size) {
            this.pageSize = size
            this.page = 1
            this.fetch()
        },

        fetch() {
            if (!this.curKey) return
            if (this.cur && this.cur.kind !== 'table') return
            this.loading = true
            dataQuery({
                key: this.curKey,
                page: this.page,
                pageSize: this.pageSize,
                keyword: this.keyword.trim(),
                field: this.field,
            })
                .then((res) => {
                    this.rows = res.data || []
                    this.total = res.total || 0
                    this.columns = res.columns || []
                    // 删除/搜索后页码可能越界，回到最后一页
                    if (this.rows.length === 0 && this.total > 0 && this.page > 1) {
                        this.page = Math.max(1, Math.ceil(this.total / this.pageSize))
                        this.fetch()
                    }
                })
                .catch(() => {
                    this.rows = []
                    this.total = 0
                })
                .finally(() => {
                    this.loading = false
                })
        },

        openRaw() {
            window.open(this.geoUrl, '_blank')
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

.wrap {
    display: flex;
    min-height: 520px;
}

.side {
    flex: 0 0 210px;
    padding-right: 12px;
    border-right: 1px solid var(--dv-line-soft);
}

.side-title {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: 0 8px 10px;
    font-size: 13px;
    font-weight: 600;
    color: var(--dv-ink);

    em {
        font-size: 11px;
        font-style: normal;
        font-weight: 400;
        color: var(--dv-muted);
    }
}

.side-group {
    margin: 10px 8px 4px;
    font-size: 11px;
    letter-spacing: .04em;
    color: var(--dv-muted);
}

.side-list {
    max-height: 560px;
    overflow-y: auto;

    /* scrollBar.scss 里那条全局深色 thumb 是 !important 的，浅色页面上必须压过去 */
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

.side-item {
    padding: 8px;
    border-radius: 8px;
    cursor: pointer;
    transition: background .15s;

    &:hover {
        background: var(--dv-fill);
    }

    &.active {
        background: var(--dv-green-soft);

        .side-name {
            color: var(--dv-green);
        }
    }
}

.side-name {
    overflow: hidden;
    font-size: 13px;
    color: var(--dv-ink);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.side-meta {
    margin-top: 2px;
    font-size: 12px;
    color: var(--dv-muted);
}

.side-empty {
    padding: 20px 8px;
    font-size: 12px;
    color: var(--dv-muted);
}

.main {
    flex: 1;
    min-width: 0;
    padding-left: 14px;
    display: flex;
    flex-direction: column;
}

.main-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
}

.main-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--dv-ink);
}

.main-count {
    margin-left: 8px;
    font-weight: 400;
    font-size: 12px;
    color: var(--dv-muted);
}

.main-ops {
    display: flex;
    align-items: center;
}

.table-wrap {
    flex: 1;
}

.empty {
    padding: 70px 0;
    text-align: center;
    color: var(--dv-muted);
    font-size: 14px;
}

.geo-note {
    padding: 60px 20px;
    text-align: center;
    color: var(--dv-muted);
    font-size: 13px;

    i {
        font-size: 26px;
        color: var(--dv-warn);
    }

    p {
        margin: 10px 0;
    }
}

.geo-url {
    font-family: Consolas, Monaco, monospace;
    font-size: 12px;
    color: var(--dv-ink-2);
}

.pager {
    padding-top: 12px;
    text-align: right;
}
</style>
