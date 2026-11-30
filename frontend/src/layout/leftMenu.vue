<template>
    <aside
        class="side"
        :class="{ 'is-collapsed': !sidebar.opened }"
        :style="{ width: sidebar.width + 'px' }"
    >
        <div class="brand">
            <img class="brand-logo" :src="logo" alt="DATA-VIZ" />
            <div v-show="sidebar.opened" class="brand-text">
                <strong>DATA-VIZ</strong>
                <small>大屏工坊</small>
            </div>
        </div>

        <nav class="nav">
            <template v-for="group in menu">
                <p v-if="sidebar.opened" :key="'g-' + group.title" class="nav-group">
                    {{ group.title }}
                </p>
                <div v-for="item in group.items" :key="item.path" class="nav-block">
                    <!-- 有子项的（目前只有「数据存储」）：点一下展开，箭头贴右边 -->
                    <button
                        v-if="item.children"
                        type="button"
                        class="nav-item nav-toggle"
                        :class="{ active: isActive(item.path), open: isOpen(item.path) }"
                        :title="item.name"
                        @click="toggle(item)"
                    >
                        <i :class="item.icon" />
                        <span v-show="sidebar.opened" class="nav-name">{{ item.name }}</span>
                        <i v-show="sidebar.opened" class="el-icon-arrow-down caret" />
                    </button>
                    <router-link
                        v-else
                        class="nav-item"
                        :class="{ active: isActive(item.path) }"
                        :to="item.path"
                        :title="item.name"
                    >
                        <i :class="item.icon" />
                        <span v-show="sidebar.opened" class="nav-name">{{ item.name }}</span>
                        <em
                            v-if="sidebar.opened && item.badge && badge"
                            class="nav-badge"
                        >{{ badge }}</em>
                    </router-link>

                    <div
                        v-if="item.children"
                        v-show="sidebar.opened && isOpen(item.path)"
                        class="nav-sub"
                    >
                        <router-link
                            v-for="child in item.children"
                            :key="child.path"
                            class="nav-sub-item"
                            :class="{ active: isSubActive(child) }"
                            :to="child.path"
                            :title="child.name"
                        >
                            {{ child.name }}
                        </router-link>
                    </div>
                </div>
            </template>
        </nav>

        <div class="side-foot">
            <span class="avatar">{{ initial }}</span>
            <div v-show="sidebar.opened" class="who">
                <strong :title="userName">{{ userName }}</strong>
                <small>本地工作区</small>
            </div>
            <i
                v-show="sidebar.opened"
                class="el-icon-switch-button out"
                title="退出登录"
                @click="logout"
            />
        </div>
    </aside>
</template>

<script>
import { mapGetters } from 'vuex'
import logoImg from '@/assets/img/logo.png'
import { listDashboards } from '@/utils/dashboardStore'
import { dataGroups } from '@/api/resource'

/**
 * 侧栏菜单。分组只在这里维护一份，模板按组渲染。
 * 单页直接写完整 path，省掉一层空的 submenu（旧版 el-menu 那套已经拆掉）。
 * 需要二级的项写 children：目前只有「数据存储」按大屏分组列数据集。
 */
const MENU_TREE = [
    {
        title: '工作台',
        items: [
            { name: '概览', path: '/index/index', icon: 'el-icon-s-home' },
            { name: '我的大屏', path: '/dashboards/index', icon: 'el-icon-data-board', badge: true },
        ],
    },
    {
        title: '资源',
        items: [
            { name: '背景素材', path: '/resource/assets', icon: 'el-icon-picture-outline' },
            {
                name: '数据存储',
                path: '/resource/datasets',
                icon: 'el-icon-coin',
                submenu: true, // 子项在运行时按后端分组生成
            },
            { name: 'AI 分析', path: '/resource/ai', icon: 'el-icon-magic-stick' },
            { name: '爬虫库', path: '/resource/crawler', icon: 'el-icon-download' },
        ],
    },
    {
        title: '系统',
        items: [
            { name: '操作日志', path: '/system/log', icon: 'el-icon-tickets' },
            { name: 'AI 管理', path: '/system/ai', icon: 'el-icon-cpu' },
            { name: '概览配置', path: '/system/overview', icon: 'el-icon-edit-outline' },
        ],
    },
]

export default {
    name: 'LeftMenu',
    data() {
        return {
            logo: logoImg,
            menuList: MENU_TREE,
            badge: 0,
            groups: [], // 后端返回的数据分组名（= 大屏名）
            openKeys: [], // 展开着的二级菜单 path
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
        // 把后端分组拼成「数据存储」的二级项；分组还没回来时至少留一个「全部数据」
        menu() {
            const datasetChildren = [
                { name: '全部数据', path: '/resource/datasets', group: '' },
                ...this.groups.map((name) => ({
                    name,
                    path: `/resource/datasets?group=${encodeURIComponent(name)}`,
                    group: name,
                })),
            ]
            return this.menuList.map((group) => ({
                ...group,
                items: group.items.map((item) => (
                    item.submenu ? { ...item, children: datasetChildren } : item
                )),
            }))
        },
    },
    watch: {
        $route() {
            this.refreshBadge()
            this.syncOpen()
        },
    },
    created() {
        this.refreshBadge()
        this.loadGroups()
        this.syncOpen()
    },
    methods: {
        isActive(path) {
            const current = this.$route.path
            return current === path || current.indexOf(`${path}/`) === 0
        },
        isOpen(path) {
            return this.openKeys.indexOf(path) !== -1
        },
        // 进到某个页面就把它的二级菜单自动展开，省得用户再点一次
        syncOpen() {
            this.menuList.forEach((group) => {
                group.items.forEach((item) => {
                    if (item.submenu && this.isActive(item.path) && !this.isOpen(item.path)) {
                        this.openKeys.push(item.path)
                    }
                })
            })
        },
        toggle(item) {
            // 折叠态没有空间放二级项，直接跳页面（已经在页面上就别重复 push）
            if (!this.sidebar.opened) {
                if (this.$route.fullPath !== item.path) {
                    this.$router.push(item.path)
                }
                return
            }
            const idx = this.openKeys.indexOf(item.path)
            if (idx === -1) {
                this.openKeys.push(item.path)
            } else {
                this.openKeys.splice(idx, 1)
            }
        },
        // 子项高亮：路径对上，并且 group 查询参数也一致（空串 = 全部数据）
        isSubActive(child) {
            const route = this.$route
            if (route.path !== '/resource/datasets') return false
            return (route.query.group || '') === (child.group || '')
        },
        loadGroups() {
            dataGroups()
                .then((res) => {
                    this.groups = res.data || []
                })
                .catch(() => {
                    this.groups = []
                })
        },
        refreshBadge() {
            this.badge = listDashboards().length
        },
        logout() {
            this.$store.dispatch('LogOut').then(() => {
                const redirect = this.$route.query.redirect
                this.$router.push({ path: '/login', query: redirect ? { redirect } : {} })
            })
        },
    },
}
</script>

<style lang="scss" scoped>
.side {
    position: absolute;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: 40;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: linear-gradient(180deg, #0b1a13 0%, #0e1f18 55%, #0b1a13 100%);
    transition: width .18s ease;

    /* 侧栏整体是深绿，内部文字统一在这里定，折叠后也不会串色 */
    color: var(--dv-side-text);
}

.brand {
    display: flex;
    flex: none;
    align-items: center;
    height: 64px;
    padding: 0 18px;
    border-bottom: 1px solid rgba(255, 255, 255, .06);

    &-logo {
        flex: none;
        width: 32px;
        height: 32px;
        border-radius: 9px;
        object-fit: contain;
    }

    &-text {
        min-width: 0;
        margin-left: 10px;

        strong {
            display: block;
            font-size: 15px;
            font-weight: 700;
            letter-spacing: .06em;
            color: #fff;
        }

        small {
            display: block;
            margin-top: 2px;
            font-size: 11px;
            letter-spacing: .16em;
            color: rgba(255, 255, 255, .38);
        }
    }
}

.nav {
    flex: 1;
    padding: 14px 12px 8px;
    overflow-x: hidden;
    overflow-y: auto;
}

.nav-group {
    margin: 14px 8px 8px;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: .18em;
    color: rgba(255, 255, 255, .3);

    &:first-child {
        margin-top: 0;
    }
}

.nav-item {
    position: relative;
    display: flex;
    align-items: center;
    height: 38px;
    margin-bottom: 2px;
    padding: 0 10px;
    border-radius: 10px;
    font-size: 13px;
    color: var(--dv-side-text);
    text-decoration: none;
    transition: background .16s, color .16s;

    i {
        flex: none;
        width: 18px;
        font-size: 15px;
        text-align: center;
    }

    &:hover {
        background: rgba(255, 255, 255, .05);
        color: #e6efe9;
    }

    &.active {
        background: rgba(255, 255, 255, .09);
        color: #fff;
        font-weight: 500;

        /* 参考稿里当前项左侧有一道金色竖条 */
        &::before {
            content: "";
            position: absolute;
            top: 9px;
            left: -12px;
            width: 3px;
            height: 20px;
            border-radius: 0 3px 3px 0;
            background: var(--dv-gold);
        }
    }
}

.nav-name {
    margin-left: 10px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.nav-badge {
    margin-left: auto;
    padding: 0 6px;
    border-radius: 20px;
    background: rgba(201, 160, 61, .18);
    color: var(--dv-gold);
    font-size: 11px;
    font-style: normal;
    line-height: 18px;
}

/* 「数据存储」这种带二级项的按钮：长得和普通菜单项一样，只是多了个贴右的箭头 */
.nav-toggle {
    width: 100%;
    border: 0;
    background: transparent;
    font-family: inherit;
    text-align: left;
    cursor: pointer;
}

.caret {
    flex: none;
    margin-left: auto;
    font-size: 12px;
    color: rgba(255, 255, 255, .34);
    transition: transform .16s ease, color .16s;
}

.nav-toggle.open .caret {
    color: rgba(255, 255, 255, .62);
    transform: rotate(180deg);
}

/* 展开后的数据名：整体左对齐，缩进对齐到父项文字（12 + 10 + 18 = 40） */
.nav-sub {
    padding: 2px 0 6px;
}

.nav-sub-item {
    display: block;
    padding: 6px 10px 6px 40px;
    overflow: hidden;
    border-radius: 8px;
    font-size: 12px;
    color: rgba(255, 255, 255, .58);
    text-align: left;
    text-decoration: none;
    text-overflow: ellipsis;
    white-space: nowrap;
    transition: background .16s, color .16s;

    &:hover {
        background: rgba(255, 255, 255, .04);
        color: #e6efe9;
    }

    &.active {
        background: rgba(201, 160, 61, .12);
        color: var(--dv-gold);
    }
}

.side-foot {
    display: flex;
    flex: none;
    align-items: center;
    height: 64px;
    padding: 0 18px;
    border-top: 1px solid rgba(255, 255, 255, .06);

    .avatar {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        border-radius: 50%;
        background: rgba(201, 160, 61, .16);
        color: var(--dv-gold);
        font-size: 13px;
        font-weight: 600;
    }

    .who {
        min-width: 0;
        margin-left: 10px;

        strong {
            display: block;
            overflow: hidden;
            font-size: 12px;
            font-weight: 600;
            color: #e9efe9;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        small {
            display: block;
            margin-top: 2px;
            font-size: 10px;
            letter-spacing: .1em;
            color: rgba(255, 255, 255, .32);
        }
    }

    .out {
        margin-left: auto;
        font-size: 15px;
        color: rgba(255, 255, 255, .35);
        cursor: pointer;
        transition: color .16s;

        &:hover {
            color: var(--dv-gold);
        }
    }
}

/* 折叠：只留图标，菜单项居中 */
.side.is-collapsed {
    .brand {
        justify-content: center;
        padding: 0;
    }

    .nav {
        padding: 14px 10px;
    }

    .nav-item {
        justify-content: center;
        padding: 0;

        &.active::before {
            left: -10px;
        }
    }

    .side-foot {
        justify-content: center;
        padding: 0;
    }
}
</style>
