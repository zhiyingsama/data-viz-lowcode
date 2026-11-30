<template>
    <div>
        <!-- color 必须是数组,dv-decoration-6 的 prop 声明是 type: Array。
             注册表里 Decoration6 的默认色是空字符串 '',直接透传会触发
             Vue 的 "Invalid prop: type check failed" 警告。
             这里传 null:跳过类型校验,DataV 内部会退回它自己的默认色
             ['#7acaec', '#7acaec'],显示不受影响。 -->
        <dv-decoration-6 :key="key" :color="colorArray" />
    </div>
</template>
<script>
import OnEvent from '@/custom-component/common/OnEvent'
import { debounce, throttle } from '@/utils/debounce.js'

export default {
    name: 'Decoration6',
    extends: OnEvent,
    props: {
        element: {
            type: Object,
            default: () => {},
        },
    },
    data() {
        return {
            this_style: this.element.style,
            key: 0,
        }
    },
    computed: {
        // style.color 是颜色选择器写入的单色字符串(如 '#4bfa9b'),
        // 但 dv-decoration-6 要的是 [颜色1, 颜色2] 数组。
        // 这里把单色包成两元素数组;为空时给 null 让 DataV 用默认色。
        colorArray() {
            const color = this.element.style.color
            if (!color) {
                return null
            }

            return [color, color]
        },
        // 计算组件宽高，便于只监听宽高，不然监听一整个style会造成卡顿
        changeW_and_H() {
            const width = this.element.style.width
            const height = this.element.style.height
            return { width, height }
        },
    },
    watch: {
        changeW_and_H: {
            // 监听节流
            handler: throttle(function (newVal) {
                this.key++
            }, 1000),
            deep: true,
        },
    },
    mounted() {
        console.log(this.element.style)
    },
}
</script>

<style lang="scss" scoped></style>
