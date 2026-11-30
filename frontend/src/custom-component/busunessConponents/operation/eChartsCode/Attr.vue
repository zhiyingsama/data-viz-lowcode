<template>
    <div class="attr-list">
        <CommonAttr></CommonAttr>
        <DataBind />
        <codeEdit></codeEdit>
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr'
import DataBind from '@/custom-component/common/DataBind'
import codeEdit from './codeEdit'

export default {
    name: 'EChartsCodeAttr', // 右侧属性面板靠 curComponent.component + 'Attr' 解析这个名字
    components: { CommonAttr, DataBind, codeEdit },
    computed: {
        curComponent() {
            return this.$store.state.curComponent
        },
    },
}
</script>