/**
 * 内存数据库 —— 用普通数组模拟"表"。
 *
 * 为什么不用真数据库：
 * 本项目是前端联调用的 Mock 后端，数据量小、结构简单，
 * 数组足够，且免去安装和配置成本。数据在进程重启后重置。
 */

const nextId = (list) => list.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1

/**
 * 通用 CRUD 工厂。
 * @param {string} name 表名（用于报错信息）
 * @param {Array} seed 初始数据
 */
function createTable(name, seed = []) {
  const rows = seed.map((row, i) => ({ id: row.id ?? i + 1, ...row }))

  return {
    name,
    all: () => rows,

    find(id) {
      return rows.find((r) => String(r.id) === String(id))
    },

    insert(data) {
      const row = { id: nextId(rows), ...data }
      rows.push(row)
      return row
    },

    update(id, data) {
      const idx = rows.findIndex((r) => String(r.id) === String(id))
      if (idx === -1) return null
      rows[idx] = { ...rows[idx], ...data, id: rows[idx].id }
      return rows[idx]
    },

    remove(id) {
      const idx = rows.findIndex((r) => String(r.id) === String(id))
      if (idx === -1) return null
      return rows.splice(idx, 1)[0]
    },

    /**
     * 分页查询。
     * @param {object} params 支持 page/pageSize（也兼容 current/limit 命名）
     */
    page(params = {}) {
      const page = Number(params.page || params.current || 1) || 1
      const pageSize = Number(params.pageSize || params.limit || 10) || 10
      const start = (page - 1) * pageSize
      return {
        list: rows.slice(start, start + pageSize),
        total: rows.length,
        page,
        pageSize,
      }
    },

    /** 按任意字段模糊匹配，用于列表搜索框 */
    search(params = {}, fields = []) {
      const keyword = String(params.keyword || params.name || '').trim().toLowerCase()
      if (!keyword || fields.length === 0) return rows
      return rows.filter((row) =>
        fields.some((f) => String(row[f] ?? '').toLowerCase().includes(keyword))
      )
    },
  }
}

// ---------------------------------------------------------------- 用户
const users = createTable('users', [
  { userName: 'admin', password: '123456', name: '超级管理员', email: 'admin@example.com', state: 1, roleId: 1, createTime: '2026-01-05 09:12:00' },
  { userName: 'zhangsan', password: '123456', name: '张三', email: 'zhangsan@example.com', state: 1, roleId: 2, createTime: '2026-02-11 14:30:00' },
  { userName: 'lisi', password: '123456', name: '李四', email: 'lisi@example.com', state: 0, roleId: 2, createTime: '2026-03-08 10:05:00' },
  { userName: 'wangwu', password: '123456', name: '王五', email: 'wangwu@example.com', state: 1, roleId: 3, createTime: '2026-04-19 16:47:00' },
  { userName: 'zhaoliu', password: '123456', name: '赵六', email: 'zhaoliu@example.com', state: 1, roleId: 3, createTime: '2026-05-22 08:20:00' },
])

// ---------------------------------------------------------------- 角色
const roles = createTable('roles', [
  { roleName: '超级管理员', roleKey: 'admin', sort: 1, createTime: '2026-01-05 09:00:00' },
  { roleName: '普通用户', roleKey: 'user', sort: 2, createTime: '2026-01-05 09:01:00' },
  { roleName: '访客', roleKey: 'guest', sort: 3, createTime: '2026-01-05 09:02:00' },
])

// ---------------------------------------------------------------- 权限菜单
const permits = createTable('permits', [
  { name: '首页', path: 'index/index', fid: 0, level: 0, mark: '', sort: 0 },
  { name: '可视化大屏', path: 'dragHome/index', fid: 0, level: 0, mark: '', sort: 0 },
  {
    name: '用户与权限管理', path: 'userManager', fid: 0, level: 0, mark: '权限管理', sort: 1,
    children: [
      { name: '权限项目', path: 'accessList', fid: 1, level: 1, mark: '权限管理', sort: 1 },
      { name: '角色管理', path: 'roleList', fid: 1, level: 1, mark: '权限管理', sort: 2 },
      { name: '用户管理', path: 'userList', fid: 1, level: 1, mark: '权限管理', sort: 3 },
    ],
  },
  {
    name: '系统日志', path: 'log', fid: 0, level: 0, mark: '', sort: 2,
    children: [
      { name: '登录日志', path: 'log/index', fid: 4, level: 1, mark: '', sort: 1 },
    ],
  },
])

// ---------------------------------------------------------------- 销售数据
const sales = createTable('sales', [
  { id: 1, month: '2026-01', amount: 128500, orders: 412, region: '华东' },
  { id: 2, month: '2026-02', amount: 143200, orders: 468, region: '华东' },
  { id: 3, month: '2026-03', amount: 167800, orders: 531, region: '华东' },
  { id: 4, month: '2026-04', amount: 152400, orders: 497, region: '华北' },
  { id: 5, month: '2026-05', amount: 189600, orders: 588, region: '华南' },
  { id: 6, month: '2026-06', amount: 203700, orders: 642, region: '西南' },
  { id: 7, month: '2026-07', amount: 198300, orders: 611, region: '华中' },
  { id: 8, month: '2026-08', amount: 224500, orders: 703, region: '华东' },
  { id: 9, month: '2026-09', amount: 241800, orders: 756, region: '华北' },
  { id: 10, month: '2026-10', amount: 268900, orders: 824, region: '华南' },
])

// ---------------------------------------------------------------- 登录日志
const loginLogs = createTable('loginLogs', [
  { userName: 'admin', ip: '127.0.0.1', browser: 'Chrome 141', status: '成功', loginTime: '2026-10-12 09:12:33' },
  { userName: 'zhangsan', ip: '192.168.1.24', browser: 'Chrome 140', status: '成功', loginTime: '2026-10-12 10:05:18' },
  { userName: 'lisi', ip: '192.168.1.87', browser: 'Edge 140', status: '失败', loginTime: '2026-10-12 11:48:02' },
  { userName: 'admin', ip: '127.0.0.1', browser: 'Chrome 141', status: '成功', loginTime: '2026-10-12 14:22:47' },
  { userName: 'wangwu', ip: '10.0.0.16', browser: 'Firefox 133', status: '成功', loginTime: '2026-10-11 16:39:20' },
])

// ---------------------------------------------------------------- 留言/评论
const comments = createTable('comments', [
  { id: 1, userName: '张三', content: '大屏效果很流畅，数据刷新也快。', createTime: '2026-10-12 09:20:11' },
  { id: 2, userName: '李四', content: '图表配色可以再优化一下。', createTime: '2026-10-12 10:44:52' },
  { id: 3, userName: '王五', content: '希望能支持导出 PDF。', createTime: '2026-10-11 17:02:38' },
  { id: 4, userName: '赵六', content: '移动端适配做得不错。', createTime: '2026-10-11 15:27:09' },
  { id: 5, userName: '张三', content: '筛选功能很实用。', createTime: '2026-10-10 11:13:44' },
])

/**
 * 把扁平的权限记录组装成树。
 * 前端 leftMenu.vue 期望层级为 [{ id, name, path, level, mark, sort, children: [] }]
 */
function buildPermitTree(rows) {
  const nodes = rows.map((r) => ({ ...r, children: [] }))
  const map = new Map(nodes.map((n) => [String(n.id), n]))

  const roots = []
  nodes.forEach((node) => {
    const parent = map.get(String(node.fid))
    if (parent && String(parent.id) !== String(node.id)) {
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  })

  const sortFn = (a, b) => (a.sort || 0) - (b.sort || 0)
  roots.sort(sortFn)
  roots.forEach((r) => r.children.sort(sortFn))
  return roots
}

// ---------------------------------------------------------------- 项目展示
const projectShows = createTable('projectShows', [
  { name: '城市运行大脑', type: '数据可视化', status: '已上线', url: 'https://example.com/city-brain', createTime: '2026-03-15 10:20:00' },
  { name: '智慧交通看板', type: '数据可视化', status: '开发中', url: 'https://example.com/traffic', createTime: '2026-06-02 14:08:00' },
  { name: '零售数据分析平台', type: '数据分析', status: '已上线', url: 'https://example.com/retail', createTime: '2026-07-28 09:41:00' },
])

// ---------------------------------------------------------------- 技能
const skills = createTable('skills', [
  { name: 'Vue', level: '熟练', category: '前端框架' },
  { name: 'React', level: '掌握', category: '前端框架' },
  { name: 'Node.js', level: '熟练', category: '后端' },
  { name: 'MySQL', level: '掌握', category: '数据库' },
])

// ---------------------------------------------------------------- 留言
const messages = createTable('messages', [])

module.exports = {
  users,
  roles,
  permits,
  sales,
  loginLogs,
  comments,
  projectShows,
  skills,
  messages,
  buildPermitTree,
  createTable,
}
