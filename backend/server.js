/**
 * Mock 后端服务 —— 零依赖，基于 Node 原生 http 模块。
 *
 * 启动：node server.js
 * 默认监听 http://localhost:6166（与前端 axios.js 的 baseURL 一致）
 * 换端口：PORT=7000 node server.js
 *
 * 响应信封（与前端 src/utils/axios.js 拦截器约定）：
 *   成功 -> { code: 200, msg: 'ok', data: ..., total: n }
 *   失败 -> { code: <非200>, msg: '错误描述' }
 * 前端在 code !== 200 时弹 Message 错误提示，因此业务错误应返回非 200。
 */

const http = require('node:http')
const { createRouter, sendJSON } = require('./lib/router')
const { serveFile } = require('./lib/static')
const assets = require('./lib/assets')
const datasets = require('./lib/datasets')
const ai = require('./lib/ai')
const crawler = require('./lib/crawler')
const spider = require('./lib/spider')
const overviewConfig = require('./lib/overviewConfig')
const db = require('./lib/db')

const PORT = Number(process.env.PORT || 6166)
const HOST = process.env.HOST || '0.0.0.0'

/** 快捷构造成功响应 */
const ok = (data, extra = {}) => ({ code: 200, msg: 'ok', data, ...extra })

/** 快捷构造失败响应 */
const fail = (msg, code = 400, data = null) => ({ code, msg, data })

/** 取分页参数，兼容不同命名 */
function paging(params, defaultSize = 10) {
  const page = Number(params.page || params.current || 1) || 1
  const pageSize = Number(params.pageSize || params.limit || defaultSize) || defaultSize
  return { page, pageSize, start: (page - 1) * pageSize }
}

/** 生成一个简单的随机 token（演示用，非加密） */
const makeToken = (userName) =>
  `${Buffer.from(`${userName}:${Date.now()}`).toString('base64')}.${Math.random().toString(36).slice(2, 10)}`

// 登录/注册产生的新用户，追加到库中
const addUser = (u) => db.users.insert({
  userName: u.us || u.userName,
  password: u.ps || u.password || '123456',
  name: u.name || u.us || u.userName,
  email: u.mail || u.email || '',
  state: 1,
  roleId: 2,
  createTime: new Date().toLocaleString('zh-CN', { hour12: false }),
})

// ---------------------------------------------------------------- 路由定义
const routes = [
  // ============================================================ 用户 / 认证
  {
    method: 'POST', path: '/user/login',
    handler: (params) => {
      const userName = params.us || params.userName
      const password = params.ps || params.password
      if (!userName || !password) return fail('用户名和密码不能为空')

      const user = db.users.all().find((u) => u.userName === userName)
      if (!user) return fail('用户不存在', 4001)
      if (user.password !== password) return fail('密码错误', 4002)
      if (user.state === 0) return fail('账号已被禁用，请联系管理员', 4003)

      const token = makeToken(userName)
      // 注意契约：前端 axios 响应拦截器 return response.data，
      // 因此 login.vue 里 res.token 读的是顶层字段，token 不能藏在 data 里。
      return ok(
        { userName: user.userName, name: user.name, roleId: user.roleId },
        {
          token,
          userName: user.userName,
          total: db.users.all().length,
          todayTotal: 1,
        }
      )
    },
  },
  {
    method: 'POST', path: '/user/reg',
    handler: (params) => {
      const userName = params.us || params.userName
      if (!userName) return fail('用户名不能为空')
      if (db.users.all().some((u) => u.userName === userName)) return fail('用户名已存在')
      const row = addUser(params)
      return ok({ id: row.id, userName: row.userName })
    },
  },
  {
    method: 'POST', path: '/user/getMailCode',
    handler: (params) => {
      if (!params.mail) return fail('邮箱不能为空')
      // 演示环境不真正发信，返回固定验证码
      return { code: 200, msg: '演示环境验证码为 8888', data: { mail: params.mail, code: '8888' } }
    },
  },
  {
    method: 'POST', path: '/user/page',
    handler: (params) => {
      const { page, pageSize, start } = paging(params)
      let rows = db.users.search(params, ['userName', 'name', 'email'])
      const list = rows.slice(start, start + pageSize).map(({ password, ...rest }) => rest)
      return ok(list, { total: rows.length })
    },
  },
  {
    method: 'POST', path: '/user/add',   handler: (p) => ok(addUser(p)) },
  {
    method: 'POST', path: '/user/update',
    handler: (params) => {
      const row = db.users.update(params.id, params)
      return row ? ok(row) : fail('用户不存在', 4004)
    },
  },
  {
    method: 'POST', path: '/user/del',
    handler: (params) => {
      const ids = Array.isArray(params.ids) ? params.ids : [params.id]
      ids.forEach((id) => db.users.remove(id))
      return ok({ deleted: ids.length })
    },
  },
  {
    method: 'POST', path: '/user/updateState',
    handler: (params) => {
      const row = db.users.update(params.id, { state: Number(params.state) })
      return row ? ok(row) : fail('用户不存在', 4004)
    },
  },
  {
    method: 'POST', path: '/user/updateRole',
    handler: (params) => {
      const row = db.users.update(params.id, { roleId: params.roleId })
      return row ? ok(row) : fail('用户不存在', 4004)
    },
  },
  {
    // 首页统计卡片：res.data = { total, totaltoday }
    method: 'POST', path: '/user/usercount',
    handler: () => {
      const today = new Date().toLocaleDateString('zh-CN')
      const totaltoday = db.loginLogs.all().filter((l) => String(l.loginTime || '').startsWith(today)).length
      return ok({ total: db.users.all().length, totaltoday })
    },
  },
  // 日志列表：前端 logList.vue 读 res.data / res.total / res.todayTotal
  {
    method: 'POST', path: '/user/log',
    handler: (params) => {
      const { pageSize, start } = paging(params, 20)
      const keyword = String(params.key || '').trim().toLowerCase()
      const from = String(params.start || '').slice(0, 10)
      const to = String(params.end || '').slice(0, 10)
      let rows = db.loginLogs.all().slice().reverse()
      // 关键字同时匹配账号/IP/浏览器/结果，用户不用记是哪个字段
      if (keyword) {
        rows = rows.filter((l) => [l.userName, l.ip, l.browser, l.status]
          .join(' ').toLowerCase().includes(keyword))
      }
      if (from) rows = rows.filter((l) => String(l.loginTime || '').slice(0, 10) >= from)
      if (to) rows = rows.filter((l) => String(l.loginTime || '').slice(0, 10) <= to)
      const today = new Date().toLocaleDateString('zh-CN')
      return ok(rows.slice(start, start + pageSize), {
        total: rows.length,
        todayTotal: rows.filter((l) => String(l.loginTime || '').startsWith(today)).length,
      })
    },
  },
  {
    method: 'POST', path: '/user/LoginLog',
    handler: () => {
      const today = new Date().toLocaleDateString('zh-CN')
      const rows = db.loginLogs.all()
      return ok({
        list: rows.slice().reverse(),
        total: rows.length,
        todayTotal: rows.filter((l) => String(l.loginTime || '').startsWith(today)).length,
      })
    },
  },
  {
    method: 'POST', path: '/user/countMonthly',
    handler: () => ok({
      list: [
        { month: `${new Date().getFullYear()}-01`, count: 12 }, { month: `${new Date().getFullYear()}-02`, count: 18 },
        { month: `${new Date().getFullYear()}-03`, count: 25 }, { month: `${new Date().getFullYear()}-04`, count: 31 },
        { month: `${new Date().getFullYear()}-05`, count: 28 }, { month: `${new Date().getFullYear()}-06`, count: 35 },
        { month: `${new Date().getFullYear()}-07`, count: 42 }, { month: `${new Date().getFullYear()}-08`, count: 38 },
        { month: `${new Date().getFullYear()}-09`, count: 46 }, { month: `${new Date().getFullYear()}-10`, count: 52 },
      ],
    }),
  },
  {
    method: 'POST', path: '/user/regMonthly',
    handler: () => ok({
      list: [
        { month: `${new Date().getFullYear()}-01`, count: 5 }, { month: `${new Date().getFullYear()}-02`, count: 8 },
        { month: `${new Date().getFullYear()}-03`, count: 6 }, { month: `${new Date().getFullYear()}-04`, count: 11 },
        { month: `${new Date().getFullYear()}-05`, count: 9 }, { month: `${new Date().getFullYear()}-06`, count: 14 },
        { month: `${new Date().getFullYear()}-07`, count: 12 }, { month: `${new Date().getFullYear()}-08`, count: 17 },
        { month: `${new Date().getFullYear()}-09`, count: 15 }, { month: `${new Date().getFullYear()}-10`, count: 21 },
      ],
    }),
  },

  // ============================================================ 角色
  {
    method: 'POST', path: '/role/page',
    handler: (params) => {
      const { pageSize, start } = paging(params)
      const rows = db.roles.search(params, ['roleName', 'roleKey'])
      return ok(rows.slice(start, start + pageSize), { total: rows.length })
    },
  },
  {
    method: 'POST', path: '/role/add',   handler: (p) => ok(db.roles.insert(p)) },
  {
    method: 'POST', path: '/role/update',
    handler: (p) => (db.roles.update(p.id, p) ? ok(db.roles.find(p.id)) : fail('角色不存在', 4004)),
  },
  {
    method: 'POST', path: '/role/del',
    handler: (p) => {
      const ids = Array.isArray(p.ids) ? p.ids : [p.id]
      ids.forEach((id) => db.roles.remove(id))
      return ok({ deleted: ids.length })
    },
  },
  {
    method: 'POST', path: '/role/setPermits',
    handler: (p) => ok({ roleId: p.roleId, permits: p.permits || [] }),
  },

  // ============================================================ 权限 / 菜单
  {
    method: 'POST', path: '/permit/list',
    handler: (params) => {
      const { pageSize, start } = paging(params)
      const rows = db.permits.all()
      return ok(rows.slice(start, start + pageSize), { total: rows.length })
    },
  },
  {
    method: 'POST', path: '/permit/add',   handler: (p) => ok(db.permits.insert(p)) },
  {
    method: 'POST', path: '/permit/update',
    handler: (p) => (db.permits.update(p.id, p) ? ok(db.permits.find(p.id)) : fail('权限不存在', 4004)),
  },
  {
    method: 'POST', path: '/permit/del',
    handler: (p) => {
      const ids = Array.isArray(p.ids) ? p.ids : [p.id]
      ids.forEach((id) => db.permits.remove(id))
      return ok({ deleted: ids.length })
    },
  },
  // 左侧菜单树：前端期望 res.data 为含 children 的树
  {
    method: 'POST', path: '/permit/menus',
    handler: () => ok(db.buildPermitTree(db.permits.all())),
  },

  // ============================================================ 销售数据（GET）
  // 前端 salesTable.vue 读 res.data.list / res.data.total
  // commentList.vue 读 res.data.list
  {
    method: 'GET', path: '/sales/get',
    handler: () => {
      const rows = db.sales.all()
      return ok({ list: rows, total: rows.length })
    },
  },

  // ============================================================ 项目展示
  {
    method: 'POST', path: '/projectShow/page',
    handler: (p) => {
      const { pageSize, start } = paging(p)
      const rows = db.projectShows.search(p, ['name', 'type', 'status'])
      return ok(rows.slice(start, start + pageSize), { total: rows.length })
    },
  },
  { method: 'POST', path: '/projectShow/add',   handler: (p) => ok(db.projectShows.insert(p)) },
  {
    method: 'POST', path: '/projectShow/update',
    handler: (p) => (db.projectShows.update(p.id, p) ? ok(db.projectShows.find(p.id)) : fail('记录不存在', 4004)),
  },
  {
    method: 'POST', path: '/projectShow/del',
    handler: (p) => {
      const ids = Array.isArray(p.ids) ? p.ids : [p.id]
      ids.forEach((id) => db.projectShows.remove(id))
      return ok({ deleted: ids.length })
    },
  },

  // ============================================================ 技能
  {
    method: 'POST', path: '/skill/page',
    handler: (p) => {
      const { pageSize, start } = paging(p)
      const rows = db.skills.search(p, ['name', 'category', 'level'])
      return ok(rows.slice(start, start + pageSize), { total: rows.length })
    },
  },
  { method: 'POST', path: '/skill/add',    handler: (p) => ok(db.skills.insert(p)) },
  {
    method: 'POST', path: '/skill/update',
    handler: (p) => (db.skills.update(p.id, p) ? ok(db.skills.find(p.id)) : fail('记录不存在', 4004)),
  },
  {
    method: 'POST', path: '/skill/del',
    handler: (p) => {
      const ids = Array.isArray(p.ids) ? p.ids : [p.id]
      ids.forEach((id) => db.skills.remove(id))
      return ok({ deleted: ids.length })
    },
  },

  // 简历模块下的若干页面，前端 api 中路径都挂在 /basicInformation 下
  ...['page', 'add', 'update', 'del', 'ewPage', 'ewAdd', 'ewUpdate', 'ewDel',
      'HandsomeMePage', 'HandsomeMeAdd', 'ProjectExperiencePage', 'ProjectExperienceAdd',
      'ProjectExperienceUpdate', 'ProjectExperienceDel', 'SkillControlPage', 'SkillControlAdd',
      'SkillControlUpdate', 'SkillControlDel',
     ].map((action) => ({
    method: 'POST',
    path: `/basicInformation/${action}`,
    handler: () => {
      // 这些是简历展示页的读接口，统一返回空列表，前端可正常渲染空态
      if (action.toLowerCase().endsWith('page')) {
        return ok([], { total: 0 })
      }
      return ok({ success: true })
    },
  })),

  // ============================================================ 看板素材库
  // 图片走 base64 data URL 上传（bodyLimit 要给足：base64 比原图大 1/3）
  {
    method: 'POST',
    path: '/asset/upload',
    bodyLimit: 16 * 1024 * 1024,
    handler: (params) => {
      const row = assets.save({ name: params.name, dataUrl: params.dataUrl })
      if (!row) {
        return fail(`只支持 png/jpg/gif/webp/bmp/ico 格式的图片，且不超过 ${assets.MAX_BYTES / 1024 / 1024}MB`)
      }
      return ok(row)
    },
  },
  { method: 'POST', path: '/asset/list',  handler: () => { const rows = assets.list(); return ok(rows, { total: rows.length }) } },
  {
    method: 'POST', path: '/asset/del',
    handler: (params) => {
      const name = params.fileName || params.name
      if (!name) return fail('缺少 fileName')
      return assets.remove(name) ? ok({ deleted: 1 }) : fail('素材不存在或无权删除', 4004)
    },
  },

  // ============================================================ 数据集（car 销量数据）
  // 分组：只回分组名，不解析数据文件 —— 侧栏「数据存储」下拉用，必须够快
  { method: 'GET', path: '/data/groups', handler: () => ok(datasets.groups()) },
  // 清单：不带内容，只给 key/label/行数/字段，供「数据存储」页左侧选数据集
  { method: 'POST', path: '/data/catalogs', handler: () => { const rows = datasets.catalogs(); return ok(rows, { total: rows.length }) } },
  // 分页查询：单次最多 200 行，19MB 的原始数据永远不会整包发给前端
  {
    method: 'POST', path: '/data/query',
    handler: (params) => {
      const result = datasets.query(params)
      if (!result) return fail(`数据集不存在: ${params.key}`, 4004)
      return ok(result.list, { total: result.total, page: result.page, pageSize: result.pageSize, fields: result.fields, columns: result.columns })
    },
  },
  // 整表：给后续搬进来的图表组件直接喂（按需加载 + LRU 缓存）
  {
    method: 'GET', path: '/data/get',
    handler: (params) => {
      const rows = datasets.all(params.key)
      if (!rows) return fail(`数据集不存在: ${params.key}`, 4004)
      return ok(rows, { total: rows.length })
    },
  },

  // ============================================================ AI 数据分析
  // key 只存在后端（backend/.env.local），前端永远拿不到。
  // 模型只出「查询计划」，聚合由 lib/ai.js 在原始数据上算，数字不会编。
  { method: 'GET', path: '/ai/status', handler: async () => ok(await ai.status()) },
  {
    method: 'POST', path: '/ai/analyze',
    handler: async (params) => {
      try {
        const result = await ai.analyze({
          key: params.key,
          keys: params.keys,
          question: params.question,
          history: params.history,
        })
        return ok(result)
      } catch (e) {
        // 429/502 这类是上游的问题，返回可读文案，别让前端只看到 500
        return fail(e.message || 'AI 分析失败', e.status && e.status >= 400 ? e.status : 500)
      }
    },
  },
  {
    method: 'POST', path: '/ai/probe',
    handler: async () => {
      try {
        return ok(await ai.probe())
      } catch (e) {
        return fail(e.message || '模型探测失败', e.status && e.status >= 400 ? e.status : 500)
      }
    },
  },

  // ============================================================ AI 服务商管理
  // 用户在「系统 → AI 管理」页手动填 key / Base URL / 模型，落在
  // backend/.ai-providers.json（已 gitignore），对前端只回显末四位。
  { method: 'GET', path: '/ai/providers', handler: () => ok(ai.providers.list()) },
  {
    method: 'POST', path: '/ai/providers/save',
    handler: (params) => {
      try {
        return ok(ai.providers.save(params))
      } catch (e) {
        return fail(e.message || '保存失败', e.status || 400)
      }
    },
  },
  {
    method: 'POST', path: '/ai/providers/del',
    handler: (params) => {
      try {
        return ok(ai.providers.remove(params.id))
      } catch (e) {
        return fail(e.message || '删除失败', e.status || 400)
      }
    },
  },
  {
    method: 'POST', path: '/ai/providers/activate',
    handler: (params) => {
      try {
        return ok(ai.providers.activate(params.id))
      } catch (e) {
        return fail(e.message || '切换失败', e.status || 400)
      }
    },
  },
  {
    method: 'POST', path: '/ai/providers/test',
    handler: async (params) => {
      try {
        return ok(await ai.providers.test(params))
      } catch (e) {
        return fail(e.message || '连接失败', e.status || 400)
      }
    },
  },
  {
    method: 'GET', path: '/ai/providers/models',
    handler: async (params) => {
      try {
        return ok(await ai.providers.models(params))
      } catch (e) {
        return fail(e.message || '拉取模型列表失败', e.status || 400)
      }
    },
  },

  // ============================================================ 采集任务（演示）
  // 任务表在 lib/crawler.js 里，是内存实现：run 只是把状态改成 running，
  // 4 秒后自动结算成 success 并累加行数，不会真的去抓数据。
  { method: 'GET', path: '/crawler/status', handler: () => ok(crawler.status()) },
  {
    method: 'POST', path: '/crawler/run',
    handler: (params) => {
      const row = crawler.run(params.id)
      return row ? ok(row) : fail('任务不存在或已停用', 4004)
    },
  },
  {
    method: 'POST', path: '/crawler/toggle',
    handler: (params) => {
      const row = crawler.toggle(params.id)
      return row ? ok(row) : fail('任务不存在', 4004)
    },
  },

  // ============================================================ 爬虫库（真爬虫）
  // lib/spider.js 是「爬虫注册表」：内置的写死在 SPIDERS 里（车主之家一条，
  // 5 个销量榜共用一个解析器）；用户在页面上新建的爬虫存在 lib/mySpiders.js
  // （落盘 backend/.my-spiders.json），两边在 allSpiders() 里合并，卡片/抓取/
  // 数据集逻辑完全共用。
  // 抓取是真发 HTTP 请求，全量 5 个榜约 30 个页面、20~40 秒，前端必须用 longService。
  // save !== false 时直接把结果写进 backend/data/<key>.json，数据存储/AI 分析立即可用。
  { method: 'GET', path: '/crawler/spiders', handler: () => ok(spider.info()) },
  {
    method: 'POST', path: '/crawler/spiders/run',
    handler: async (params) => {
      try {
        return ok(await spider.run({
          spiderId: params.spiderId,
          ids: params.ids,
          maxPages: params.maxPages,
          save: params.save,
          sample: params.sample,
        }))
      } catch (e) {
        return fail(e.message || '抓取失败', e.status || 500)
      }
    },
  },
  // 自定义爬虫：定义（含解析代码）+ 增删改 + 试跑
  { method: 'GET', path: '/crawler/spiders/custom', handler: () => ok(spider.customList()) },
  {
    method: 'POST', path: '/crawler/spiders/custom/save',
    handler: (params) => {
      try {
        return ok(spider.customSave(params.spider || params))
      } catch (e) {
        return fail(e.message || '保存失败', e.status || 400)
      }
    },
  },
  {
    method: 'POST', path: '/crawler/spiders/custom/del',
    handler: (params) => {
      try {
        return ok(spider.customRemove(params.id))
      } catch (e) {
        return fail(e.message || '删除失败', e.status || 400)
      }
    },
  },
  {
    method: 'POST', path: '/crawler/spiders/custom/test',
    handler: async (params) => {
      try {
        return ok(await spider.testParse({
          code: params.code,
          site: params.site,
          entry: params.entry,
        }))
      } catch (e) {
        return fail(e.message || '试跑失败', e.status || 500)
      }
    },
  },

  // ============================================================ 概览页配置
  // 「系统 → 概览配置」页改的那份代码，落在 backend/overview.config.js（gitignore）。
  // 保存时在 vm 里求值一遍做校验，语法/形状不对直接拒绝，不会留下半成品文件。
  { method: 'GET', path: '/overview/config', handler: () => ok(overviewConfig.read()) },
  {
    method: 'POST', path: '/overview/config/save',
    handler: (params) => {
      try {
        return ok(overviewConfig.save(params))
      } catch (e) {
        return fail(e.message || '保存失败', e.status || 400)
      }
    },
  },
  { method: 'POST', path: '/overview/config/reset', handler: () => ok(overviewConfig.reset()) },

  // ============================================================ 健康检查
  { method: 'GET', path: '/health', handler: () => ok({ status: 'up', uptime: process.uptime() }) },
]

// 素材和数据集的原始文件：/assets/xxx.png、/data/xxx.json
// 必须走在路由表之前 —— 路由是精确匹配，表达不了这种带文件名的前缀路径。
const STATIC_PREFIXES = [
  { prefix: '/assets/', dir: assets.UPLOAD_DIR },
  { prefix: '/data/',   dir: datasets.DATA_DIR },
]

// ---------------------------------------------------------------- 启动
// 把自定义爬虫的数据集中文名登记给 datasets（LABELS 是内存常量，重启要重放一遍）
spider.registerLabels()

const router = createRouter(routes)

const server = http.createServer(async (req, res) => {
  // CORS 预检请求直接放行
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,token,userName',
      'Access-Control-Max-Age': '86400',
    })
    return res.end()
  }

  // 先试静态文件（素材图、数据集 JSON），命中就直接流式返回
  if (req.method === 'GET' || req.method === 'HEAD') {
    const pathname = new URL(req.url, 'http://localhost').pathname
    for (const s of STATIC_PREFIXES) {
      if (pathname.startsWith(s.prefix)) {
        if (serveFile(req, res, s.dir, pathname.slice(s.prefix.length))) return
        break // 前缀命中但文件不存在 → 落到下面统一 404，别再试别的前缀
      }
    }
  }

  const handled = await router(req, res)
  if (!handled) {
    sendJSON(res, 404, { code: 404, msg: `接口不存在: ${req.method} ${req.url}`, data: null })
  }
})

server.listen(PORT, HOST, () => {
  console.log('==============================================')
  console.log('  Data-Viz Mock 后端已启动')
  console.log('==============================================')
  console.log(`  监听地址 : http://localhost:${PORT}`)
  console.log(`  接口数量 : ${routes.length}`)
  console.log(`  健康检查 : http://localhost:${PORT}/health`)
  console.log('')
  console.log('  测试账号 : admin / 123456')
  console.log('  停止服务 : Ctrl + C')
  console.log('==============================================')
})

// 端口被占用时给出可操作的提示，而不是抛出晦涩的堆栈
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n[错误] 端口 ${PORT} 已被占用。`)
    console.error(`       关闭占用进程，或换端口启动：PORT=7000 node server.js\n`)
    process.exit(1)
  }
  console.error('[错误] 服务启动失败：', err)
  process.exit(1)
})
