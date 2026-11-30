<template>
    <div class="attr-list">
        <CommonAttr></CommonAttr>
        <PresetPicker :value="curComponent.style.presetStyle" :presets="presets" @change="applyPreset" />
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr'
import PresetPicker from '@/custom-component/common/PresetPicker'
import { FRAME_THEMES } from '@/custom-component/common/presets'

export default {
    name: 'Decoration12Attr', //
    components: { CommonAttr, PresetPicker },
    data() {
        return {
            presets: FRAME_THEMES,
        }
    },
    computed: {
        curComponent() {
            return this.$store.state.curComponent
        },
    },
    methods: {
        // 边框/装饰只认颜色,把主题里的几个颜色写进 style 即可
        applyPreset(value) {
            const item = this.presets.find(p => p.value === value)
            if (!item || !this.curComponent) return
            Object.keys(item.style).forEach(key => {
                this.$set(this.curComponent.style, key, item.style[key])
            })
            this.$set(this.curComponent.style, 'presetStyle', value)
            this.$store.commit('recordSnapshot')
        },
    },
}
</script>
