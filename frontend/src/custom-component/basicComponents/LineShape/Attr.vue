<template>
    <div class="attr-list">
        <CommonAttr></CommonAttr>
        <PresetPicker :value="curComponent.style.presetStyle" :presets="presets" @change="applyPreset" />
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr.vue'
import PresetPicker from '@/custom-component/common/PresetPicker'
import { LINE_STYLES } from '@/custom-component/common/presets'
import stylePresetMixin from '@/custom-component/common/presetMixin'

export default {
    name: 'LineShapeAttr',
    components: { CommonAttr, PresetPicker },
    mixins: [stylePresetMixin(LINE_STYLES)],
}
</script>
