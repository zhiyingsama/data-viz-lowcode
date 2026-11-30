<template>
    <div class="attr-list">
        <CommonAttr></CommonAttr>
        <PresetPicker :value="curComponent.style.presetStyle" :presets="presets" @change="applyPreset" />
        <el-form>
            <el-form-item label="内容">
                <el-input v-model="curComponent.propValue" type="textarea" :rows="3" />
            </el-form-item>
        </el-form>
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr.vue'
import PresetPicker from '@/custom-component/common/PresetPicker'
import { BUTTON_STYLES } from '@/custom-component/common/presets'
import stylePresetMixin from '@/custom-component/common/presetMixin'

export default {
    name: 'VButtonAttr',
    components: { CommonAttr, PresetPicker },
    mixins: [stylePresetMixin(BUTTON_STYLES)],
    computed: {
        curComponent() {
            return this.$store.state.curComponent
        },
    },
}
</script>
