<template>
    <div @click="onClick" @mouseenter="onMouseEnter">
        <component
            :is="config.component"
            v-if="config.component.startsWith('SVG')"
            ref="component"
            class="component"
            :style="getSVGStyle(config.style)"
            :prop-value="config.propValue"
            :element="config"
            :request="config.request"
            :linkage="config.linkage"
        />

        <component
            :is="config.component"
            v-else
            ref="component"
            class="component"
            :style="getStyle(config.style)"
            :prop-value="config.propValue"
            :element="config"
            :request="config.request"
            :linkage="config.linkage"
        />
    </div>
</template>

<script>
import { getStyle, getSVGStyle } from '@/utils/style'
import runAnimation from '@/utils/runAnimation'
import { mixins } from '@/utils/events'
import eventBus from '@/utils/eventBus'

export default {
    mixins: [mixins],
    props: {
        config: {
            type: Object,
            required: true,
            default: () => {},
        },
    },
    mounted() {
        runAnimation(this.$refs.component.$el, this.config.animations)
    },
    methods: {
        getStyle,
        getSVGStyle,

        onClick() {
            const events = this.config.events
            Object.keys(events).forEach(event => {
                this[event](events[event])
            })

            eventBus.$emit('v-click', this.config.id)
        },

        onMouseEnter() {
            eventBus.$emit('v-hover', this.config.id)
        },
    },
}
</script>

<style lang="scss">
// 注意:这里不能用 scoped。
//
// .component 是本组件模板的根节点,Vue 只把父组件的 scoped 属性加到子组件根元素上,
// 本组件自己的 data-v-xxx 不会落到这个节点上。实测:
//   .component[data-v-48671b58]        ← 匹配不上(节点没这个属性)
//   [data-v-48671b58] .component > …   ← 同样匹配不上
// 结果就是这个文件里所有 scoped 样式对该节点全部失效(position 实测是 static)。
//
// 选择器本身足够收敛(.component 是本项目独有的类名),直接写全局即可。
.component {
    position: absolute;
}

// DataV 的 decoration/borderBox 多数用 transform: scale() + transform-origin: left top
// 实现自适应缩放。但 svg 元素默认 display: inline,父容器的 text-align: center 会让
// 它在布局阶段先水平居中(200px 组件放进 700px 容器,左边先空出 250px),
// 再从那个偏移位置缩放,结果装饰整体右移,不居中。改成 block 后布局宽度 = 容器宽度,
// 缩放原点才落在真正的左上角。
// 用 [style*=scale] 限定只命中真正用了 scale 的 svg:Decoration7 等是 flex 布局 +
// 多个 transform:none 的独立 svg,保持 inline 才是原有行为,不能误伤。
.component > div > svg[style*="scale"] {
    display: block;
}
</style>
