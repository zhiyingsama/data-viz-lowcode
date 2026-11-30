---
meta:
  project: DATA-VIZ
  stack: Vue2 低代码大屏编辑器
  updated: "2026-11-30"

task:
  now: 把平台发布出去（前端 GitHub Pages + 后端 Render）
  status: in-progress
  verified: partial

done:
  - 明确架构限制：前端是静态 dist，可上 Pages；登录/数据集/AI/爬虫全压在后端 6166，
    只发前端等于不可用，所以必须前后端分开发。
  - 前端后端地址改为可配置：frontend/src/utils/axios.js 读 process.env.VUE_APP_API_BASE_URL，
    没设时回落 http://localhost:6166/，末尾自动补斜杠。两个实例共用。
  - 新增 .github/workflows/deploy-pages.yml：push main 自动 npm ci + build，
    VUE_APP_API_BASE_URL 取仓库 Actions Variable `API_BASE_URL`，产物发 Pages。
  - 新增 render.yaml（rootDir=backend，npm start，healthCheck /health）+ backend/package.json
    （仅 start 脚本，engines>=18，后端本身零依赖）。后端 HOST 默认 0.0.0.0、PORT 读环境变量，已适配云。
  - 对比过后端托管免费层：Railway 免费每月仅 $1 额度，常驻服务跑不满一个月；
    Render 免费层是真长期免费（$0、无需卡、750 实例小时/月、15 分钟休眠约 1 分钟唤醒），故选 Render。
  - 新增根 README.md（本地运行/两段部署步骤/限制）与 frontend/.env.example。
  - 新增根 .gitignore，只忽略根级调试截图 /*.png、.playwright-mcp/、*.log。
  - 已提交并推送 main（262589b / 4fa2ff3）。

next:
  - 仓库目前是 private：GitHub 免费账号的 Pages 只对 public 仓库开放。
    用户需把仓库改成 public（Settings -> General -> Danger Zone -> Change visibility），
    否则 Pages 无法启用。代码里没有 key（.ai-providers.json/.env.local/spiders 均被 gitignore）。
  - 用户在 GitHub Settings -> Pages 选 Source = GitHub Actions。
  - 用户在 Render 用 Blueprint 部署 backend，拿到 https://xxx.onrender.com，填 /health 验证。
  - 用户把该地址（带尾斜杠）写进仓库 Actions Variable `API_BASE_URL`，再手动跑一次 workflow。
  - AI 分析需在 Render 环境变量填 OPENROUTER_API_KEY（或站内 AI 管理页配）。

files:
  axios: frontend/src/utils/axios.js
  workflow: .github/workflows/deploy-pages.yml
  render: render.yaml
  backend-pkg: backend/package.json
  readme: README.md

commands:
  backend: "cd backend && node server.js"
  dev: "cd frontend && npm.cmd run dev"
  build: "cd frontend && npm.cmd run build"

env:
  backend-port: 6166
  frontend-port: 8080
  github-repo: "git@github.com:zhiyingsama/data-viz-lowcode.git"
  note: 仓库是 private；Pages 免费版需 public

pitfalls:
  - GitHub Pages 不能跑 Node，别把 backend 放进 dist 或指望 Pages 提供接口。
  - vue.config.js 的 publicPath 已是 './'，天然适配 Pages 子路径，别改回 '/'。
  - 路由是 hash 模式，Pages 不需要 404.html 重写。
  - Railway 免费层每月仅 $1 用量，常驻 Node 服务约 $4.5/月；要长期免费用 Render（750 实例小时/月，会休眠约 1 分钟唤醒）。
  - Render 免费实例会休眠，冷启动约 1 分钟；重启后临时磁盘数据（爬虫结果/自定义爬虫/服务商配置）丢失，仓库内 data/*.json 会恢复。
  - PowerShell 会把 git 的 stderr 当异常报退出码 1，判断 push 是否成功看 `git ls-remote origin main`。

update-rule:
  when: 每次任务收尾，回复用户前
  how: write 整体重写，禁止 edit 追加
  done: 只记本轮；用户确认后清空
  next: 完成项删除，只留未完成
  size: "< 120 行，超了往 AGENTS.md 挪"
  load: 新会话：HANDOFF → AGENTS 对应章节 → 改代码
