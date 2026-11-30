// 本地目录选择 —— 用浏览器的 File System Access API。
//
// 用户选一个保存大屏的文件夹,浏览器把目录句柄(handle)存在 IndexedDB 里,
// 下次进来直接复用,不用每次都重新选。
//
// 限制:
//   1. 只有 Chromium 系(Chrome / Edge 86+)支持,Firefox 和 Safari 没有这个 API。
//   2. 需要安全上下文 —— http://localhost 算,但 http://192.168.x.x 或 file:// 不算。
//   3. 句柄存下来不等于一直有权限。刷新页面后权限会掉,必须由用户手势触发一次
//      requestPermission 才能拿回来,所以页面上要有「重新授权」按钮。
//   4. 没有 showDirectoryPicker 时调用会抛 TypeError,调用方要先用 isSupported() 判断。

const DB_NAME = 'onedwin-dashboard'
const STORE_NAME = 'handles'
const DIR_KEY = 'dashboardDir'

// 目录名和上次扫描到的文件清单都存在 localStorage 里。
// 存名字是为了「换目录」时能立刻显示;存清单纯粹是为了刷新页面后
// 句柄权限被浏览器收回时,卡片还能留在页面上(点一下卡片就会重新申请权限)。
const DIR_NAME_KEY = 'dashboardDirName'
const DIR_LIST_KEY = 'dashboardDirList'

function openDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1)
        req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains(STORE_NAME)) {
                req.result.createObjectStore(STORE_NAME)
            }
        }
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
    })
}

function tx(storeName, mode, fn) {
    return openDB().then(db => new Promise((resolve, reject) => {
        const store = db.transaction(storeName, mode).objectStore(storeName)
        const req = fn(store)
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
    }))
}

export function isSupported() {
    return typeof window.showDirectoryPicker === 'function'
}

/** 弹出系统目录选择框。必须在用户手势(点击)里调用,否则浏览器会拦截。 */
export function pickDirectory() {
    return window.showDirectoryPicker({ mode: 'read' })
}

export function saveDirHandle(handle) {
    return tx(STORE_NAME, 'readwrite', store => store.put(handle, DIR_KEY))
}

export function loadDirHandle() {
    return tx(STORE_NAME, 'readonly', store => store.get(DIR_KEY))
}

/** 记住用户选的目录:句柄进 IndexedDB,名字进 localStorage。 */
export async function rememberDir(handle) {
    if (!handle) {
        return
    }
    window.localStorage.setItem(DIR_NAME_KEY, handle.name)
    await saveDirHandle(handle)
}

/** 上次用过的目录名,没选过就是空串 */
export function currentDirName() {
    return window.localStorage.getItem(DIR_NAME_KEY) || ''
}

/**
 * 把扫描结果缓存下来(句柄没法序列化,所以只存能显示的部分)。
 * 刷新页面后权限被收回时,拿它先把卡片画出来。
 */
export function cacheListing(list) {
    try {
        const items = (list || []).map(item => ({
            key: item.key,
            name: item.name,
            kind: item.kind,
            date: item.date,
            size: item.size,
        }))
        window.localStorage.setItem(DIR_LIST_KEY, JSON.stringify({ at: Date.now(), items }))
    } catch (e) {
        // 缓存失败不影响功能
    }
}

/** 读缓存的扫描结果。没有就返回空数组。 */
export function loadCachedListing() {
    try {
        const raw = window.localStorage.getItem(DIR_LIST_KEY)
        if (!raw) {
            return []
        }
        const data = JSON.parse(raw)
        return Array.isArray(data.items) ? data.items : []
    } catch (e) {
        return []
    }
}

/**
 * 检查句柄是否仍然可用。
 * 刷新页面后权限会掉,此时 queryPermission 返回 'prompt',需要用户再点一次按钮授权。
 * @returns {'granted'|'prompt'|'denied'}
 */
export async function queryPermission(handle) {
    if (!handle || !handle.queryPermission) {
        return 'denied'
    }
    try {
        return await handle.queryPermission({ mode: 'read' })
    } catch (e) {
        return 'denied'
    }
}

/**
 * 申请权限。必须由用户手势触发(浏览器强制要求),页面加载时调用会失败。
 */
export async function requestPermission(handle) {
    try {
        return await handle.requestPermission({ mode: 'read' })
    } catch (e) {
        return 'denied'
    }
}

/**
 * 列出目录下的大屏。
 *
 * 判定规则:
 *   - 子目录里有 index.html  → 一个大屏,名字取目录名
 *   - 根目录下的 .html 文件  → 一个大屏,名字取去掉扩展名的文件名
 *
 * @returns {Promise<Array<{key,name,kind,dir,file,date,size}>>}
 */
export async function listDashboards(dirHandle) {
    const result = []

    for await (const entry of dirHandle.values()) {
        if (entry.kind === 'file') {
            if (!/\.html?$/i.test(entry.name)) {
                continue
            }
            const file = await entry.getFile()
            result.push({
                key: `file:${entry.name}`,
                name: entry.name.replace(/\.html?$/i, ''),
                kind: 'file',
                file: entry,
                dir: null,
                // 根级 html 的资源也在根目录下,buildPreviewUrl 靠它来走查
                root: dirHandle,
                date: file.lastModified,
                size: file.size,
            })
        } else {
            // 子目录:必须里面有 index.html 才算一个大屏,否则跳过(避免把无关文件夹也列出来)
            let indexFile = null
            try {
                indexFile = await entry.getFileHandle('index.html')
            } catch (e) {
                continue
            }
            const file = await indexFile.getFile()
            result.push({
                key: `dir:${entry.name}`,
                name: entry.name,
                kind: 'dir',
                file: null,
                indexFile,
                dir: entry,
                root: dirHandle,
                date: file.lastModified,
                size: file.size,
            })
        }
    }

    // 最近修改的排前面
    result.sort((a, b) => b.date - a.date)
    return result
}

// 只匹配以文件扩展名结尾的带引号字符串 —— 纯文本(比如 title 里的中文)不会被误伤
const ASSET_REF_QUOTED_RE = /(['"])([^'"\s<>]+\.(?:js|mjs|css|png|jpe?g|gif|svg|webp|bmp|json|ico|woff2?|ttf|eot|mp4|mp3|wav))\1/gi

/**
 * 读出一个大屏的全部资源,拼成一个能直接打开的 blob URL。
 *
 * 为什么不能直接 file:// 打开:浏览器出于安全限制,不允许网页通过句柄拿到文件的
 * 真实路径,也就拼不出 file:///xxx/index.html。所以只能把内容读出来做成 blob URL。
 *
 * 关键点是 blob URL 没有"目录"可言:`blob:http://x/uuid` 的相对引用会去
 * `blob:http://x/` 下面找,必然 404。所以不能只把 html 塞进 blob 就完事,
 * html 里和 css 里每一个相对引用都必须换成它自己那份资源的 blob URL。
 *
 * 而且导出的文件夹是分层的(index.html + data/ + static/{js,css,img,fonts}/),
 * 只遍历顶层拿不到 static 下面的东西 —— 必须递归走查,并用**相对根的完整路径**
 * 做 key。用文件名做 key 会撞(chunk-vendors.js 这种不在不同目录各有一份)。
 *
 * @returns {Promise<{url: string, cleanup: Function}>} 可以直接 window.open 的 blob URL
 */
export async function buildPreviewUrl(item) {
    // 大屏目录:文件夹形式就是它自己,根级 html 形式则是用户选的目录
    const rootDir = item.kind === 'dir' ? item.dir : item.root
    const htmlHandle = item.kind === 'dir' ? item.indexFile : item.file

    // 1. 递归收集全部文件,路径相对于大屏根目录
    const fileMap = new Map()
    const walk = async (dirHandle, prefix) => {
        for await (const entry of dirHandle.values()) {
            if (entry.kind === 'file') {
                fileMap.set(prefix + entry.name, entry)
            } else {
                await walk(entry, `${prefix}${entry.name}/`)
            }
        }
    }
    await walk(rootDir, '')

    const urlMap = new Map()
    const remember = (path, blob) => {
        const url = URL.createObjectURL(blob)
        urlMap.set(path, url)
        return url
    }

    // 2. 普通资源直接建 blob URL。必须先于 CSS —— CSS 内部的 url() 要查这些。
    for (const [path, handle] of fileMap) {
        if (/\.css$/i.test(path)) continue
        remember(path, await handle.getFile())
    }

    // 3. CSS 单独处理:先把它内部的 url() 改写成对应资源的 blob URL,再建 CSS 自己的。
    //    否则 url(../../static/fonts/iconfont.ttf) 会按 blob URL 去解析,字体全丢。
    for (const [path, handle] of fileMap) {
        if (!/\.css$/i.test(path)) continue
        const cssDir = path.slice(0, path.lastIndexOf('/') + 1)
        let text = await (await handle.getFile()).text()
        text = text.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (m, quote, ref) => {
            const key = resolveRef(cssDir, ref)
            const url = key ? urlMap.get(key) : null
            return url ? `url("${url}")` : m
        })
        remember(path, new Blob([text], { type: 'text/css' }))
    }

    // 4. 改写 html 里的引用
    const htmlDir = ''
    let html = await (await htmlHandle.getFile()).text()
    html = html.replace(ASSET_REF_QUOTED_RE, (m, quote, ref) => {
        const key = resolveRef(htmlDir, ref)
        const url = key ? urlMap.get(key) : null
        return url ? `${quote}${url}${quote}` : m
    })

    const blobUrl = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
    return {
        url: blobUrl,
        cleanup() {
            URL.revokeObjectURL(blobUrl)
            urlMap.forEach(u => URL.revokeObjectURL(u))
        },
    }
}

/**
 * 读出「导出大屏」写下的数据文件(data/dashboard.js + data/datasets.js)。
 *
 * 有了这份数据,平台就能用自己的预览页渲染这块大屏:磁盘句柄只在当前页面有效,
 * 预览页拿不到;而把整份 html 做成 blob URL 又依赖当前页面一直开着(页面一刷新
 * 或一关,blob 就失效,新标签页里只剩一片黑)。直接把画布数据搬过去最稳。
 *
 * 不是导出格式(手写的 html、老版本目录)就返回 null,调用方退回归档方式打开。
 *
 * @returns {Promise<{componentData:Array, canvasStyleData:Object, datasets:Object|null}|null>}
 */
export async function readExportedData(item) {
    if (!item || item.kind !== 'dir' || !item.dir) {
        return null
    }

    const readText = async (path) => {
        try {
            const parts = path.split('/')
            let dir = item.dir
            for (const part of parts.slice(0, -1)) {
                dir = await dir.getDirectoryHandle(part)
            }
            const handle = await dir.getFileHandle(parts[parts.length - 1])
            return await (await handle.getFile()).text()
        } catch (e) {
            return null
        }
    }

    const dashboardText = await readText('data/dashboard.js')
    if (!dashboardText) {
        return null
    }
    const dashboard = parseWindowVar(dashboardText, '__DASHBOARD__')
    if (!dashboard || !Array.isArray(dashboard.componentData)) {
        return null
    }
    const datasetsText = await readText('data/datasets.js')
    return {
        componentData: dashboard.componentData,
        canvasStyleData: dashboard.canvasStyleData || dashboard.canvasStyle || {},
        datasets: (datasetsText && parseWindowVar(datasetsText, '__DATASETS__')) || null,
    }
}

/** 解析导出文件里的 `window.__XXX__ = {...};` —— 只认这一个赋值,不执行任何代码 */
function parseWindowVar(text, name) {
    const token = `window.${name}`
    const at = text.indexOf(token)
    if (at === -1) {
        return null
    }
    let body = text.slice(at + token.length).trim()
    if (body.charAt(0) === '=') {
        body = body.slice(1).trim()
    }
    while (body.endsWith(';')) {
        body = body.slice(0, -1).trim()
    }
    try {
        return JSON.parse(body)
    } catch (e) {
        return null
    }
}

/**
 * 把 baseDir(如 'static/css/')下的相对引用解析成大屏根目录下的规范路径。
 * 解析不了(绝对协议、越出根目录)就返回 null,调用方保持原样不动。
 */
function resolveRef(baseDir, ref) {
    if (!ref) return null
    // data: / http: / blob: / //cdn / #hash 都不是本地文件
    if (/^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith('//') || ref.startsWith('#')) return null
    const fromRoot = ref.startsWith('/')
    const parts = (fromRoot ? ref.slice(1) : `${baseDir}${ref}`).split('/')
    const out = []
    for (const part of parts) {
        if (part === '' || part === '.') continue
        if (part === '..') {
            if (!out.length) return null // 越出根目录,放弃
            out.pop()
            continue
        }
        out.push(part)
    }
    return out.join('/')
}
