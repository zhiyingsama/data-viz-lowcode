<template>
    <div :class="{ 'attr-container': theme == 'light', 'attr-container-dark': theme == 'dark' }">
        <p class="title">画布设置</p>
        <el-form style="padding: 20px">
            <el-form-item v-for="(key, index) in Object.keys(options)" :key="index" :label="options[key]">
                <template v-if="isIncludesColor(key)">
                    <div class="color-line">
                        <el-color-picker v-model="canvasStyleData[key]" :predefine="predefineColors" show-alpha @change="changeColor"></el-color-picker>
                        <span class="color-value">{{ canvasStyleData[key] || '未设置' }}</span>
                    </div>
                    <!-- 背景色额外给一组 RGB 数值，色板取不准的时候直接填数 -->
                    <div v-if="key == 'backgroundColor'" class="rgb-line">
                        <span class="rgb-tag">R</span>
                        <el-input-number :value="rgb.r" :min="0" :max="255" :controls="false" @change="val => setChannel('r', val)" />
                        <span class="rgb-tag">G</span>
                        <el-input-number :value="rgb.g" :min="0" :max="255" :controls="false" @change="val => setChannel('g', val)" />
                        <span class="rgb-tag">B</span>
                        <el-input-number :value="rgb.b" :min="0" :max="255" :controls="false" @change="val => setChannel('b', val)" />
                    </div>
                </template>
                <el-input-number v-else-if="key == 'opacity'" v-model.number="canvasStyleData[key]" :step="0.1" :max="1" :min="0" />
                <el-select v-else-if="key == 'url'" v-model="canvasStyleData[key]" placeholder="选择素材库里的图片" @change="changeurl">
                    <el-option v-for="item in themeList" :key="item.key" :label="item.label" :value="item.key"> </el-option>
                </el-select>
                <el-input v-else v-model.number="canvasStyleData[key]" type="number" />
            </el-form-item>
        </el-form>
    </div>
</template>

<script>
import { mapState } from 'vuex'
import { assetList, assetUrl } from '@/api/resource'

/** 把 '#000' / '#1a2b3c' / 'rgb(1,2,3)' / 'rgba(1,2,3,.5)' 拆成通道值 */
function clampChannel(v) {
    const n = Number(v)
    if (!Number.isFinite(n)) {
        return 0
    }
    return Math.min(255, Math.max(0, Math.round(n)))
}

function parseColor(input) {
    const fallback = { r: 0, g: 0, b: 0, a: 1 }
    if (!input || typeof input !== 'string') {
        return fallback
    }
    const value = input.trim().toLowerCase()
    if (value.charAt(0) === '#') {
        let hex = value.slice(1)
        // #abc / #abcd 先补成 6 / 8 位
        if (hex.length === 3 || hex.length === 4) {
            hex = hex.split('').map(c => c + c).join('')
        }
        if (hex.length !== 6 && hex.length !== 8) {
            return fallback
        }
        const num = i => parseInt(hex.slice(i, i + 2), 16)
        if (!Number.isFinite(num(0)) || !Number.isFinite(num(2)) || !Number.isFinite(num(4))) {
            return fallback
        }
        return {
            r: num(0),
            g: num(2),
            b: num(4),
            a: hex.length === 8 ? Math.round((num(6) / 255) * 100) / 100 : 1,
        }
    }
    const match = value.match(/^rgba?\(([^)]+)\)$/)
    if (match) {
        const parts = match[1].split(/[,\s/]+/).filter(Boolean)
        if (parts.length >= 3) {
            return {
                r: clampChannel(parseFloat(parts[0])),
                g: clampChannel(parseFloat(parts[1])),
                b: clampChannel(parseFloat(parts[2])),
                a: parts.length >= 4 ? Math.min(1, Math.max(0, parseFloat(parts[3]) || 0)) : 1,
            }
        }
    }
    return fallback
}

/** 通道值拼回 CSS 颜色；保留原来的透明度 */
function toCss(color) {
    const r = clampChannel(color.r)
    const g = clampChannel(color.g)
    const b = clampChannel(color.b)
    const a = color.a === undefined ? 1 : Math.min(1, Math.max(0, color.a))
    if (a < 1) {
        return `rgba(${r}, ${g}, ${b}, ${a})`
    }
    const hex = v => v.toString(16).padStart(2, '0')
    return `#${hex(r)}${hex(g)}${hex(b)}`
}

export default {
    data() {
        return {
            options: {
                // color: '颜色',
                url: '主题',
                backgroundColor: '背景色',
                opacity: '不透明度',
                // fontSize: '字体大小',
            },
            // 「核心版」原来写死了 xingkong.png / lanse.png，两张图早就删了。
            // 现在直接读素材库：上传的每张背景图都会出现在这个下拉里。
            themeList: [{ label: '纯色背景', key: '' }],
            // 预定义颜色
            predefineColors: [
                '#ff4500',
                '#ff8c00',
                '#ffd700',
                '#90ee90',
                '#00ced1',
                '#1e90ff',
                '#c71585',
                'rgba(255, 69, 0, 0.68)',
                'rgb(255, 120, 0)',
                'hsv(51, 100, 98)',
                'hsva(120, 40, 94, 0.5)',
                'hsl(181, 100%, 37%)',
                'hsla(209, 100%, 56%, 0.73)',
                '#c7158577',
            ],
        }
    },
    computed: {
        ...mapState(['canvasStyleData']),
        theme() {
            return this.$store.state.theme
        },
        // 当前背景色拆成的 R/G/B，色板改了这里会自动跟着变
        rgb() {
            return parseColor(this.canvasStyleData && this.canvasStyleData.backgroundColor)
        },
    },
    mounted() {
        this.loadThemes()
    },
    methods: {
        loadThemes() {
            assetList({})
                .then((res) => {
                    const options = (res.data || []).map(item => ({
                        label: item.name,
                        // 素材地址是相对路径，必须过 assetUrl 拼上后端域名
                        key: assetUrl(item.url),
                    }))
                    this.themeList = [{ label: '纯色背景', key: '' }].concat(options)
                })
                .catch(() => {
                    // 后端没起来时只留纯色，别让下拉空着
                    this.themeList = [{ label: '纯色背景', key: '' }]
                })
        },
        isIncludesColor(str) {
            return str.toLowerCase().includes('color')
        },
        changeurl() {
            this.canvasStyleData.backgroundColor = ''
        },
        changeColor() {
            this.canvasStyleData.url = ''
        },
        // 单独改一个通道：保留另两个通道和透明度
        setChannel(channel, value) {
            const next = { ...parseColor(this.canvasStyleData.backgroundColor) }
            next[channel] = clampChannel(value)
            this.canvasStyleData.backgroundColor = toCss(next)
            this.canvasStyleData.url = ''
        },
    },
}
</script>

<style lang="scss">
.attr-container {
    .title {
        text-align: center;
        margin-bottom: 10px;
        height: 40px;
        line-height: 40px;
        border-bottom: 1px solid #dcdfe6;
        font-size: 14px;
        font-weight: 500;
        color: #000;
    }
}
.attr-container-dark {
    .title {
        text-align: center;
        margin-bottom: 10px;
        height: 40px;
        line-height: 40px;
        border-bottom: 2px solid rgba(100, 96, 96, 0.678);
        font-size: 14px;
        font-weight: 500;
        color: #fff;
    }
}

.color-line {
    display: flex;
    align-items: center;
}

.color-value {
    margin-left: 8px;
    color: #909399;
    font-size: 12px;
    word-break: break-all;
}

.rgb-line {
    display: flex;
    align-items: center;
    margin-top: 8px;
}

.rgb-tag {
    margin: 0 4px 0 8px;
    color: #909399;
    font-size: 12px;
}

.rgb-tag:first-child {
    margin-left: 0;
}

.rgb-line .el-input-number {
    width: 58px;
}

.rgb-line .el-input-number .el-input__inner {
    padding: 0 4px;
    text-align: center;
}
</style>
