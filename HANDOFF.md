---
meta:
  project: DATA-VIZ
  stack: Vue2 低代码大屏编辑器
  updated: "2026-11-30"

task:
  now: 取消发布计划，改为优化本地启动体验
  status: done
  verified: true

done:
  - 发布相关的改动已全部回滚：axios.js 恢复写死 http://localhost:6166/；
    删除 .github/workflows/deploy-pages.yml、render.yaml、backend/package.json、
    frontend/.env.example、README.md、启动隧道.bat（提交 "chore: revert deployment changes"）。
  - 「启动慢」定位到两个不同的问题，都不是白屏：
    1) 前端窗口刷 229 行 [3%] setup / [7%] compile —— 是 vue-cli 默认挂的
       progress-webpack-plugin，不是后端在加载数据。已在 vue.config.js 用
       devServer.client.progress=false 关掉，现在只剩 20 行且都是有用的。
    2) dev server 也会跑 CompressionPlugin 去 gzip 4MB bundle。改成只在
       NODE_ENV=production 时启用，dev 启动实测 26→11~14 秒。
  - 启动.bat 重写：后端与前端并行起（以前串行等后端）、用 netstat 判端口后立刻
    打开浏览器（以前）→ 改为不等待，编译一开始就打开 starting.html 等待页。
  - 新增根 starting.html：file:// 打开的等待页，用 <img> 探测
    http://localhost:8080/favicon.ico（dev server 编译中请求会挂起，编完才返回，
    正好等于「真能访问了」），就绪后 location.replace 跳应用。实测 6.6 秒跳转成功。
  - 实测：build DONE，dist 仍产出 25 个 .gz；dev 编译成功日志 11.7 秒。

next:
  - 用户双击 启动.bat 体验一次，确认等待页与日志是否满意。
  - 可选未做：npx update-browserslist-db 消掉 Browserslist 三行英文警告（会改 lockfile）。
  - 可选未做：把 echarts / echarts-gl / element-ui 拆出首屏（chunk-vendors 目前
    2.9MB / gz 845KB），能再快几秒，但要改全局注册方式，风险中。

files:
  bat: C:/Users/REDMI/Desktop/Data-Viz/启动.bat
  waitpage: C:/Users/REDMI/Desktop/Data-Viz/starting.html
  config: C:/Users/REDMI/Desktop/Data-Viz/frontend/vue.config.js

commands:
  backend: "cd backend && node server.js"
  dev: "cd frontend && npm.cmd run dev"
  build: "cd frontend && npm.cmd run build"

env:
  backend-port: 6166
  frontend-port: 8080
  note: Windows 用 npm.cmd / npx.cmd；全仓 lint 基线本就红，只跑自己改的文件

pitfalls:
  - .bat 必须 GBK + CRLF。cmd 按字节偏移找 goto/call 标签：LF 换行或
    UTF-8(chcp 65001) 中文都会吞字节，报「'1' 不是内部或外部命令」。
    改 bat 的流程：write 到临时 UTF-8 → PowerShell 转 GBK + CRLF 覆盖。
  - 不能用 `cmd /c "启动.bat" > log` 测启动脚本：start 出来的 cmd /k 子进程会继承
    重定向句柄，父进程会一直等管道关闭 → 命令挂死到超时。
  - dev 的编译进度刷屏来自 progress-webpack-plugin（vue-cli serve.js 里挂的），
    不是后端日志；后端启动只有 10 行 banner。
  - starting.html 用图片探测而不是 fetch：file:// 页面 fetch http:// 会被 CORS 拦。

update-rule:
  when: 每次任务收尾，回复用户前
  how: write 整体重写，禁止 edit 追加
  done: 只记本轮；用户确认后清空
  next: 完成项删除，只留未完成
  size: "< 120 行，超了往 AGENTS.md 挪"
  load: 新会话：HANDOFF → AGENTS 对应章节 → 改代码
