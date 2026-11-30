<template>
    <div class="attr-list">
        <CommonAttr />
        <el-collapse v-model="activeName" accordion>
            <el-collapse-item title="海洋底色" name="ocean">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <PresetPicker :value="propValue.presetStyle" :presets="presets" @change="applyPreset" />
                    <el-form-item label="海面光照:">
                        <el-color-picker v-model="propValue.oceanColor" :predefine="predefineColors" />
                    </el-form-item>
                    <el-form-item label="渐变中心:">
                        <el-color-picker v-model="propValue.bgFrom" :predefine="predefineColors" />
                    </el-form-item>
                    <el-form-item label="渐变边缘:">
                        <el-color-picker v-model="propValue.bgTo" :predefine="predefineColors" />
                    </el-form-item>
                    <el-form-item label="实体海面:">
                        <el-switch v-model="propValue.showGround" />
                    </el-form-item>
                    <el-form-item v-if="propValue.showGround" label="海面颜色:">
                        <el-color-picker v-model="propValue.oceanColor" :predefine="predefineColors" />
                    </el-form-item>
                </el-form>
            </el-collapse-item>
            <el-collapse-item title="地图风格" name="style">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <el-form-item label="区域高度:">
                        <el-input-number v-model.number="propValue.regionHeight" :step="0.2" :min="0" :max="10" />
                    </el-form-item>
                    <el-form-item label="陆颜色:">
                        <el-color-picker v-model="propValue.landColor" :predefine="predefineColors" />
                    </el-form-item>
                    <el-form-item label="描边颜色:">
                        <el-color-picker v-model="propValue.borderColor" :predefine="predefineColors" show-alpha />
                    </el-form-item>
                    <el-form-item label="描边宽度:">
                        <el-input-number v-model.number="propValue.borderWidth" :step="0.1" :min="0" :max="3" />
                    </el-form-item>
                    <el-form-item label="不透明度:">
                        <el-input-number v-model.number="propValue.opacity" :step="0.05" :min="0.1" :max="1" />
                    </el-form-item>
                    <el-form-item label="悬停高亮:">
                        <el-color-picker v-model="propValue.emphasisColor" :predefine="predefineColors" />
                    </el-form-item>
                </el-form>
            </el-collapse-item>
            <el-collapse-item title="柱状图" name="bars">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <el-form-item label="显示柱子:">
                        <el-switch v-model="propValue.showBars" />
                    </el-form-item>
                    <template v-if="propValue.showBars">
                        <el-form-item label="按销量分档:">
                            <el-switch v-model="propValue.useVisualMap" />
                        </el-form-item>
                        <template v-if="propValue.useVisualMap">
                            <el-form-item label="分档上限:">
                                <el-input-number v-model.number="propValue.visualMax" :step="1" :min="1" />
                            </el-form-item>
                        </template>
                        <template v-else>
                            <el-form-item label="柱颜色:">
                                <el-color-picker v-model="propValue.barColor" :predefine="predefineColors" show-alpha />
                            </el-form-item>
                            <el-form-item label="柱不透明:">
                                <el-input-number v-model.number="propValue.barOpacity" :step="0.05" :min="0.1" :max="1" />
                            </el-form-item>
                        </template>
                        <el-form-item label="柱大小:">
                            <el-input-number v-model.number="propValue.barSize" :step="0.1" :min="0.2" :max="6" />
                        </el-form-item>
                        <el-form-item label="高度倍数:">
                            <el-input-number v-model.number="propValue.barHeightScale" :step="0.1" :min="0.1" :max="10" />
                        </el-form-item>
                        <el-form-item label="最小高度:">
                            <el-input-number v-model.number="propValue.barMinHeight" :step="0.1" :min="0" :max="6" />
                        </el-form-item>
                        <el-form-item label="品牌名:">
                            <el-switch v-model="propValue.barLabelShow" />
                        </el-form-item>
                        <el-form-item v-if="propValue.barLabelShow" label="标签字号:">
                            <el-input-number v-model.number="propValue.barLabelSize" :step="1" :min="6" :max="30" />
                        </el-form-item>
                    </template>
                    <el-form-item label="柱数据:">
                        <el-input :value="barsText" type="textarea" :rows="8" placeholder="[{ &quot;name&quot;: &quot;大众&quot;, &quot;lng&quot;: 10, &quot;lat&quot;: 51, &quot;value&quot;: 18 }]" @change="applyBars" />
                    </el-form-item>
                    <p class="bar-tip">每个点一根柱子:lng / lat 是真实经纬度,value 决定柱高(和「分档上限」一起决定颜色)。</p>
                </el-form>
            </el-collapse-item>
            <el-collapse-item title="视角" name="view">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <el-form-item label="距离:">
                        <el-input-number v-model.number="propValue.distance" :step="5" :min="30" :max="300" />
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

// 预设一次性写入配色 + 视角 + 光照。ocean 就是「写实海洋」那套:
// 深海底板 + 中间亮的径向渐变 + 写实陆地绿,柱子上色交给 visualMap。
const PRESETS = {
    ocean: {
        oceanColor: '#071d33',
        bgFrom: '#0e4f80',
        bgTo: '#010a14',
        landColor: '#3f6b4a',
        borderColor: 'rgba(180, 226, 255, 0.35)',
        borderWidth: 0.4,
        emphasisColor: '#ddb84c',
        regionHeight: 1.6,
        boxWidth: 140,
        boxDepth: 100,
        shading: 'lambert',
        mainLight: 1.35,
        ambientLight: 0.55,
        lightAlpha: 30,
        lightBeta: 20,
        distance: 110,
        alpha: 38,
        beta: 0,
        autoRotate: false,
        minDistance: 100,
        maxDistance: 140,
        panSensitivity: 0,
    },
    deepsea: {
        oceanColor: '#031322',
        bgFrom: '#083055',
        bgTo: '#010a12',
        landColor: '#2f5d78',
        borderColor: 'rgba(120, 200, 255, 0.4)',
        borderWidth: 0.5,
        emphasisColor: '#5ee7d0',
        regionHeight: 2,
        shading: 'lambert',
        mainLight: 1.1,
        ambientLight: 0.5,
        lightAlpha: 35,
        lightBeta: 25,
        distance: 74,
        alpha: 44,
        beta: 0,
        postEffect: true,
        bloom: true,
    },
    sunset: {
        oceanColor: '#12203a',
        bgFrom: '#2a4a75',
        bgTo: '#0a1220',
        landColor: '#8a6b45',
        borderColor: 'rgba(255, 214, 150, 0.4)',
        borderWidth: 0.5,
        emphasisColor: '#ffd166',
        regionHeight: 1.6,
        shading: 'realistic',
        roughness: 0.6,
        metalness: 0.15,
        mainLight: 1.5,
        ambientLight: 0.5,
        lightAlpha: 25,
        lightBeta: 35,
        distance: 78,
        alpha: 40,
        beta: 0,
    },
}

export default {
    name: 'WorldBar3DAttr',
    components: { CommonAttr, PresetPicker },
    data() {
        return {
            activeName: 'ocean',
            // colors 依次是 描边 / 陆地 / 海面,给缩略图用
            presets: [
                { value: 'ocean', label: '写实海洋', thumb: 'map', colors: ['rgba(180,226,255,.35)', '#4e7c52', '#0d4a7a'], bg: '#071d33' },
                { value: 'deepsea', label: '深海蓝', thumb: 'map', colors: ['rgba(120,200,255,.4)', '#2f5d78', '#083055'], bg: '#031322' },
                { value: 'sunset', label: '落日金', thumb: 'map', colors: ['rgba(255,214,150,.4)', '#8a6b45', '#2a4a75'], bg: '#12203a' },
            ],
            predefineColors: [
                '#071d33',
                '#0d4a7a',
                '#02101d',
                '#083055',
                '#010a12',
                '#4e7c52',
                '#2f5d78',
                '#8a6b45',
                '#5fd6a4',
                '#e8d16a',
                '#f5a13c',
                '#ef5b3f',
                '#ddb84c',
                '#5ee7d0',
                '#ffffff',
                'rgba(180, 226, 255, 0.35)',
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
        // 几十上百个点,给表单反而更难编辑
        barsText() {
            const bars = this.propValue.bars || []
            return bars.length ? JSON.stringify(bars) : ''
        },
    },
    methods: {
        applyBars(value) {
            const text = String(value || '').trim()
            if (!text) {
                this.$set(this.propValue, 'bars', [])
                this.$store.commit('recordSnapshot')
                return
            }
            try {
                const parsed = JSON.parse(text)
                if (!Array.isArray(parsed)) {
                    throw new Error('not array')
                }
                this.$set(this.propValue, 'bars', parsed)
                this.$store.commit('recordSnapshot')
            } catch (e) {
                // 解析失败保留原数据,输错一个逗号不该把整份数据清空
                this.$message.error('柱数据不是合法的 JSON 数组,已保留原数据')
            }
        },
        applyPreset(value) {
            const preset = PRESETS[value]
            if (!preset) return
            Object.keys(preset).forEach(key => {
                this.$set(this.propValue, key, preset[key])
            })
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

.bar-tip {
    margin: 6px 0 0;
    color: #909399;
    font-size: 12px;
    line-height: 1.5;
}
</style>
