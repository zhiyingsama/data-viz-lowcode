<template>
    <div class="attr-list">
        <CommonAttr />
        <el-collapse v-model="activeName" accordion>
            <el-collapse-item title="地球风格" name="globe">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <PresetPicker :value="propValue.presetStyle" :presets="presets" @change="applyPreset" />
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
            <el-collapse-item title="3D 柱状图" name="bars">
                <el-form class="more-form" label-position="left" label-width="100px">
                    <el-form-item label="显示柱状图:">
                        <el-switch v-model="propValue.showBars" />
                    </el-form-item>
                    <template v-if="propValue.showBars">
                        <el-form-item label="柱颜色:">
                            <el-color-picker v-model="propValue.barColor" :predefine="predefineColors" show-alpha />
                        </el-form-item>
                        <el-form-item label="柱大小:">
                            <el-input-number v-model.number="propValue.barSize" :step="0.1" :min="0.1" :max="5" />
                        </el-form-item>
                        <el-form-item label="最小高度:">
                            <el-input-number v-model.number="propValue.barMinHeight" :step="0.1" :min="0" :max="5" />
                        </el-form-item>
                        <el-form-item label="品牌名:">
                            <el-switch v-model="propValue.barLabelShow" />
                        </el-form-item>
                        <el-form-item v-if="propValue.barLabelShow" label="标签字号:">
                            <el-input-number v-model.number="propValue.barLabelSize" :step="1" :min="6" :max="30" />
                        </el-form-item>
                        <el-form-item label="国家名:">
                            <el-switch v-model="propValue.showCountryLabels" />
                        </el-form-item>
                        <el-form-item v-if="propValue.showCountryLabels" label="国家字号:">
                            <el-input-number v-model.number="propValue.countryLabelSize" :step="1" :min="6" :max="30" />
                        </el-form-item>
                    </template>
                    <el-form-item label="柱数据:">
                        <el-input :value="barsText" type="textarea" :rows="6" placeholder="[{ &quot;name&quot;: &quot;大众&quot;, &quot;lng&quot;: 10, &quot;lat&quot;: 51, &quot;value&quot;: 12 }]" @change="applyBars" />
                    </el-form-item>
                    <el-form-item label="国家标签:">
                        <el-input :value="countryLabelsText" type="textarea" :rows="4" placeholder="[{ &quot;name&quot;: &quot;德国&quot;, &quot;lng&quot;: 10, &quot;lat&quot;: 51 }]" @change="applyCountryLabels" />
                    </el-form-item>
                    <p class="bar-tip">value 就是柱子的高度(地球上一格约等于 1 个单位),lng/lat 是真实经纬度。</p>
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
                    <el-form-item label="海岸线粗细:">
                        <el-input-number v-model.number="propValue.borderWidth" :step="1" :min="0" :max="20" />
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
import PresetPicker from '@/custom-component/common/PresetPicker'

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
    // 写实海洋:海洋用深海蓝 + 洋流噪声,陆地带地形配色,海岸线不加粗,
    // 整体压暗环境光,让球体自己在深色大屏里发亮
    ocean: {
        shading: 'realistic',
        palette: 'satellite',
        environment: '#071726',
        mainLight: 1.15,
        ambientLight: 0.72,
        roughness: 0.85,
        metalness: 0.05,
        oceanColor: '#0a3358',
        landColor: '#4f7d52',
        borderColor: 'rgba(255,255,255,0.3)',
        borderWidth: 4,
        gridStep: 0,
        distance: 235,
        minDistance: 120,
        maxDistance: 400,
        showGraticule: false,
        showBars: true,
        barColor: '#7bffcf',
        barSize: 1.6,
        barMinHeight: 0.25,
        barLabelShow: true,
        barLabelSize: 9,
        showCountryLabels: true,
        countryLabelSize: 12,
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
    // 下面两套取自 ECharts-GL 3D 地图的配色：面 #6089d1 / 描边 #a9dbff / 高亮 #ddb84c。
    // 地球没有「单省悬停高亮」这回事，所以金色只能落在海岸线和经纬网上。
    // 原示例里 boxWidth: 80 是为了让地图完整落在视口内，换成球就是把 distance 拉远，
    // 默认 200 会让赤道两侧被裁掉。
    mapblue: {
        shading: 'lambert',
        palette: 'tech',
        environment: '#040b1a',
        // 默认的 2.5/1.2 会把 #6089d1 直接曝成白色,这里按实测值压到 0.85 左右
        mainLight: 0.85,
        ambientLight: 0.85,
        oceanColor: '#0b1c33',
        landColor: '#6089d1',
        borderColor: '#a9dbff',
        borderWidth: 8,
        gridStep: 0,
        gridColor: 'rgba(169, 219, 255, 0.14)',
        distance: 240,
        minDistance: 120,
        maxDistance: 400,
        showGraticule: false,
    },
    mapgold: {
        shading: 'lambert',
        palette: 'tech',
        environment: '#04101f',
        mainLight: 0.85,
        ambientLight: 0.85,
        oceanColor: '#0a1a2e',
        landColor: '#6089d1',
        borderColor: '#ddb84c',
        borderWidth: 8,
        gridStep: 30,
        gridColor: 'rgba(221, 184, 76, 0.18)',
        distance: 240,
        minDistance: 120,
        maxDistance: 400,
        showGraticule: false,
    },
}

export default {
    name: 'GlobeAttr',
    components: { CommonAttr, PresetPicker },
    data() {
        return {
            activeName: 'globe',
            // colors 依次是 海岸线 / 陆地 / 经纬线,给缩略图用
            presets: [
                { value: 'tech', label: '科技蓝', thumb: 'globe', colors: ['rgba(255,255,255,.45)', '#1a6a9a', 'rgba(255,255,255,.3)'], bg: '#0a2a4a' },
                { value: 'metal', label: '暗黑金属', thumb: 'globe', colors: ['rgba(150,190,255,.45)', '#42658c', 'rgba(200,220,255,.3)'], bg: '#14263d' },
                { value: 'earth', label: '写实地球', thumb: 'globe', colors: ['rgba(255,255,255,.35)', '#4f7d52', 'rgba(255,255,255,.3)'], bg: '#12406e' },
                { value: 'ocean', label: '写实海洋', thumb: 'globe', colors: ['rgba(255,255,255,.3)', '#4f7d52', 'rgba(120,200,240,.35)'], bg: '#0b3d6b' },
                { value: 'simple', label: '扁平简约', thumb: 'globe', colors: ['rgba(255,255,255,.25)', '#4a90d9', 'rgba(255,255,255,.25)'], bg: '#123456' },
                { value: 'mapblue', label: '3D 地图蓝', thumb: 'globe', colors: ['#a9dbff', '#6089d1', 'rgba(169,219,255,.35)'], bg: '#0b1c33' },
                { value: 'mapgold', label: '3D 地图金', thumb: 'globe', colors: ['#ddb84c', '#6089d1', 'rgba(221,184,76,.45)'], bg: '#0a1a2e' },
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
                '#6089d1',
                '#a9dbff',
                '#ddb84c',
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
        // 用 JSON 文本框而不是给「柱子」写一套表单:数据是几十上百个点,表单根本编辑不动
        barsText() {
            const bars = this.propValue.bars || []
            return bars.length ? JSON.stringify(bars) : ''
        },
        countryLabelsText() {
            const labels = this.propValue.countryLabels || []
            return labels.length ? JSON.stringify(labels) : ''
        },
    },
    methods: {
        applyBars(value) {
            this.setJSON('bars', value, '柱数据')
        },
        applyCountryLabels(value) {
            this.setJSON('countryLabels', value, '国家标签')
        },
        setJSON(key, value, label) {
            const text = String(value || '').trim()
            if (!text) {
                this.$set(this.propValue, key, [])
                this.$store.commit('recordSnapshot')
                return
            }
            try {
                const parsed = JSON.parse(text)
                if (!Array.isArray(parsed)) {
                    throw new Error('not array')
                }
                this.$set(this.propValue, key, parsed)
                this.$store.commit('recordSnapshot')
            } catch (e) {
                // 解析失败保留原来的数据,只提示 —— 输错一个逗号不该把整份数据清空
                this.$message.error(`${label}不是合法的 JSON 数组,已保留原数据`)
            }
        },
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

.bar-tip {
    margin: 6px 0 0;
    color: #909399;
    font-size: 12px;
    line-height: 1.5;
}
</style>