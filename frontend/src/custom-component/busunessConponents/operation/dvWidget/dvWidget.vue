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

// 飞线图的内置底图。必须是真实的图片资源而不是 data URI:
// DvFlylineChart 用 bgImgUrl 反查图片的原始宽高来换算坐标(画 r="100" 的光晕),
// data URI 拿不到尺寸,算出来的半径是 100px、整张图会错位。
const FLYLINE_DEFAULT_BG = require('@/assets/flyline-grid.png')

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
            let parsed = {}
            if (config) {
                // 已经是对象时直接用,避免把用户手工填的对象再序列化一次
                if (typeof config === 'object') {
                    parsed = config
                } else {
                    try {
                        parsed = JSON.parse(config)
                    } catch (e) {
                        parsed = {}
                    }
                }
            }
            // 飞线图必须兜底: DvFlylineChart 内部直接用 paths[0].toString() 取 id,
            // 而 paths 是根据 bgImgUrl 做坐标映射算出来的。没有底图时 paths 为空数组,
            // 渲染时就会抛 "Cannot read properties of undefined (reading 'toString')"。
            // 这里在用户没配底图时塞一张内置网格图,让右侧面板里的经纬度坐标能正常出图。
            if (this.dvTag === 'DvFlylineChart' && !parsed.bgImgUrl) {
                return { ...parsed, bgImgUrl: FLYLINE_DEFAULT_BG }
            }

            return parsed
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