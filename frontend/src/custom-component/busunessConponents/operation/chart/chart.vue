<!--
* description: 柱形图
* author: qinweifeng
* createdDate: 2022-09-01
-->
<template>
    <div>
        <div ref="mychart" style="width: 100%; height: 100%" />
    </div>
</template>

<script>
import { debounce, throttle } from '@/utils/debounce.js'
import request from '@/utils/request'
import OnEvent from '@/custom-component/common/OnEvent'

export default {
    name: 'Chart', // 商品化直行率组件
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
            key: 0,
            timener: null,
            chartData: this.propValue.data,
            chartStyle: this.propValue.style,
        }
    },
    computed: {
        option() {
            return {
                tooltip: this.chartStyle.tooltip,
                title: this.chartStyle.title,
                grid: this.gridOption,
                // 图例
                legend: this.chartStyle.legend,
                backgroundColor: this.chartStyle.backgroundColor,
                toolbox: {
                    show: false,
                    feature: {
                        dataView: { show: true, readOnly: false },
                        magicType: { show: true, type: ['line', 'bar'] },
                        restore: { show: true },
                        saveAsImage: { show: true },
                    },
                },
                calculable: true,
                dataZoom: this.dataZoom,
                xAxis: this.chartData.direction
                    ? [
                          {
                              type: 'category',
                              // prettier-ignore
                              data: this.chartData.x,
                              axisTick: this.chartStyle.xAxis.axisTick,
                              axisLine: this.chartStyle.xAxis.axisLine,
                              axisLabel: this.chartStyle.xAxis.axisLabel,
                          },
                      ]
                    : this.chartStyle.yAxis,
                yAxis: !this.chartData.direction
                    ? [
                          {
                              type: 'category',
                              // prettier-ignore
                              data: this.chartData.x,
                              axisTick: this.chartStyle.xAxis.axisTick,
                              axisLine: this.chartStyle.xAxis.axisLine,
                              axisLabel: this.chartStyle.xAxis.axisLabel,
                          },
                      ]
                    : this.chartStyle.yAxis,
                // 系列
                series: this.chartData.editableTabs,
                // series: [
                //     {
                //         name: '数据1',
                //         type: 'bar',
                //         data: this.chartData.y1,
                //         markPoint: {
                //             data: [
                //                 { type: 'max', name: 'Max' },
                //                 { type: 'min', name: 'Min' },
                //             ]
                //         },
                //         markLine: {
                //             data: [{ type: 'average', name: 'Avg' }],
                //         },
                //     },
                //     {
                //         name: '数据2',
                //         type: 'bar',
                //         data: this.chartData.y2,
                //         markPoint: {
                //             data: [
                //                 { name: 'Max', value: 182.2, xAxis: 7, yAxis: 183 },
                //                 { name: 'Min', value: 2.3, xAxis: 11, yAxis: 3 },
                //             ],
                //         },
                //         markLine: {
                //             data: [{ type: 'average', name: 'Avg' }],
                //         },
                //     },
                // ],
            }
        },
        // 计算组件宽高，便于只监听宽高，不然监听一整个style会造成卡顿
        changeW_and_H() {
            const width = this.element.style.width
            const height = this.element.style.height
            return { width, height }
        },
        /**
         * 底部滚动条会占掉 grid 下方的空间，和 x 轴标签挤在一起，
         * 所以开着滚动条时把下边距撑到至少 64（用户设得更大就按用户的来）。
         */
        gridOption() {
            const grid = { ...((this.chartStyle && this.chartStyle.grid) || {}) }
            const cfg = (this.chartStyle && this.chartStyle.dataZoom) || {}
            if (cfg.slider) {
                grid.bottom = Math.max(Number(grid.bottom) || 0, 64)
            }
            return grid
        },
        /**
         * 数据区域缩放。两个开关都在「图表设置 → 图表公共样式」里：
         *   - 允许放大(inside)：滚轮缩放、按住拖动平移
         *   - 显示滚动条(slider)：底部一条可拖的轴
         * 缩放要挂在「分类轴」上：竖向柱图分类轴是 x，横向柱图分类轴是 y。
         * 老组件没有 style.dataZoom 字段，这里一律兜底成关闭。
         */
        dataZoom() {
            const cfg = (this.chartStyle && this.chartStyle.dataZoom) || {}
            if (!cfg.enabled && !cfg.slider) {
                return []
            }
            const start = Math.min(100, Math.max(0, Number(cfg.start) || 0))
            const end = Math.min(100, Math.max(start, Number(cfg.end) || 100))
            const axis = this.chartData.direction ? { xAxisIndex: 0 } : { yAxisIndex: 0 }
            const list = []
            if (cfg.slider) {
                list.push({
                    type: 'slider',
                    ...axis,
                    start,
                    end,
                    height: 14,
                    // 不画数据缩略图：默认那条「白影」在大屏深色底上太亮
                    showDataShadow: false,
                    backgroundColor: 'rgba(255,255,255,.08)',
                    fillerColor: 'rgba(83,144,206,.45)',
                    borderColor: 'rgba(83,144,206,.5)',
                    handleStyle: { color: '#5390ce', borderColor: '#9ec8ef' },
                    textStyle: { color: '#5390ce', fontSize: 10 },
                })
            }
            if (cfg.enabled) {
                list.push({
                    type: 'inside',
                    ...axis,
                    start,
                    end,
                    zoomOnMouseWheel: true,
                    moveOnMouseMove: true,
                })
            }
            return list
        },
    },
    watch: {
        // 计算组件宽高，便于只监听宽高，不然监听一整个style会造成卡顿
        changeW_and_H: {
            // 监听节流
            handler: throttle(function (newVal) {
                console.log('监听节流')
                this.setcharts()
            }, 500),
            deep: true,
        },
        propValue: {
            // 监听节流
            handler: throttle(function (newVal) {
                console.log('监听节流')
                this.setcharts()
            }, 500),
            deep: true,
        },
        // 'propValue.data.request.ifCheck': {
        //     // 监听节流
        //     handler(newVal) {
        //         this.propValue.data.cancelRequest = request(this.propValue.data.request, this.element.propValue.data, 'x', 'array')
        //     },
        //     deep: true,
        // },
    },
    created() {
        // 注意，修改时接口属性时不会发数据，在预览时才会发
        // 如果要在修改接口属性的同时发请求，需要 watch 一下 request 的属性
        if (this.propValue.data.request) {
            // 第二个参数是要修改数据的父对象，第三个参数是修改数据的 key，第四个数据修改数据的类型
            this.propValue.data.cancelRequest = request(this.propValue.data.request, this.element.propValue.data, 'x', 'array')
        }
        for (let i = 0; i < this.propValue.data.editableTabs.length; i++) {
            const item = this.propValue.data.editableTabs[i]
            item.cancelRequest = request(item.request, item, 'data', 'array')
        }
    },
    beforeDestroy() {
        window.removeEventListener('resize', this.resize)
        // 组件销毁时取消请求：cancelRequest 是 request() 返回的函数，
        // 挂在 data 上，不是组件方法 —— 写成 this.cancelRequest() 会直接抛
        // TypeError（控制台每次销毁组件都报一条）。
        const cancel = this.propValue.data.cancelRequest
        if (typeof cancel === 'function') {
            cancel()
        }
        for (let i = 0; i < this.propValue.data.editableTabs.length; i++) {
            const item = this.propValue.data.editableTabs[i]
            item.cancelRequest = null
        }
        if (this.myChart) {
            this.myChart.dispose()
        }
    },
    mounted() {
        const that = this
        this.myChart = this.$echarts.init(this.$refs.mychart, 'vintage')
        this.$nextTick(() => {
            that.setcharts()
        })
        // that.timener = setInterval(() => {
        //     that.setcharts()
        // }, 10000)
        // 传 this.resize 而不是 this.resize()：加括号会立刻执行一遍，
        // 注册进监听的是 undefined，图表根本不会跟着窗口缩放。
        window.addEventListener('resize', this.resize)
    },
    methods: {
        // 获取数据
        setcharts() {
            this.myChart.setOption(this.option, true)
            this.resize()
            // this.myChart.clear()
        },
        resize() {
            this.myChart.resize()
        },
    },
}
</script>

<style lang="scss" scoped></style>
