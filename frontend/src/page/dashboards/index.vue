<template>
    <div class="fillcontain">
        <page-head title="我的大屏">
            <template #desc>
                <span>共 <b>{{ list.length }}</b> 个大屏</span><template v-if="lastUpdated">，最近编辑于 {{ lastUpdated }}</template>
            </template>
            <el-input
                v-model="keyword"
                class="search"
                size="small"
                placeholder="搜索大屏名称"
                prefix-icon="el-icon-search"
                clearable
            />
            <el-select v-model="sort" class="sort" size="small">
                <el-option label="最近编辑" value="updated" />
                <el-option label="创建时间" value="created" />
                <el-option label="名称" value="name" />
            </el-select>
            <el-button
                size="small"
                icon="el-icon-folder-opened"
                @click="$router.push({ name: 'dashboardLocal' })"
            >
                本地目录
            </el-button>
            <el-button type="primary" size="small" icon="el-icon-plus" @click="create">
                新建大屏
            </el-button>
        </page-head>

        <div v-if="!filtered.length" class="empty">
            <i class="el-icon-data-board empty-icon" />
            <p>{{ keyword ? '没有匹配的大屏' : '还没有大屏' }}</p>
            <p class="empty-tip">
                {{ keyword ? '换个关键词试试' : '从一块空白画布开始，拖几个组件进来就是一块大屏' }}
            </p>
            <el-button v-if="!keyword" type="primary" icon="el-icon-plus" @click="create">
                新建第一个大屏
            </el-button>
        </div>

        <div v-else class="grid">
            <article
                v-for="item in filtered"
                :key="item.id"
                class="card"
                @click="edit(item)"
            >
                <div class="thumb">
                    <img v-if="item.thumb" :src="item.thumb" :alt="item.name" />
                    <div v-else class="thumb-blank">
                        <i class="el-icon-data-board" />
                    </div>
                    <div class="mask">
                        <el-button
                            circle
                            size="mini"
                            icon="el-icon-edit-outline"
                            title="编辑"
                            @click.stop="edit(item)"
                        />
                        <el-button
                            circle
                            size="mini"
                            icon="el-icon-view"
                            title="预览"
                            @click.stop="preview(item)"
                        />
                    </div>
                </div>
                <div class="body">
                    <div class="info">
                        <div class="name" :title="item.name">{{ item.name }}</div>
                        <div class="meta">
                            <span>{{ formatTime(item.updatedAt) }}</span>
                            <span class="dot">·</span>
                            <span>{{ item.width }}×{{ item.height }}</span>
                            <span class="dot">·</span>
                            <span>{{ item.count || 0 }} 个组件</span>
                        </div>
                    </div>
                    <el-dropdown
                        class="more"
                        trigger="click"
                        placement="bottom-end"
                        @click.native.stop
                        @command="onCommand($event, item)"
                    >
                        <i class="el-icon-more" />
                        <el-dropdown-menu slot="dropdown">
                            <el-dropdown-item command="rename" icon="el-icon-edit">
                                重命名
                            </el-dropdown-item>
                            <el-dropdown-item command="duplicate" icon="el-icon-document-copy">
                                创建副本
                            </el-dropdown-item>
                            <el-dropdown-item command="remove" icon="el-icon-delete" divided>
                                删除
                            </el-dropdown-item>
                        </el-dropdown-menu>
                    </el-dropdown>
                </div>
            </article>

            <article class="card create-card" @click="create">
                <i class="el-icon-plus" />
                <span>新建大屏</span>
            </article>
        </div>
    </div>
</template>

<script>
import PageHead from '@/components/PageHead'
import {
    listDashboards,
    createDashboard,
    renameDashboard,
    duplicateDashboard,
    removeDashboard,
    suggestName,
} from '@/utils/dashboardStore'

export default {
    name: 'DashboardList',
    components: { PageHead },
    data() {
        return {
            list: [],
            keyword: '',
            sort: 'updated',
        }
    },
    computed: {
        filtered() {
            const kw = this.keyword.trim().toLowerCase()
            const rows = kw
                ? this.list.filter(item => String(item.name).toLowerCase().includes(kw))
                : this.list.slice()

            if (this.sort === 'created') {
                return rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            }
            if (this.sort === 'name') {
                return rows.sort((a, b) => String(a.name).localeCompare(String(b.name), 'zh-Hans-CN'))
            }
            return rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        },
        lastUpdated() {
            return this.list.length ? this.formatTime(this.list[0].updatedAt) : ''
        },
    },
    created() {
        this.refresh()
    },
    methods: {
        refresh() {
            this.list = listDashboards()
        },

        create() {
            this.$prompt('给这块大屏起个名字，之后随时可以改。', '新建大屏', {
                inputValue: suggestName(),
                inputPattern: /\S/,
                inputErrorMessage: '名字不能为空',
                confirmButtonText: '创建并打开',
                cancelButtonText: '取消',
            })
                .then(({ value }) => {
                    const meta = createDashboard({ name: value })
                    this.refresh()
                    this.edit(meta)
                })
                .catch(() => {})
        },

        edit(item) {
            this.$router.push({ name: 'dragHomeIndex', query: { id: item.id } })
        },

        preview(item) {
            const { href } = this.$router.resolve({
                name: 'dragHomePreview',
                query: { id: item.id },
            })
            window.open(href, '_blank')
        },

        rename(item) {
            this.$prompt('大屏名称', '重命名', {
                inputValue: item.name,
                inputPattern: /\S/,
                inputErrorMessage: '名字不能为空',
            })
                .then(({ value }) => {
                    renameDashboard(item.id, value)
                    this.refresh()
                })
                .catch(() => {})
        },

        duplicate(item) {
            const copy = duplicateDashboard(item.id)
            if (copy) {
                this.refresh()
                this.$message.success(`已创建「${copy.name}」`)
            }
        },

        remove(item) {
            this.$confirm(`删除大屏「${item.name}」？删除后无法恢复。`, '删除确认', {
                type: 'warning',
                confirmButtonText: '删除',
                cancelButtonText: '取消',
            })
                .then(() => {
                    removeDashboard(item.id)
                    this.refresh()
                    this.$message.success('已删除')
                })
                .catch(() => {})
        },

        onCommand(command, item) {
            if (command === 'rename') {
                this.rename(item)
            } else if (command === 'duplicate') {
                this.duplicate(item)
            } else if (command === 'remove') {
                this.remove(item)
            }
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
            const d = new Date(ts)
            const pad = n => String(n).padStart(2, '0')
            const now = new Date()
            if (d.toDateString() === now.toDateString()) {
                return `今天 ${pad(d.getHours())}:${pad(d.getMinutes())}`
            }
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
        },
    },
}
</script>

<style lang="scss" scoped>
.fillcontain {
    padding-bottom: 24px;
}

.search {
    width: 200px;
}

.sort {
    width: 110px;
}

.grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 16px;
}

.card {
    position: relative;
    overflow: hidden;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius-lg);
    background: var(--dv-card);
    box-shadow: var(--dv-shadow);
    cursor: pointer;
    transition: transform .2s, box-shadow .2s, border-color .2s;

    &:hover {
        border-color: var(--dv-green-2);
        box-shadow: var(--dv-shadow-lg);
        transform: translateY(-2px);

        .mask {
            opacity: 1;
        }
    }
}

.thumb {
    position: relative;
    padding-top: 56.25%;
    background: #1b1f2a;
    overflow: hidden;

    img {
        position: absolute;
        top: 0;
        left: 0;
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
}

.thumb-blank {
    position: absolute;
    top: 0;
    left: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    color: #4a5163;

    i {
        font-size: 34px;
    }
}

.mask {
    position: absolute;
    top: 0;
    left: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, .45);
    opacity: 0;
    transition: opacity .2s;

    .el-button {
        margin: 0 4px;
    }
}

.body {
    display: flex;
    align-items: flex-start;
    padding: 12px 14px;
}

.info {
    flex: 1;
    min-width: 0;
}

.name {
    overflow: hidden;
    font-size: 14px;
    font-weight: 500;
    color: var(--dv-ink);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.meta {
    margin-top: 6px;
    overflow: hidden;
    font-size: 12px;
    color: var(--dv-muted);
    text-overflow: ellipsis;
    white-space: nowrap;

    .dot {
        margin: 0 5px;
        color: var(--dv-line);
    }
}

.more {
    flex: none;
    margin-left: 8px;
    padding: 2px 4px;
    color: var(--dv-muted);
    cursor: pointer;

    &:hover {
        color: var(--dv-green-2);
    }
}

.create-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 190px;
    border-style: dashed;
    background: transparent;
    color: var(--dv-muted);
    transition: color .2s, border-color .2s, background .2s;

    i {
        margin-bottom: 8px;
        font-size: 26px;
    }

    span {
        font-size: 13px;
    }

    &:hover {
        color: var(--dv-green-2);
        border-color: var(--dv-green-2);
        background: var(--dv-green-soft);
    }
}

.empty {
    padding: 80px 0;
    border: 1px solid var(--dv-line);
    border-radius: var(--dv-radius-lg);
    background: var(--dv-card);
    box-shadow: var(--dv-shadow);
    color: var(--dv-muted);
    text-align: center;

    &-icon {
        font-size: 56px;
        color: var(--dv-line);
    }

    p {
        margin-top: 14px;
        font-size: 15px;
    }

    &-tip {
        margin-top: 6px;
        font-size: 13px;
        color: var(--dv-muted);
    }

    .el-button {
        margin-top: 20px;
    }
}
</style>
