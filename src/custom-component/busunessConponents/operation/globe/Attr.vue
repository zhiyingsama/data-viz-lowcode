<template>
    <div class="attr-list">
        <CommonAttr />
        <el-collapse v-model="activeName" accordion>
            <el-collapse-item title="地球风格" name="globe">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <el-form-item label="预设风格:">
                        <el-select :value="preset" @change="applyPreset">
                            <el-option v-for="item in presets" :key="item.value" :label="item.label" :value="item.value" />
                        </el-select>
                    </el-form-item>
                    <el-form-item label="自转:">
                        <el-switch v-model="propValue.autoRotate" />
                    </el-form-item>
                    <el-form-item label="自转速度:">
                        <el-input-number v-model.number="propValue.autoRotateSpeed" :step="1" :min="0" :max="50" />
                    </el-form-item>
                    <el-form-item label="视角距离:">
                        <el-input-number v-model.number="propValue.distance" :step="10" :min="100" />
                    </el-form-item>
                    <el-form-item label="最小距离:">
                        <el-input-number v-model.number="propValue.minDistance" :step="10" :min="10" />
                    </el-form-item>
                    <el-form-item label="最大距离:">
                        <el-input-number v-model.number="propValue.maxDistance" :step="10" :min="100" />
                    </el-form-item>
                    <el-form-item label="经纬网:">
                        <el-switch v-model="propValue.showGraticule" />
                    </el-form-item>
                </el-form>
            </el-collapse-item>
            <el-collapse-item title="光照" name="light">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <el-form-item label="环境色:">
                        <el-color-picker v-model="propValue.environment" :predefine="predefineColors" />
                    </el-form-item>
                    <el-form-item label="主光强度:">
                        <el-input-number v-model.number="propValue.mainLight" :step="0.1" :min="0" :max="5" />
                    </el-form-item>
                    <el-form-item label="环境光:">
                        <el-input-number v-model.number="propValue.ambientLight" :step="0.1" :min="0" :max="5" />
                    </el-form-item>
                    <template v-if="isRealistic">
                        <el-form-item label="粗糙度:">
                            <el-input-number v-model.number="propValue.roughness" :step="0.05" :min="0" :max="1" />
                        </el-form-item>
                        <el-form-item label="金属度:">
                            <el-input-number v-model.number="propValue.metalness" :step="0.05" :min="0" :max="1" />
                        </el-form-item>
                    </template>
                </el-form>
            </el-collapse-item>
            <el-collapse-item title="贴图颜色" name="texture">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <el-form-item label="贴图风格:">
                        <el-select v-model="propValue.palette">
                            <el-option label="科技扁平" value="tech" />
                            <el-option label="写实卫星" value="satellite" />
                        </el-select>
                    </el-form-item>
                    <el-form-item label="贴图地址:">
                        <el-input v-model="propValue.textureUrl" placeholder="可填真实地球照片 URL,留空则用绘制贴图" clearable />
                    </el-form-item>
                    <el-form-item label="海洋颜色:">
                        <el-color-picker v-model="propValue.oceanColor" :predefine="predefineColors" />
                    </el-form-item>
                    <el-form-item label="陆地颜色:">
                        <el-color-picker v-model="propValue.landColor" :predefine="predefineColors" />
                    </el-form-item>
                    <el-form-item label="海岸线:">
                        <el-color-picker v-model="propValue.borderColor" :predefine="predefineColors" show-alpha />
                    </el-form-item>
                    <el-form-item label="经纬网间隔:">
                        <el-input-number v-model.number="propValue.gridStep" :step="10" :min="0" :max="90" />
                    </el-form-item>
                    <el-form-item label="网格颜色:">
                        <el-color-picker v-model="propValue.gridColor" :predefine="predefineColors" show-alpha />
                    </el-form-item>
                </el-form>
            </el-collapse-item>
        </el-collapse>
    </div>
</template>

<script>
import CommonAttr from '@/custom-component/common/CommonAttr'

// 预设一次性写入多组参数,比逐项调着色方式直观得多
const PRESETS = {
    tech: {
        shading: 'lambert',
        palette: 'tech',
        environment: '#000011',
        mainLight: 2.5,
        ambientLight: 1.2,
        oceanColor: '#0a2a4a',
        landColor: '#1a6a9a',
        borderColor: 'rgba(255,255,255,0.45)',
    },
    metal: {
        shading: 'realistic',
        palette: 'tech',
        environment: '#5a6478',
        mainLight: 2.4,
        ambientLight: 1.2,
        roughness: 0.35,
        metalness: 0.5,
        oceanColor: '#14263d',
        landColor: '#42658c',
        borderColor: 'rgba(150,190,255,0.45)',
    },
    earth: {
        shading: 'realistic',
        palette: 'satellite',
        environment: '#9aa4b2',
        mainLight: 1.8,
        ambientLight: 1.2,
        roughness: 0.6,
        metalness: 0.1,
        oceanColor: '#12406e',
        landColor: '#4f7d52',
        borderColor: 'rgba(255,255,255,0.35)',
    },
    simple: {
        shading: 'color',
        palette: 'tech',
        environment: '#000000',
        mainLight: 1,
        ambientLight: 1,
        oceanColor: '#123456',
        landColor: '#4a90d9',
        borderColor: 'rgba(255,255,255,0.2)',
    },
}

export default {
    name: 'GlobeAttr',
    components: { CommonAttr },
    data() {
        return {
            activeName: 'globe',
            preset: 'tech',
            presets: [
                { label: '科技蓝', value: 'tech' },
                { label: '暗黑金属', value: 'metal' },
                { label: '写实地球', value: 'earth' },
                { label: '扁平简约', value: 'simple' },
            ],
            predefineColors: [
                '#0a2a4a',
                '#1a6a9a',
                '#0d1117',
                '#2b3648',
                '#1b3a5c',
                '#3d6b45',
                '#4a90d9',
                '#4fd2dd',
                '#ff4500',
                '#ffd700',
                '#90ee90',
                '#c71585',
                'rgba(255, 255, 255, 0.45)',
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
            this.preset = value
            Object.keys(preset).forEach(key => {
                this.propValue[key] = preset[key]
            })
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