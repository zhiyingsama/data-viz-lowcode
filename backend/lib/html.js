/**
 * 极简 HTML 文本工具。
 *
 * 单独一份是为了避免循环依赖：
 *   spider.js（内置爬虫）和 mySpiders.js（用户自定义爬虫）都要用这几个函数，
 *   而 mySpiders 又被 spider require，函数放其中任何一边都会绕圈。
 *
 * 这些函数同时会被注入到用户代码的 vm 沙箱里，所以不能依赖任何外部状态。
 */

/** 反转义常见实体。够用即可，不做完整的 HTML5 实体表 */
function decodeEntities(s) {
  return String(s)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/gi, '&')
}

/** 去标签 + 折叠空白，`<b>1.2万</b>` -> `1.2万` */
function plain(html) {
  return decodeEntities(String(html).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()
}

/**
 * 相对地址补全。src 可能写成 `//cdn.x/a.png`、`/img/a.png`、`a.png`。
 * origin 形如 `https://xl.16888.com`（不带结尾斜杠）。
 */
function toAbs(src, origin = '') {
  const s = String(src == null ? '' : src).trim()
  if (!s) return ''
  if (/^https?:\/\//i.test(s)) return s
  if (s.startsWith('//')) return `https:${s}`
  const base = String(origin || '').replace(/\/+$/, '')
  if (s.startsWith('/')) return base + s
  if (!base) return s
  try {
    return new URL(s, `${base}/`).href
  } catch (e) {
    return s
  }
}

module.exports = { decodeEntities, plain, toAbs }
