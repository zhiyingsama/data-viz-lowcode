<template>
    <div class="fillcontain">
        <page-head title="背景素材" desc="png / jpg / gif / webp / bmp，单张不超过 8MB；可拖拽上传">
            <el-upload
                ref="upload"
                action=""
                :auto-upload="false"
                :show-file-list="false"
                accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/bmp"
                multiple
                :on-change="handlePick"
            >
                <el-button type="primary" size="small" icon="el-icon-upload2">
                    上传素材
                </el-button>
            </el-upload>
            <el-input
                v-model="keyword"
                size="small"
                placeholder="搜索素材名"
                prefix-icon="el-icon-search"
                clearable
                style="width: 200px;"
                @input="page = 1"
            />
        </page-head>
        <div class="contain">
            <!-- 拖拽区：整块都能放 -->
            <div
                class="dropzone"
                :class="{ over: dragOver }"
                @dragover.prevent="dragOver = true"
                @dragleave.prevent="dragOver = false"
                @drop.prevent="handleDrop"
            >
                <i class="el-icon-picture-outline" />
                <span>把图片拖到这里，或点右上角「上传素材」</span>
            </div>

            <div v-loading="loading" class="grid-wrap">
                <div v-if="filtered.length === 0 && !loading" class="empty">
                    {{ keyword ? '没有匹配的素材' : '还没有素材，先上传一张背景图' }}
                </div>

                <div v-for="item in paged" :key="item.fileName" class="card">
                    <div class="thumb" @click="preview(item)">
                        <img :src="toUrl(item.url)" :alt="item.name" />
                    </div>
                    <div class="meta">
                        <div class="name" :title="item.name">{{ item.name }}</div>
                        <div class="sub">{{ formatSize(item.size) }} · {{ item.time }}</div>
                        <div class="ops">
                            <el-button type="text" size="mini" @click="copyUrl(item)">复制链接</el-button>
                            <el-button type="text" size="mini" @click="preview(item)">预览</el-button>
                            <el-button type="text" size="mini" class="del" @click="remove(item)">删除</el-button>
                        </div>
                    </div>
                </div>
            </div>

            <div v-if="total > pageSize" class="pager">
                <el-pagination
                    background
                    layout="prev, pager, next, total"
                    :total="total"
                    :page-size="pageSize"
                    :current-page.sync="page"
                />
            </div>
        </div>
    </div>
</template>

<script>
import PageHead from '@/components/PageHead'
import { assetList, assetUpload, assetDel, assetUrl } from '@/api/resource'

// 单张上限与后端 assets.js 的 MAX_BYTES 保持一致；
// base64 会膨胀 1/3，这里按原始大小判，够直观。
const MAX_BYTES = 8 * 1024 * 1024

export default {
    name: 'ResourceAssets',
    components: { PageHead },
    data() {
        return {
            list: [],
            loading: false,
            keyword: '',
            page: 1,
            pageSize: 18,
            dragOver: false,
        }
    },
    computed: {
        filtered() {
            const kw = this.keyword.trim().toLowerCase()
            if (!kw) return this.list
            return this.list.filter(item => String(item.name).toLowerCase().includes(kw))
        },
        total() {
            return this.filtered.length
        },
        paged() {
            const start = (this.page - 1) * this.pageSize
            return this.filtered.slice(start, start + this.pageSize)
        },
    },
    mounted() {
        this.load()
    },
    methods: {
        toUrl(path) {
            return assetUrl(path)
        },
        formatSize(bytes) {
            if (!bytes && bytes !== 0) return ''
            if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)}MB`
            if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)}KB`
            return `${bytes}B`
        },
        load() {
            this.loading = true
            assetList({})
                .then((res) => {
                    this.list = res.data || []
                })
                .catch(() => {
                    this.list = []
                })
                .finally(() => {
                    this.loading = false
                })
        },

        // el-upload 的 on-change 会在文件状态变化时触发，只处理 ready 态，
        // 否则同一个文件会重复上传。
        handlePick(file, fileList) {
            const ready = fileList.filter(f => f.status === 'ready')
            ready.forEach(f => this.uploadOne(f.raw))
            // 清空内部列表，否则再选同名文件 on-change 不触发
            this.$refs.upload.clearFiles()
        },
        handleDrop(e) {
            this.dragOver = false
            const files = Array.from(e.dataTransfer.files || [])
            files.forEach(f => this.uploadOne(f))
        },

        uploadOne(raw) {
            if (!raw) return
            if (!raw.type || !raw.type.startsWith('image/')) {
                this.$message({ message: `${raw.name} 不是图片，已跳过`, type: 'warning' })
                return
            }
            if (raw.size > MAX_BYTES) {
                this.$message({ message: `${raw.name} 超过 8MB，请压缩后再传`, type: 'warning' })
                return
            }

            const reader = new FileReader()
            reader.onload = (e) => {
                assetUpload({ name: raw.name, dataUrl: e.target.result })
                    .then(() => {
                        this.$message({ message: `${raw.name} 上传成功`, type: 'success' })
                        this.load()
                    })
                    .catch(() => {
                        // axios 拦截器已经弹过具体错误，这里只兜底
                        this.$message({ message: `${raw.name} 上传失败`, type: 'error' })
                    })
            }
            reader.onerror = () => {
                this.$message({ message: `${raw.name} 读取失败`, type: 'error' })
            }
            reader.readAsDataURL(raw)
        },

        preview(item) {
            window.open(this.toUrl(item.url), '_blank')
        },

        copyUrl(item) {
            const url = this.toUrl(item.url)
            const done = () => this.$message({ message: '链接已复制，可粘到画布主题或图片组件', type: 'success' })

            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(url).then(done).catch(() => this.fallbackCopy(url, done))
            } else {
                this.fallbackCopy(url, done)
            }
        },
        // 非 https 环境下 clipboard API 不可用（localhost 除外），走老办法
        fallbackCopy(text, done) {
            const ta = document.createElement('textarea')
            ta.value = text
            ta.style.position = 'fixed'
            ta.style.opacity = '0'
            document.body.appendChild(ta)
            ta.select()
            try {
                document.execCommand('copy')
                done()
            } catch (e) {
                this.$message({ message: '复制失败，请手动选中链接', type: 'warning' })
            }
            document.body.removeChild(ta)
        },

        remove(item) {
            this.$confirm(`删除素材「${item.name}」？引用了它的大屏会变成空白。`, '提示', {
                type: 'warning',
            }).then(() => {
                assetDel({ fileName: item.fileName }).then(() => {
                    this.$message({ message: '已删除', type: 'success' })
                    if (this.page > 1 && (this.page - 1) * this.pageSize >= this.total - 1) {
                        this.page -= 1
                    }
                    this.load()
                })
            }).catch(() => {})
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

.dropzone {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 84px;
    margin-bottom: 16px;
    border: 1px dashed var(--dv-line);
    border-radius: var(--dv-radius);
    background: var(--dv-fill);
    color: var(--dv-muted);
    font-size: 13px;
    transition: all .2s;

    i {
        margin-right: 8px;
        font-size: 18px;
    }

    &.over {
        border-color: var(--dv-green-2);
        background: var(--dv-green-soft);
        color: var(--dv-green);
    }
}

.grid-wrap {
    min-height: 240px;
}

.empty {
    padding: 70px 0;
    color: var(--dv-muted);
    font-size: 14px;
    text-align: center;
}

.card {
    float: left;
    width: 200px;
    margin: 0 14px 14px 0;
    overflow: hidden;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius);
    background: var(--dv-card);
    transition: box-shadow .2s, border-color .2s;

    &:hover {
        border-color: var(--dv-green-2);
        box-shadow: var(--dv-shadow-lg);
    }
}

.thumb {
    height: 130px;
    background: var(--dv-line-soft);
    cursor: pointer;

    img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
}

.meta {
    padding: 8px 10px;
}

.name {
    overflow: hidden;
    font-size: 13px;
    color: var(--dv-ink);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.sub {
    margin-top: 4px;
    font-size: 12px;
    color: var(--dv-muted);
}

.ops {
    margin-top: 4px;

    .el-button {
        padding: 0 4px;
    }

    .del {
        color: var(--dv-danger);
    }
}

.pager {
    clear: both;
    padding-top: 6px;
    text-align: right;
}
</style>
