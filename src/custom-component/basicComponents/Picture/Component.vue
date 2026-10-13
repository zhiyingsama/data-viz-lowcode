<template>
    <div style="overflow: hidden;">
        <canvas ref="canvas"></canvas>
    </div>
</template>

<script>
import OnEvent from '@/custom-component/common/OnEvent'

export default {
    name: 'Picture',
    extends: OnEvent,
    props: {
        propValue: {
            type: Object,
            required: true,
            default: () => {},
        },
        element: {
            type: Object,
            default: () => {},
        },
    },
    data() {
        return {
            width: 0,
            height: 0,
            img: null,
            canvas: null,
            ctx: null,
            isFirst: true,
        }
    },
    watch: {
        'element.style.width': function () {
            this.drawImage()
        },
        'element.style.height': function () {
            this.drawImage()
        },
        'propValue.flip.vertical': function () {
            this.mirrorFlip()
        },
        'propValue.flip.horizontal': function () {
            this.mirrorFlip()
        },
        // 换图(属性面板里导入新图片)后必须重建 img 并重绘,
        // 否则原来的 isFirst 分支已经把它置为 false,只会走 mirrorFlip 画旧图
        'propValue.url': function () {
            this.isFirst = true
            this.drawImage()
        },
        'propValue.fit': function () {
            this.mirrorFlip()
        },
        // canvas 是位图,圆角要靠 clip 自己画,没有 border-radius 效果
        'element.style.borderRadius': function () {
            this.drawImage()
        },
    },
    mounted() {
        this.canvas = this.$refs.canvas
        this.ctx = this.canvas.getContext('2d')
        this.drawImage()
    },
    methods: {
        drawImage() {
            const { width, height } = this.element.style
            this.canvas.width = width
            this.canvas.height = height
            // canvas 没有 border-radius,圆角必须手动 clip,否则设置项是死的
            this.applyRoundClip()
            if (this.isFirst) {
                this.isFirst = false
                this.img = document.createElement('img')
                this.img.onload = () => {
                    this.ctx.drawImage(this.img, 0, 0, width, height)
                    this.mirrorFlip()
                }
                // onerror 也要消费掉,否则换成一个非法 url 时控制台报未处理的错误事件
                this.img.onerror = () => {
                    this.ctx.clearRect(0, 0, width, height)
                }
                this.img.src = this.propValue.url
            } else {
                this.mirrorFlip()
            }
        },

        applyRoundClip() {
            const radius = parseFloat(this.element.style.borderRadius)
            if (!radius || Number.isNaN(radius)) {
                return
            }
            const { width, height } = this.element.style
            const r = Math.min(radius, width / 2, height / 2)
            this.ctx.beginPath()
            this.ctx.moveTo(r, 0)
            this.ctx.lineTo(width - r, 0)
            this.ctx.arcTo(width, 0, width, r, r)
            this.ctx.lineTo(width, height - r)
            this.ctx.arcTo(width, height, width - r, height, r)
            this.ctx.lineTo(r, height)
            this.ctx.arcTo(0, height, 0, height - r, r)
            this.ctx.lineTo(0, r)
            this.ctx.arcTo(0, 0, r, 0, r)
            this.ctx.closePath()
            this.ctx.clip()
        },

        mirrorFlip() {
            const { vertical, horizontal } = this.propValue.flip
            const { width, height } = this.element.style
            // 图片还没加载完时 img 没有尺寸,此时 drawImage 会抛 InvalidStateError
            if (!this.img || !this.img.complete || !this.img.naturalWidth) {
                return
            }
            const hvalue = horizontal ? -1 : 1
            const vValue = vertical ? -1 : 1

            // 清除图片
            this.ctx.clearRect(0, 0, width, height)
            // 平移图片
            this.ctx.translate(width / 2 - width * hvalue / 2, height / 2 - height * vValue / 2)
            // 对称镜像
            this.ctx.scale(hvalue, vValue)

            // 等比缩放时先算目标矩形,让图片保持原始宽高比
            const fit = this.propValue.fit || 'fill'
            if (fit === 'fill') {
                this.ctx.drawImage(this.img, 0, 0, width, height)
            } else {
                const { dw, dh, dx, dy } = this.calcFitRect(fit, width, height)
                this.ctx.drawImage(this.img, dx, dy, dw, dh)
            }

            // 还原坐标点
            this.ctx.setTransform(1, 0, 0, 1, 0, 0)
        },

        // contain: 等比缩放完整放入,留白;cover: 等比缩放铺满,溢出部分裁掉
        calcFitRect(fit, width, height) {
            const nw = this.img.naturalWidth
            const nh = this.img.naturalHeight
            if (!nw || !nh) {
                return { dw: width, dh: height, dx: 0, dy: 0 }
            }
            const scale = fit === 'cover' ? Math.max(width / nw, height / nh) : Math.min(width / nw, height / nh)
            const dw = nw * scale
            const dh = nh * scale
            return {
                dw,
                dh,
                dx: (width - dw) / 2,
                dy: (height - dh) / 2,
            }
        },
    },
}
</script>
