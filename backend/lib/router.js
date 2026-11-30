/**
 * 极简 HTTP 路由工具 —— 零依赖，基于 Node 原生 http 模块。
 *
 * 设计要点：
 * 1. 路径匹配忽略末尾斜杠，兼容 '/user/page' 与 '/user/page/'。
 * 2. 前端所有请求均为 POST（少数 GET），统一走 JSON body 解析。
 * 3. 统一响应信封 { code, msg, data }，与前端 axios 拦截器约定一致。
 */

// 归一化路径：去掉首尾斜杠，避免 '/user/page' 与 '/user/page/' 匹配不一致
function normalize(path) {
  if (!path) return '/'
  const trimmed = path.replace(/^\/+/, '').replace(/\/+$/, '')
  return trimmed ? '/' + trimmed : '/'
}

/**
 * 解析请求体。
 * 前端 axios 默认发送 Content-Type: application/json；
 * 部分 GET 请求无 body，此时返回空对象。
 *
 * @param {number} limit 字节上限。默认 5MB；素材上传这类路由可传更大的值
 *   （图片转 base64 会膨胀 1/3，4MB 的图就有 5.4MB 的 body）。
 *
 * 超限时不再 resolve({}) 并 destroy —— 那样 handler 拿到空参数照样返回 200，
 * 而且连接被掐断后响应根本发不出去，前端只会看到一个挂死的请求。
 * 现在改成继续排空 socket 但丢弃内容，最后 resolve({ __overflow: true })，
 * 由路由器回 413，前端才能收到可读的错误。
 */
function parseBody(req, limit = 5 * 1024 * 1024) {
  return new Promise((resolve) => {
    const chunks = []
    let size = 0
    let oversize = false

    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        oversize = true
        chunks.length = 0 // 已收内容立刻释放，只留排空用
        return
      }
      chunks.push(chunk)
    })

    req.on('end', () => {
      if (oversize) {
        resolve({ __overflow: true, __limit: limit })
        return
      }
      const raw = Buffer.concat(chunks).toString('utf8')
      if (!raw) return resolve({})
      try {
        resolve(JSON.parse(raw))
      } catch (e) {
        // 兼容 query string 形式：a=1&b=2
        const parsed = {}
        raw.split('&').forEach((pair) => {
          if (!pair) return
          const idx = pair.indexOf('=')
          const key = idx === -1 ? pair : pair.slice(0, idx)
          const val = idx === -1 ? '' : pair.slice(idx + 1)
          try {
            parsed[decodeURIComponent(key)] = decodeURIComponent(val)
          } catch (e) {
            parsed[key] = val
          }
        })
        resolve(parsed)
      }
    })

    req.on('error', () => resolve({}))
  })
}

/** 合并 URL 查询参数与 body，GET 请求时前者生效 */
function collectParams(req, url, body) {
  const params = { ...body }
  if (url.searchParams) {
    url.searchParams.forEach((value, key) => {
      params[key] = value
    })
  }
  return params
}

/**
 * 创建路由器。
 * @param {Array<{method:string,path:string,handler:Function,bodyLimit?:number}>} routes
 *   bodyLimit 为该路由的请求体上限（字节），不传走默认 5MB。
 */
function createRouter(routes) {
  const table = routes.map((r) => ({
    method: r.method.toUpperCase(),
    path: normalize(r.path),
    handler: r.handler,
    bodyLimit: r.bodyLimit,
  }))

  /**
   * 处理一次请求。
   * @returns {boolean} 是否已处理该请求（未处理返回 false，便于兜底 404）
   */
  return async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost')
    const path = normalize(url.pathname)
    const method = req.method.toUpperCase()

    const route = table.find((r) => r.path === path && r.method === method)
    if (!route) return false

    const body = await parseBody(req, route.bodyLimit)

    // 请求体超限：必须给出 413 而不是让 handler 拿着空对象当成功处理
    if (body && body.__overflow) {
      sendJSON(res, 413, {
        code: 413,
        msg: `请求体超过 ${Math.round(body.__limit / 1024 / 1024)}MB 上限，请压缩后再上传`,
        data: null,
      })
      return true
    }

    const params = collectParams(req, url, body)

    try {
      const result = await route.handler(params, req, res)
      // 处理器已自行响应（如文件下载）时不再重复写入
      if (res.writableEnded) return true
      sendJSON(res, 200, result === undefined ? { code: 200, data: null } : result)
    } catch (err) {
      sendJSON(res, 500, {
        code: 500,
        msg: err && err.message ? err.message : '服务器内部错误',
        data: null,
      })
    }
    return true
  }
}

/** 写出 JSON 响应，附带 CORS 头（前后端不同端口，必须放开） */
function sendJSON(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,token,userName',
    'Access-Control-Max-Age': '86400',
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
}

module.exports = { createRouter, sendJSON, normalize }
