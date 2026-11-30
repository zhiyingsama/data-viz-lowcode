/**
 * 把画布截成缩略图，给「我的大屏」的卡片封面用。
 *
 * 用 html-to-image 走 DOM 截图（和编辑器里的「截图」按钮同一套），
 * 好处是 ECharts / DataV 那些 canvas 组件也能截进来。
 *
 * 两点处理：
 *   1. 截之前把网格线藏掉，不然封面上一片格子很难看；
 *   2. 输出后二次缩放到 960px 宽并转 JPEG。一张 1920x1080 的 PNG 有 1~2MB，
 *      直接塞 localStorage 存两三个大屏就爆配额了；JPEG 960px 大约 60~90KB。
 *
 * 宽度从 480 提到 960：概览页「继续编辑」的封面显示宽度约 400~600px，
 * 高分屏（DPR 2）下需要 ~1000px 才不糊，480 的老封面看着就是糊的。
 * 注意这是「保存时」生成的，旧大屏要重新保存一次才会换成新清晰度。
 */
import { toPng } from 'html-to-image'

const DEFAULT_WIDTH = 960
const JPEG_QUALITY = 0.8

function downscale(dataUrl, maxWidth) {
    return new Promise((resolve) => {
        const img = new Image()
        img.onload = () => {
            const ratio = Math.min(1, maxWidth / img.width)
            const width = Math.max(1, Math.round(img.width * ratio))
            const height = Math.max(1, Math.round(img.height * ratio))
            const canvas = document.createElement('canvas')
            canvas.width = width
            canvas.height = height
            const ctx = canvas.getContext('2d')
            // 深色大屏转 JPEG 时底色会发灰，先铺一层黑再叠图
            ctx.fillStyle = '#000'
            ctx.fillRect(0, 0, width, height)
            // 默认的 low 档缩放在大比例缩小时会发糊，这里开高质量重采样
            ctx.imageSmoothingEnabled = true
            ctx.imageSmoothingQuality = 'high'
            ctx.drawImage(img, 0, 0, width, height)
            resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY))
        }
        img.onerror = () => resolve('')
        img.src = dataUrl
    })
}

/**
 * @param {HTMLElement} el 要截的元素（编辑器里的 #editor）
 * @param {number} maxWidth 缩略图最大宽度
 * @returns {Promise<string>} data URL，失败返回空字符串（调用方保留旧封面）
 */
export async function captureThumbnail(el, maxWidth = DEFAULT_WIDTH) {
    if (!el) {
        return ''
    }

    const grid = el.querySelector('.grid')
    const prevDisplay = grid ? grid.style.display : ''
    if (grid) {
        grid.style.display = 'none'
    }

    try {
        const width = el.offsetWidth || 0
        // 画布可能是 4K 的，按目标宽度压一下，避免生成一张巨大的中间图
        const pixelRatio = width > maxWidth ? maxWidth / width : 1
        const dataUrl = await toPng(el, {
            cacheBust: true,
            pixelRatio: Math.max(pixelRatio, 0.05),
        })
        return await downscale(dataUrl, maxWidth)
    } catch (e) {
        return ''
    } finally {
        if (grid) {
            grid.style.display = prevDisplay
        }
    }
}
