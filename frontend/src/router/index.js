import Vue from 'vue'
import Router from 'vue-router'
import { Layout } from '@/layout' // 页面整体布局
import { fullLayout } from '@/layout/fullLayout' // 页面整体布局
// 自用版:角色权限层已整体移除(菜单对登录用户全开),这里只保留「有没有登录」这一道闸。
// 登录态存 sessionStorage,和 login.vue / axios.js 读写的位置保持一致。
const WHITE_LIST = ['/login', '/401', '/404']
function isLoggedIn() {
    const token = window.sessionStorage.getItem('Token')
    return !!token && token !== 'undefined'
}

// vue-router 的插件必须无条件安装。原来写成
//   process.env.NODE_ENV === 'development' ? Vue.use(Router) : null
// 导致只有开发模式才装插件 —— 生产构建里 <router-view> / $route 从未被注册,
// 渲染出来是一个未解析的自定义元素,整站路由等于完全不工作。
// 也就是说 npm run build 出来的站点,从仓库初始版本起就一直是这个状态。
Vue.use(Router)

const router = new Router({
    mode: 'hash', // 默认为'hash'模式
    routes: [
        {
            path: '',
            component: Layout,
            redirect: '/index/index',
            hidden: true,
        },
        { path: '/login', name: 'login', component: () => import('@/page/login'), hidden: true },
        { path: '/404', component: () => import('@/page/errorPage/404'), hidden: true },
        { path: '/401', component: () => import('@/page/errorPage/401'), hidden: true },
        {
            path: '/index',
            name: 'index',
            component: Layout,
            meta: {
                title: '概览',
                icon: 'icondashboard',
            },
            noDropdown: true,
            children: [
                {
                    path: 'index',
                    name: 'overview',
                    meta: {
                        title: '概览',
                        icon: 'icondashboard',
                        routerType: 'leftmenu',
                    },
                    component: () => import('@/page/index/index'),
                },
            ],
        },
        {
            // 资源：素材库（背景图等）+ 数据集浏览。
            // 原「用户与权限管理」（用户/角色/权限栏目三页）已整体移除 —— 自用版不做账号体系。
            path: '/resource',
            name: 'resource',
            component: Layout,
            meta: {
                title: '资源',
                icon: 'iconSet',
            },
            noDropdown: true,
            children: [
                {
                    path: 'assets',
                    name: 'resourceAssets',
                    meta: {
                        title: '背景素材',
                        icon: 'iconSet',
                        routerType: 'leftmenu',
                    },
                    component: () => import('@/page/resource/assets'),
                },
                {
                    path: 'datasets',
                    name: 'resourceDatasets',
                    meta: {
                        title: '数据存储',
                        icon: 'iconSet',
                        routerType: 'leftmenu',
                    },
                    component: () => import('@/page/resource/datasets'),
                },
                {
                    path: 'ai',
                    name: 'resourceAi',
                    meta: {
                        title: 'AI 分析',
                        icon: 'iconSet',
                        routerType: 'leftmenu',
                    },
                    component: () => import('@/page/resource/ai'),
                },
                {
                    // 爬虫库：真抓 xl.16888.com 的 5 个销量榜（后端 lib/spider.js）
                    path: 'crawler',
                    name: 'resourceCrawler',
                    meta: {
                        title: '爬虫库',
                        icon: 'iconSet',
                        routerType: 'leftmenu',
                    },
                    component: () => import('@/page/resource/crawler'),
                },
            ],
        },

        {
            path: '/error',
            component: Layout,
            name: 'errorPage',
            meta: {
                title: '错误页面',
                icon: 'iconError',
            },
            children: [
                {
                    path: '401',
                    name: 'page401',
                    component: () => import('@/page/errorPage/401'),
                    meta: {
                        title: '401',
                        noCache: true,
                    },
                },
                {
                    path: '404',
                    name: 'page404',
                    component: () => import('@/page/errorPage/404'),
                    meta: {
                        title: '404',
                        noCache: true,
                    },
                },
            ],
        },
        {
            // 日志降到「系统」下面。自用场景里它不是高频入口，
            // 占着一级菜单位置不划算。
            path: '/system',
            component: Layout,
            name: 'system',
            redirect: '/system/log',
            meta: {
                title: '系统',
                icon: 'iconSet',
            },
            children: [
                {
                    path: 'log',
                    name: 'logList',
                    component: () => import('@/page/log/log'),
                    meta: {
                        title: '操作日志',
                        icon: 'iconError',
                        routerType: 'leftmenu',
                    },
                },
                {
                    // 手动填 key 接任意 OpenAI 兼容服务（DeepSeek / 智谱 / 本地 Ollama…）
                    path: 'ai',
                    name: 'systemAi',
                    component: () => import('@/page/system/ai'),
                    meta: {
                        title: 'AI 管理',
                        icon: 'iconSet',
                        routerType: 'leftmenu',
                    },
                },
                {
                    // 概览页展示内容的那份代码（backend/overview.config.js）
                    path: 'overview',
                    name: 'systemOverview',
                    component: () => import('@/page/system/overview'),
                    meta: {
                        title: '概览配置',
                        icon: 'iconSet',
                        routerType: 'leftmenu',
                    },
                },
            ],
        },
        {
            path: '/dragHome',
            component: fullLayout,
            name: 'dragHome',
            meta: {
                title: '大屏编辑器',
                icon: 'iconError',
            },
            children: [
                {
                    path: 'index',
                    // 原来叫 'index',和 /index/index 的 name 撞了。
                    // 重名路由在 this.$router.push({name}) 时会跳到先注册的那个。
                    name: 'dragHomeIndex',
                    component: () => import('@/page/dragView/index'),
                    meta: {
                        title: '编辑器',
                    },
                },
                {
                    path: 'preview',
                    name: 'dragHomePreview',
                    component: () => import('@/page/dragView/preview'),
                    meta: {
                        title: '预览',
                    },
                },
            ],
        },
        {
            // 我的大屏：资产列表（缩略图卡片）。原来的「自定义看板」和「大屏总览」
            // 是同一件事的两个入口，现在合成一个 —— 编辑器从卡片点进去，
            // 本地磁盘上已导出的大屏退成二级页面，不再单独占一个菜单位。
            path: '/dashboards',
            component: Layout,
            name: 'dashboards',
            redirect: '/dashboards/index',
            meta: {
                title: '我的大屏',
                icon: 'icondashboard',
            },
            noDropdown: true,
            children: [
                {
                    path: 'index',
                    name: 'dashboardList',
                    component: () => import('@/page/dashboards/index'),
                    meta: {
                        title: '我的大屏',
                        icon: 'icondashboard',
                        routerType: 'leftmenu',
                    },
                },
                {
                    path: 'local',
                    name: 'dashboardLocal',
                    component: () => import('@/page/dashboard/index'),
                    meta: {
                        title: '本地大屏',
                        icon: 'icondashboard',
                    },
                },
            ],
        },
        { path: '*', redirect: '/404', hidden: true },
    ],
})

router.beforeEach((to, from, next) => {
    // 登录页和错误页不校验登录态,否则没登录时会被守卫自己拦住
    if (WHITE_LIST.includes(to.path)) {
        next()
        return
    }

    // 只查登录态。原来的「按角色判断 → 无权跳 /401」已随角色权限层一并移除:
    // 这套是自用管理后台,登录即完整后台。
    if (!isLoggedIn()) {
        next({ path: '/login', query: { redirect: to.fullPath } })
        return
    }

    next()
})
const originalPush = Router.prototype.push
Router.prototype.push = function push(location, onResolve, onReject) {
    if (onResolve || onReject) return originalPush.call(this, location, onResolve, onReject)
    return originalPush.call(this, location).catch((err) => err)
}
export default router
// 	注册路由
// export default new Router({
// 	mode:'history', // 默认为'hash'模式
// 	base: '/permission/', // 添加跟目录,对应服务器部署子目录
// 	routes: router
// })
