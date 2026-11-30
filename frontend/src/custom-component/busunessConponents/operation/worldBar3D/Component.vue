<!--
 * description: 3D 世界地图柱状图
 * 说明: 基于 echarts-gl 的 geo3D + bar3D,把世界地图挤出成板块,再在各国经纬度上立柱子。
 *       配色走 ECharts 官方 3D 柱示例那套(visualMap 分档上色),底色改成写实海洋:
 *       深海底板 + 容器径向渐变,陆地按纬度给出写实的地形色。
 *       地图数据用本地 GeoJSON,不依赖任何在线地图服务。
-->
<template>
    <div class="wb3d-box" :style="boxStyle">
        <div ref="mychart" class="wb3d-chart" />
    </div>
</template>

<script>
import 'echarts-gl'
import * as echarts from 'echarts'
import worldGeo from '@/assets/map/world_geo.json'
import OnEvent from '@/custom-component/common/OnEvent'
import { throttle } from '@/utils/debounce.js'

// 和 Globe 组件分开注册名字,同一个 echarts 实例上注册同名地图会被后者覆盖
//
// 原始 GeoJSON 里俄罗斯、斐济、还有一块无名要素的环线横跨 ±180°(白令海峡一带)。
// 2D 地图库遇到这种环线会按"最短路径"处理,而 geo3D 是直接连线,于是整张地图上
// 会出现几条横贯东西的绿色长条。这里把环线首尾按经度连续展开(unroll),
// 再把越界的点夹回 ±180 —— 相当于沿日界线切一刀,视觉上只是边界变直,不会再穿帮。
function unrollRing(ring) {
    const out = []
    let offset = 0
    for (let i = 0; i < ring.length; i++) {
        const point = ring[i]
        if (i > 0) {
            const delta = point[0] - ring[i - 1][0]
            if (delta > 180) offset -= 360
            else if (delta < -180) offset += 360
        }
        let x = point[0] + offset
        if (x > 180) x = 180
        else if (x < -180) x = -180
        out.push([x, point[1]])
    }
    return out
}

function fixGeometry(geometry) {
    if (!geometry) return geometry
    if (geometry.type === 'Polygon') {
        return { ...geometry, coordinates: geometry.coordinates.map(unrollRing) }
    }
    if (geometry.type === 'MultiPolygon') {
        return {
            ...geometry,
            coordinates: geometry.coordinates.map(polygon => polygon.map(unrollRing)),
        }
    }
    return geometry
}

const fixedWorld = {
    ...worldGeo,
    features: (worldGeo.features || []).map(feature => ({
        ...feature,
        geometry: fixGeometry(feature.geometry),
    })),
}

echarts.registerMap('worldBar3D', fixedWorld)

// 品牌销量按档位配色:低→青蓝,高→橙红,和官方 3D 柱示例同一套色带
const RANGE_COLORS = ['#2f7fd0', '#33a8c7', '#5fd6a4', '#e8d16a', '#f5a13c', '#ef5b3f']

export default {
    name: 'WorldBar3D',
    extends: OnEvent,
    props: {
        propValue: {
            type: Object,
            default: () => {},
        },
        request: {
            type: Object,
            default: () => {},
        },
        element: {
            type: Object,
            default: () => {},
        },
    },
    data() {
        return {
            myChart: null,
            optionTimer: null,
        }
    },
    computed: {
        config() {
            return this.propValue || {}
        },
        // 只监听宽高,避免监听整个 style 造成卡顿
        changeW_and_H() {
            const { width, height } = this.element.style
            return { width, height }
        },
        // 写实海洋底色:中心亮、边缘暗的径向渐变,再叠一层海面高光,
        // 让地图像是浮在海面上,而不是贴在一块色板上
        boxStyle() {
            const { bgFrom = '#12679c', bgTo = '#01070d' } = this.config
            return {
                background: [
                    'radial-gradient(circle at 50% 28%, rgba(168, 224, 255, 0.16) 0%, rgba(168, 224, 255, 0) 42%)',
                    `radial-gradient(ellipse at 50% 42%, ${bgFrom} 0%, ${bgTo} 88%)`,
                ].join(', '),
            }
        },
    },
    watch: {
        changeW_and_H: {
            handler: throttle(function () {
                this.resize()
            }, 500),
            deep: true,
        },
        propValue: {
            deep: true,
            handler() {
                // 3D 场景重建比 2D 贵,把连续拖动滑块的改动合并成一次
                clearTimeout(this.optionTimer)
                this.optionTimer = setTimeout(this.render, 120)
            },
        },
    },
    mounted() {
        this.myChart = echarts.init(this.$refs.mychart)
        this.render()
        window.addEventListener('resize', this.resize)
    },
    beforeDestroy() {
        window.removeEventListener('resize', this.resize)
        clearTimeout(this.optionTimer)
        if (this.myChart) {
            this.myChart.dispose()
            this.myChart = null
        }
    },
    methods: {
        // 柱子数据:[{ name, lng, lat, value }] → bar3D 的 [lng, lat, value]
        buildSeries() {
            const {
                showBars = true,
                bars = [],
                barSize = 1.5,
                barMinHeight = 1.2,
                barColor = '#5fd6a4',
                barOpacity = 0.9,
                barLabelShow = true,
                barLabelSize = 11,
                barLabelColor = '#ffffff',
                barHeightScale = 4,
                useVisualMap = true,
            } = this.config

            if (!showBars || !Array.isArray(bars) || !bars.length) {
                return []
            }

            const valid = bars.filter(item => item && Number.isFinite(Number(item.lng)) && Number.isFinite(Number(item.lat)))
            if (!valid.length) {
                return []
            }

            const series = {
                type: 'bar3D',
                coordinateSystem: 'geo3D',
                data: valid.map(item => [Number(item.lng), Number(item.lat), (Number(item.value) || 0) * (Number(barHeightScale) || 1)]),
                barSize: Number(barSize) || 1,
                minHeight: Number(barMinHeight) || 0,
                shading: 'lambert',
                silent: false,
            }

            // 交给 visualMap 上色时不能给死颜色,否则整片柱子同色,分档就看不见了
            if (!useVisualMap) {
                series.itemStyle = { color: barColor, opacity: Number(barOpacity) }
            }

            if (barLabelShow) {
                series.label = {
                    show: true,
                    formatter: p => (valid[p.dataIndex] && valid[p.dataIndex].name) || '',
                    color: barLabelColor,
                    fontSize: Number(barLabelSize) || 11,
                    textShadowBlur: 4,
                    textShadowColor: 'rgba(0,0,0,0.85)',
                    position: 'top',
                }
            }

            return [series]
        },
        setOption() {
            if (!this.myChart) return

            const {
                regionHeight = 1.4,
                boxWidth = 140,
                boxDepth = 100,
                landColor = '#3f6b4a',
                borderColor = 'rgba(180, 226, 255, 0.35)',
                borderWidth = 0.4,
                opacity = 1,
                emphasisColor = '#ddb84c',
                shading = 'lambert',
                roughness = 0.7,
                metalness = 0.1,
                distance = 110,
                alpha = 38,
                beta = 0,
                autoRotate = false,
                autoRotateSpeed = 4,
                mainLight = 1.35,
                ambientLight = 0.55,
                lightAlpha = 30,
                lightBeta = 20,
                shadow = false,
                postEffect = false,
                bloom = false,
                oceanColor = '#071d33',
                showGround = false,
                useVisualMap = true,
                visualMax = 30,
                visualText = ['品牌销量', '低 → 高'],
            } = this.config

            const series = this.buildSeries()

            const material = shading === 'realistic'
                ? {
                    realisticMaterial: {
                        roughness: Number(roughness),
                        metalness: Number(metalness),
                    },
                }
                : {}
            const effect = postEffect
                ? {
                    postEffect: {
                        enable: true,
                        bloom: { enable: !!bloom, intensity: 0.1 },
                    },
                }
                : {}

            const maxValue = Math.max(Number(visualMax) || 0, ...(series[0] ? series[0].data.map(d => d[2]) : [1]))

            const option = {
                // 底色交给容器的 CSS 渐变,echarts 这一层保持透明
                backgroundColor: 'transparent',
                geo3D: {
                    map: 'worldBar3D',
                    shading,
                    regionHeight: Number(regionHeight),
                    // boxDepth 是场景的 Z 轴厚度,柱子高度是按它换算的。
                    // 不写死大一点的话,bar3D 的 value 26 只挤出几个像素,看着像没长起来。
                    boxDepth: Number(boxDepth) || 100,
                    boxWidth: Number(boxWidth) || 140,
                    boxHeight: 3,
                    itemStyle: {
                        color: landColor,
                        borderColor,
                        borderWidth: Number(borderWidth),
                        opacity: Number(opacity),
                    },
                    emphasis: {
                        itemStyle: { color: emphasisColor },
                    },
                    light: {
                        main: {
                            intensity: Number(mainLight),
                            shadow: !!shadow,
                            alpha: Number(lightAlpha),
                            beta: Number(lightBeta),
                        },
                        ambient: { intensity: Number(ambientLight) },
                    },
                    viewControl: {
                        target: [10, 20],
                        distance: Number(distance),
                        alpha: Number(alpha),
                        beta: Number(beta),
                        autoRotate: !!autoRotate,
                        autoRotateSpeed: Number(autoRotateSpeed),
                        // 限制缩放距离，防止拉太近/太远导致地图变形或飘出视口
                        minDistance: 100,
                        maxDistance: 140,
                        // echarts-gl 无原生平移边界，panSensitivity 设 0 禁用平移，
                        // 避免地图被拖出屏幕；rotateMouseButton 保留右键旋转
                        panMouseButton: 'left',
                        panSensitivity: 0,
                        rotateMouseButton: 'right',
                        zoomSensitivity: 1.4,
                    },
                    // 写实海洋:海面默认由容器的 CSS 渐变承担,需要一块实体水面时打开 showGround
                    groundPlane: {
                        show: !!showGround,
                        color: oceanColor,
                    },
                    temporalSuperSampling: { enable: true },
                    ...material,
                    ...effect,
                },
                series,
            }

            if (useVisualMap) {
                option.visualMap = {
                    min: 0,
                    max: maxValue,
                    calculable: false,
                    realtime: false,
                    inRange: { color: RANGE_COLORS },
                    outOfRange: { colorAlpha: 0.35 },
                    left: 20,
                    bottom: 20,
                    itemWidth: 12,
                    itemHeight: 110,
                    text: visualText,
                    textStyle: { color: '#bfe0f5', fontSize: 11 },
                }
            }

            this.myChart.setOption(option, true)
        },
        render() {
            this.setOption()
            this.resize()
        },
        resize() {
            this.myChart && this.myChart.resize()
        },
    },
}
</script>

<style lang="scss" scoped>
.wb3d-box {
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: 4px;

    .wb3d-chart {
        width: 100%;
        height: 100%;
    }
}
</style>
