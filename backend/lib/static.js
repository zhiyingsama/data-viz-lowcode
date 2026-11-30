/**
 * 极简静态文件服务 —— 零依赖，供 /assets/*（上传素材）和 /data/*（数据集）使用。
 *
 * 为什么单独一个文件：这两个目录的内容是"别人读、自己写"，
 * 路由表是精确匹配（normalize 后 == ），没法表达 /assets/xxx.png 这种前缀，
 * 所以在进入路由器之前先试一次静态命中。
 */

const fs = require('node:fs')
const path = require('node:path')

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.bmp': 'image/bmp',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

/**
 * 把 URL 路径映射到磁盘文件，并挡住路径穿越。
 *
 * '..%2F..' 这类编码过的穿越必须在 decodeURIComponent 之后再归一化，
 * 否则 path.join 会把它们当普通目录名，serveFile 又用 path.resolve 对齐根，
 * 两次判断用的不是同一套字符串，拦不住。
 *
 * @returns {string|null} 绝对路径；不合法或越界返回 null
 */
function resolveFile(rootDir, relPath) {
  let decoded
  try {
    decoded = decodeURIComponent(relPath)
  } catch (e) {
    return null
  }

  // 统一分隔符后去掉开头的 ./、/，再交给 path.resolve 做归一化
  const cleaned = decoded.replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/^\/+/, '')
  if (!cleaned) return null

  const root = path.resolve(rootDir)
  const abs = path.resolve(root, cleaned)

  // path.resolve 已把 '..' 归一化掉；只要结果不在根内就是越界
  if (abs !== root && !abs.startsWith(root + path.sep)) return null

  return abs
}

/**
 * 尝试把请求当作静态文件响应。
 * @param {object} req   node http 请求
 * @param {object} res   node http 响应
 * @param {string} rootDir 静态根目录
 * @param {string} relPath  URL 里去掉前缀后的剩余路径
 * @returns {boolean} 是否已响应（false = 不是静态文件，继续走路由）
 */
function serveFile(req, res, rootDir, relPath) {
  const abs = resolveFile(rootDir, relPath)
  if (!abs) return false

  let stat
  try {
    stat = fs.statSync(abs)
  } catch (e) {
    return false
  }
  if (!stat.isFile()) return false

  const type = MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream'
  const headers = {
    'Content-Type': type,
    'Content-Length': stat.size,
    // 素材和数据集都不常变，允许缓存；改名/重传会换文件名，不会串
    'Cache-Control': 'public, max-age=3600',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,token,userName',
  }

  // 数据集 JSON 可能几 MB，只取不写，用流式响应避免一次性读进内存
  if (req.method === 'HEAD') {
    res.writeHead(200, headers)
    res.end()
    return true
  }

  res.writeHead(200, headers)
  const stream = fs.createReadStream(abs)
  stream.on('error', () => {
    if (!res.headersSent) res.writeHead(500)
    res.end()
  })
  stream.pipe(res)
  return true
}

module.exports = { serveFile, resolveFile, MIME }
