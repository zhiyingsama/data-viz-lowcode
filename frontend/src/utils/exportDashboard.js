// 把当前画布导出成一个独立文件夹,里面的 index.html 双击就能打开,不需要本项目、不需要后端。

//
// 组成:
//   index.html              —— 构建产物 dist/viewer.html,原样写入(里面引用的都是相对路径)
//   static/js/*.js          —— 查看器运行时(Vue + ECharts + DataV + 所有可视化组件)
//   static/css/*.css        —— 查看器样式
//   static/img/*            —— 打包进去的图片(飞线底图等),顺带全拷,量很小(<0.2MB)
//   static/fonts/*          —— iconfont 和 element 图标字体,不拷的话图标会变豆腐块
//   data/dashboard.js       —— 画布数据,window.__DASHBOARD__
//   data/datasets.js        —— 被图表连接的数据集原始数据,window.__DATASETS__(只有绑了数据时才有)
//
// 连接了数据集的图表会在导出前先算好写进 dashboard.js,同时把用到的数据集
// 原样打包成 data/datasets.js。查看器优先用打包的数据重算一遍,拿不到就用
// dashboard.js 里算好的数字 —— 两种情况双击 index.html 都能看到数据。
//
// 前提:必须在生产构建(npm run build 之后的站点)里使用。
// dev server 返回的 viewer.html 是没注入过脚本的裸模板 —— html-webpack-plugin 的产物
// 被 public/ 里的同名文件盖掉了,所以这里检测到没有 .js 引用时会直接报错并说明原因。

import { resolveAll, collectDatasetKeys, fetchRows } from '@/utils/dataBinding'

const HTML_REF_RE = /(?:src|href)="([^"]+\.(?:js|css))"/g

// viewer.html 里画布数据那一条,导出带数据集时要在它前面插 data/datasets.js
const DASHBOARD_TAG = '<script src="data/dashboard.js"></script>'
const DATASETS_TAG = '<script src="data/datasets.js"></script>'

// 从 js/css 文本里取 webpack 打包出的静态资源。两种写法都认:
//   JS 里是 'static/img/x.png'(相对页面根)
//   CSS 里是 url(../../static/fonts/x.ttf)(相对 css 文件)
// 统一按 'static/' 截断成相对站点根的路径。
const ASSET_REF_RE = /static\/(?:img|fonts|video|audio)\/[A-Za-z0-9._\-@%]+\.(?:png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|mp4|mp3)/g

export function isExportSupported() {
    return typeof window.showDirectoryPicker === 'function'
}

function matchAll(text, re) {
    // 重置 lastIndex,正则是模块级单例,带 g 标志时复用会串状态
    re.lastIndex = 0
    const out = []
    let m = re.exec(text)
    while (m) {
        out.push(m[1] || m[0])
        m = re.exec(text)
    }
    return out
}

function blobToDataURL(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(blob)
    })
}

/**
 * 把画布里的站内图片地址(如 /image/xingkong.png)转成 data URI。
 *
 * 不转的话导出的文件夹脱离站点后打不开 —— '/image/xxx' 在 file:// 下会解析成
 * file:///image/xxx,直接指到磁盘根目录;走大屏总览的 blob URL 时更是 blob:null/image/xxx。
 * 转成 data URI 就彻底不依赖路径了。
 *
 * 取不到的地址原样返回,至少不会让整个导出失败。
 */
async function inlineImage(url) {
    if (!url || typeof url !== 'string' || url.startsWith('data:') || url.startsWith('blob:')) {
        return url
    }
    try {
        const res = await fetch(url, { cache: 'force-cache' })
        if (!res.ok) {
            return url
        }
        return await blobToDataURL(await res.blob())
    } catch (e) {
        return url
    }
}

/** 递归找对象里需要内联的图片地址字段 */
async function inlineImageFields(node) {
    if (!node || typeof node !== 'object') {
        return
    }
    // url 直接挂在 canvasStyleData 上;组件里的 bg/url 也一并处理
    if (typeof node.url === 'string') {
        node.url = await inlineImage(node.url)
    }
    if (typeof node.bgImgUrl === 'string') {
        node.bgImgUrl = await inlineImage(node.bgImgUrl)
    }
    if (Array.isArray(node)) {
        for (const item of node) {
            await inlineImageFields(item)
        }
        return
    }
    for (const key of Object.keys(node)) {
        if (key === 'style' || key === 'propValue' || key === 'request' || key === 'linkage') {
            await inlineImageFields(node[key])
        }
    }
}

async function fetchBlob(url) {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) {
        throw new Error(`下载失败 ${res.status}:${url}`)
    }
    return res.blob()
}

async function writeFile(rootDir, path, blob) {
    const parts = path.split('/').filter(Boolean)
    let dir = rootDir
    for (const part of parts.slice(0, -1)) {
        dir = await dir.getDirectoryHandle(part, { create: true })
    }
    const handle = await dir.getFileHandle(parts[parts.length - 1], { create: true })
    const writer = await handle.createWritable()
    await writer.write(blob)
    await writer.close()
}

/**
 * 导出当前画布。
 *
 * @param {Object} payload
 * @param {Array}  payload.componentData 画布上的组件
 * @param {Object} payload.canvasStyleData 画布全局设置
 * @param {string} payload.folderName 导出的子文件夹名
 * @returns {Promise<string>} 导出的目录名
 */
export async function exportDashboard({ componentData, canvasStyleData, folderName }) {
    if (!isExportSupported()) {
        throw new Error('当前浏览器不支持导出到本地目录,请使用 Chrome 或 Edge 86+')
    }

    // 1. 取构建好的查看器 html,里面已经写好了它引用的 js/css 相对路径
    const htmlRes = await fetch('viewer.html', { cache: 'no-store' })
    if (!htmlRes.ok) {
        throw new Error(`读取 viewer.html 失败(${htmlRes.status}),请确认运行的是 npm run build 产物`)
    }
    const viewerHtml = await htmlRes.text()

    const htmlRefs = matchAll(viewerHtml, HTML_REF_RE)
        // data/dashboard.js 是导出自己生成的画布数据,不是要下载的产物 —— 站点上它根本不存在,
        // 当成资源去 fetch 会 404,直接把整个导出打断。
        .filter(ref => !ref.startsWith('data/'))
    if (!htmlRefs.some(r => r.endsWith('.js'))) {
        throw new Error(
            '当前是开发模式(npm run dev),viewer.html 还没有打包产物。'
            + '请先 npm run build,再在构建出的站点里使用导出。',
        )
    }

    // 2. 下载 html 引用的 js/css
    const files = []
    const sources = [viewerHtml]
    for (const ref of htmlRefs) {
        const blob = await fetchBlob(ref)
        files.push({ path: ref, blob })
        sources.push(await blob.text())
    }

    // 3. 从这些 js/css 里找出被引用的图片和字体,一并拷走
    const assets = new Set()
    sources.forEach((text) => {
        matchAll(text, ASSET_REF_RE).forEach(ref => assets.add(ref))
    })
    for (const asset of assets) {
        try {
            files.push({ path: asset, blob: await fetchBlob(asset) })
        } catch (e) {
            // 有些资源是按条件分支写在 js 里的,站点上不一定存在,缺了不影响主流程
        }
    }

    // 4. 画布数据:图片地址内联成 data URI,避免脱离站点后路径失效
    const data = {
        componentData: JSON.parse(JSON.stringify(componentData || [])),
        canvasStyleData: JSON.parse(JSON.stringify(canvasStyleData || {})),
    }

    // 4.1 连接了数据集的图表先算好数字写进组件里。导出目录没有后端,
    //     算完就再也不用发请求;取数失败也保留组件里上一次的数字。
    await resolveAll(data.componentData)

    // 4.2 把这些图表用到的数据集原样打包,跟着文件夹一起走
    const datasetKeys = collectDatasetKeys(data.componentData)
    const bundled = {}
    for (const key of datasetKeys) {
        try {
            const rows = await fetchRows(key)
            bundled[key] = rows
        } catch (e) {
            // 单个数据集取不到不影响导出,图表里已经有算好的数字兜底
        }
    }
    const bundledKeys = Object.keys(bundled)

    await inlineImageFields(data.componentData)
    await inlineImageFields(data.canvasStyleData)
    const dataJs = `window.__DASHBOARD__ = ${JSON.stringify(data)};`

    // 5. 选目录 + 写入。readwrite 是写文件必需的权限,和看大屏用的 read 不是一个。
    const dirHandle = await window.showDirectoryPicker({ mode: 'readwrite', id: 'onedwin-export' })

    const target = await dirHandle.getDirectoryHandle(folderName, { create: true })

    // index.html 要多引一个 data/datasets.js,必须排在 dashboard.js 前面,
    // 查看器读 __DASHBOARD__ 的时候数据集已经在 __DATASETS__ 里了。
    let indexHtml = viewerHtml
    if (bundledKeys.length && indexHtml.indexOf('data/datasets.js') === -1) {
        indexHtml = indexHtml.replace(DASHBOARD_TAG, `${DATASETS_TAG}\n    ${DASHBOARD_TAG}`)
    }

    await writeFile(target, 'index.html', new Blob([indexHtml], { type: 'text/html' }))
    await writeFile(target, 'data/dashboard.js', new Blob([dataJs], { type: 'application/javascript' }))
    if (bundledKeys.length) {
        const datasetsJs = `window.__DATASETS__ = ${JSON.stringify(bundled)};`
        await writeFile(target, 'data/datasets.js', new Blob([datasetsJs], { type: 'application/javascript' }))
    }

    for (const file of files) {
        await writeFile(target, file.path, file.blob)
    }

    return {
        directory: dirHandle.name,
        folder: folderName,
        // 交给调用方记住用过的目录 —— 「我的大屏 → 本地目录」下次直接进这个目录
        dirHandle,
        fileCount: files.length + 2 + (bundledKeys.length ? 1 : 0),
        datasets: bundledKeys,
    }
}
