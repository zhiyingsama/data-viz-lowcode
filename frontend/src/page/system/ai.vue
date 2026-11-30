<template>
    <div class="fillcontain">
        <page-head title="AI 管理">
            <template #desc>
                AI 分析调用的是这里的「当前服务商」。填一个 OpenAI 兼容的 Base URL + API Key 就能接新模型；key 只写进后端 <code>backend/.ai-providers.json</code>，不会出现在前端代码里。
            </template>
            <el-button type="primary" size="small" icon="el-icon-plus" @click="openCreate">
                新增服务商
            </el-button>
        </page-head>

        <div v-loading="loading" class="contain">
            <div class="active-bar">
                <span class="ab-label">当前使用</span>
                <strong v-if="activeProvider">{{ activeProvider.name }}</strong>
                <span v-else class="miss">还没有可用的服务商</span>
                <span v-if="activeProvider" class="ab-chain">
                    {{ activeProvider.model || '未配置模型' }}
                    <template v-if="activeProvider.fallbacks.length">
                        · 备用 {{ activeProvider.fallbacks.length }} 个
                    </template>
                </span>
                <span v-if="activeProvider && !activeProvider.hasKey" class="ab-warn">
                    <i class="el-icon-warning-outline" />
                    这条还没填 API Key
                </span>
                <span v-if="env.hasKey" class="ab-env">内置 Key 读自 {{ env.file }}</span>
            </div>

            <div v-if="!providers.length && !loading" class="empty">
                还没有服务商，点右上角「新增服务商」填一个。
            </div>

            <div class="cards">
                <div
                    v-for="p in providers"
                    :key="p.id"
                    class="provider-card"
                    :class="{ current: p.id === activeId }"
                >
                    <div class="pc-head">
                        <span class="pc-name" :title="p.name">{{ p.name }}</span>
                        <el-tag v-if="p.id === activeId" size="mini" type="success">使用中</el-tag>
                        <el-tag v-else-if="p.builtin" size="mini">内置</el-tag>
                    </div>

                    <p class="pc-url" :title="p.baseUrl">{{ p.baseUrl }}</p>

                    <dl class="pc-kv">
                        <div>
                            <dt>API Key</dt>
                            <dd v-if="p.hasKey">
                                •••• {{ p.keyTail }}
                                <em v-if="p.keyFromEnv">读自 .env.local</em>
                            </dd>
                            <dd v-else class="miss">未填写</dd>
                        </div>
                        <div>
                            <dt>主模型</dt>
                            <dd :title="p.model">{{ p.model || '—' }}</dd>
                        </div>
                        <div>
                            <dt>备用模型</dt>
                            <dd :title="p.fallbacks.join('、')">
                                {{ p.fallbacks.length ? p.fallbacks.join('、') : '—' }}
                            </dd>
                        </div>
                    </dl>

                    <p v-if="p.note" class="pc-note">{{ p.note }}</p>

                    <div
                        v-if="testResults[p.id]"
                        class="pc-test"
                        :class="{ bad: !testResults[p.id].ok }"
                    >
                        <template v-if="testResults[p.id].ok">
                            连通，{{ formatLatency(testResults[p.id].latencyMs) }}
                            返回「{{ testResults[p.id].reply || '空' }}」
                        </template>
                        <template v-else>
                            失败：{{ testResults[p.id].error || '请求失败' }}
                        </template>
                    </div>

                    <div class="pc-ops">
                        <el-button
                            size="mini"
                            type="primary"
                            plain
                            :disabled="p.id === activeId || !p.hasKey"
                            @click="activate(p)"
                        >
                            设为当前
                        </el-button>
                        <el-button
                            size="mini"
                            :loading="testing === p.id"
                            @click="test(p)"
                        >
                            测试
                        </el-button>
                        <el-button size="mini" type="text" @click="openEdit(p)">
                            编辑
                        </el-button>
                        <el-button
                            size="mini"
                            type="text"
                            class="del"
                            :disabled="p.builtin"
                            @click="remove(p)"
                        >
                            删除
                        </el-button>
                    </div>
                </div>
            </div>

            <p class="tips">
                常见 Base URL：OpenAI <code>https://api.openai.com/v1</code>、
                DeepSeek <code>https://api.deepseek.com/v1</code>、
                智谱 <code>https://open.bigmodel.cn/api/paas/v4</code>、
                Ollama 本地 <code>http://localhost:11434/v1</code>。
                填到 <code>/v1</code> 为止，后端自动拼 <code>/chat/completions</code>。
            </p>
        </div>

        <el-dialog
            :title="form.id ? '编辑服务商' : '新增服务商'"
            :visible.sync="dialog"
            width="580px"
            :close-on-click-modal="false"
        >
            <el-form label-width="96px" size="small" class="pf">
                <el-form-item label="名称" required>
                    <el-input v-model="form.name" placeholder="例如 DeepSeek / 智谱 / 本地 Ollama" />
                </el-form-item>
                <el-form-item label="Base URL" required>
                    <el-input v-model="form.baseUrl" placeholder="https://api.deepseek.com/v1" />
                </el-form-item>
                <el-form-item label="API Key">
                    <el-input
                        v-model="form.apiKey"
                        type="password"
                        show-password
                        :placeholder="form.id ? '留空表示不修改' : 'sk-…'"
                    />
                </el-form-item>
                <el-form-item label="主模型" required>
                    <div class="field-row">
                        <el-select
                            v-model="form.model"
                            class="grow"
                            filterable
                            allow-create
                            default-first-option
                            placeholder="手填模型名，或先拉取列表"
                        >
                            <el-option v-for="m in modelOptions" :key="m" :label="m" :value="m" />
                        </el-select>
                        <el-button size="mini" :loading="modelsLoading" @click="loadModels">
                            拉取模型
                        </el-button>
                    </div>
                </el-form-item>
                <el-form-item label="备用模型">
                    <el-select
                        v-model="form.fallbacks"
                        class="full"
                        multiple
                        filterable
                        allow-create
                        default-first-option
                        placeholder="前一个失败自动换下一个，可留空"
                    >
                        <el-option v-for="m in modelOptions" :key="m" :label="m" :value="m" />
                    </el-select>
                </el-form-item>
                <el-form-item label="备注">
                    <el-input v-model="form.note" placeholder="可留空，比如「免费额度 50 次/天」" />
                </el-form-item>
            </el-form>

            <div v-if="draftResult" class="draft-test" :class="{ bad: !draftResult.ok }">
                <template v-if="draftResult.ok">
                    测试通过，{{ formatLatency(draftResult.latencyMs) }}，
                    返回「{{ draftResult.reply || '空' }}」
                </template>
                <template v-else>
                    测试失败：{{ draftResult.error || '请求失败' }}
                </template>
            </div>

            <span slot="footer">
                <el-button size="small" :loading="draftTesting" @click="testDraft">
                    测试连接
                </el-button>
                <el-button size="small" @click="dialog = false">取消</el-button>
                <el-button size="small" type="primary" :loading="saving" @click="save">
                    保存
                </el-button>
            </span>
        </el-dialog>
    </div>
</template>

<script>
import PageHead from '@/components/PageHead'
import {
    aiProviderList,
    aiProviderSave,
    aiProviderDel,
    aiProviderActivate,
    aiProviderTest,
    aiProviderModels,
} from '@/api/ai'

/**
 * AI 服务商管理。
 *
 * 只做三件事：增删改配置、切当前、发一次极短请求测连通。
 * 真正的分析逻辑仍在 AI 分析页，它读的是「当前服务商」的 key 和模型链。
 * key 全程只在后端落盘，这里拿到的永远是末四位。
 */
function emptyForm() {
    return {
        id: '',
        name: '',
        baseUrl: '',
        apiKey: '',
        model: '',
        fallbacks: [],
        note: '',
    }
}

export default {
    name: 'SystemAi',
    components: { PageHead },
    data() {
        return {
            loading: false,
            providers: [],
            activeId: '',
            env: {},
            testResults: {},
            testing: '',
            dialog: false,
            saving: false,
            draftTesting: false,
            modelsLoading: false,
            modelOptions: [],
            draftResult: null,
            form: emptyForm(),
        }
    },
    computed: {
        activeProvider() {
            return this.providers.find((p) => p.id === this.activeId) || null
        },
    },
    mounted() {
        this.load()
    },
    methods: {
        formatLatency(ms) {
            const n = Number(ms) || 0
            if (n >= 1000) return `${(n / 1000).toFixed(1)} 秒`
            return `${n} 毫秒`
        },
        apply(data) {
            const list = data || {}
            this.providers = list.providers || []
            this.activeId = list.activeId || ''
            this.env = list.env || {}
        },

        load() {
            this.loading = true
            aiProviderList()
                .then((res) => this.apply(res.data))
                .catch(() => {
                    this.providers = []
                })
                .finally(() => {
                    this.loading = false
                })
        },

        openCreate() {
            this.form = emptyForm()
            this.modelOptions = []
            this.draftResult = null
            this.dialog = true
        },

        openEdit(p) {
            this.form = {
                id: p.id,
                name: p.name,
                baseUrl: p.baseUrl,
                // 不回显 key：留空即「不修改」
                apiKey: '',
                model: p.model,
                fallbacks: (p.fallbacks || []).slice(),
                note: p.note || '',
            }
            this.modelOptions = [p.model].concat(p.fallbacks || []).filter(Boolean)
            this.draftResult = null
            this.dialog = true
        },

        save() {
            const form = this.form
            const name = String(form.name || '').trim()
            const baseUrl = String(form.baseUrl || '').trim()
            const model = String(form.model || '').trim()

            if (!name) {
                this.$message.warning('服务商名称不能为空')
                return
            }
            if (!/^https?:\/\//i.test(baseUrl)) {
                this.$message.warning('Base URL 要以 http:// 或 https:// 开头')
                return
            }
            if (!model) {
                this.$message.warning('主模型名不能为空')
                return
            }

            this.saving = true
            aiProviderSave({
                id: form.id,
                name,
                baseUrl,
                apiKey: String(form.apiKey || '').trim(),
                model,
                fallbacks: form.fallbacks,
                note: form.note,
            })
                .then((res) => {
                    this.apply(res.data)
                    this.dialog = false
                    this.$message.success('已保存')
                })
                .catch((e) => {
                    this.$message.error(e.message || '保存失败')
                })
                .finally(() => {
                    this.saving = false
                })
        },

        activate(p) {
            aiProviderActivate(p.id)
                .then((res) => {
                    this.apply(res.data)
                    this.$message.success(`已切换到「${p.name}」`)
                })
                .catch((e) => {
                    this.$message.error(e.message || '切换失败')
                })
        },

        remove(p) {
            this.$confirm(`删除「${p.name}」？正在用它做分析的话会退回内置 OpenRouter。`, '提示', {
                type: 'warning',
            }).then(() => {
                aiProviderDel(p.id)
                    .then((res) => {
                        this.apply(res.data)
                        this.$delete(this.testResults, p.id)
                        this.$message.success('已删除')
                    })
                    .catch((e) => {
                        this.$message.error(e.message || '删除失败')
                    })
            }).catch(() => {})
        },

        test(p) {
            this.testing = p.id
            aiProviderTest({ id: p.id })
                .then((res) => {
                    this.$set(this.testResults, p.id, { ...res.data, at: Date.now() })
                })
                .catch((e) => {
                    this.$set(this.testResults, p.id, {
                        ok: false,
                        error: e.message || '请求失败',
                        at: Date.now(),
                    })
                })
                .finally(() => {
                    this.testing = ''
                })
        },

        // 对话框里的测试：直接用表单里还没保存的值，省得先保存再试
        testDraft() {
            const form = this.form
            this.draftTesting = true
            this.draftResult = null
            aiProviderTest({
                id: form.id,
                baseUrl: form.baseUrl,
                apiKey: form.apiKey,
                model: form.model,
            })
                .then((res) => {
                    this.draftResult = res.data || null
                })
                .catch((e) => {
                    this.draftResult = { ok: false, error: e.message || '请求失败' }
                })
                .finally(() => {
                    this.draftTesting = false
                })
        },

        loadModels() {
            const form = this.form
            if (!String(form.baseUrl || '').trim()) {
                this.$message.warning('先填 Base URL')
                return
            }
            this.modelsLoading = true
            aiProviderModels({
                id: form.id,
                baseUrl: form.baseUrl,
                apiKey: form.apiKey,
            })
                .then((res) => {
                    const list = res.data || []
                    const merged = list.concat(this.modelOptions)
                    this.modelOptions = merged.filter((m, i) => m && merged.indexOf(m) === i)
                    this.$message.success(`拉到 ${list.length} 个模型`)
                })
                .catch((e) => {
                    this.$message.error(e.message || '拉取模型列表失败')
                })
                .finally(() => {
                    this.modelsLoading = false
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

.active-bar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 12px;
    margin-bottom: 14px;
    border: 1px solid var(--dv-green-soft);
    border-radius: var(--dv-radius);
    background: var(--dv-green-soft);
    font-size: 12px;
    color: var(--dv-ink-2);

    .ab-label {
        padding: 1px 8px;
        border-radius: 20px;
        background: var(--dv-green);
        color: var(--dv-on-green);
        font-size: 11px;
    }

    strong {
        font-size: 13px;
        color: var(--dv-ink);
    }

    .ab-chain {
        color: var(--dv-muted);
    }

    .ab-warn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        color: var(--dv-danger);
    }

    .ab-env {
        margin-left: auto;
        color: var(--dv-muted);
    }
}

.cards {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
}

.provider-card {
    display: flex;
    flex-direction: column;
    width: 320px;
    padding: 14px;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius);
    background: var(--dv-card);
    transition: border-color .2s, box-shadow .2s;

    &:hover {
        border-color: var(--dv-green-2);
        box-shadow: var(--dv-shadow-lg);
    }

    &.current {
        border-color: var(--dv-green-2);
        background: var(--dv-fill);
    }
}

.pc-head {
    display: flex;
    align-items: center;
    gap: 8px;

    .pc-name {
        overflow: hidden;
        font-size: 14px;
        font-weight: 600;
        color: var(--dv-ink);
        text-overflow: ellipsis;
        white-space: nowrap;
    }
}

.pc-url {
    margin: 6px 0 10px;
    overflow: hidden;
    font-size: 12px;
    color: var(--dv-muted);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.pc-kv {
    margin: 0;

    > div {
        display: flex;
        gap: 8px;
        margin-bottom: 5px;
        font-size: 12px;
        line-height: 1.6;
    }

    dt {
        flex: none;
        width: 60px;
        color: var(--dv-muted);
    }

    dd {
        min-width: 0;
        margin: 0;
        overflow: hidden;
        color: var(--dv-ink-2);
        text-overflow: ellipsis;
        white-space: nowrap;

        em {
            margin-left: 4px;
            font-size: 11px;
            font-style: normal;
            color: var(--dv-muted);
        }
    }

    .miss {
        color: var(--dv-danger);
    }
}

.pc-note {
    margin: 4px 0 0;
    font-size: 11px;
    line-height: 1.6;
    color: var(--dv-muted);
}

.pc-test {
    margin-top: 8px;
    padding: 6px 8px;
    border-radius: 8px;
    background: var(--dv-green-soft);
    font-size: 12px;
    line-height: 1.6;
    color: var(--dv-green);

    &.bad {
        background: var(--dv-danger-soft);
        color: var(--dv-danger);
    }
}

.pc-ops {
    display: flex;
    align-items: center;
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid var(--dv-line-soft);

    .el-button + .el-button {
        margin-left: 6px;
    }

    .del {
        margin-left: auto;
        color: var(--dv-danger);

        &.is-disabled {
            color: var(--dv-muted);
        }
    }
}

.tips {
    margin: 16px 0 0;
    font-size: 12px;
    line-height: 1.9;
    color: var(--dv-muted);

    code {
        padding: 1px 5px;
        border-radius: 4px;
        background: var(--dv-line-soft);
        font-size: 11px;
        color: var(--dv-ink-2);
    }
}

.empty {
    padding: 60px 0;
    font-size: 13px;
    color: var(--dv-muted);
    text-align: center;
}

.pf {
    .field-row {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .grow {
        flex: 1;
    }

    .full {
        width: 100%;
    }
}

.draft-test {
    padding: 8px 10px;
    margin: 0 0 4px 96px;
    border-radius: 8px;
    background: var(--dv-green-soft);
    font-size: 12px;
    line-height: 1.7;
    color: var(--dv-green);

    &.bad {
        background: var(--dv-danger-soft);
        color: var(--dv-danger);
    }
}

code {
    font-family: ui-monospace, Menlo, Consolas, monospace;
}
</style>
