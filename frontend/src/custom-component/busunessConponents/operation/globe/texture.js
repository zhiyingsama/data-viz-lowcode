/* eslint-disable no-bitwise */
/**
 * 生成地球贴图:把 GeoJSON 按等经纬度投影画到 canvas 上,再转成 dataURL
 * 供 echarts-gl 的 globe.baseTexture 使用
 *
 * palette:
 *   tech      - 扁平科技风,陆地/海洋各一个纯色
 *   satellite - 写实卫星风,按纬度带 + 噪声给陆地上色,海洋带深浅渐变
 */

const isAntimeridianCross = (a, b) => Math.abs(b[0] - a[0]) > 180

/* ---------------- 颜色工具 ---------------- */

function hexToRgb(hex) {
    if (typeof hex !== 'string') return { r: 20, g: 40, b: 70 }
    let value = hex.trim().replace('#', '')
    if (value.length === 3) value = value.split('').map(c => c + c).join('')
    const num = parseInt(value, 16)
    if (Number.isNaN(num)) return { r: 20, g: 40, b: 70 }
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
}

function toHex({ r, g, b }) {
    const to = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
    return `#${to(r)}${to(g)}${to(b)}`
}

// 把 base 往 target 颜色混合,ratio 为混合比例
function mix(base, target, ratio) {
    const a = hexToRgb(base)
    const b = hexToRgb(target)
    return toHex({
        r: a.r + (b.r - a.r) * ratio,
        g: a.g + (b.g - a.g) * ratio,
        b: a.b + (b.b - a.b) * ratio,
    })
}

function darken(color, ratio) {
    return mix(color, '#000000', ratio)
}

/* ---------------- 确定性噪声 ---------------- */

// 哈希 + 双线性插值,固定种子,保证每次生成的贴图完全一致
function hash2d(x, y, seed) {
    let h = x * 374761393 + y * 668265263 + seed * 2246822519
    h = (h ^ (h >>> 13)) * 1274126177
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

function smoothNoise(x, y, seed) {
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = x - x0
    const fy = y - y0
    const sx = fx * fx * (3 - 2 * fx)
    const sy = fy * fy * (3 - 2 * fy)
    const n00 = hash2d(x0, y0, seed)
    const n10 = hash2d(x0 + 1, y0, seed)
    const n01 = hash2d(x0, y0 + 1, seed)
    const n11 = hash2d(x0 + 1, y0 + 1, seed)
    const top = n00 + (n10 - n00) * sx
    const bottom = n01 + (n11 - n01) * sx
    return top + (bottom - top) * sy
}

// 多层噪声叠加,越往后越细,用于伪造地形斑驳感
function fbm(x, y, seed, octaves = 4) {
    let value = 0
    let amp = 0.5
    let freq = 1
    for (let i = 0; i < octaves; i++) {
        value += smoothNoise(x * freq, y * freq, seed + i * 17) * amp
        amp *= 0.5
        freq *= 2.1
    }
    return value
}

/* ---------------- 投影 ---------------- */

function lngLatToXY(lng, lat, w, h) {
    return [(lng + 180) / 360 * w, (90 - lat) / 180 * h]
}

function eachRing(geoJson, callback) {
    const features = (geoJson && geoJson.features) || []
    features.forEach(feature => {
        const geometry = feature.geometry
        if (!geometry) return
        const polygons = geometry.type === 'MultiPolygon' ? geometry.coordinates : [geometry.coordinates]
        polygons.forEach(polygon => {
            polygon.forEach(ring => {
                if (ring && ring.length >= 3) callback(ring)
            })
        })
    })
}

function ringAverageLat(ring) {
    let sum = 0
    ring.forEach(p => {
        sum += p[1]
    })
    return sum / ring.length
}

/* ---------------- 陆地配色 ---------------- */

// 按纬度带决定陆地基色,再叠一点噪声让同一纬度带内部有差异
function satelliteLandColor(baseColor, lat, noise) {
    const abs = Math.abs(lat)
    const jitter = noise > 0.62 ? 0.08 : noise < 0.38 ? -0.08 : 0
    let color
    if (abs > 72) {
        color = mix(baseColor, '#ffffff', 0.88) // 极地冰雪
    } else if (abs > 60) {
        color = mix(baseColor, '#9aa79a', 0.6) // 苔原
    } else if (abs > 45) {
        color = baseColor // 温带森林
    } else if (abs > 32) {
        color = mix(baseColor, '#c2a45f', 0.3) // 温带草原
    } else if (abs > 20) {
        // 干旱带:噪声决定是沙漠还是草原
        color = noise > 0.5 ? mix(baseColor, '#c8a86a', 0.72) : baseColor
    } else {
        // 热带:雨林深绿,噪声大的地方偏荒漠
        color = noise > 0.62 ? mix(baseColor, '#a98f5f', 0.5) : darken(baseColor, 0.18)
    }
    return jitter ? mix(color, jitter > 0 ? '#ffffff' : '#000000', Math.abs(jitter)) : color
}

/**
 * 写实海洋:
 *   1. 经纬度方向的深浅渐变(极地冷暗,赤道偏亮)
 *   2. 下采样噪声做的海底深度斑驳 + 赤道附近一条窄的洋流带
 *   3. 两极冰盖白化
 * 全部用固定种子,同一份配置每次画出来完全一致。
 */
function drawRealisticOcean(ctx, w, h, oceanColor, seed) {
    // 1. 基础渐变
    const gradient = ctx.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, darken(oceanColor, 0.45))
    gradient.addColorStop(0.16, darken(oceanColor, 0.2))
    gradient.addColorStop(0.42, mix(oceanColor, '#2f7fbf', 0.16))
    gradient.addColorStop(0.5, mix(oceanColor, '#3f95d2', 0.24))
    gradient.addColorStop(0.58, mix(oceanColor, '#2f7fbf', 0.16))
    gradient.addColorStop(0.84, darken(oceanColor, 0.2))
    gradient.addColorStop(1, darken(oceanColor, 0.45))
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, w, h)

    // 2. 深度噪声。整张 4096x2048 逐像素跑 fbm 太慢,先画 1/8 大小再放大,
    //    imageSmoothing 打开后放大出来的结果就是柔和的云雾状斑驳。
    const nw = Math.max(2, Math.round(w / 8))
    const nh = Math.max(2, Math.round(h / 8))
    const small = document.createElement('canvas')
    small.width = nw
    small.height = nh
    const sctx = small.getContext('2d')
    const image = sctx.createImageData(nw, nh)

    for (let y = 0; y < nh; y++) {
        for (let x = 0; x < nw; x++) {
            const lat = 90 - (y / (nh - 1)) * 180
            const abs = Math.abs(lat)
            // 洋流:赤道两侧各一条,用正弦在经度方向拉出波浪形亮带
            const equatorBand = Math.exp(-(((abs - 9) / 5) ** 2)) * (0.5 + 0.5 * Math.sin((x / nw) * Math.PI * 12 + lat * 0.4)) * 34
            const midBand = Math.exp(-(((abs - 42) / 7) ** 2)) * (0.5 + 0.5 * Math.sin((x / nw) * Math.PI * 7 - lat * 0.3)) * 18
            const jet = equatorBand + midBand
            const noise = (fbm(x * 0.12, y * 0.12, seed, 5) - 0.5) * 46
            const value = noise + jet
            const idx = (y * nw + x) * 4
            if (value > 0) {
                image.data[idx] = 130
                image.data[idx + 1] = 200
                image.data[idx + 2] = 240
                image.data[idx + 3] = Math.min(76, value)
            } else {
                image.data[idx] = 0
                image.data[idx + 1] = 8
                image.data[idx + 2] = 26
                image.data[idx + 3] = Math.min(96, -value)
            }
        }
    }
    sctx.putImageData(image, 0, 0)
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(small, 0, 0, w, h)

    // 3. 两极冰盖
    const ice = ctx.createLinearGradient(0, 0, 0, h)
    ice.addColorStop(0, 'rgba(235, 244, 252, 0.92)')
    ice.addColorStop(0.055, 'rgba(220, 236, 248, 0.42)')
    ice.addColorStop(0.13, 'rgba(210, 230, 245, 0)')
    ice.addColorStop(0.87, 'rgba(210, 230, 245, 0)')
    ice.addColorStop(0.945, 'rgba(230, 242, 252, 0.55)')
    ice.addColorStop(1, 'rgba(240, 248, 255, 0.95)')
    ctx.fillStyle = ice
    ctx.fillRect(0, 0, w, h)
}

function drawOcean(ctx, w, h, oceanColor, palette, seed) {
    if (palette !== 'satellite') {
        ctx.fillStyle = oceanColor
        ctx.fillRect(0, 0, w, h)
        return
    }
    drawRealisticOcean(ctx, w, h, oceanColor, seed)
}

function drawRing(ctx, ring, w, h, style) {
    let buffer = []
    const drawPart = points => {
        if (points.length < 3) return
        ctx.beginPath()
        points.forEach((p, i) => {
            const [x, y] = lngLatToXY(p[0], p[1], w, h)
            if (i === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
        })
        ctx.closePath()
        if (style.fill) {
            ctx.fillStyle = style.fill
            ctx.fill()
        }
        if (style.stroke && style.lineWidth > 0) {
            ctx.strokeStyle = style.stroke
            ctx.lineWidth = style.lineWidth
            ctx.stroke()
        }
    }
    for (let i = 0; i < ring.length; i++) {
        const cur = ring[i]
        const next = ring[(i + 1) % ring.length]
        buffer.push(cur)
        // 跨 180° 经线时断开,避免出现横穿整张图的连线
        if (isAntimeridianCross(cur, next)) {
            drawPart(buffer)
            buffer = [next]
        }
    }
    drawPart(buffer)
}

function drawGrid(ctx, w, h, step, color) {
    ctx.beginPath()
    for (let lng = -180; lng <= 180; lng += step) {
        const [x] = lngLatToXY(lng, 90, w, h)
        ctx.moveTo(x, 0)
        ctx.lineTo(x, h)
    }
    for (let lat = -90; lat <= 90; lat += step) {
        const [, y] = lngLatToXY(0, lat, w, h)
        ctx.moveTo(0, y)
        ctx.lineTo(w, y)
    }
    ctx.strokeStyle = color
    ctx.lineWidth = 1
    ctx.stroke()
}

/**
 * @param {object} geoJson GeoJSON 数据
 * @param {object} option  配置
 * @returns {string} dataURL,可直接作为 globe.baseTexture
 */
export function buildGlobeTexture(geoJson, option = {}) {
    const {
        width = 4096,
        height = 2048,
        palette = 'tech',
        oceanColor = '#0a2a4a',
        landColor = '#1a6a9a',
        borderColor = 'rgba(255,255,255,0.45)',
        // 贴图是 4096 宽的,1px 的线贴到 400px 的球上只剩 0.1px,等于看不见。
        // 想要屏幕上大约 1px 的海岸线,这里得给到 8 左右。
        borderWidth = 1,
        gridStep = 0, // 大于 0 时绘制经纬网,例如 30
        gridColor = 'rgba(255,255,255,0.12)',
        seed = 7,
    } = option

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')

    drawOcean(ctx, width, height, oceanColor, palette, seed)

    if (gridStep > 0) drawGrid(ctx, width, height, gridStep, gridColor)

    // 写实风先画一圈浅海(近岸大陆架),再画陆地本体
    if (palette === 'satellite') {
        const shelf = mix(oceanColor, '#7fc4e8', 0.45)
        eachRing(geoJson, ring => {
            drawRing(ctx, ring, width, height, { fill: null, stroke: shelf, lineWidth: 6 })
        })
    }

    eachRing(geoJson, ring => {
        const lat = ringAverageLat(ring)
        const fill = palette === 'satellite'
            ? satelliteLandColor(landColor, lat, fbm(lat * 0.9, ring[0][0] * 0.9, seed))
            : landColor
        drawRing(ctx, ring, width, height, { fill, stroke: borderColor, lineWidth: borderWidth })
    })

    return canvas.toDataURL('image/png')
}