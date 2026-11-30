<template>
    <div class="fillcontain">
        <page-head title="AI 分析">
            <template #desc>
                选 1 个或多个数据集，AI 把它们并成一张视图来提问。模型只出查询计划，数字由后端在原始数据上算。
            </template>
        </page-head>

        <div class="contain">
            <!-- 左：选总集（所属大屏/分组），右：选该总集下的具体数据集（子集） -->
            <div class="picker">
                <el-select
                    v-model="groupSelected"
                    size="small"
                    class="picker-select group-select"
                    placeholder="选择数据集分组"
                >
                    <el-option
                        v-for="g in groups"
                        :key="g"
                        :label="g"
                        :value="g"
                    />
                </el-select>

                <el-select
                    v-model="subSelected"
                    multiple
                    filterable
                    collapse-tags
                    size="small"
                    class="picker-select sub-select"
                    placeholder="选择该分组下的数据集（可多选）"
                >
                    <el-option
                        v-for="d in subItems"
                        :key="d.key"
                        :label="d.label"
                        :value="d.key"
                        :disabled="d.kind !== 'table'"
                    >
                        <span class="opt-name">{{ d.label }}</span>
                        <span class="opt-meta">
                            {{ d.kind === 'table' ? `${d.rows.toLocaleString()} 行` : '地图数据' }}
                        </span>
                    </el-option>
                </el-select>

                <span v-if="selectedDatasets.length" class="picker-count">
                    已选 {{ selectedDatasets.length }} 个
                </span>
                <span v-if="noCommonField" class="picker-warn">
                    <i class="el-icon-warning-outline" />
                    这几个数据集没有公共字段，没法并表分析，换一组试试
                </span>
                <span v-else-if="selectedDatasets.length > 1" class="picker-hint">
                    公共字段 {{ commonFields.length }} 个：{{ commonFields.join('、') }}
                </span>
                <el-button
                    v-if="subSelected.length"
                    type="text"
                    size="mini"
                    class="picker-clear"
                    @click="subSelected = []"
                >
                    清空
                </el-button>
            </div>

            <div v-loading="loading" class="ai-card">
                <div v-if="noCommonField" class="blocked">
                    <i class="el-icon-warning-outline blocked-icon" />
                    <h3>这几个数据集没有公共字段</h3>
                    <p>
                        并表时只保留它们的公共字段，交集为空就没法放在一张图里比较。
                        换一组字段有重叠的数据集，或者一次只选一个。
                    </p>
                </div>
                <ai-analysis v-else :datasets="selectedDatasets" />
            </div>
        </div>
    </div>
</template>

<script>
import PageHead from '@/components/PageHead'
import AiAnalysis from './AiAnalysis.vue'
import { dataCatalogs } from '@/api/resource'

const GROUP_MEMORY_KEY = 'ai:groupMemory'
const GROUP_SELECTED_KEY = 'ai:groupSelected'

function readGroupMemory() {
    try {
        const raw = window.localStorage.getItem(GROUP_MEMORY_KEY)
        return raw ? JSON.parse(raw) : {}
    } catch (e) {
        // localStorage 可能被禁用，忽略错误
        return {}
    }
}
function writeGroupMemory(val) {
    try {
        window.localStorage.setItem(GROUP_MEMORY_KEY, JSON.stringify(val))
    } catch (e) {
        // localStorage 可能被禁用，忽略错误
    }
}

export default {
    name: 'ResourceAi',
    components: { PageHead, AiAnalysis },
    data() {
        return {
            catalogs: [],
            groupSelected: '', // 左：当前选中的分组名（总集）
            subSelected: [], // 右：当前选中的数据集 key（子集）
            loading: false,
        }
    },
    computed: {
        // 所有分组名，保持清单顺序
        groups() {
            const seen = new Set()
            const out = []
            this.catalogs.forEach((ds) => {
                const name = ds.group || '未分组'
                if (!seen.has(name)) {
                    seen.add(name)
                    out.push(name)
                }
            })
            return out
        },
        // 当前分组下的表格类数据集（即可做为子集选项）
        subItems() {
            const name = this.groupSelected || '未分组'
            return this.catalogs.filter(
                (ds) => (ds.group || '未分组') === name && ds.kind === 'table',
            )
        },
        // 真正参与分析的数据集元信息
        selectedDatasets() {
            return this.catalogs.filter(
                (d) => this.subSelected.includes(d.key) && d.kind === 'table',
            )
        },
        // 持久化层：每个分组下记住上次选的子集
        groupMemory() {
            return readGroupMemory()
        },
        // 和后端并表规则一致：字段取交集，交集为空就没法分析
        commonFields() {
            const list = this.selectedDatasets
            if (!list.length) return []
            return (list[0].fields || []).filter((name) => (
                list.every((d) => (d.fields || []).includes(name))
            ))
        },
        noCommonField() {
            return this.selectedDatasets.length > 1 && this.commonFields.length === 0
        },
    },
    watch: {
        groupSelected(val) {
            // 切分组时，从记忆里恢复该分组上次选的子集；没有记忆就留空
            const mem = readGroupMemory()
            this.subSelected = val && mem[val] ? mem[val].slice() : []
        },
        subSelected(val) {
            // 记住当前分组下的子集选择，下次选同一分组自动带上
            if (this.groupSelected) {
                const mem = readGroupMemory()
                mem[this.groupSelected] = val
                writeGroupMemory(mem)
            }
        },
    },
    mounted() {
        this.loadCatalogs()
    },
    methods: {
        loadCatalogs() {
            this.loading = true
            dataCatalogs({})
                .then((res) => {
                    this.catalogs = res.data || []
                    // 恢复上次选的分组；没有就选第一个有数据的分组
                    let saved = ''
                    try {
                        saved = window.localStorage.getItem(GROUP_SELECTED_KEY) || ''
                    } catch (e) {
                        // localStorage 可能被禁用，忽略
                    }
                    const names = this.groups
                    if (!saved || !names.includes(saved)) {
                        saved = names.length ? names[0] : ''
                    }
                    this.groupSelected = saved
                    // 记住本次打开选的分组
                    try {
                        if (saved) window.localStorage.setItem(GROUP_SELECTED_KEY, saved)
                    } catch (e) {
                        // localStorage 可能被禁用，忽略
                    }
                    // 若该分组无记忆子集，默认选第一个表格数据集（保持打开即可用）
                    this.$nextTick(() => {
                        if (!this.subSelected.length && this.subItems.length) {
                            this.subSelected = [this.subItems[0].key]
                        }
                    })
                })
                .catch(() => {
                    this.catalogs = []
                })
                .finally(() => {
                    this.loading = false
                })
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

.picker {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    padding-bottom: 14px;
    margin-bottom: 14px;
    border-bottom: 1px solid var(--dv-line-soft);
}

.picker-select.group-select {
    width: 200px;
}

.picker-select.sub-select {
    width: 320px;
}

.opt-name {
    float: left;
    color: var(--dv-ink);
}

.opt-meta {
    float: right;
    margin-left: 16px;
    font-size: 12px;
    color: var(--dv-muted);
}

.picker-count {
    font-size: 12px;
    color: var(--dv-green);
}

.picker-hint {
    font-size: 12px;
    color: var(--dv-muted);
}

.picker-warn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    color: var(--dv-danger);
}

.picker-clear {
    margin-left: auto;
}

/* 固定高度：AI 面板内部自己滚，不要把整页越撑越长 */
.ai-card {
    height: calc(100vh - 290px);
    min-height: 520px;
}

/* 并表失败时的占位，跟 AiAnalysis 的空态长得一致 */
.blocked {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    height: 100%;
    padding: 24px;
    text-align: center;

    .blocked-icon {
        margin-bottom: 10px;
        font-size: 34px;
        color: var(--dv-danger);
    }

    h3 {
        margin: 0 0 8px;
        font-size: 15px;
        color: var(--dv-ink);
    }

    p {
        max-width: 460px;
        margin: 0;
        font-size: 12px;
        line-height: 1.8;
        color: var(--dv-muted);
    }
}
</style>
