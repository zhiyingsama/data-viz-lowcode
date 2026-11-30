import Vue from 'vue'
import ElementUI from 'element-ui'
import App from './App'
import store from './store'
import router from './router'
import '@/custom-component' // 注册自定义组件
import '@/assets/iconfont/iconfont.css'
import '@/styles/animate.scss'
import 'element-ui/lib/theme-chalk/index.css'
import '@/styles/reset.css'
import '@/styles/global.scss'
import '@/styles/theme.scss'
import './components/iconSvg' // iconSvg
import dataV from '@jiaminghi/data-view'
import * as echarts from 'echarts'
import { debounce, throttle } from '@/utils/debounce.js'
import './utils/dialog'
import { setRowLoader } from '@/utils/dataBinding'
import { dataGet } from '@/api/resource'

// 图表「连接数据」要能拉整表。取数函数注入在这里，而不是写在 dataBinding.js 里，
// 是为了让导出的只读查看器(src/viewer)不会把 axios / router 一起打进包里 ——
// 那个页面是脱离本站打开的，压根连不上后端。
setRowLoader(async (key) => {
    const res = await dataGet({ key })
    return res && Array.isArray(res.data) ? res.data : []
})

Vue.prototype.$echarts = echarts
Vue.prototype.$debounce = debounce // 函数防抖
Vue.prototype.$throttle = throttle // 函数节流
Vue.use(dataV)
Vue.use(ElementUI, { size: 'small' })

Vue.config.productionTip = false

new Vue({
    el: '#app',
    router,
    store,
    render: (h) => h(App),
})
