<template>
    <div :id="id" class="orderArea orderbarArea" />
</template>

<script>
import echartsTheme from './theme/westeros.json'
import { countMonthly, regMonthly } from '@/api/user'

export default {
    name: 'BarChat',
    data() {
        return {
            id: 'barChart',
            myChart: null,
            x_List: [],
            Visits: [],
            Downloads: [],
        }
    },
    watch: {},
    mounted() {
        this.getcountMonthly()
    },
    beforeDestroy() {
        if (!this.myChart) {
            return
        }
        this.myChart.dispose()
        this.myChart = null
    },
    methods: {
        getcountMonthly() {
            countMonthly({}).then((res) => {
                // 后端返回的是 { data: { list: [{ month: '2026-01', count: 12 }, ...] } }。
                // 原来这里直接对 res.data 调 forEach,拿到的是对象而不是数组,
                // 首页一直抛 "thisData.forEach is not a function",图表根本不渲染。
                const rows = this.pickList(res)
                // 组件可能被反复挂载,不重置的话 x_List/Visits 会一直往后追加
                this.x_List = []
                this.Visits = []
                this.Downloads = []
                rows.forEach((item) => {
                    this.x_List.push(this.formatMonth(item.month))
                    this.Visits.push(item.count)
                })
                this.getregMonthly(rows)
            })
        },
        getregMonthly(countRows) {
            regMonthly({}).then((res) => {
                const rows = this.pickList(res)
                // 按月份把注册量对齐到访问量的 x 轴上,对不上的月份留空
                this.x_List.forEach((label, index) => {
                    const hit = rows.find(item => this.formatMonth(item.month) === label)
                    this.Downloads[index] = hit ? hit.count : 0
                })
                this.loadChart()
            })
        },
        // 取出数组数据。后端有的接口直接给数组,有的包一层 list,两种都兼容。
        pickList(res) {
            if (Array.isArray(res.data)) {
                return res.data
            }
            if (res.data && Array.isArray(res.data.list)) {
                return res.data.list
            }
            return []
        },
        // 后端给的是 '2026-01' 这种字符串;万一以后改成 {year, month} 对象也能处理
        formatMonth(month) {
            if (typeof month === 'string' && /^\d{4}-\d{1,2}$/.test(month)) {
                const [y, m] = month.split('-')
                return `${y}年${Number(m)}月`
            }
            if (month && typeof month === 'object') {
                return `${month.year}年${month.month}月`
            }
            return String(month)
        },
        loadChart() {
            this.$nextTick(() => {
                // 容器还没渲染出来时 init 会抛异常,这里挡一下
                const dom = document.getElementById(this.id)
                if (!dom) {
                    return
                }
                if (this.myChart) {
                    this.myChart.dispose()
                }
                this.$echarts.registerTheme('westeros', echartsTheme)
                this.myChart = this.$echarts.init(dom, 'westeros')
                this.myChart.setOption(this.initOption())
            })
        },
        initOption() {
            const option = {
                tooltip: {
                    trigger: 'axis',
                },
                legend: {
                    data: ['访问量', '注册量'],
                },
                xAxis: [
                    {
                        type: 'category',
                        data: this.x_List,
                    },
                ],
                yAxis: [
                    {
                        type: 'value',
                    },
                ],
                series: [
                    {
                        name: '访问量',
                        type: 'bar',
                        data: this.Visits,
                        markPoint: {
                            data: [
                                { type: 'max', name: '最大值' },
                                { type: 'min', name: '最小值' },
                            ],
                        },
                    },
                    {
                        name: '注册量',
                        type: 'bar',
                        data: this.Downloads,
                        markPoint: {
                            // 原来这里写死了 value:182.2 / xAxis:7 / yAxis:183 这几个占位数字,
                            // 标注会永远指向固定的假坐标。改成自动取极值。
                            data: [
                                { type: 'max', name: '最大值' },
                                { type: 'min', name: '最小值' },
                            ],
                        },
                    },
                ],
            }
            return option
        },
    },
}
</script>

<style lang="scss"></style>
