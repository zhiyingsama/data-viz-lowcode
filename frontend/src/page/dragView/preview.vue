<template>
    <div class="bg" :style="bgStyle">
        <div class="stage" :style="stageStyle">
            <div class="canvas" :style="canvasStyle">
                <ComponentWrapper v-for="(item, index) in componentData" :key="index" :config="item" />
            </div>
        </div>
        <div v-if="notFound" class="empty-tip">没有找到这块大屏，可能已经被删除了</div>
        <div v-else-if="!componentData.length" class="empty-tip">这块大屏还没有组件，回编辑器拖几个进来再预览</div>
    </div>
</template>

<script>
import { getCanvasStyle } from '@/utils/style'
import ComponentWrapper from '@/components/Editor/ComponentWrapper'
import { loadDashboard, loadExportedPreview, defaultCanvasStyle } from '@/utils/dashboardStore'
import { resolveAll, seedRows } from '@/utils/dataBinding'

export default {
    components: { ComponentWrapper },
    data() {
        return {
            componentData: [],
            canvasStyleData: defaultCanvasStyle(),
            // 整块画布相对窗口的缩放比
            scale: 1,
            notFound: false,
        }
    },
    computed: {
        bgStyle() {
            const { url, backgroundColor } = this.canvasStyleData
            return {
                background: url ? `url(${url})` : backgroundColor,
                'background-size': url ? '100% 100%' : '',
                'background-repeat': url ? 'no-repeat' : '',
            }
        },
        // 缩放后画布在页面上实际占的尺寸，用来让 flex 居中算得准
        stageStyle() {
            return {
                width: `${(this.canvasStyleData.width || 0) * this.scale}px`,
                height: `${(this.canvasStyleData.height || 0) * this.scale}px`,
            }
        },
        canvasStyle() {
            return {
                ...getCanvasStyle(this.canvasStyleData),
                width: `${this.canvasStyleData.width || 0}px`,
                height: `${this.canvasStyleData.height || 0}px`,
                transform: `scale(${this.scale})`,
            }
        },
    },
    created() {
        const { id, exported } = this.$route.query
        // exported:从「我的大屏 → 本地目录」打开导出的文件夹时,由那一页把画布数据搬过来。
        // 磁盘文件句柄不能跨页面用,所以只能这样传一次。
        let payload = null
        if (exported) {
            payload = loadExportedPreview(exported)
            if (payload && payload.datasets) {
                // 导出目录里一起打包的数据集,先在本地算,算不出来就用存好的数字
                seedRows(payload.datasets)
            }
        } else if (id) {
            payload = loadDashboard(id)
        }
        if (payload) {
            this.componentData = payload.componentData || []
            // 老版本存下来的数据可能没有 canvasStyleData，缺了宽高就没法算缩放
            this.canvasStyleData = payload.canvasStyleData || defaultCanvasStyle()
            // 绑了数据集的图表要重新算一遍，否则看到的是保存那一刻的旧数字
            resolveAll(this.componentData)
        } else {
            this.notFound = true
        }
        window.addEventListener('resize', this.resizeCanvas)
    },
    mounted() {
        this.resizeCanvas()
    },
    beforeDestroy() {
        window.removeEventListener('resize', this.resizeCanvas)
    },
    methods: {
        getCanvasStyle,
        // 整块画布按 design 尺寸渲染，再用 transform: scale 等比缩到窗口里。
        // 以前是逐个组件改 left/top/width/height，x、y 缩放比不同会把组件拉变形，
        // 字号和图表文字也不跟着缩，缩到小窗口里省名就糊成一团。整体缩放才和
        // 编辑器里看到的一致，窗口怎么拉都不失真。
        resizeCanvas() {
            const { width, height } = this.canvasStyleData
            if (!width || !height) {
                return
            }
            const winWidth = document.documentElement.clientWidth
            const winHeight = document.documentElement.clientHeight
            this.scale = Math.min(winWidth / width, winHeight / height)
        },
    },
}
</script>

<style lang="scss" scoped>
.bg {
    width: 100vw;
    height: 100vh;
    margin: 0;
    padding: 0;
    overflow: hidden;
    background-size: 100% 100%;
    background-repeat: no-repeat;
    background-attachment: fixed;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;

    .stage {
        flex: none;
        position: relative;
        overflow: hidden;

        .canvas {
            position: relative;
            transform-origin: 0 0;
            margin: 0;
            padding: 0;
        }
    }

    // 预览页是独立标签页，空画布时整页纯黑，很容易被当成「预览坏了」。
    // 给个居中提示，黑底白底都看得清。
    .empty-tip {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        padding: 10px 18px;
        border-radius: 6px;
        background: rgba(0, 0, 0, .45);
        color: #fff;
        font-size: 14px;
        letter-spacing: 1px;
        pointer-events: none;
    }
}
</style>
