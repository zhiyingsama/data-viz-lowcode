/**
 * 素材库 —— 背景图之类的静态素材存后端磁盘，重启不丢。
 *
 * 设计取舍：
 * 1. **不建索引文件**，列表直接扫目录。索引和磁盘总会不同步（手动删过文件、
 *    传到一半崩了），扫目录永远是对的，代价只是几毫秒。
 * 2. **文件名带时间戳前缀**，同名不覆盖而是追加序号，避免两个页面各传一张
 *    bg.png 互相顶掉。
 * 3. **只认图片**，MIME 和扩展名都过白名单 —— 这个目录是被 http GET 出去的，
 *    放个 .html 或 .svg 里的脚本就是个存储型 XSS。
 */

const fs = require('node:fs')
const path = require('node:path')

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads')

// data URL 头里的 type → 扩展名。两边都过白名单，不认的一律拒。
const EXT_BY_TYPE = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/bmp': '.bmp',
  'image/ico': '.ico',
}

// 单文件上限（原始字节，不是 base64 后的长度）
const MAX_BYTES = 8 * 1024 * 1024

function ensureDir() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
}

/**
 * 从 data URL 解出扩展名和 Buffer。
 * @returns {{ext:string, buf:Buffer}|null} 非法/超限返回 null
 */
function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return null
  const m = /^data:([a-z0-9/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl)
  if (!m) return null

  const type = m[1].toLowerCase()
  const ext = EXT_BY_TYPE[type]
  if (!ext) return null

  let buf
  try {
    buf = Buffer.from(m[2], 'base64')
  } catch (e) {
    return null
  }
  // base64 解不出内容时 Buffer.from 不抛错而是给空 buffer，这里拦住
  if (!buf.length || buf.length > MAX_BYTES) return null

  // 再核一次魔数 —— 头能伪造，但图片文件的前几个字节不能
  if (!sniffsLikeImage(buf, ext)) return null

  return { ext, buf }
}

function sniffsLikeImage(buf, ext) {
  if (buf.length < 12) return false
  const b = buf
  const isPng = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47
  const isJpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
  const isGif = b.slice(0, 4).toString('latin1') === 'GIF8'
  const isBmp = b[0] === 0x42 && b[1] === 0x4d
  const isWebp = b.slice(0, 4).toString('latin1') === 'RIFF' && b.slice(8, 12).toString('latin1') === 'WEBP'
  const isIco = b[0] === 0x00 && b[1] === 0x00 && b[2] === 0x01 && b[3] === 0x00

  if (ext === '.png') return isPng
  if (ext === '.jpg') return isJpeg
  if (ext === '.gif') return isGif
  if (ext === '.bmp') return isBmp
  if (ext === '.webp') return isWebp
  if (ext === '.ico') return isIco
  return false
}

/**
 * 用户给的名字只用于"读起来方便"，不参与路径拼接。
 * 去掉扩展名、去掉路径分隔符和控制字符，截断到 60 字符。
 */
function safeBaseName(originalName) {
  const raw = String(originalName || '').replace(/\.[^.]*$/, '')
  const cleaned = raw
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
  return cleaned || '未命名'
}

/** 落盘文件名：时间戳 + 序号 + 原名，同名不覆盖 */
function uniquePath(base, ext) {
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
  let candidate = path.join(UPLOAD_DIR, `${stamp}_${base}${ext}`)
  if (!fs.existsSync(candidate)) return candidate
  for (let i = 2; i < 1000; i++) {
    const next = path.join(UPLOAD_DIR, `${stamp}_${base}_${i}${ext}`)
    if (!fs.existsSync(next)) return next
  }
  return path.join(UPLOAD_DIR, `${stamp}_${base}_${Date.now()}${ext}`)
}

/**
 * 保存一张素材。
 * @param {{name?:string, dataUrl:string}} input
 * @returns {{fileName:string, url:string, size:number, name:string, time:string}|null}
 */
function save(input) {
  ensureDir()
  const parsed = parseDataUrl(input && input.dataUrl)
  if (!parsed) return null

  const base = safeBaseName(input.name)
  const filePath = uniquePath(base, parsed.ext)
  fs.writeFileSync(filePath, parsed.buf)

  const fileName = path.basename(filePath)
  return {
    fileName,
    // 相对路径：前端按自己的 baseURL 拼，写死 host 的话换端口就废了
    url: `assets/${fileName}`,
    size: parsed.buf.length,
    name: base,
    time: statTime(filePath),
  }
}

function statTime(filePath) {
  try {
    const d = fs.statSync(filePath).mtime
    const p = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
  } catch (e) {
    return ''
  }
}

/** 扫目录出列表，按修改时间倒序（最新的在最前） */
function list() {
  ensureDir()
  return fs
    .readdirSync(UPLOAD_DIR)
    .filter((f) => !f.startsWith('.'))
    .map((f) => {
      const abs = path.join(UPLOAD_DIR, f)
      let stat
      try {
        stat = fs.statSync(abs)
      } catch (e) {
        return null
      }
      if (!stat.isFile()) return null
      return {
        fileName: f,
        url: `assets/${f}`,
        size: stat.size,
        // 文件名前 14 位是时间戳，但显示名用去掉扩展名的原名更可读
        name: f.replace(/^\d{14}_/, '').replace(/\.[^.]*$/, ''),
        time: statTime(abs),
      }
    })
    .filter(Boolean)
    .sort((a, b) => (a.time < b.time ? 1 : -1))
}

/**
 * 删除素材。
 * 只允许删 UPLOAD_DIR 直接子文件 —— fileName 是从目录扫出来的，
 * 这里再用 basename 收一次口，防止调用方直接传 '../../etc/passwd'。
 */
function remove(fileName) {
  if (typeof fileName !== 'string' || !fileName) return false
  const safe = path.basename(fileName)
  if (safe !== fileName) return false

  const abs = path.join(UPLOAD_DIR, safe)
  const root = path.resolve(UPLOAD_DIR)
  if (!path.resolve(abs).startsWith(root + path.sep)) return false

  try {
    fs.unlinkSync(abs)
    return true
  } catch (e) {
    return false
  }
}

module.exports = { save, list, remove, UPLOAD_DIR, MAX_BYTES }
