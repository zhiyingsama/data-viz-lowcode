<!--
 * description: 预设风格的迷你示意图
 * 说明: 纯内联 SVG,按预设自带的颜色现画,不依赖图片资源,
 *       所以改配色时缩略图会自动跟着变。
 *       type 决定画什么形状,colors 是这组预设的颜色。
-->
<template>
    <div class="preset-thumb" :style="{ backgroundColor: bg }">
        <svg viewBox="0 0 100 66" preserveAspectRatio="xMidYMid meet">
            <!-- 柱状图 -->
            <g v-if="type === 'bar'">
                <rect x="14" y="38" width="13" height="20" rx="2" :fill="c(0)" />
                <rect x="33" y="26" width="13" height="32" rx="2" :fill="c(1)" />
                <rect x="52" y="16" width="13" height="42" rx="2" :fill="c(2)" />
                <rect x="71" y="30" width="13" height="28" rx="2" :fill="c(3)" />
                <line x1="8" y1="58" x2="92" y2="58" :stroke="axis" stroke-width="1" />
            </g>

            <!-- 折线图 -->
            <g v-else-if="type === 'line'">
                <polyline points="10,46 30,34 50,40 70,20 90,28" fill="none" :stroke="c(0)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
                <polygon points="10,46 30,34 50,40 70,20 90,28 90,58 10,58" :fill="c(0)" opacity=".14" />
                <circle cx="70" cy="20" r="3" :fill="c(1)" />
            </g>

            <!-- 饼图 -->
            <g v-else-if="type === 'pie'">
                <path d="M50,33 L50,3 A30,30 0 0 1 75.98,48 Z" :fill="c(0)" />
                <path d="M50,33 L75.98,48 A30,30 0 0 1 24.02,48 Z" :fill="c(1)" />
                <path d="M50,33 L24.02,48 A30,30 0 0 1 50,3 Z" :fill="c(2)" />
            </g>

            <!-- 圆环图 -->
            <g v-else-if="type === 'ring'">
                <circle cx="50" cy="33" r="24" fill="none" :stroke="c(0)" stroke-width="12" stroke-dasharray="48 200" transform="rotate(-90 50 33)" />
                <circle cx="50" cy="33" r="24" fill="none" :stroke="c(1)" stroke-width="12" stroke-dasharray="40 200" :stroke-dashoffset="-48" transform="rotate(-90 50 33)" />
                <circle cx="50" cy="33" r="24" fill="none" :stroke="c(2)" stroke-width="12" stroke-dasharray="60 200" :stroke-dashoffset="-88" transform="rotate(-90 50 33)" />
            </g>

            <!-- 地球 -->
            <g v-else-if="type === 'globe'">
                <circle cx="50" cy="33" r="26" :fill="c(1)" />
                <ellipse cx="50" cy="33" rx="26" ry="10" fill="none" :stroke="c(2)" stroke-width="1.2" opacity=".85" />
                <ellipse cx="50" cy="33" rx="11" ry="26" fill="none" :stroke="c(2)" stroke-width="1.2" opacity=".85" />
                <circle cx="50" cy="33" r="26" fill="none" :stroke="c(0)" stroke-width="1.6" />
            </g>

            <!-- 文字 -->
            <g v-else-if="type === 'text'">
                <text x="12" y="30" :fill="c(0)" font-size="20" font-weight="700" font-family="Arial, sans-serif">Aa</text>
                <rect x="12" y="38" width="58" height="5" rx="2.5" :fill="c(1)" opacity=".75" />
                <rect x="12" y="48" width="38" height="5" rx="2.5" :fill="c(1)" opacity=".45" />
            </g>

            <!-- 按钮 -->
            <g v-else-if="type === 'button'">
                <rect x="14" y="18" width="72" height="30" rx="15" :fill="c(0)" />
                <rect x="34" y="30" width="32" height="6" rx="3" :fill="c(1)" />
            </g>

            <!-- 表格 -->
            <g v-else-if="type === 'table'">
                <rect x="10" y="12" width="80" height="12" rx="2" :fill="c(0)" opacity=".9" />
                <rect x="10" y="28" width="80" height="6" rx="2" :fill="c(1)" opacity=".55" />
                <rect x="10" y="38" width="80" height="6" rx="2" :fill="c(1)" opacity=".35" />
                <rect x="10" y="48" width="80" height="6" rx="2" :fill="c(1)" opacity=".55" />
            </g>

            <!-- 形状 / 色块 -->
            <g v-else-if="type === 'shape'">
                <rect x="16" y="14" width="68" height="38" rx="8" :fill="c(0)" :stroke="c(1)" stroke-width="2" />
                <circle cx="50" cy="33" r="9" :fill="c(2)" opacity=".85" />
            </g>

            <!-- 边框 -->
            <g v-else-if="type === 'frame'">
                <rect x="8" y="8" width="84" height="50" rx="4" :fill="c(2)" opacity=".28" :stroke="c(1)" stroke-width="1" />
                <path d="M8,20 L8,8 L22,8" fill="none" :stroke="c(0)" stroke-width="3" stroke-linecap="round" />
                <path d="M92,20 L92,8 L78,8" fill="none" :stroke="c(0)" stroke-width="3" stroke-linecap="round" />
                <path d="M8,46 L8,58 L22,58" fill="none" :stroke="c(0)" stroke-width="3" stroke-linecap="round" />
                <path d="M92,46 L92,58 L78,58" fill="none" :stroke="c(0)" stroke-width="3" stroke-linecap="round" />
            </g>

            <!-- 装饰条 -->
            <g v-else-if="type === 'deco'">
                <rect x="8" y="26" width="84" height="14" rx="7" :fill="c(0)" opacity=".22" />
                <rect x="8" y="29" width="84" height="8" rx="4" :fill="c(0)" />
                <circle cx="14" cy="33" r="4" :fill="c(1)" />
                <circle cx="86" cy="33" r="4" :fill="c(1)" />
            </g>

            <!-- 3D 地图 -->
            <g v-else-if="type === 'map'">
                <!-- 底座厚度 -->
                <polygon points="12,42 44,24 88,28 56,46" :fill="c(1)" opacity=".38" :stroke="c(0)" stroke-width=".8" />
                <!-- 台面 -->
                <polygon points="12,36 44,18 88,22 56,40" :fill="c(1)" :stroke="c(0)" stroke-width="1.2" />
                <!-- 分区线 -->
                <path d="M28,27 L72,31 M44,18 L56,40 M60,24 L44,34 M30,33 L62,37" fill="none" :stroke="c(0)" stroke-width=".7" opacity=".6" />
                <!-- 悬停高亮的那一块 -->
                <polygon points="62,28.5 76,30.5 70,37 56,35" :fill="c(2)" opacity=".95" />
            </g>

            <!-- 兜底:三道色条 -->
            <g v-else>
                <rect x="10" y="20" width="80" height="8" rx="4" :fill="c(0)" />
                <rect x="10" y="32" width="60" height="8" rx="4" :fill="c(1)" />
                <rect x="10" y="44" width="40" height="8" rx="4" :fill="c(2)" />
            </g>
        </svg>
    </div>
</template>

<script>
const FALLBACK = ['#4fc3f7', '#7e57c2', '#26a69a', '#ffca28']

export default {
    name: 'PresetThumb',
    props: {
        type: {
            type: String,
            default: 'palette',
        },
        colors: {
            type: Array,
            default: () => [],
        },
        bg: {
            type: String,
            default: 'rgba(255, 255, 255, 0.06)',
        },
        axis: {
            type: String,
            default: 'rgba(255, 255, 255, 0.35)',
        },
    },
    methods: {
        c(index) {
            return this.colors[index] || FALLBACK[index % FALLBACK.length]
        },
    },
}
</script>

<style lang="scss" scoped>
.preset-thumb {
    width: 100%;
    height: 44px;
    border-radius: 4px;
    overflow: hidden;

    svg {
        display: block;
        width: 100%;
        height: 100%;
    }
}
</style>
