<template>
    <div class="dv-widget">
        <!-- dvTag 由注册表 propValue 指定,如 DvDigitalFlop / DvScrollBoard 等,
             这些标签由 main.js 的 Vue.use(dataV) 全局注册,此处按名动态解析。
             dvConfig 必须先 JSON.parse:注册表里存的是 JSON 字符串(为了能安全地
             内联进左栏的 id 属性),而 DataV 组件要的是对象,直接传字符串会拿不到
             任何字段,静默退化成全默认值(空 data = 什么都不画) -->
        <!-- style 必须显式给宽高:DataV 组件根节点自身不带高度,autoResize mixin
             量的是内部 $ref 的 clientHeight,根节点为 0 时内部也跟着塌成 0,
             组件会只渲染出一条线甚至什么都不渲染。DataV 官方用法也是显式给尺寸 -->
        <component :is="dvTag" :config="dvConfig" :style="{ width: '100%', height: '100%' }" />
    </div>
</template>

<script>
import OnEvent from '@/custom-component/common/OnEvent'

export default {
    // DataV 组件通用包装器:所有 DataV 图表共用一个 component 名,
    // 靠 propValue.dvTag 区分具体渲染哪个,避免为每个组件复制一份几乎相同的文件
    name: 'DvWidget',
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
    computed: {
        dvTag() {
            return (this.propValue && this.propValue.dvTag) || 'DvDigitalFlop'
        },
        dvConfig() {
            const config = this.propValue && this.propValue.config
            if (!config) {
                return {}
            }
            // 已经是对象时直接用,避免把用户手工填的对象再序列化一次
            if (typeof config === 'object') {
                return config
            }
            try {
                return JSON.parse(config)
            } catch (e) {
                return {}
            }
        },
    },
}
</script>

<style lang="scss" scoped>
.dv-widget {
    width: 100%;
    height: 100%;
}
</style>