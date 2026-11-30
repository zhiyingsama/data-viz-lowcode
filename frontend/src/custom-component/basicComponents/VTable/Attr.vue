<template>
    <div class="attr-list v-talbe-attr">
        <CommonAttr></CommonAttr>
        <PresetPicker :value="curComponent.style.presetStyle" :presets="presets" @change="applyPreset" />
        <EditTable></EditTable>
        <el-form>
            <el-form-item label="斑马纹">
                <el-switch v-model="propValue.stripe"></el-switch>
            </el-form-item>
            <el-form-item label="表头加粗">
                <el-switch v-model="propValue.thBold"></el-switch>
            </el-form-item>
        </el-form>
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr'
import PresetPicker from '@/custom-component/common/PresetPicker'
import { TABLE_THEMES } from '@/custom-component/common/presets'
import stylePresetMixin from '@/custom-component/common/presetMixin'
import EditTable from './EditTable'

export default {
    name: 'VTableAttr',
    components: { EditTable, CommonAttr, PresetPicker },
    mixins: [stylePresetMixin(TABLE_THEMES)],
    computed: {
        propValue() {
            return this.$store.state.curComponent.propValue
        },
    },
}
</script>
