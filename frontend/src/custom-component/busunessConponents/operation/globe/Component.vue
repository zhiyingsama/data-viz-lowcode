<!--
 * description: 3D 地球
 * 说明: 基于 echarts-gl 的 globe,底图由 GeoJSON 实时绘制成贴图,不依赖任何在线服务
-->
<template>
    <div class="globe-box">
        <div ref="mychart" class="globe-chart" />
    </div>
</template>

<script>
import 'echarts-gl'
import * as echarts from 'echarts'
import worldGeo from '@/assets/map/world_geo.json'
import OnEvent from '@/custom-component/common/OnEvent'
import { throttle } from '@/utils/debounce.js'
import { buildGlobeTexture } from './texture'

echarts.registerMap('globeWorld', worldGeo)

export default {
    name: 'Globe',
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
            texture: '',
            textureTimer: null,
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
                // 贴图重绘代价较高,把短时间内的连续改动合并成一次,保证最后一次改动一定生效
                clearTimeout(this.textureTimer)
                this.textureTimer = setTimeout(this.buildTexture, 250)
            },
        },
    },
    mounted() {
        this.myChart = echarts.init(this.$refs.mychart)
        // 先出一个无贴图的球,再异步补上贴图,避免组件显示空白
        this.setcharts()
        this.buildTexture()
        window.addEventListener('resize', this.resize)
    },
    beforeDestroy() {
        window.removeEventListener('resize', this.resize)
        clearTimeout(this.textureTimer)
        if (this.myChart) {
            this.myChart.dispose()
            this.myChart = null
        }
        this.texture = ''
    },
    methods: {
        buildTexture() {
            const { palette, oceanColor, landColor, borderColor, borderWidth, gridStep, gridColor } = this.config

            // 填了自定义贴图地址就不用再画了
            if (this.config.textureUrl) {
                this.texture = ''
                this.setcharts()
                return
            }

            // 4096x2048 的 canvas 绘制比较耗时,让出一帧再画,不影响首帧渲染
            setTimeout(() => {
                this.texture = buildGlobeTexture(worldGeo, {
                    palette,
                    oceanColor,
                    landColor,
                    borderColor,
                    borderWidth: Number(borderWidth) || 1,
                    gridStep: Number(gridStep) || 0,
                    gridColor,
                })
                this.setcharts()
            }, 30)
        },
        // 3D 柱:把 [{ name, lng, lat, value }] 转成 bar3D 需要的 [lng, lat, value]
        buildBarSeries() {
            const {
                showBars = false,
                bars = [],
                barColor = '#5acc8a',
                barOpacity = 0.85,
                barSize = 0.7,
                barMinHeight = 0.2,
                barLabelShow = true,
                barLabelSize = 9,
                barLabelColor = '#fff',
            } = this.config

            if (!showBars || !Array.isArray(bars) || !bars.length) {
                return []
            }

            const valid = bars.filter(item => item && Number.isFinite(Number(item.lng)) && Number.isFinite(Number(item.lat)))
            if (!valid.length) {
                return []
            }

            const series = [
                {
                    type: 'bar3D',
                    coordinateSystem: 'globe',
                    data: valid.map(item => [Number(item.lng), Number(item.lat), Number(item.value) || 0]),
                    barSize: Number(barSize) || 0.7,
                    minHeight: Number(barMinHeight) || 0.2,
                    shading: 'lambert',
                    itemStyle: { color: barColor, opacity: barOpacity },
                },
            ]

            if (barLabelShow) {
                series[0].label = {
                    show: true,
                    formatter: p => (valid[p.dataIndex] && valid[p.dataIndex].name) || '',
                    color: barLabelColor,
                    fontSize: Number(barLabelSize) || 9,
                    textShadowBlur: 3,
                    textShadowColor: 'rgba(0,0,0,0.8)',
                    position: 'top',
                }
            }

            // 国家名用 scatter3D 贴在地表(高度 0),和柱子分开,免得跟着柱子飘
            if (this.config.showCountryLabels) {
                const countries = this.config.countryLabels || []
                if (countries.length) {
                    series.push({
                        type: 'scatter3D',
                        coordinateSystem: 'globe',
                        data: countries.map(c => [Number(c.lng), Number(c.lat), 0]),
                        symbol: 'none',
                        label: {
                            show: true,
                            formatter: p => (countries[p.dataIndex] && countries[p.dataIndex].name) || '',
                            color: this.config.countryLabelColor || '#fff',
                            fontSize: Number(this.config.countryLabelSize) || 12,
                            fontWeight: 'bold',
                            position: 'right',
                            textShadowBlur: 3,
                            textShadowColor: 'rgba(0,0,0,0.9)',
                        },
                    })
                }
            }

            return series
        },
        setOption() {
            const {
                autoRotate = true,
                autoRotateSpeed = 5,
                distance = 200,
                minDistance = 100,
                maxDistance = 350,
                environment = '#000011',
                mainLight = 2.5,
                ambientLight = 1.2,
                shading = 'lambert',
                showGraticule = false,
                center = [0, 0, 0],
                roughness = 0.4,
                metalness = 0.6,
                textureUrl = '',
            } = this.config

            // 自定义贴图地址优先,其次用 canvas 画出来的
            const baseTexture = textureUrl || this.texture || undefined

            this.myChart.setOption(
                {
                    // bar3D / scatter3D 必须显式写成数组,否则 globe 只剩一个球
                    series: this.buildBarSeries(),
                    globe: {
                        baseTexture,
                        shading,
                        environment,
                        center,
                        viewControl: {
                            autoRotate,
                            autoRotateSpeed,
                            distance,
                            minDistance,
                            maxDistance,
                        },
                        light: {
                            main: { intensity: mainLight },
                            ambient: { intensity: ambientLight },
                        },
                        // 只有写实着色才有意义,金属度/粗糙度决定高光和反射
                        ...(shading === 'realistic'
                            ? {
                                realisticMaterial: {
                                    roughness,
                                    metalness,
                                },
                            }
                            : {}),
                        ...(showGraticule
                            ? {
                                graticule: {
                                    show: true,
                                    lineStyle: { color: '#fff', width: 0.5, opacity: 0.3 },
                                },
                            }
                            : {}),
                    },
                },
                true,
            )
        },
        setcharts() {
            if (!this.myChart) return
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
.globe-box {
    width: 100%;
    height: 100%;
    overflow: hidden;

    .globe-chart {
        width: 100%;
        height: 100%;
    }
}
</style>