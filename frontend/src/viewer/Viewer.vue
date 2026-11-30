<template>
    <div
        class="viewer-root"
        :style="{
            background: backgroundStyle,
            'background-size': backgroundSize,
            'background-repeat': 'no-repeat',
        }"
    >
        <div class="viewer-canvas" :style="canvasBoxStyle">
            <template v-if="ready">
                <ComponentWrapper
                    v-for="item in copyData"
                    :key="item.id"
                    :config="item"
                />
            </template>
        </div>
    </div>
</template>

<script>
// 导出大屏的查看器。
//
// 它和 src/page/dragView/preview.vue 的渲染逻辑是一致的(按视口尺寸等比缩放所有组件),
// 但数据源不同:preview 从 localStorage 读,这里从 window.__DASHBOARD__ 读 ——
// 因为导出的文件夹是脱离本站的,localStorage 里根本不会有数据。
import ComponentWrapper from '@/components/Editor/ComponentWrapper'
import { getCanvasStyle } from '@/utils/style'
import { deepCopy } from '@/utils/utils'
import { seedRows, resolveAll } from '@/utils/dataBinding'

export default {
    name: 'DashboardViewer',
    components: { ComponentWrapper },
    data() {
        return {
            componentData: [],
            canvasStyleData: {},
            copyData: [],
            ready: false,
            width: window.document.documentElement.clientWidth,
            height: window.document.documentElement.clientHeight,
        }
    },
    computed: {
        backgroundStyle() {
            const s = this.canvasStyleData
            if (s && s.url) {
                return `url(${s.url})`
            }
            return (s && s.backgroundColor) || '#000'
        },
        backgroundSize() {
            // 用背景图时拉伸铺满,纯色时这个属性无效
            return this.canvasStyleData && this.canvasStyleData.url ? '100% 100%' : ''
        },
        canvasBoxStyle() {
            return getCanvasStyle(this.canvasStyleData)
        },
    },
    created() {
        // ready 为 false 时不渲染组件:图表组件是在 data() 里把 propValue.data
        // 抓成局部引用的,如果先渲染一份空数据、再换掉 propValue,它们不会跟着变。
        // 所以必须先算完绑定数据再挂组件。
        this.ready = false
        const data = window.__DASHBOARD__
        if (!data) {
            console.error('未找到大屏数据:window.__DASHBOARD__ 不存在,data/dashboard.js 可能没加载。')
            this.ready = true
            return
        }
        this.componentData = data.componentData || []
        // 导出的字段名是 canvasStyleData(和 store、preview.vue 保持一致)。
        // 这里原来写的是 data.canvasStyle —— key 对不上,读到的恒是 undefined,
        // 结果画布尺寸回退到 1920x1080、背景色回退到 #000,而编辑器里设的值全丢。
        // 保留 canvasStyle 作为兼容,免得老导出的文件夹打不开。
        this.canvasStyleData = data.canvasStyleData || data.canvasStyle || {}
        if (!Object.keys(this.canvasStyleData).length) {
            console.warn('大屏数据里没有画布设置,已按 1920x1080 默认值渲染')
        }
        this.prepare()
    },
    mounted() {
        // 注意不要写成 this.handleScaleChange(),那样会在注册监听前就执行一次,
        // 项目里 preview.vue 的 addEventListener('resize', this.resizeCanvas()) 就是这个错,
        // 导致图表从不随窗口变化重算。
        window.addEventListener('resize', this.handleScaleChange)
    },
    beforeDestroy() {
        window.removeEventListener('resize', this.handleScaleChange)
    },
    methods: {
        // 连接了数据集的图表:data/datasets.js 里带着原始数据,先在本地重算一遍;
        // 拿不到(老版本导出、文件被删、或者根本没绑数据)就沿用 dashboard.js 里
        // 已经算好的数字,保证双击打开一定看得见数据。
        async prepare() {
            const datasets = window.__DATASETS__
            if (datasets && typeof datasets === 'object') {
                seedRows(datasets)
                await resolveAll(this.componentData)
            }
            this.handleScaleChange()
            this.ready = true
        },

        handleScaleChange() {
            this.width = window.document.documentElement.clientWidth
            this.height = window.document.documentElement.clientHeight

            const designWidth = (this.canvasStyleData && this.canvasStyleData.width) || 1920
            const designHeight = (this.canvasStyleData && this.canvasStyleData.height) || 1080

            const widthRatio = designWidth / this.width
            const heightRatio = designHeight / this.height

            const componentData = deepCopy(this.componentData)
            componentData.forEach((component) => {
                const style = component.style || {}
                component.style = {
                    ...style,
                    left: style.left / widthRatio,
                    top: style.top / heightRatio,
                    height: style.height / heightRatio,
                    width: style.width / widthRatio,
                }
            })
            this.copyData = componentData
        },
    },
}
</script>

<style lang="scss">
html,
body,
#viewer {
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    overflow: hidden;
}

.viewer-root {
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
}

.viewer-canvas {
    position: relative;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
}
</style>
