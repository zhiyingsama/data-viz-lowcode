<template>
    <div class="attr-list">
        <CommonAttr></CommonAttr>
        <codeEdit></codeEdit>
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr'
import codeEdit from './codeEdit'

export default {
    name: 'EChartsCodeAttr', // 右侧属性面板靠 curComponent.component + 'Attr' 解析这个名字
    components: { CommonAttr, codeEdit },
    computed: {
        curComponent() {
            return this.$store.state.curComponent
        },
    },
}
</script>