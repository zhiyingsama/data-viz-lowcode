<template>
    <div class="attr-list">
        <CommonAttr></CommonAttr>
        <flylineEdit v-if="isFlyline"></flylineEdit>
        <template v-else>
            <DataBind v-if="canBind"></DataBind>
            <configEdit></configEdit>
        </template>
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr'
import DataBind from '@/custom-component/common/DataBind'
import configEdit from './configEdit'
import flylineEdit from './flylineEdit'

// 这几款的 config.data 都是 [{ name, value }] 结构，能直接吃数据集聚合结果；
// 数字翻牌吃的是单个数值。飞线图的坐标不是业务数据，不提供绑定。
const BINDABLE = [
    'DvScrollRankingBoard',
    'DvCapsuleChart',
    'DvActiveRingChart',
    'DvConicalColumnChart',
    'DvDigitalFlop',
]

export default {
    name: 'DvWidgetAttr', // 右侧属性面板靠 curComponent.component + 'Attr' 解析这个名字
    components: { CommonAttr, DataBind, configEdit, flylineEdit },
    computed: {
        curComponent() {
            return this.$store.state.curComponent
        },
        dvTag() {
            const p = this.curComponent && this.curComponent.propValue
            return (p && p.dvTag) || ''
        },
        isFlyline() {
            return this.dvTag === 'DvFlylineChart'
        },
        canBind() {
            return BINDABLE.indexOf(this.dvTag) !== -1
        },
    },
}
</script>
