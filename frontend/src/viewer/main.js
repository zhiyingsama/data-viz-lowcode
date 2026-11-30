// 导出大屏用的独立入口。
//
// 和 src/main.js 的区别:
//   - 不引 router —— 导出的大屏是一个只读页面,没有路由
//   - 不引 App.vue —— 直接挂 Viewer
//   - 数据从 window.__DASHBOARD__ 读,不碰 localStorage
//
// 它会被单独打成 dist/viewer/ 下的一组文件,由 src/utils/exportDashboard.js 拷进导出目录。
// 所以这里的每一个 import 都会进导出体积,不要顺手加编辑器才用得到的东西。
import Vue from 'vue'
import ElementUI from 'element-ui'
import dataV from '@jiaminghi/data-view'
import * as echarts from 'echarts'

// 注册所有可视化组件。ComponentWrapper 靠 <component :is> 动态解析,
// 少了这一步导出的大屏会全部渲染成未知自定义元素。
import '@/custom-component'
import '@/components/iconSvg'

// 扩展图表(词云、水球)。不 import 的话粘贴的 series.type 会不认。
import 'echarts-wordcloud'
import 'echarts-liquidfill'

// 样式。顺序和 main.js 保持一致,避免主题变量或覆盖顺序不一致导致导出和站内显示不同。
import '@/assets/iconfont/iconfont.css'
import 'element-ui/lib/theme-chalk/index.css'
import '@/styles/reset.css'
import '@/styles/global.scss'

// ComponentWrapper 的 events mixin 会用到 store 和 eventBus,这里必须挂上
import store from '@/store'

import Viewer from './Viewer.vue'

Vue.prototype.$echarts = echarts
Vue.use(dataV)
Vue.use(ElementUI, { size: 'small' })

Vue.config.productionTip = false

new Vue({
    store,
    render: h => h(Viewer),
}).$mount('#viewer')
