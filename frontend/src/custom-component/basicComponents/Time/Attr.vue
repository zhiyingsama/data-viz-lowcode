<template>
    <div class="attr-list">
        <CommonAttr></CommonAttr>
        <PresetPicker :value="curComponent.style.presetStyle" :presets="presets" @change="applyPreset" />
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr'
import PresetPicker from '@/custom-component/common/PresetPicker'
import { TIME_STYLES } from '@/custom-component/common/presets'
import stylePresetMixin from '@/custom-component/common/presetMixin'

export default {
    name: 'TimeAttr', //
    components: { CommonAttr, PresetPicker },
    mixins: [stylePresetMixin(TIME_STYLES)],
    computed: {
        curComponent() {
            return this.$store.state.curComponent
        },
    },
}
</script>
