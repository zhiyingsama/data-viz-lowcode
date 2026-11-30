<template>
    <div class="attr-list">
        <CommonAttr />
        <el-collapse v-model="activeName" accordion>
            <el-collapse-item title="地图风格" name="style">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <PresetPicker :value="propValue.presetStyle" :presets="presets" @change="applyPreset" />
                    <el-form-item label="地图宽度:">
                        <el-input-number v-model.number="propValue.boxWidth" :step="5" :min="30" :max="160" />
                    </el-form-item>
                    <el-form-item label="区域高度:">
                        <el-input-number v-model.number="propValue.regionHeight" :step="0.5" :min="0" :max="20" />
                    </el-form-item>
                    <el-form-item label="底座厚度:">
                        <el-input-number v-model.number="propValue.boxHeight" :step="1" :min="0" :max="40" />
                    </el-form-item>
                    <el-form-item label="鼠标缩放:">
                        <el-switch v-model="propValue.roam" />
                    </el-form-item>
                </el-form>
            </el-collapse-item>
            <el-collapse-item title="视角" name="view">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <el-form-item label="距离:">
                        <el-input-number v-model.number="propValue.distance" :step="10" :min="50" :max="500" />
                    </el-form-item>
                    <el-form-item label="倾斜角:">
                        <el-input-number v-model.number="propValue.alpha" :step="5" :min="0" :max="90" />
                    </el-form-item>
                    <el-form-item label="旋转角:">
                        <el-input-number v-model.number="propValue.beta" :step="5" :min="-180" :max="180" />
                    </el-form-item>
                    <el-form-item label="自动旋转:">
                        <el-switch v-model="propValue.autoRotate" />
                    </el-form-item>
                    <el-form-item v-if="propValue.autoRotate" label="旋转速度:">
                        <el-input-number v-model.number="propValue.autoRotateSpeed" :step="1" :min="0" :max="30" />
                    </el-form-item>
                </el-form>
            </el-collapse-item>
            <el-collapse-item title="颜色" name="color">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <el-form-item label="区域颜色:">
                        <el-color-picker v-model="propValue.color" :predefine="predefineColors" />
                    </el-form-item>
                    <el-form-item label="描边颜色:">
                        <el-color-picker v-model="propValue.borderColor" :predefine="predefineColors" />
                    </el-form-item>
                    <el-form-item label="描边宽度:">
                        <el-input-number v-model.number="propValue.borderWidth" :step="0.2" :min="0" :max="5" />
                    </el-form-item>
                    <el-form-item label="悬停高亮:">
                        <el-color-picker v-model="propValue.emphasisColor" :predefine="predefineColors" />
                    </el-form-item>
                    <el-form-item label="不透明度:">
                        <el-input-number v-model.number="propValue.opacity" :step="0.05" :min="0.1" :max="1" />
                    </el-form-item>
                </el-form>
            </el-collapse-item>
            <el-collapse-item title="区域名称" name="label">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <el-form-item label="显示名称:">
                        <el-switch v-model="propValue.labelShow" />
                    </el-form-item>
                    <template v-if="propValue.labelShow">
                        <el-form-item label="文字颜色:">
                            <el-color-picker v-model="propValue.labelColor" :predefine="predefineColors" />
                        </el-form-item>
                        <el-form-item label="字号:">
                            <el-input-number v-model.number="propValue.labelSize" :step="1" :min="8" :max="36" />
                        </el-form-item>
                        <el-form-item label="文字透明:">
                            <el-input-number v-model.number="propValue.labelOpacity" :step="0.05" :min="0.1" :max="1" />
                        </el-form-item>
                    </template>
                </el-form>
            </el-collapse-item>
            <el-collapse-item title="光照与材质" name="light">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <el-form-item label="着色方式:">
                        <el-select v-model="propValue.shading">
                            <el-option label="柔和(兰伯特)" value="lambert" />
                            <el-option label="写实(带高光)" value="realistic" />
                        </el-select>
                    </el-form-item>
                    <el-form-item label="主光强度:">
                        <el-input-number v-model.number="propValue.mainLight" :step="0.1" :min="0" :max="5" />
                    </el-form-item>
                    <el-form-item label="环境光:">
                        <el-input-number v-model.number="propValue.ambientLight" :step="0.1" :min="0" :max="5" />
                    </el-form-item>
                    <el-form-item label="光照水平角:">
                        <el-input-number v-model.number="propValue.lightAlpha" :step="5" :min="0" :max="90" />
                    </el-form-item>
                    <el-form-item label="光照垂直角:">
                        <el-input-number v-model.number="propValue.lightBeta" :step="5" :min="-90" :max="90" />
                    </el-form-item>
                    <el-form-item label="阴影:">
                        <el-switch v-model="propValue.shadow" />
                    </el-form-item>
                    <template v-if="isRealistic">
                        <el-form-item label="粗糙度:">
                            <el-input-number v-model.number="propValue.roughness" :step="0.05" :min="0" :max="1" />
                        </el-form-item>
                        <el-form-item label="金属度:">
                            <el-input-number v-model.number="propValue.metalness" :step="0.05" :min="0" :max="1" />
                        </el-form-item>
                    </template>
                    <el-form-item label="后处理:">
                        <el-switch v-model="propValue.postEffect" />
                    </el-form-item>
                    <el-form-item v-if="propValue.postEffect" label="泛光:">
                        <el-switch v-model="propValue.bloom" />
                    </el-form-item>
                </el-form>
            </el-collapse-item>
        </el-collapse>
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr'
import PresetPicker from '@/custom-component/common/PresetPicker'

// 预设一次性写入颜色 + 光照 + 视角,比逐项调直观得多。
// mapblue 就是常见教程里的那套:面 #6089d1 / 描边 #a9dbff / 悬停 #ddb84c / 白字 14 号。
const PRESETS = {
    mapblue: {
        shading: 'lambert',
        boxWidth: 80,
        regionHeight: 3,
        distance: 140,
        alpha: 40,
        beta: 0,
        color: '#6089d1',
        borderColor: '#a9dbff',
        borderWidth: 0.8,
        emphasisColor: '#ddb84c',
        labelShow: true,
        labelColor: '#ffffff',
        labelSize: 14,
        mainLight: 1.2,
        ambientLight: 0.4,
    },
    mapgold: {
        shading: 'realistic',
        boxWidth: 80,
        regionHeight: 3,
        distance: 140,
        alpha: 40,
        beta: 0,
        color: '#20375c',
        borderColor: '#ddb84c',
        borderWidth: 1,
        emphasisColor: '#ffe9a8',
        labelShow: true,
        labelColor: '#ffe9a8',
        labelSize: 13,
        mainLight: 1.6,
        ambientLight: 0.5,
        roughness: 0.45,
        metalness: 0.25,
    },
    mapnight: {
        shading: 'lambert',
        boxWidth: 80,
        regionHeight: 4,
        distance: 140,
        alpha: 42,
        beta: 0,
        color: '#3a2b5f',
        borderColor: '#a78bfa',
        borderWidth: 0.9,
        emphasisColor: '#ffd166',
        labelShow: true,
        labelColor: '#e9dcff',
        labelSize: 13,
        mainLight: 1.3,
        ambientLight: 0.45,
        postEffect: true,
        bloom: true,
    },
    mapteal: {
        shading: 'lambert',
        boxWidth: 80,
        regionHeight: 3,
        distance: 140,
        alpha: 40,
        beta: 0,
        color: '#1f4a45',
        borderColor: '#5ee7d0',
        borderWidth: 0.9,
        emphasisColor: '#d7f7a3',
        labelShow: true,
        labelColor: '#dcfff2',
        labelSize: 13,
        mainLight: 1.3,
        ambientLight: 0.45,
    },
    maplight: {
        shading: 'lambert',
        boxWidth: 80,
        regionHeight: 3,
        distance: 140,
        alpha: 40,
        beta: 0,
        color: '#e6eef9',
        borderColor: '#ffffff',
        borderWidth: 1,
        emphasisColor: '#409eff',
        labelShow: true,
        labelColor: '#2c3a4b',
        labelSize: 13,
        mainLight: 1.6,
        ambientLight: 0.5,
    },
}

export default {
    name: 'Map3DAttr',
    components: { CommonAttr, PresetPicker },
    data() {
        return {
            activeName: 'style',
            // colors 依次是 描边 / 区域 / 高亮,给缩略图用
            presets: [
                { value: 'mapblue', label: '3D 地图蓝', thumb: 'map', colors: ['#a9dbff', '#6089d1', '#ddb84c'], bg: '#0b1c33' },
                { value: 'mapgold', label: '深蓝描金', thumb: 'map', colors: ['#ddb84c', '#20375c', '#ffe9a8'], bg: '#0a1526' },
                { value: 'mapnight', label: '暗夜紫', thumb: 'map', colors: ['#a78bfa', '#3a2b5f', '#ffd166'], bg: '#150d2b' },
                { value: 'mapteal', label: '青绿', thumb: 'map', colors: ['#5ee7d0', '#1f4a45', '#d7f7a3'], bg: '#04180f' },
                { value: 'maplight', label: '浅色', thumb: 'map', colors: ['#ffffff', '#e6eef9', '#409eff'], bg: '#f4f7fb' },
            ],
            predefineColors: [
                '#6089d1',
                '#a9dbff',
                '#ddb84c',
                '#20375c',
                '#3a2b5f',
                '#a78bfa',
                '#1f4a45',
                '#5ee7d0',
                '#e6eef9',
                '#ffffff',
                '#409eff',
                '#2b3648',
            ],
        }
    },
    computed: {
        propValue() {
            return this.$store.state.curComponent.propValue
        },
        isRealistic() {
            return this.propValue.shading === 'realistic'
        },
    },
    methods: {
        applyPreset(value) {
            const preset = PRESETS[value]
            if (!preset) return
            Object.keys(preset).forEach(key => {
                this.$set(this.propValue, key, preset[key])
            })
            // 记下来,重开大屏时下拉框还能显示上次选的风格
            this.$set(this.propValue, 'presetStyle', value)
            this.$store.commit('recordSnapshot')
        },
    },
}
</script>

<style lang="scss" scoped>
.more-form {
    ::v-deep(.el-form-item) {
        margin-bottom: 0 !important;
        padding: 5px 0;

        .el-form-item__content {
            display: flex;
            flex-direction: row-reverse;
        }
    }
}
</style>
