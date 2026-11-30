<template>
    <div v-if="propValue" class="data-bind">
        <el-collapse v-model="active">
            <el-collapse-item title="数据源 · 从数据表取数" name="bind">
                <p class="guide">
                    三步搞定：选一张数据表 → 选一列「按什么分类」→ 选一列「统计哪个数」，再点下面的「连接数据」。
                </p>

                <el-form class="more-form" label-position="left" label-width="96px" size="mini">
                    <el-form-item>
                        <template slot="label">
                            <span class="lbl">
                                数据表
                                <el-tooltip effect="dark" placement="top" content="图表用哪份数据。名字后面的「N 行」表示这张表有多少条记录。">
                                    <i class="el-icon-question" />
                                </el-tooltip>
                            </span>
                        </template>
                        <el-select
                            v-model="form.dataset"
                            :loading="loadingList"
                            filterable
                            placeholder="要拿哪张表的数据"
                            @change="onDatasetChange"
                        >
                            <el-option
                                v-for="item in datasets"
                                :key="item.key"
                                :label="item.label"
                                :value="item.key"
                            >
                                <span class="opt-name">{{ item.label }}</span>
                                <span class="opt-rows">{{ item.rows }} 行</span>
                            </el-option>
                        </el-select>
                    </el-form-item>

                    <el-form-item>
                        <template slot="label">
                            <span class="lbl">
                                按什么分类
                                <el-tooltip effect="dark" placement="top" content="拿这一列把数据分成若干组，每一组就是图表上的一项。比如按「品牌」分类，每个品牌就是一根柱子或折线上的一个点。">
                                    <i class="el-icon-question" />
                                </el-tooltip>
                            </span>
                        </template>
                        <el-select v-model="form.dimension" :disabled="!form.dataset" placeholder="如品牌、月份、地区">
                            <el-option
                                v-for="f in fieldOptions"
                                :key="f.key"
                                :label="f.label"
                                :value="f.key"
                            />
                        </el-select>
                    </el-form-item>

                    <el-form-item>
                        <template slot="label">
                            <span class="lbl">
                                统计哪个数
                                <el-tooltip effect="dark" placement="top" content="要算的数值列，比如销量、金额、人数，可以选多个（每个对应一条折线或一组柱子）。">
                                    <i class="el-icon-question" />
                                </el-tooltip>
                            </span>
                        </template>
                        <el-select v-model="form.metrics" :disabled="!form.dataset" multiple placeholder="如销量、金额，可多选">
                            <el-option
                                v-for="f in fieldOptions"
                                :key="f.key"
                                :label="f.label"
                                :value="f.key"
                            />
                        </el-select>
                    </el-form-item>

                    <el-form-item>
                        <template slot="label">
                            <span class="lbl">
                                再拆开对比
                                <el-tooltip effect="dark" placement="top" content="可选。想在同一张图上分几路比，就选「再拆开对比」这一列。比如按「国别」拆开，每个国别会变成一条独立的线。不选就是合成一条。">
                                    <i class="el-icon-question" />
                                </el-tooltip>
                            </span>
                        </template>
                        <el-select v-model="form.series" :disabled="!form.dataset" clearable placeholder="不用拆就不选">
                            <el-option
                                v-for="f in fieldOptions"
                                :key="f.key"
                                :label="f.label"
                                :value="f.key"
                            />
                        </el-select>
                    </el-form-item>

                    <el-form-item>
                        <template slot="label">
                            <span class="lbl">
                                怎么算一个数
                                <el-tooltip effect="dark" placement="top" content="同一类里通常有好几行，这里决定怎么合并成一个数。销量这类用「加起来」；算人均用「取平均」；只想知道有几条用「数个数」。">
                                    <i class="el-icon-question" />
                                </el-tooltip>
                            </span>
                        </template>
                        <el-select v-model="form.agg">
                            <el-option v-for="o in aggOptions" :key="o.value" :label="o.label" :value="o.value" />
                        </el-select>
                    </el-form-item>

                    <el-form-item label="怎么排序">
                        <el-select v-model="form.sort">
                            <el-option v-for="o in sortOptions" :key="o.value" :label="o.label" :value="o.value" />
                        </el-select>
                    </el-form-item>

                    <el-form-item label="最多显示几条">
                        <el-input-number v-model="form.limit" :min="0" :max="200" :step="1" />
                        <span class="tip">0 = 全部</span>
                    </el-form-item>
                </el-form>

                <p v-if="preview" class="preview">效果：{{ preview }}</p>

                <div class="actions">
                    <el-button type="primary" size="mini" :loading="loading" @click="apply">连接数据</el-button>
                    <el-button size="mini" :disabled="!bound" @click="disconnect">断开</el-button>
                </div>

                <p v-if="bound" class="status">已连接：{{ summary }}</p>
                <p class="hint">连上之后图表里的数字都由这张表算出来，数据表更新了图表就跟着变；导出大屏时会把这张表一起打包。</p>
            </el-collapse-item>
        </el-collapse>
    </div>
</template>

<script>
import { dataCatalogs, dataQuery } from '@/api/resource'
import {
    AGG_OPTIONS,
    SORT_OPTIONS,
    emptyBinding,
    hasBinding,
    bindingSummary,
    resolveComponent,
} from '@/utils/dataBinding'

export default {
    name: 'DataBind',
    data() {
        return {
            active: '',
            datasets: [],
            // 当前数据集的列（有中文名，比裸字段名好读）
            columns: [],
            loading: false,
            loadingList: false,
            aggOptions: AGG_OPTIONS,
            sortOptions: SORT_OPTIONS,
            form: emptyBinding(),
        }
    },
    computed: {
        curComponent() {
            return this.$store.state.curComponent
        },
        propValue() {
            return this.curComponent && this.curComponent.propValue
        },
        binding() {
            return (this.propValue && this.propValue.dataBinding) || null
        },
        bound() {
            return hasBinding(this.curComponent)
        },
        summary() {
            return bindingSummary(this.binding)
        },
        // 当前配置翻成一句人话，让用户不用猜「分类/统计/拆开」最后出什么图
        preview() {
            const { dimension, metrics, series, agg, sort, limit } = this.form
            if (!dimension && !metrics.length) {
                return ''
            }
            const aggText = (AGG_OPTIONS.find(o => o.value === agg) || {}).label || ''
            const bits = []
            if (dimension) {
                bits.push(`按「${this.fieldLabel(dimension)}」分成若干组`)
            }
            if (metrics.length) {
                bits.push(`把「${metrics.map(this.fieldLabel).join('、')}」${aggText}`)
            }
            if (series) {
                bits.push(`再按「${this.fieldLabel(series)}」拆成多条对比`)
            }
            if (sort === 'desc') {
                bits.push('从大到小排')
            } else if (sort === 'asc') {
                bits.push('从小到大排')
            }
            if (limit > 0) {
                bits.push(`只显示前 ${limit} 条`)
            }
            return bits.join('，')
        },
        currentDataset() {
            return this.datasets.find(d => d.key === this.form.dataset) || null
        },
        // 后端 /data/query 会带中文列名；还没拿到列信息时退回裸字段
        fieldOptions() {
            if (this.columns.length) {
                return this.columns
            }
            const fields = (this.currentDataset && this.currentDataset.fields) || []
            return fields.map(f => ({ key: f, label: f }))
        },
    },
    watch: {
        // 属性面板是 <component :is> 复用的，切换组件时实例不会重建，得手动同步
        'curComponent.id': function onComponentChange() {
            this.syncFromComponent()
        },
    },
    created() {
        this.syncFromComponent()
        this.loadDatasets()
    },
    methods: {
        // 字段 key → 中文列名，预览句里用
        fieldLabel(key) {
            const f = this.fieldOptions.find(o => o.key === key)
            return f ? f.label : key
        },

        async loadDatasets() {
            this.loadingList = true
            try {
                const res = await dataCatalogs({})
                // 只有表格结构的数据集能拿来分组聚合，地图那种对象结构排除掉
                this.datasets = (res.data || []).filter(d => d.kind === 'table')
            } catch (e) {
                // 后端没起来时这里必然失败，不弹窗打断编辑器，只留一句提示
                this.datasets = []
            } finally {
                this.loadingList = false
            }
        },

        syncFromComponent() {
            const b = this.binding
            this.form = b ? { ...emptyBinding(), ...b, metrics: [...(b.metrics || [])] } : emptyBinding()
            this.columns = []
            if (this.form.dataset) {
                this.loadColumns(this.form.dataset)
            }
        },

        async loadColumns(key) {
            try {
                // 只要 1 行，用来拿 columns(字段中文名)
                const res = await dataQuery({ key, page: 1, pageSize: 1 })
                this.columns = res.columns || []
            } catch (e) {
                this.columns = []
            }
        },

        onDatasetChange(key) {
            this.form.dimension = ''
            this.form.metrics = []
            this.form.series = ''
            this.columns = []
            if (key) {
                this.loadColumns(key)
            }
        },

        async apply() {
            if (!this.form.dataset) {
                this.$message.warning('先选一张数据表')
                return
            }
            if (!this.form.dimension) {
                this.$message.warning('选一列「按什么分类」，图表要按它分组')
                return
            }
            if (!this.form.metrics.length) {
                this.$message.warning('至少选一列「统计哪个数」')
                return
            }

            const dataset = this.currentDataset
            const binding = {
                ...this.form,
                datasetLabel: dataset ? dataset.label : this.form.dataset,
                metrics: [...this.form.metrics],
            }

            this.loading = true
            // 先写绑定配置再解析：解析失败时配置也留得住，用户改一下就能重试
            this.$set(this.propValue, 'dataBinding', binding)
            try {
                const ok = await resolveComponent(this.curComponent)
                if (ok) {
                    this.$message.success('已连接，图表的数字以后都由这张表算出来')
                    this.$store.commit('recordSnapshot')
                } else {
                    this.$message.warning('这类组件没法自动填数据，配置已经存下，但图表不会变')
                }
            } catch (e) {
                this.$message.error('取数失败：' + (e && e.message ? e.message : e))
            } finally {
                this.loading = false
            }
        },

        disconnect() {
            this.$delete(this.propValue, 'dataBinding')
            this.form = emptyBinding()
            this.$store.commit('recordSnapshot')
            this.$message.success('已断开数据源，图表保留当前数据')
        },
    },
}
</script>

<style lang="scss" scoped>
.data-bind {
    ::v-deep(.el-form-item) {
        margin-bottom: 0 !important;
        padding: 4px 0;
    }

    ::v-deep(.el-select) {
        width: 100%;
    }

    ::v-deep(.el-form-item__label) {
        line-height: 28px;
    }

    .guide {
        margin: 0 0 6px;
        color: #606266;
        font-size: 12px;
        line-height: 1.5;
    }

    .lbl {
        display: inline-flex;
        align-items: center;

        .el-icon-question {
            margin-left: 2px;
            color: #a8abb2;
            cursor: help;
        }
    }

    .preview {
        margin: 6px 0 0;
        padding: 6px 8px;
        border-radius: 4px;
        background: #f4f8ff;
        color: #3d6bb3;
        font-size: 12px;
        line-height: 1.5;
        word-break: break-all;
    }

    .opt-name {
        float: left;
    }

    .opt-rows {
        float: right;
        color: #909399;
        font-size: 12px;
    }

    .tip {
        margin-left: 8px;
        color: #909399;
        font-size: 12px;
    }

    .actions {
        display: flex;
        padding: 8px 0 4px;
    }

    .status {
        margin: 4px 0;
        color: #409eff;
        font-size: 12px;
        line-height: 1.4;
        word-break: break-all;
    }

    .hint {
        margin: 4px 0;
        color: #909399;
        font-size: 12px;
        line-height: 1.4;
    }
}
</style>
