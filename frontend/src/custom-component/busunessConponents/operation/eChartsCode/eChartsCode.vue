<template>
    <div>
        <div ref="mychart" style="width: 100%; height: 100%" />
    </div>
</template>

<script>
import { throttle } from '@/utils/debounce.js'
import OnEvent from '@/custom-component/common/OnEvent'
// 这两个是 ECharts 的官方扩展,对应 Examples 站里的词云和水球图,
// 不 import 就注册不了对应的 series.type,粘贴代码过去会报 "series.type is not exists"。
import 'echarts-wordcloud'
import 'echarts-liquidfill'

export default {
    // 直接粘贴 ECharts option 的通用图表组件
    name: 'EChartsCode',
    extends: OnEvent,
    props: {
        propValue: {
            type: Object,
            default: () => {},
        },
        element: {
            type: Object,
            default: () => {},
        },
    },
    data() {
        return {
            myChart: null,
            // JSON 解析失败时保留上一次能用的 option,避免一个括号错误让整块画布白屏
            lastGoodOption: null,
        }
    },
    computed: {
        parsedOption() {
            const code = this.propValue && this.propValue.code
            if (!code) {
                return null
            }
            try {
                return JSON.parse(code)
            } catch (e) {
                return null
            }
        },
        // 只监听宽高,监听整个 style 会因为高频属性变化导致卡顿
        changeW_and_H() {
            const width = this.element.style.width
            const height = this.element.style.height
            return { width, height }
        },
    },
    watch: {
        changeW_and_H: {
            handler: throttle(function () {
                this.resize()
            }, 200),
            deep: true,
        },
        'propValue.code': {
            handler: throttle(function () {
                this.render()
            }, 500),
        },
    },
    mounted() {
        this.myChart = this.$echarts.init(this.$refs.mychart)
        this.render()
        window.addEventListener('resize', this.resize)
    },
    beforeDestroy() {
        // 注意:传函数引用,不能写成 window.removeEventListener('resize', this.resize()),
        // 那样传进去的是 resize() 的返回值 undefined,解绑会静默失败
        window.removeEventListener('resize', this.resize)
        if (this.myChart) {
            this.myChart.dispose()
            this.myChart = null
        }
    },
    methods: {
        render() {
            if (!this.myChart) {
                return
            }
            const option = this.parsedOption
            if (option) {
                this.lastGoodOption = option
            }
            const finalOption = option || this.lastGoodOption
            if (!finalOption) {
                return
            }
            this.myChart.setOption(finalOption, true)
            this.resize()
        },
        resize() {
            if (this.myChart) {
                this.myChart.resize()
            }
        },
    },
}
</script>

<style lang="scss" scoped></style>