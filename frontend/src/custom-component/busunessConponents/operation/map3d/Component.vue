<!--
 * description: 3D 地图(中国)
 * 说明: 基于 echarts-gl 的 series-map3D,把地图按行政区分块挤出成立体的板子,
 *       每个省可以单独悬停高亮。默认配色取自常见的 ECharts-GL 3D 地图写法:
 *       面 #6089d1 / 描边 #a9dbff / 高亮 #ddb84c,boxWidth 80 保证地图完整落在视口内。
 *       底图用本地 GeoJSON,不依赖任何在线地图服务。
-->
<template>
    <div class="map3d-box">
        <div ref="mychart" class="map3d-chart" />
    </div>
</template>

<script>
import 'echarts-gl'
import * as echarts from 'echarts'
import chinaGeo from '@/assets/map/china.json'
import OnEvent from '@/custom-component/common/OnEvent'
import { throttle } from '@/utils/debounce.js'

// 底图预处理:DataV 的中国地图有两个坑,都得在 registerMap 之前处理掉。
// 1) 它把南海诸岛(最南 3.4°N)塞进了 海南省,还额外给了一条空名字的辅助要素。
//    这些岛在三维里只有针尖大,挤出后是一排长刺;还会把自动适配的包围盒从 18°N
//    拉到 3°N,大陆被整体压小、偏上半屏。更糟的是空名字要素没有文案,
//    而 echarts-gl 的标签循环(LabelsBuilder.updateLabels)遇到空文案会直接
//    return 掉整个循环,导致整张图的省名一个都不显示。
// 2) 所以这里丢掉:没有名字的要素、外环起点在 17°N 以南的多边形、
//    以及边长不足 0.1° 的碎岛(澳门 0.105° 刚好留住)。
//    需要完整版图时换一份干净的 GeoJSON,或调这两个阈值。
const MIN_LAT = 17
const MIN_SPAN = 0.1

const ringLat = ring => (ring && ring[0] ? ring[0][1] : -Infinity)

const polygonSpan = poly => {
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    poly.forEach(ring => {
        ring.forEach(point => {
            if (point[0] < minX) minX = point[0]
            if (point[0] > maxX) maxX = point[0]
            if (point[1] < minY) minY = point[1]
            if (point[1] > maxY) maxY = point[1]
        })
    })
    return Math.max(maxX - minX, maxY - minY)
}

const keepPolygon = poly => ringLat(poly[0]) >= MIN_LAT && polygonSpan(poly) >= MIN_SPAN

const clipSouth = geo => ({
    ...geo,
    features: geo.features
        .map(feature => {
            if (!feature.properties || !feature.properties.name) return null
            const g = feature.geometry
            if (!g) return null
            if (g.type === 'Polygon') {
                return keepPolygon(g.coordinates) ? feature : null
            }
            if (g.type === 'MultiPolygon') {
                const kept = g.coordinates.filter(keepPolygon)
                return kept.length
                    ? { ...feature, geometry: { type: 'MultiPolygon', coordinates: kept } }
                    : null
            }
            return feature
        })
        .filter(Boolean),
})

echarts.registerMap('map3dChina', clipSouth(chinaGeo))

export default {
    name: 'Map3D',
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
        setOption() {
            if (!this.myChart) return

            const {
                roam = true,
                boxWidth = 80,
                boxHeight = 10,
                regionHeight = 3,
                color = '#6089d1',
                borderColor = '#a9dbff',
                borderWidth = 0.8,
                opacity = 1,
                emphasisColor = '#ddb84c',
                shading = 'lambert',
                roughness = 0.5,
                metalness = 0.2,
                labelShow = true,
                labelColor = '#fff',
                labelSize = 14,
                labelOpacity = 1,
                distance = 140,
                alpha = 40,
                beta = 0,
                autoRotate = false,
                autoRotateSpeed = 6,
                mainLight = 1.2,
                ambientLight = 0.4,
                lightAlpha = 40,
                lightBeta = 20,
                shadow = false,
                postEffect = false,
                bloom = false,
            } = this.config

            // 只有写实着色才有意义,金属度/粗糙度决定高光和反射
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

            this.myChart.setOption(
                {
                    backgroundColor: 'transparent',
                    series: [
                        {
                            type: 'map3D',
                            name: '3D 地图',
                            map: 'map3dChina',
                            roam,
                            boxWidth: Number(boxWidth),
                            boxHeight: Number(boxHeight),
                            regionHeight: Number(regionHeight),
                            shading,
                            itemStyle: {
                                color,
                                borderColor,
                                borderWidth: Number(borderWidth),
                                opacity: Number(opacity),
                            },
                            emphasis: {
                                itemStyle: { color: emphasisColor },
                                label: {
                                    show: labelShow,
                                    color: emphasisColor,
                                    fontSize: Number(labelSize),
                                },
                            },
                            label: {
                                show: labelShow,
                                color: labelColor,
                                fontSize: Number(labelSize),
                                opacity: Number(labelOpacity),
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
                                distance: Number(distance),
                                alpha: Number(alpha),
                                beta: Number(beta),
                                autoRotate: !!autoRotate,
                                autoRotateSpeed: Number(autoRotateSpeed),
                                panMouseButton: 'left',
                                rotateMouseButton: 'right',
                                zoomSensitivity: 1.5,
                            },
                            // 地图块边缘的锯齿靠它抹平
                            temporalSuperSampling: { enable: true },
                            ...material,
                            ...effect,
                        },
                    ],
                },
                true,
            )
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
.map3d-box {
    width: 100%;
    height: 100%;
    overflow: hidden;

    .map3d-chart {
        width: 100%;
        height: 100%;
    }
}
</style>
