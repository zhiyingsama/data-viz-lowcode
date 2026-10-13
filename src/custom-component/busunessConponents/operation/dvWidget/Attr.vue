<template>
    <div class="attr-list">
        <CommonAttr></CommonAttr>
        <configEdit></configEdit>
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr'
import configEdit from './configEdit'

export default {
    name: 'DvWidgetAttr', // 右侧属性面板靠 curComponent.component + 'Attr' 解析这个名字
    components: { CommonAttr, configEdit },
    computed: {
        curComponent() {
            return this.$store.state.curComponent
        },
    },
}
</script>