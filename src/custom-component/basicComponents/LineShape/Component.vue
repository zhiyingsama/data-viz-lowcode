<template>
    <div class="line-shape"></div>
</template>

<script>
import OnEvent from '@/custom-component/common/OnEvent'

export default {
    name: 'LineShape',
    extends: OnEvent,
}
</script>

<style lang="scss" scoped>
.line-shape {
    width: 100%;
    height: 100%;

    // 原来写的是 overflow: auto。直线粗细最小到 1px 时,
    // 内容高度贴着边界容易触发溢出并出现滚动条,
    // 会把控制点的坐标计算带偏,这里改成 hidden
    overflow: hidden;
}
</style>
