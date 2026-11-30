<template>
    <div class="attr-list">
        <CommonAttr></CommonAttr>
        <PresetPicker :value="presetStyle" :presets="presets" @change="applyPreset" />
        <DataBind />
        <charEdit></charEdit>
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr'
import PresetPicker from '@/custom-component/common/PresetPicker'
import DataBind from '@/custom-component/common/DataBind'
import { chartPresets, chartTheme } from '@/custom-component/common/presets'
import charEdit from './charEdit'

export default {
    name: 'ChartAttr', //
    components: { CommonAttr, PresetPicker, DataBind, charEdit },
    data() {
        return {
            presets: chartPresets('bar'),
        }
    },
    computed: {
        curComponent() {
            return this.$store.state.curComponent
        },
        propValue() {
            return this.$store.state.curComponent.propValue
        },
        // 预设记在 style 里,重开大屏还能回显
        presetStyle() {
            const style = this.propValue && this.propValue.style
            return (style && style.presetStyle) || ''
        },
    },
    methods: {
        // 一个预设改:每个系列的柱子/折线色、图例标题文字色、坐标轴与分割线色
        applyPreset(value) {
            const theme = chartTheme(value)
            const p = this.propValue
            if (!p) return

            const tabs = (p.data && p.data.editableTabs) || []
            tabs.forEach((tab, index) => {
                if (!tab.itemStyle) this.$set(tab, 'itemStyle', {})
                tab.itemStyle.color = theme.colors[index % theme.colors.length]
            })

            const style = p.style || {}
            if (style.legend && style.legend.textStyle) style.legend.textStyle.color = theme.text
            if (style.title && style.title.textStyle) style.title.textStyle.color = theme.text
            if (style.xAxis) {
                if (style.xAxis.axisLabel && style.xAxis.axisLabel.textStyle) style.xAxis.axisLabel.textStyle.color = theme.axisLabel
                if (style.xAxis.axisLine && style.xAxis.axisLine.lineStyle) style.xAxis.axisLine.lineStyle.color = theme.axis
            }
            if (style.yAxis) {
                if (style.yAxis.axisLabel && style.yAxis.axisLabel.textStyle) style.yAxis.axisLabel.textStyle.color = theme.axisLabel
                if (style.yAxis.axisLine && style.yAxis.axisLine.lineStyle) style.yAxis.axisLine.lineStyle.color = theme.axis
                if (style.yAxis.splitLine && style.yAxis.splitLine.lineStyle) style.yAxis.splitLine.lineStyle.color = theme.splitLine
            }
            if (style.tooltip && style.tooltip.axisPointer && style.tooltip.axisPointer.crossStyle) {
                style.tooltip.axisPointer.crossStyle.color = theme.axis
            }
            this.$set(style, 'presetStyle', value)
            this.$store.commit('recordSnapshot')
        },
    },
}
</script>
