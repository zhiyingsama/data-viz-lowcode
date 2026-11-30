# Data-Viz Mock 后端

为前端项目 `Data-Viz` 提供的零依赖 Mock 后端，覆盖前端调用的全部 52 个接口。

## 快速开始

```bash
cd C:\Users\REDMI\Desktop\Data-Viz\backend
node server.js
```

启动后监听 `http://localhost:6166`，与前端 `src/utils/axios.js` 中的 `baseURL` 完全一致，**前端无需修改任何配置**。

### 测试账号

| 用户名 | 密码 |
| --- | --- |
| `admin` | `123456` |
| `zhangsan` | `123456` |
| `lisi` | `123456` |

### 换端口

```bash
PORT=7000 node server.js
```

若改端口，需同步修改前端 `src/utils/axios.js` 的 `baseURL`。

## 技术选型

**零依赖**，只用 Node 内置 `http` 模块，无需 `npm install`。

原因是本项目仅用于前端联调，接口简单、并发低，安装 Express + cors 等依赖反而增加维护成本。若后续要接入真实数据库或多实例部署，再迁移到 Express/Fastify 更合适。

运行环境：Node.js v24.16.0（要求 ≥ 20.19.0 或 ≥ 22.12.0）。

## 目录结构

```
backend/
├── server.js           # 主服务：路由表 + 启动逻辑
├── lib/
│   ├── router.js       # 极简路由：路径归一化、body 解析、CORS
│   └── db.js           # 内存数据表：CRUD、分页、菜单树组装
└── README.md
```

## 响应契约

必须与前端 `src/utils/axios.js` 的响应拦截器保持一致：

```js
// 成功
{ "code": 200, "msg": "ok", "data": <任意>, "total": <分页总数> }

// 失败（code !== 200 时前端会弹出 msg 错误提示）
{ "code": 4001, "msg": "用户不存在", "data": null }
```

### 特殊约定：token 在顶层

前端 `axios.js` 的响应拦截器是 `return response.data`，因此 `login.vue` 中的 `res.token` 读的是**顶层字段**而非 `res.data.token`：

```js
// login.vue 第 191-193 行
login(userinfo).then((res) => {
    window.sessionStorage.setItem('Token', res.token)   // 顶层
})
```

所以登录接口的 token 放在信封顶层，其余字段放 `data`。

### 各页面消费的字段

| 页面 | 读取路径 |
| --- | --- |
| 首页统计卡片 `index.vue` | `res.data.total` / `res.data.totaltoday` |
| 用户列表 `userList.vue` | `res.data` (数组) / `res.total` |
| 登录日志 `logList.vue` | `res.data` / `res.total` / `res.todayTotal` |
| 销售表格 `salesTable.vue` | `res.data.list` / `res.data.total` |
| 销售留言 `commentList.vue` | `res.data.list` |
| 左侧菜单 `leftMenu.vue` | `res.data`（含 `children` 的树） |

## 接口清单（52 个）

### 用户与认证
```
POST /user/login           登录，返回顶层 token
POST /user/reg             注册
POST /user/getMailCode     获取验证码（演示固定 8888）
POST /user/page            用户分页列表
POST /user/add             新增用户
POST /user/update          更新用户
POST /user/del             删除用户（支持 ids 数组）
POST /user/updateState     启用/禁用
POST /user/updateRole      分配角色
POST /user/usercount       用户总数统计
POST /user/log             登录日志列表
POST /user/LoginLog        登录日志（全量）
POST /user/countMonthly    按月统计
POST /user/regMonthly      按月注册统计
```

### 角色
```
POST /role/page            角色分页
POST /role/add             新增角色
POST /role/update          更新角色
POST /role/del             删除角色
POST /role/setPermits      分配权限
```

### 权限与菜单
```
POST /permit/list          权限平铺列表
POST /permit/add           新增权限
POST /permit/update        更新权限
POST /permit/del           删除权限
POST /permit/menus         菜单树（含 children）
```

### 业务数据
```
GET  /sales/get            销售数据（含 list 与 total）
POST /projectShow/page     项目展示分页
POST /projectShow/add      新增项目
POST /projectShow/update   更新项目
POST /projectShow/del      删除项目
POST /skill/page           技能分页
POST /skill/add            新增技能
POST /skill/update         更新技能
POST /skill/del            删除技能
```

### 简历模块（统一返回空列表，供前端渲染空态）
```
POST /basicInformation/page
POST /basicInformation/add | update | del
POST /basicInformation/ewPage | ewAdd | ewUpdate | ewDel
POST /basicInformation/HandsomeMePage | HandsomeMeAdd
POST /basicInformation/ProjectExperiencePage | ...Add | ...Update | ...Del
POST /basicInformation/SkillControlPage | ...Add | ...Update | ...Del
```

### 其他
```
GET  /health               健康检查
```

## 业务错误码

| code | 含义 |
| --- | --- |
| `200` | 成功 |
| `400` | 参数缺失 |
| `4001` | 用户不存在 |
| `4002` | 密码错误 |
| `4003` | 账号已禁用 |
| `4004` | 记录不存在 |
| `500` | 服务器内部错误 |

前端在 `code === 502` 时会强制跳转登录页，本 Mock 服务不会返回 502。

## 已知限制

1. **数据不持久化** — 使用内存数组，进程重启后数据恢复初始值。
2. **无鉴权** — 不校验 token，仅原样回显，方便前端联调。
3. **验证码固定 8888** — 不实际发送邮件。
4. **无分页上限保护** — 演示用途，未做严格的参数校验。

## 排查建议

前端仍报 Network Error 时，按顺序检查：

```bash
# 1. 确认后端在跑
curl http://localhost:6166/health

# 2. 确认前端 baseURL 一致
#    src/utils/axios.js 第 10 行应为 http://localhost:6166/

# 3. 查看后端控制台是否有 404 日志（说明接口路径拼写不一致）
```
