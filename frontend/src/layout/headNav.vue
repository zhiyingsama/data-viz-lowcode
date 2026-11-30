<template>
    <header class="top" :style="{ left: sidebar.width + 'px' }">
        <div class="top-left">
            <button
                class="collapse"
                type="button"
                :title="sidebar.opened ? '收起侧栏' : '展开侧栏'"
                @click="toggleSide"
            >
                <i :class="sidebar.opened ? 'el-icon-s-fold' : 'el-icon-s-unfold'" />
            </button>

            <div class="search" :class="{ 'is-open': open }">
                <i class="el-icon-search" />
                <input
                    v-model="keyword"
                    type="text"
                    aria-label="搜索大屏"
                    placeholder="搜索大屏…"
                    @focus="onFocus"
                    @blur="onBlur"
                    @keydown.enter.prevent="openFirst"
                    @keydown.esc="close"
                />
                <kbd v-if="!keyword">↵</kbd>

                <div v-if="open" class="result">
                    <p v-if="!matches.length" class="result-empty">
                        {{ keyword.trim() ? '没有匹配的大屏' : '还没有大屏' }}
                    </p>
                    <button
                        v-for="item in matches"
                        :key="item.id"
                        type="button"
                        class="result-item"
                        @mousedown.prevent="openItem(item)"
                    >
                        <span class="rname">{{ item.name }}</span>
                        <span class="rmeta">{{ item.count || 0 }} 个组件 · {{ item.width }}×{{ item.height }}</span>
                    </button>
                    <button
                        v-if="keyword.trim() && !matches.length"
                        type="button"
                        class="result-item is-create"
                        @mousedown.prevent="createDashboard"
                    >
                        <i class="el-icon-plus" />
                        <span class="rname">新建「{{ keyword.trim() }}」</span>
                    </button>
                </div>
            </div>
        </div>

        <div class="top-right">
            <span class="today">{{ today }}</span>

            <el-dropdown trigger="click" placement="bottom-end" @command="onCommand">
                <span class="user" :title="userName">
                    <span class="avatar">{{ initial }}</span>
                    <i class="el-icon-arrow-down" />
                </span>
                <el-dropdown-menu slot="dropdown">
                    <el-dropdown-item command="overview" icon="el-icon-s-home">回到概览</el-dropdown-item>
                    <el-dropdown-item command="logout" icon="el-icon-switch-button" divided>退出登录</el-dropdown-item>
                </el-dropdown-menu>
            </el-dropdown>

            <!-- 日夜切换：日间显示月亮（点了进夜间），夜间显示太阳 -->
            <button
                type="button"
                class="theme-toggle"
                :class="{ 'is-night': night }"
                :title="night ? '切换到日间模式' : '切换到夜间模式'"
                :aria-label="night ? '切换到日间模式' : '切换到夜间模式'"
                @click="$emit('toggle-night')"
            >
                <i :key="night" :class="night ? 'el-icon-sunny' : 'el-icon-moon'" />
            </button>
        </div>
    </header>
</template>

<script>
import { mapGetters } from 'vuex'
import { listDashboards, createDashboard, suggestName } from '@/utils/dashboardStore'

const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

export default {
    name: 'HeadNav',
    props: {
        // 由 layout/home.vue 持有，这里只负责显示图标并向上抛切换事件
        night: {
            type: Boolean,
            default: false,
        },
    },
    data() {
        return {
            keyword: '',
            open: false,
            dashboards: [],
        }
    },
    computed: {
        ...mapGetters(['sidebar']),
        userName() {
            return this.$store.state.user.name || window.sessionStorage.getItem('userName') || '访客'
        },
        initial() {
            return String(this.userName).slice(0, 1).toUpperCase()
        },
        today() {
            const d = new Date()
            return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${WEEK[d.getDay()]}`
        },
        matches() {
            const kw = this.keyword.trim().toLowerCase()
            const rows = kw
                ? this.dashboards.filter(item => String(item.name).toLowerCase().includes(kw))
                : this.dashboards
            return rows.slice(0, 6)
        },
    },
    created() {
        this.refresh()
    },
    methods: {
        refresh() {
            this.dashboards = listDashboards()
        },
        toggleSide() {
            this.$store.dispatch('handleLeftMenu')
            this.$store.dispatch('setLeftCollapse')
        },
        onFocus() {
            this.refresh()
            this.open = true
        },
        onBlur() {
            // 直接关会抢在 click 之前，留一拍让 mousedown 先跑
            window.setTimeout(() => {
                this.open = false
            }, 120)
        },
        close() {
            this.open = false
            this.keyword = ''
        },
        openItem(item) {
            this.close()
            this.$router.push({ name: 'dragHomeIndex', query: { id: item.id } })
        },
        openFirst() {
            const first = this.matches[0]
            if (first) {
                this.openItem(first)
                return
            }
            if (this.keyword.trim()) {
                this.createDashboard()
            }
        },
        createDashboard() {
            const preset = this.keyword.trim()
            this.close()
            this.$prompt('给这块大屏起个名字，之后随时可以改。', '新建大屏', {
                inputValue: preset || suggestName(),
                inputPattern: /\S/,
                inputErrorMessage: '名字不能为空',
                confirmButtonText: '创建并打开',
                cancelButtonText: '取消',
            })
                .then(({ value }) => {
                    const meta = createDashboard({ name: value })
                    this.refresh()
                    this.$router.push({ name: 'dragHomeIndex', query: { id: meta.id } })
                })
                .catch(() => {})
        },
        onCommand(command) {
            if (command === 'overview') {
                this.$router.push({ name: 'overview' })
            } else if (command === 'logout') {
                this.$store.dispatch('LogOut').then(() => {
                    const redirect = this.$route.query.redirect
                    this.$router.push({ path: '/login', query: redirect ? { redirect } : {} })
                })
            }
        },
    },
}
</script>

<style lang="scss" scoped>
.top {
    position: fixed;
    top: 0;
    right: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 64px;
    padding: 0 24px 0 18px;
    box-sizing: border-box;
    background: var(--dv-top);
    border-bottom: 1px solid var(--dv-line);
    backdrop-filter: blur(8px);
    transition: left .18s ease, background .24s ease, border-color .24s ease;
}

.top-left {
    display: flex;
    flex: 1;
    align-items: center;
    min-width: 0;
}

.collapse {
    flex: none;
    width: 30px;
    height: 30px;
    margin-right: 14px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--dv-muted);
    font-size: 16px;
    cursor: pointer;
    transition: background .16s, color .16s;

    &:hover {
        background: var(--dv-hover);
        color: var(--dv-ink);
    }
}

.search {
    position: relative;
    display: flex;
    align-items: center;
    width: 100%;
    max-width: 420px;
    height: 34px;
    padding: 0 10px;
    border: 1px solid var(--dv-line);
    border-radius: 10px;
    background: var(--dv-field);
    transition: border-color .16s, box-shadow .16s, background .24s ease;

    &.is-open {
        border-color: var(--dv-green-2);
        box-shadow: 0 0 0 3px rgba(31, 138, 99, .1);
    }

    > i {
        flex: none;
        margin-right: 8px;
        font-size: 14px;
        color: var(--dv-muted);
    }

    input {
        flex: 1;
        min-width: 0;
        height: 100%;
        border: none;
        outline: none;
        background: transparent;
        color: var(--dv-ink);
        font-size: 13px;

        &::placeholder {
            color: var(--dv-muted);
        }
    }

    kbd {
        flex: none;
        padding: 1px 5px;
        border: 1px solid var(--dv-line);
        border-radius: 5px;
        color: var(--dv-muted);
        font-size: 10px;
        line-height: 16px;
    }
}

.result {
    position: absolute;
    top: 42px;
    left: 0;
    right: 0;
    overflow: hidden;
    padding: 6px;
    border: 1px solid var(--dv-line);
    border-radius: 12px;
    background: var(--dv-card);
    box-shadow: var(--dv-shadow-lg);
}

.result-empty {
    padding: 14px 10px;
    font-size: 12px;
    color: var(--dv-muted);
    text-align: center;
}

.result-item {
    display: block;
    width: 100%;
    padding: 8px 10px;
    border: none;
    border-radius: 8px;
    background: transparent;
    text-align: left;
    cursor: pointer;

    &:hover {
        background: var(--dv-fill);
    }

    .rname {
        display: block;
        overflow: hidden;
        font-size: 13px;
        color: var(--dv-ink);
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .rmeta {
        display: block;
        margin-top: 3px;
        font-size: 11px;
        color: var(--dv-muted);
    }

    &.is-create {
        display: flex;
        align-items: center;

        i {
            margin-right: 8px;
            color: var(--dv-green);
        }

        .rname {
            color: var(--dv-green);
        }
    }
}

.top-right {
    display: flex;
    flex: none;
    align-items: center;

    .today {
        margin-right: 18px;
        font-size: 12px;
        color: var(--dv-muted);
        letter-spacing: .02em;
    }

    .user {
        display: flex;
        align-items: center;
        margin-right: 10px;
        padding: 4px 8px;
        border-radius: 20px;
        cursor: pointer;
        transition: background .16s;

        &:hover {
            background: var(--dv-hover);
        }

        .avatar {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 26px;
            height: 26px;
            border-radius: 50%;
            background: var(--dv-side);
            color: var(--dv-gold);
            font-size: 12px;
            font-weight: 600;
        }

        i {
            font-size: 11px;
            color: var(--dv-muted);
        }
    }
}

/* 日夜切换按钮：日间是月亮，夜间是太阳，点一下图标转进来 */
.theme-toggle {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    margin-left: 2px;
    padding: 0;
    border: 1px solid var(--dv-line);
    border-radius: 50%;
    background: var(--dv-card);
    color: var(--dv-ink-2);
    font-size: 16px;
    cursor: pointer;
    transition: background .18s, border-color .18s, color .18s, transform .18s;

    &:hover {
        border-color: var(--dv-gold);
        background: var(--dv-gold-soft);
        color: var(--dv-gold);
        transform: rotate(-14deg);
    }

    &.is-night {
        border-color: rgba(216, 178, 92, .4);
        color: var(--dv-gold);
    }

    i {
        animation: dv-theme-in .34s ease;
    }
}

@keyframes dv-theme-in {
    from {
        opacity: 0;
        transform: rotate(-90deg) scale(.55);
    }

    to {
        opacity: 1;
        transform: rotate(0) scale(1);
    }
}
</style>
