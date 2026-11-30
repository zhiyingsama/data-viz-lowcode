<template>
    <div class="fillcontain">
        <page-head
            title="本地大屏目录"
            desc="读取本地文件夹里导出的大屏，点卡片直接在平台里打开"
        >
            <span v-if="dirName" class="dir-name" :title="dirName">{{ dirName }}</span>
            <span v-if="dirName" class="dir-count">共 {{ list.length }} 个</span>
            <el-button
                size="small"
                icon="el-icon-back"
                @click="$router.push({ name: 'dashboardList' })"
            >
                返回
            </el-button>
            <el-button
                v-if="needAuth"
                type="warning"
                size="small"
                icon="el-icon-key"
                :loading="loading"
                @click="onReauthorize"
            >
                授权访问本次目录
            </el-button>
            <el-button
                type="primary"
                size="small"
                icon="el-icon-folder-opened"
                :loading="loading"
                @click="onPickDirectory"
            >
                {{ dirName ? '更换大屏目录' : '选择大屏目录' }}
            </el-button>
        </page-head>

        <div class="contain">
            <!-- 不支持的浏览器 -->
            <el-alert
                v-if="!supported"
                title="当前浏览器不支持读取本地目录"
                type="error"
                :closable="false"
                show-icon
            >
                <template slot="description">
                    需要 Chrome 86+ 或 Edge 86+。Firefox 和 Safari 没有 File System Access API，
                    无法列出本地大屏文件。可以在编辑器里用「导出大屏」生成文件夹后，
                    直接双击该文件夹里的 index.html 打开。
                </template>
            </el-alert>

            <!-- 没选目录时的引导 -->
            <div v-else-if="!dirName" class="empty">
                <i class="el-icon-folder-opened empty-icon" />
                <p>请选择保存大屏的文件夹</p>
                <p class="empty-tip">
                    选好之后，该文件夹下的大屏会以卡片形式列在这里，点击即可查看。
                </p>
            </div>

            <!-- 选了目录但没授权,也没有上次的清单 -->
            <div v-else-if="needAuth && !list.length" class="empty">
                <i class="el-icon-key empty-icon" />
                <p>目录「{{ dirName }}」需要重新授权</p>
                <p class="empty-tip">
                    浏览器出于安全考虑，刷新页面后会收回本地文件的读取权限，
                    点上面的「授权访问本次目录」按钮即可恢复。
                </p>
            </div>

            <!-- 授权了但目录里没大屏 -->
            <div v-else-if="!list.length" class="empty">
                <i class="el-icon-document empty-icon" />
                <p>目录「{{ dirName }}」下没有找到大屏</p>
                <p class="empty-tip">
                    目录里需要有 .html 文件，或者包含 index.html 的子文件夹。
                    可以在「我的大屏」里打开任意一块大屏，用「导出大屏」把它写到这个目录。
                </p>
            </div>

            <!-- 大屏列表 -->
            <template v-else>
                <el-alert
                    v-if="needAuth"
                    class="auth-tip"
                    type="warning"
                    :closable="false"
                    show-icon
                    title="刷新页面后浏览器收回了目录读取权限，点任意一张卡片会重新申请一次，然后照常打开"
                />
                <div class="grid">
                    <div
                        v-for="item in list"
                        :key="item.key"
                        class="card"
                        :class="{ 'is-busy': opening === item.key }"
                        @click="onOpen(item)"
                    >
                        <div class="card-icon">
                            <i :class="item.kind === 'dir' ? 'el-icon-folder' : 'el-icon-document'" />
                        </div>
                        <div class="card-body">
                            <div class="card-title" :title="item.name">{{ item.name }}</div>
                            <div class="card-meta">
                                <span>{{ formatDate(item.date) }}</span>
                                <span>{{ formatSize(item.size) }}</span>
                                <span class="card-kind">{{ item.kind === 'dir' ? '文件夹' : '文件' }}</span>
                            </div>
                        </div>
                        <i v-if="opening === item.key" class="el-icon-loading card-spin" />
                    </div>
                </div>
            </template>
        </div>

        <!-- 弹窗被浏览器拦掉时的兜底:在平台里直接看 -->
        <el-dialog
            title="大屏预览"
            :visible.sync="fallback.visible"
            width="94%"
            top="4vh"
            append-to-body
            :close-on-click-modal="false"
        >
            <iframe
                v-if="fallback.url"
                class="preview-frame"
                :src="fallback.url"
                title="大屏预览"
                frameborder="0"
            />
            <div class="preview-tip">
                浏览器拦住了弹出窗口，大屏先在这里展示；也可以点下面「在新标签页打开」。
            </div>
            <span slot="footer">
                <el-button size="small" @click="reopenInTab">在新标签页打开</el-button>
                <el-button size="small" type="primary" @click="fallback.visible = false">
                    关闭
                </el-button>
            </span>
        </el-dialog>
    </div>
</template>

<script>
import PageHead from '@/components/PageHead'
import {
    isSupported,
    pickDirectory,
    rememberDir,
    currentDirName,
    loadDirHandle,
    queryPermission,
    requestPermission,
    listDashboards,
    cacheListing,
    loadCachedListing,
    readExportedData,
    buildPreviewUrl,
} from '@/utils/dirPicker'
import { saveExportedPreview } from '@/utils/dashboardStore'

export default {
    name: 'DashboardIndex',
    components: { PageHead },
    data() {
        return {
            supported: isSupported(),
            loading: false,
            // 正在打开的那张卡片,用来在卡片上转圈并挡住连点
            opening: '',
            list: [],
            dirName: currentDirName(),
            handle: null,
            // 'granted' | 'prompt' | 'denied'
            permission: 'denied',
            // 弹窗被拦时的页内预览
            fallback: { visible: false, url: '' },
        }
    },
    computed: {
        // 刷新页面后权限掉了 —— 有目录但没权限,提示用户再点一次授权按钮
        needAuth() {
            return !!this.handle && this.permission !== 'granted'
        },
    },
    async created() {
        if (!this.supported) {
            return
        }
        this.loading = true
        try {
            const handle = await loadDirHandle()
            if (!handle) {
                return
            }
            this.handle = handle
            this.dirName = this.dirName || handle.name
            this.permission = await queryPermission(handle)
            if (this.permission === 'granted') {
                await this.refresh()
            } else {
                // 权限被收回时先把上次扫到的清单画出来 —— 否则整页空白,
                // 用户会以为大屏丢了。点卡片时会就地申请权限。
                this.list = loadCachedListing()
            }
        } catch (e) {
            this.$message({ message: '读取已保存的目录失败:' + e.message, type: 'error' })
        } finally {
            this.loading = false
        }
    },
    beforeDestroy() {
        // blob URL 是这个页面创建的,离开时必须撤销,不然一直占着内存
        const cleanups = this._cleanups || []
        cleanups.forEach((fn) => {
            try {
                fn()
            } catch (e) {
                // 撤销失败不影响离开
            }
        })
        this._cleanups = []
    },
    methods: {
        async onPickDirectory() {
            this.loading = true
            try {
                // showDirectoryPicker 必须在用户手势里调用,这里就是点击
                const handle = await pickDirectory()
                this.handle = handle
                this.dirName = handle.name
                await rememberDir(handle)
                this.permission = 'granted'
                await this.refresh()
            } catch (e) {
                // 用户按 Esc 取消选择时浏览器会抛 AbortError,不算错误
                if (e.name !== 'AbortError') {
                    this.$message({ message: '选择目录失败:' + e.message, type: 'error' })
                }
            } finally {
                this.loading = false
            }
        },
        // 刷新页面后重新申请权限。requestPermission 必须由用户手势触发,所以做成按钮。
        async onReauthorize() {
            this.loading = true
            try {
                this.permission = await requestPermission(this.handle)
                if (this.permission === 'granted') {
                    await this.refresh()
                } else {
                    this.$message({ message: '未获得目录读取权限', type: 'warning' })
                }
            } catch (e) {
                this.$message({ message: '授权失败:' + e.message, type: 'error' })
            } finally {
                this.loading = false
            }
        },
        async refresh() {
            this.list = await listDashboards(this.handle)
            cacheListing(this.list)
        },
        /**
         * 没权限时就地申请一次。调用方必须处在用户手势里(卡片点击)。
         */
        async ensurePermission() {
            if (this.permission === 'granted') {
                return
            }
            if (!this.handle) {
                throw new Error('还没有选择大屏目录')
            }
            this.permission = await requestPermission(this.handle)
            if (this.permission !== 'granted') {
                throw new Error('浏览器没有给出目录读取权限,可以再点一次卡片,或点右上角「授权访问本次目录」')
            }
            // 重新授权后句柄是新的,清单也得重扫 —— 缓存里那些没有句柄,打不开
            await this.refresh()
        },
        async onOpen(item) {
            if (this.opening) {
                return
            }
            this.opening = item.key

            // 必须在点击的同一轮里同步把窗口开出来。等下面几个 await 走完再 window.open,
            // 浏览器会认为不是用户手势直接拦掉 —— 表现就是「点了卡片什么也没发生」。
            let win = null
            try {
                win = window.open('', '_blank')
            } catch (e) {
                win = null
            }
            if (win) {
                try {
                    win.document.title = '正在打开大屏…'
                } catch (e) {
                    // 拿不到新窗口的 document 也没关系,后面只用到 location
                }
            }

            try {
                await this.ensurePermission()
                // 刚 refresh 过,句柄在新的对象上,按 key 取最新的那条
                const fresh = this.list.find(row => row.key === item.key) || item
                const target = await this.buildTarget(fresh)
                this.keepCleanup(target.cleanup)
                if (win) {
                    win.location.href = target.href
                } else {
                    this.showFallback(target)
                }
            } catch (e) {
                if (win) {
                    win.close()
                }
                this.$message({
                    message: '打开大屏失败:' + (e && e.message ? e.message : e),
                    type: 'error',
                })
            } finally {
                this.opening = ''
            }
        },
        /**
         * 决定用哪种方式打开:
         *   1. 导出目录里带着 data/dashboard.js → 把画布数据搬进平台,用自己的预览页渲染;
         *   2. 没有数据文件(手写 html / 老版本导出)→ 退回原来的整份 blob 方式。
         */
        async buildTarget(item) {
            const exported = await readExportedData(item)
            if (exported) {
                const key = saveExportedPreview(exported)
                const { href } = this.$router.resolve({
                    name: 'dragHomePreview',
                    query: { exported: key },
                })
                return { href: this.absolute(href), cleanup: null }
            }
            const { url, cleanup } = await buildPreviewUrl(item)
            return { href: url, cleanup }
        },
        /** 路由 resolve 出来的是 '#/xxx',新标签页里得拼成绝对地址 */
        absolute(href) {
            try {
                return new URL(href, window.location.href).href
            } catch (e) {
                return href
            }
        },
        keepCleanup(fn) {
            if (typeof fn !== 'function') {
                return
            }
            this._cleanups = this._cleanups || []
            this._cleanups.push(fn)
        },
        showFallback(target) {
            this.fallback = { visible: true, url: target.href }
        },
        reopenInTab() {
            window.open(this.fallback.url, '_blank')
        },
        formatDate(ts) {
            if (!ts) {
                return ''
            }
            const d = new Date(ts)
            const p = n => String(n).padStart(2, '0')
            return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
        },
        formatSize(bytes) {
            if (!bytes) {
                return '0 B'
            }
            const units = ['B', 'KB', 'MB', 'GB']
            let i = 0
            let v = bytes
            while (v >= 1024 && i < units.length - 1) {
                v /= 1024
                i++
            }
            return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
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

.dir-name {
    max-width: 260px;
    overflow: hidden;
    font-size: 12px;
    color: var(--dv-ink-2);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.dir-count {
    margin-right: 4px;
    font-size: 12px;
    color: var(--dv-muted);
}

.auth-tip {
    margin-bottom: 16px;
}

.empty {
    padding: 80px 0;
    color: var(--dv-muted);
    text-align: center;

    &-icon {
        font-size: 56px;
        color: var(--dv-line);
    }

    p {
        margin: 14px 0 0;
        font-size: 15px;
    }

    &-tip {
        font-size: 13px;
        color: var(--dv-muted);
    }
}

.grid {
    display: flex;
    flex-wrap: wrap;
}

.card {
    display: flex;
    align-items: center;
    width: 320px;
    margin: 0 16px 16px 0;
    padding: 16px;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius);
    background: var(--dv-card);
    cursor: pointer;
    transition: all .2s;

    &:hover {
        border-color: var(--dv-green-2);
        box-shadow: var(--dv-shadow-lg);
        transform: translateY(-2px);
    }

    &.is-busy {
        opacity: .65;
        cursor: progress;
    }

    &-icon {
        margin-right: 14px;
        font-size: 34px;
        color: var(--dv-green-2);
    }

    &-body {
        flex: 1;
        min-width: 0;
    }

    &-title {
        margin-bottom: 8px;
        overflow: hidden;
        font-size: 15px;
        font-weight: 500;
        color: var(--dv-ink);
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    &-meta {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 12px;
        color: var(--dv-muted);
    }

    &-kind {
        padding: 0 6px;
        border-radius: 3px;
        background: var(--dv-line-soft);
        color: var(--dv-ink-2);
    }

    &-spin {
        flex: none;
        margin-left: 10px;
        color: var(--dv-green-2);
    }
}

.preview-frame {
    display: block;
    width: 100%;
    height: 68vh;
    border: 0;
    background: #000;
}

.preview-tip {
    margin-top: 10px;
    font-size: 12px;
    color: var(--dv-muted);
}
</style>
