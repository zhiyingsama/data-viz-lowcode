---
meta:
  project: DATA-VIZ
  stack: Vue2 低代码大屏编辑器
  updated: "2026-11-30"

task:
  now: 把平台发布出去（前端 GitHub Pages + 后端公网地址）
  status: in-progress
  verified: partial

done:
  - 前端后端地址可配置：frontend/src/utils/axios.js 读 process.env.VUE_APP_API_BASE_URL，
    没设时回落 http://localhost:6166/，末尾自动补斜杠。两个实例共用。
  - 新增 .github/workflows/deploy-pages.yml（push main 自动 npm ci + build，发 Pages，
    VUE_APP_API_BASE_URL 取 Actions Variable `API_BASE_URL`）+ backend/package.json（npm start，engines>=18）。
  - 已装 cloudflared（winget，C:\Program Files (x86)\cloudflared\cloudflared.exe）。
    首次 quick tunnel 报 429（免账号临时隧道被限流），加 --protocol http2 重开成功。
  - 新增根 启动隧道.bat：检测/拉起 backend 6166 → 启动 cloudflared quick tunnel，
    chcp 65001 + UTF-8 中文（旧 启动.bat 是 UTF-8 却 chcp 936，中文会乱码，别照抄）。
  - 端到端验证通过：用隧道地址 build 前端 → 本地静态服务 8081 托管 dist →
    Playwright 登录 admin/123456 → /resource/datasets 拉到 24 个数据集，0 个失败请求。
    产物 chunk-common*.js 里已内联 trycloudflare 域名，证明 env 注入生效。
  - 新增根 README.md（本地运行 / Render / 隧道备选 / 限制）、frontend/.env.example、根 .gitignore。
  - 托管平台结论已定：Zeabur（2026 起 Free 只给「管理自有服务器」）、Railway（免费仅 $1/月）、
    Render（见 pitfalls：官方免卡但实际注册要卡）都不适合当默认方案。

next:
  - 仓库仍是 private：GitHub 免费账号 Pages 只对 public 开放，需用户改 public
    （Settings -> General -> Danger Zone -> Change visibility）。
  - 用户开 Pages（Settings -> Pages -> Source = GitHub Actions）。
  - 用户跑 启动隧道.bat 拿地址 → 填 Actions Variable API_BASE_URL（带尾斜杠）→ 重跑 workflow。
  - 待用户在这些里选一条后端落地方案：本机隧道（已验证）/ Railway（地址稳，$1 额度风险）/
    国内轻量云（长期推荐）。选定后只改 API_BASE_URL，前端不用动。

files:
  axios: frontend/src/utils/axios.js
  workflow: .github/workflows/deploy-pages.yml
  tunnel-bat: 启动隧道.bat
  render: render.yaml
  readme: README.md

commands:
  backend: "cd backend && node server.js"
  dev: "cd frontend && npm.cmd run dev"
  build: "cd frontend && npm.cmd run build"
  tunnel: "启动隧道.bat（或 cloudflared tunnel --url http://localhost:6166 --no-autoupdate --protocol http2）"

env:
  backend-port: 6166
  frontend-port: 8080
  github-repo: "git@github.com:zhiyingsama/data-viz-lowcode.git"
  note: 仓库 private；Pages 免费版需 public

pitfalls:
  - Render 官方文档写「免费实例不需要信用卡」，但实际注册/建服务会要姓名+国籍+银行卡且无跳过入口
    （社区大量反馈，属反滥用风控）。别再拿文档结论推给用户；国内网络本身也打不开 render.com。
  - GitHub Pages 不能跑 Node，别把 backend 放进 dist 或指望 Pages 提供接口。
  - vue.config.js 的 publicPath 已是 './'，天然适配 Pages 子路径，别改回 '/'。
  - 路由是 hash 模式，Pages 不需要 404.html 重写。
  - quick tunnel 免账号、有 429 限流风险，重开或换 --protocol http2 可绕过；地址每次重启都变，本机需常开。
  - PowerShell 会把 git 的 stderr 当异常报退出码 1，判断 push 是否成功看 `git ls-remote origin main`。

update-rule:
  when: 每次任务收尾，回复用户前
  how: write 整体重写，禁止 edit 追加
  done: 只记本轮；用户确认后清空
  next: 完成项删除，只留未完成
  size: "< 120 行，超了往 AGENTS.md 挪"
  load: 新会话：HANDOFF → AGENTS 对应章节 → 改代码
