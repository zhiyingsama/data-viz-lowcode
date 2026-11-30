---
meta:
  project: DATA-VIZ
  stack: Vue2 低代码大屏编辑器
  updated: "2026-11-24"

task:
  now: 修复 AI 分析页输出的图表不显示
  status: done
  verified: true

done:
  - 现象：AI 分析页有文字结论，图表区域空白；历史记录刷新后也一直不出图。
  - 根因：AiAnalysis.vue 的 renderCharts 在组件 created/mounted 时执行，
    但父组件 ai.vue 的 datasets 是异步拉的，此时还是空数组，
    模板走「先选择数据集」空态，.ai-list 没渲染，getElementById 拿到 null 就静默 return。
    等数据集到位后**没有任何逻辑重新触发**，图表永远不画；只有手动提问才会顺带重绘一次。
  - 修复 1：加 watch hasData，数据到位后 disposeCharts() + $nextTick(renderCharts)；
    变回空时也先清实例，避免实例指着已移除的 DOM。
  - 修复 2：renderCharts 里容器 clientWidth 为 0 时用 requestAnimationFrame 重试（最多 20 帧），
    解决刚挂载/刚切分组时布局未完成、init 出 0 宽空图的问题。
  - 修复 3：每个图表容器加 ResizeObserver，宽度变化就 chart.resize()，
    图表跟随气泡/侧栏收放，不再按初始化时的大宽度溢出到空白区域。
  - 修复 4：带图表的气泡加 .has-chart，width/max-width 100%，图表宽度稳定，
    不再随结论文字长短忽宽忽窄。
  - 新增 disposeCharts / bindResize / unbindResize / scheduleRetry；
    beforeDestroy、loadHistory、removeMsg、clearAll 里统一清理实例和 observer。
  - 实测：注入一条带 option 的历史记录 → 打开页面图表自动渲染（canvas 1）；
    窗口 1600→1100 时图表宽 1214→722，canvas 同步。eslint/stylelint 通过，build DONE。

next:
  - 尚未用真实模型跑一次 ask() 全链路（本机无可用 API Key），只验证了历史记录渲染路径；
    ask 后同样走 renderCharts，逻辑一致。
  - Electron/老浏览器若没有 ResizeObserver，退回只靠 window resize（已做 typeof 判断）。

files:
  page: C:/Users/REDMI/Desktop/Data-Viz/frontend/src/page/resource/AiAnalysis.vue

commands:
  backend: "cd backend && node server.js"
  dev: "cd frontend && npm.cmd run dev"
  build: "cd frontend && npm.cmd run build"

env:
  backend-port: 6166
  frontend-port: 8080
  note: Windows 用 npm.cmd / npx.cmd；全仓 lint 基线本就红，只跑自己改的文件

pitfalls:
  - 子组件的 created/mounted 早于父组件异步 props 到位，依赖 DOM 的初始化要放在 watch 里补。
  - renderCharts 里 clientWidth 为 0 必须重试，不能直接 return，否则错过就再也不画。
  - ECharts 实例在容器 DOM 重建后要 dispose 再 init（用 chart.getDom() !== el 判断）。
  - .has-chart 让气泡占满整行，是为了给图表一个确定宽度；文字气泡仍保持收缩宽度。

update-rule:
  when: 每次任务收尾，回复用户前
  how: write 整体重写，禁止 edit 追加
  done: 只记本轮；用户确认后清空
  next: 完成项删除，只留未完成
  size: "< 120 行，超了往 AGENTS.md 挪"
  load: 新会话：HANDOFF → AGENTS 对应章节 → 改代码
