# AGENTS.md

Vue 2 低代码拖拽大屏编辑器(壹孪 OneTwin 开源核心版)。改代码前先读这份文件。

**`HANDOFF.md` 已由 `opencode.json` 的 `instructions` 自动加载。** 那里只有「当前做到哪、下一步、最近踩的坑」,比这份文件短得多;本文件管架构与规矩,按需查。

## 仓库结构(2026-10-17 重排)

```
Data-Viz/                     ← 仓库根,.git 在这里(2026-10-17 由 onetwin-open-master 改名)
├── frontend/                 ← 整个 Vue 2 前端(原来散在根目录的 23 个条目全搬进来了)
│     ├── src/ public/ scripts/ dist/ node_modules/
│     ├── package.json vue.config.js babel.config.js jsconfig.json
│     └── .eslintrc.js .stylelintrc.js .gitignore …(lint/编辑器配置跟着前端走)
├── backend/                  ← node:http 后端,见下方
├── AGENTS.md                 ← 本文件(项目级,留在根)
├── .gitattributes            ← 全仓 LF 规则(留在根,对整个仓库生效)
└── opencode.json             ← OpenCode 项目配置(留在根)
```

- **`.gitignore` 已经跟着前端搬进 `frontend/`**,所以里面的 `/dist` 现在正确锚定到 `frontend/dist`,`node_modules` 这类无前缀规则对任意层级都有效。根目录另有一个极简 `.gitignore`,只忽略根级调试截图(`/*.png`)、`.playwright-mcp/` 和 `*.log`;**别在里面写 `**/*.png`**,那会把 `frontend/src/assets` 的图片一起忽略掉。
- 这次搬运用 `git add -A` 后由 git 自动识别为 **346 条 `R`(重命名)**,提交历史完整保留;另有 4 条(如 `.eslintignore`、`leftMenu.vue`)因为我在搬之前已大幅改写、相似度低于阈值,git 记成了「删旧 + 增新」,用 `git log --follow` 仍可追溯。**逐文件核对过数量:292 − 1(我事先删的 footerNav)+ 8 个新文件 = 299 = 磁盘实际数,零丢失。**
- 前端命令**一律要在 `frontend/` 里跑**(或用 `workdir` 参数)。会话工作目录仍留在仓库根,所以 `git`、`AGENTS.md`、`opencode.json` 直接可用。
- 根目录的 `%SCALA_HOME%bin` 是个历史遗留的**空目录**,不是前端也不是后端,先原样留着。

## 环境与命令

```bash
# 都要在 frontend/ 下执行
cd frontend
npm run dev      # vue-cli-service serve,默认 http://localhost:8080
npm run build    # 唯一的有效验证手段,约 40s
npm run lint     # 见下方警告,别信它
```

- **后端在 `backend/`**(2026-10-17 从 `D:\opencode_project\backend` 搬进来,旧位置已删除)。纯 `node:http`、零依赖、**没有 `node_modules`,不需要 `npm install`**;数据在内存表里,重启即回到种子数据。**启动:`cd backend && node server.js`**,监听 6166,正好等于 `src/utils/axios.js` 的 `baseURL`,`/health` 可探活。**它没起来时,登录/用户/角色/菜单接口全挂,现象就是「登录不了」(页面本身正常,dev server 也在跑)。** 测试账号 `admin` / `zhangsan` / `lisi`,密码都是 `123456`;换端口用 `PORT=7000 node server.js`,要同步改 `axios.js` 第 10 行。`backend/` 已加进 `.eslintignore`。

- **Windows 上直接敲 `npm` 会报 PowerShell 执行策略错误**(`npm.ps1` 被禁)。用 `npm.cmd` / `npx.cmd`,或换 cmd。
- **shell 工具返回的中文全是乱码**,别当成文件损坏。控制台代码页是 GBK 而输出按 UTF-8 抓取,所以 `Write-Output '中文'` 回来是 `����`。排查时**只用 ASCII 输出**(PID、路径、`git --version`),中文一律不要用来传递关键信息。日志文件用 `Out-File -Encoding utf8` 写、再读回来同样是乱码,读日志时改用 `-Encoding UTF8` 且只取 ASCII 行。
- **没有测试框架**(devDependencies 里无 jest/vitest/cypress)。**不要编造测试命令**。验证只能靠 `npm run build`,或改完手动开 `/dragHome/index` 点一遍。
- `vue.config.js` 里 `lintOnSave: false` → dev server 不跑 lint,语法错误只在编译时报。
- 后端 API 走 `src/utils/axios.js` 里硬编码的 `baseURL: 'http://localhost:6166/'`(远程地址被注释)。`vue.config.js` **没有配 devServer.proxy**,所以后端必须真的跑在 6166,否则登录/用户/角色/菜单接口全挂。没有 `.env` 文件,`src/utils/env.js` 里的 `process.env.VUE_APP_URL` 恒为 `undefined`。
- 仓库**现在有 `.git/`**(2026-10-13 初始化,分支 `main`,远程 `git@github.com:zhiyingsama/data-viz-lowcode.git`)。但**仍然没有 `.husky/`**,所以 `prepare: husky install` 形同虚设,`lint-staged` 的 pre-commit 不会触发。`scripts/verify-commit.js` 是**孤儿死代码**,package.json 和任何 husky 配置都没引用它。
- 本机 Git 装在 `C:\Program Files\Git\cmd\git.exe`(2.55.0),Machine 级(第 28 项)和 User 级(第 13 项)PATH **都**已有 `C:\Program Files\Git\cmd` 条目。
- **2026-10-13 已彻底修好,`git` 现在在 opencode 里原生可用**(裸 `git status` 正常,不再需要绝对路径)。以后若又报「非 git 仓库」,先跑 `git --version` 确认,别再从头怀疑 PATH 配置。
- **PATH 已配好,若 opencode 仍报「非 git 仓库」,是进程环境块陈旧,不是没配。** 环境块在进程启动时快照一次,之后注册表怎么改都不会自动生效,子进程继承的还是那份旧的。
- **诊断必须看进程树,别只重启 explorer**(2026-10-13 实测证伪了旧结论)。当时 explorer 确实重启了(1:38:00)、桌面端也重启了(1:39:46,新 PATH 正确),但真正执行命令的后端 `opencode-cli.exe serve --service` 是 **0:31:31 的旧进程,其父进程已死却自己还活着**,新前端没拉起新后端而是挂在旧后端上 —— 于是怎么重启前端都没用。
  - 定位命令:`Get-CimInstance Win32_Process -Filter "Name='opencode-cli.exe'" | Select-Object ProcessId,ParentProcessId,CreationDate`,把 `ParentProcessId` 拿去找父进程;父进程查不到 = 孤儿。`CreationDate` 早于最近一次 explorer 重启 = 环境块是旧的。
  - 佐证:`Get-NetTCPConnection -OwningProcess <pid> -State Listen` 能看到它监听的本地端口(当时是 127.0.0.1:49374)。
  - 仓库本身没问题的判据:`& 'C:\Program Files\Git\cmd\git.exe' rev-parse --is-inside-work-tree` 在工作目录里返回 `true`。
- **修法是重启后端进程,不是 explorer**:先结束旧前端 `OpenCode.exe`(子进程随父进程一起死),再结束孤儿 `opencode-cli.exe`,然后重新拉起桌面端。
  - **坑**:`Start-Process` 会继承当前(可能很脏的)环境块,所以重拉之前必须先 `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`,否则新后端又继承回坏 PATH。
  - **坑**:`shell` 工具每次调用都是全新子进程,`$env:XXX = ...` **不会**跨调用保留(已实测)。所以别指望在一次调用里设好环境变量给后面用。
- **临时绕过**:不重启也能干活,直接用绝对路径 `& 'C:\Program Files\Git\cmd\git.exe' <子命令>`。只是界面上的「非 git 仓库」提示会一直挂着。
- **后台任务要脱离进程树**:用 `Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File',$script` 起独立进程,并**实测它在调用方 shell 退出后仍存活**(用下一个调用查 PID),别假设。若要求 plan 之外的权限,退路是 `Register-ScheduledTask`。给延迟(如 `Start-Sleep 40`)以便先把回复发给用户,再执行会杀掉自己父进程的操作。
- `C:\Users\REDMI\.opencode\bin` 在用户 PATH 里但**是空目录**,别指望它做 git shim。
- PowerShell 里 `Log 'a' + $PID + 'b'` 是**三个参数**不是字符串拼接(`$m` 只拿到 `'a'`)。要拼字符串必须写 `Log ('a' + $PID + 'b')`。日志里踩过这个坑。
- 路由是 `hash` 模式。`src/router/index.js` 的 `beforeEach` 鉴权逻辑被注释掉了(直接 `next()`),还留着一句 `console.log('xxxxxxxxxxxxxxxx')`。没有真实登录态。

### Lint 现状:干净树就是红的

在**未做任何修改**的仓库上实测:

- `npm run lint` → **694 problems(531 errors, 163 warnings)**,退出码 1
- `npx stylelint "src/**/*.{vue,scss,css}"` → **1861 errors**

所以:**别跑全仓 `--fix`**(会把几千行无关代码重排)。lint 失败不代表你的改动有问题。只对自己碰过的文件跑:

```bash
npx eslint src/path/to/Changed.vue
npx stylelint "src/path/to/Changed.vue"
```

## 架构:这不是 README 说的那个东西

README 里的「三维孪生引擎 / AI 智能体 / Vosk 语音 / WebSocket 场景 API / DeepSeek」**描述的是闭源商业版,本仓库完全没有**。已核实 `src/` 与 `package.json` 中不存在 three、cesium、WebSocket、deepseek、vosk 任何字样。

本仓库 = **纯 2D 拖拽组态编辑器**。不要基于 README 的 3D/AI 描述设计方案。

### 两套互不相干的 HTTP 层(极易搞混)

| | `src/utils/axios.js` | `src/utils/request.js` |
|---|---|---|
| 用途 | 后端业务接口 | 可视化组件自身的「数据」绑定 |
| 实现 | axios 实例 | 裸 `XMLHttpRequest` |
| 目标 | `localhost:6166` | 组件配置的任意 URL |
| 响应约定 | `{code:200, data, msg}`,非 200 弹 Element Message | `JSON.parse(res).data` |
| 备注 | 带 token 拦截器 | URL 不以 `http` 开头会自动补 `https://`;返回 cancel 函数供 `beforeDestroy` 调 |

`src/api/*.js` 走前者;`Component.vue` 里 `import request from '@/utils/request'` 走后者。

## 组件作者契约(改这块前务必读完)

一个可视化组件 = `src/custom-component/<分组>/<Xxx>/` 下的 `Component.vue` + `Attr.vue` 两个文件。

1. **`src/custom-component/index.js` 用 `require.context('.', true, /\.vue$/)` 把该目录下所有 `.vue` 全局注册**,注册名取 `name` 字段。该文件在 `main.js` 里以副作用方式引入。**永远不要手动 import 这些组件**。
2. `Component.vue` 的 `name` 必须等于注册表里的 `component` 值;`Attr.vue` 的 `name` 必须是 `Component.vue` 的 name **加 `Attr` 后缀**。右侧属性面板靠 `<component :is="curComponent.component + 'Attr'" />`(`src/page/dragView/index.vue`)动态解析,改 `component` 字段必须同步改两个 `name`。
3. 两类宿主传参不同,组件都要兼容:
   - 编辑器 `Editor/index.vue` → `Shape.vue`,传 `:element="item" :prop-value :request`(普通组件额外监听 `@input`)
   - 预览 `ComponentWrapper.vue`,自身 prop 叫 `config`,另外**会**传 `:linkage`
   - **只有预览模式会传 `linkage`** —— 编辑器画布不透传,所以组件联动(`OnEvent.vue` mixin)在编辑器里测不出来,要去 `/dragHome/preview` 验。`Group/Component.vue` 也不透传给子组件。
4. **四份并行的注册表**,各自复制了一份 `commonStyle` / `commonAttr` 和同样的合并循环:

   | 文件 | 默认导出 |
   |---|---|
   | `custom-component/basicComponents/index.js` | 扁平数组(左栏「基础模块」真正用的) |
   | `custom-component/borderBox/index.js` | 扁平数组 |
   | `custom-component/decoration/index.js` | 扁平数组 |
   | `custom-component/busunessConponents/index.js` | **`{ eCharts, list_yujing }`**,不是数组 |

   `custom-component/component-list.js` **不是**左栏数据源(左栏那段 v-for 已被注释,basic 段用的是 `basicComponents/`),它现在只被 `Toolbar.vue` 和 `store/compose.js` 引用来拿 `commonAttr`/`commonStyle`,且已和 `basicComponents/index.js` 脱节(后者多出 `Time` 等条目)。别把它当权威来源。

5. 注册表条目至少要有 `component`、`label`、`icon`、`propValue`、`style`;`RealTimeComponentList.vue`(图层面板)直接读每条的 `icon` 和 `label`。
6. 注册表的合并循环是**就地改模块级单例**(`item.style = {...}` 直接写在数组字面量上)。实例化前必须 `deepCopy`,否则改一个组件会污染所有后续拖入的实例。落地路径:`ComponentList.vue` 把 `JSON.stringify(item)` 塞进 DOM 的 `id` 属性,drop 时 `JSON.parse(e.dataTransfer.getData('id'))` 再 deepCopy。
7. 入口面板还把注册表内容内联进了 HTML `id` 属性,`label`/`style` 里别出现裸引号。

## 编辑器内部约定

- 画布状态在 `src/store/index.js` 根 state:`componentData`(数组,**下标越大越靠上层**)、`curComponent`、`curComponentIndex`、`canvasStyleData`、`editMode`(`'edit' | 'preview'`)、`theme`(`'dark' | 'light'`)。
- Vuex 是**扁平**的:`animation`/`compose`/`contextmenu`/`copy`/`event`/`layer`/`snapshot`/`lock` 八个模块的 state 和 mutations 被展开进同一个命名空间;另加 `user`/`edit`/`menu` 三个真模块。编辑器操作用 camelCase,`modules/` 里用 `SCREAMING_SNAKE`,别混。
- **撤销/重做是手动的**:任何结构性改动之后必须补一句 `this.$store.commit('recordSnapshot')`,否则 undo 跳不过这一步。Toolbar、RealTimeComponentList 里都是这么写的,新增改动点照抄。
- **持久化只有 localStorage**,但不再直接写画布键(见下一节「页面结构与大屏资产库」)。所有读写走 `utils/dashboardStore.js`;后端不保存大屏。
- 键盘快捷键在 `src/utils/shortcutKey.js`,用 `window.onkeydown = ...`(**会覆盖别的全局处理器**),且 `store.state.isInEdiotr` 为 false 时直接 return。快捷键冲突优先改这里,别在组件里加全局监听。
- 图层面板(`RealTimeComponentList.vue`)是**倒序**显示的(`transformIndex` = `length - 1 - index`)。它的 `deleteComponent()` 忽略了传入的 index,依赖 `curComponentIndex`。

## 页面结构与大屏资产库(2026-10-24 资产化重构)

- 信息架构是**资产为中心**的 4 组菜单:`概览 /index/index`、`我的大屏 /dashboards/index`、`资源`(背景素材 `/resource/assets`、数据存储 `/resource/datasets`)、`系统`(操作日志 `/system/log`)。菜单写死在 `layout/leftMenu.vue` 的 `MENU_TREE`,不走后端菜单接口(那套接口已删)。
- 本地磁盘上已导出的大屏是**二级页** `/dashboards/local`(`page/dashboard/index.vue`),不再单独占一级菜单,入口在「我的大屏」右上角的「本地目录」。
- **大屏的读写只经 `src/utils/dashboardStore.js`**,页面和编辑器都不要直接碰 localStorage。它用两层键:`dashboards`(元信息列表:名称/缩略图/宽高/组件数/时间)与 `dashboard:<id>`(画布数据)。拆两层是为了列表页只读小的元信息、保存时不必重写整张表去撞 5MB 配额。
- 旧版单画布键 `canvasData`/`canvasStyle` 由 `ensureSeed()` 在首次访问时迁移成一条「我的第一个大屏」,旧键保留不删。
- **编辑器必须带 `?id=` 打开**。`page/dragView/index.vue` 的 `bootstrap()` 找不到记录会提示并回 `/dashboards/index`;载入后调 `resetSnapshot` 清撤销历史,否则按撤消会退回上一块大屏。工具栏「返回」会先静默保存一次。
- 缩略图在 `src/utils/thumbnail.js`:`captureThumbnail()` 用 html-to-image 截 `#editor`(临时隐藏 `.grid`),再缩到 480px 宽转 JPEG(0.72),实测约 17KB/张。截图失败返回空串,保存时**保留旧封面**而不是清空。
- `Toolbar.vue` **不再**在 `mounted()` 用本机屏幕尺寸覆盖画布宽高 —— 大屏自己存分辨率,打开时还原。
- **「预览」先静默保存再开新标签页**。预览页 `page/dragView/preview.vue` 是独立标签页,只能读 `dashboard:<id>`,读不到编辑器内存状态;不落盘就预览,新标签页里组件数是 0,整页纯黑(这就是「预览一片黑」的根因)。`Toolbar.preview()` 因此先把窗口同步 `window.open('', '_blank')` 开出来(等 `await` 之后再开会被当成非用户手势拦掉),再 `await this.save(true)`,成功后才 `win.location.href = href`;`save()` 现在返回 `true/false` 供它判断。
- 预览页的缩放是**整块画布 CSS `transform: scale()`**,按 `min(窗口宽/设计宽, 窗口高/设计高)` 等比缩放并居中留黑边。不要改回「逐个组件按 widthP/heightP 改 left/top/width/height」:x、y 比例不同会把组件拉变形,字号和图表文字也不跟着缩。
- 预览页在没有记录(`?id=` 对不上)或组件为 0 时会显示 `.empty-tip` 提示,别再让它纯黑无解释。
- **「数据存储」的数据集按所属大屏分组**(2026-10-30):分组写在 `backend/lib/datasets.js` 的 `DEFAULT_GROUP`(默认「汽车销售数据分析」)和 `GROUPS`(`数据集 key → 大屏名`),没列出的文件一律进默认组,所以往 `data/` 丢新文件不用改代码。
  - `POST /data/catalogs` 每条多一个 `group` 字段;`GET /data/groups` 只回分组名、**不解析任何数据文件**(侧栏每次进页面都会调,必须轻量)。
  - 侧栏 `layout/leftMenu.vue` 的「数据存储」是唯一带二级项的菜单:菜单项写 `submenu: true`,子项由 `computed.menu` 用后端分组拼成(第一项固定是「全部数据」)。点父项展开/收起,**箭头 `margin-left: auto` 贴右**,子项 `padding-left: 40px` + `text-align: left`;进到页面会自动展开(`syncOpen`),侧栏折叠时点父项直接跳页面。
  - 切换分组只改 query(`/resource/datasets?group=…`),`datasets.vue` 用 `watch: { '$route.query.group' }` 跟着换并 `pickFirst()`;`group` 为空表示全部,这时列表按分组加 `.side-group` 小标题。

## 概览页与「近期改动」(2026-10-27 外壳重构)

- 外壳是 `.home.admin`(`layout/home.vue`),侧栏 248 / 折叠 72,顶栏 64,内容区背景 `--dv-bg`。**Element 默认色的覆盖只写在 `.admin` 里**(`styles/theme.scss`),编辑器走 `fullLayout` 不受影响,别把它挪到全局。
- `#app` 上有上游模板留下的 `text-align: center`,`.admin` 里已拉回左对齐;需要居中的地方各自写,别依赖继承。
- **后台页面统一用 `components/PageHead.vue`**(标题 + 一行说明 + 右侧操作),不要在页面里再手写 `.page-head`。说明要带加粗数字时用 `<template #desc>`,且**整句写在一行**——换行会被 Vue 折成一个空格,渲染成「共 1 个大屏 ，最近编辑」。
- 目前套了皮肤的页面:`我的大屏 /dashboards/index`、`本地目录 /dashboards/local`、`背景素材 /resource/assets`、`数据存储 /resource/datasets`、`操作日志 /system/log`。卡片统一 `--dv-card` 底 + `--dv-line` 描边 + `--dv-radius-lg` 圆角,悬停换 `--dv-green-2` 描边。
- 概览页 `page/index/index.vue` 是自绘的一套 KPI/图表块,不走 `PageHead`,改它别顺手统一。
- `styles/scrollBar.scss` 里有全局 `::-webkit-scrollbar-thumb{background:#2a2b2c!important}`(深色编辑器时代的),浅色后台里要覆盖必须带 `!important`。同理 `element-ui.scss` 里 `.el-table th{background:#EEF2FE!important}` 是模板淡紫表头,已在 `.admin .el-table th` 里压掉。
- 概览页「近期改动」有**两个数据源、两个标签**:
  - **开发记录**(默认):读 `src/data/changelog.js` 的 `CHANGELOG` 数组,记的是这个系统从 0 到现在做过的增删改。**打包时内联**,改完要重新构建才生效;加一条就往数组最前面插。字段 `{ id, date, phase, area, type, title, detail }`,`type` 取 `add | remove | change | fix`,徽标样式在 `page/index/index.vue` 的 `TYPE_META`。
  - **我的操作**:读 `utils/activityStore.js` 的 localStorage 流水,由 `dashboardStore` 的增删改埋点写入,同类同目标 5 分钟内合并计数。两者别混在一起写,职责不同。
- 该列表**固定高度内部滚动**(`max-height: 302px`),不做折叠展开;新增记录多了不用改布局。
- 「爬虫运行状态」读后端 `GET /crawler/status`,任务表在 `backend/lib/crawler.js`,是**内存模拟**:`run` 只把状态改成 running,4 秒后读状态时自动结算成 success 并累加行数,不发任何网络请求,重启即回种子。前端只在 `summary.running > 0` 时轮询,跑完停表。
- 「组件构成」环形图统计的是**组件库自己**(每个模块提供多少个组件),不是「大屏里用了多少」。实现见 `page/index/index.vue` 顶部的 `require.context('../../custom-component', true, /^\.\/[^/]+\/index\.js$/)`:
  - 往任一注册表加条目、或**新建一个 `<分组>/index.js` 注册表**,环形图都会自动多出一段(新目录用目录名当标签、从 `PALETTE` 取色,想要中文名和指定色就往 `MODULE_META` 里加一行)。
  - 注册表默认导出两种形状都要认:`数组`,以及 `busunessConponents` 的 `{ eCharts, list_yujing }` 这种对象(对象会把各数组摊平相加)。
  - 按「组件名 + 展示名」去重,所以 `DvWidget` 那 9 个预设各算一项,和左栏能拖的条目数一致。
  - 当前是 4 个模块 / 53 条(图表 18 / 基础 10 / 边框 13 / 装饰 12)。图表多出来的那条是 `list_yujing` 里的「商品化直行率」,仓库里没有对应 `.vue`、左栏也没渲染,属于模板遗留的死配置。
  - KPI「我的大屏」副标题里的「N 个组件」是**另一个口径**(已用组件),取的是元信息里的 `count` 求和,别再和环形图混用。

## 概览页可配置(2026-11-19)

- 侧栏「系统 → 概览配置」(`/system/overview`,页面 `page/system/overview.vue`)能直接改概览页展示什么。改的是**一份代码**,不是一堆表单,因为要覆盖「文案 + 取哪个数 + 显不显示哪块 + 加一段 HTML」的各种组合。
- 配置文件落在 `backend/overview.config.js`(`backend/.gitignore` 已加,本机资产),格式 `module.exports = { hero, kpis, panels, blocks }`,可以写函数(如 `value: (ctx) => ctx.dashboards.length`)、数组 `/ 8` 等任意 JS 表达式。
- **求值分两处,别合并**:后端 `lib/overviewConfig.js` 只在保存时用 `vm` 求值一遍做校验(语法/形状/超时 2s),`GET /overview/config` 回的是**源码文本**;真正的求值在前端 `utils/overviewConfig.js` 的 `evaluateConfig()` 里(`new Function`),因为配置里允许有函数,函数没法走 JSON。
- 概览页 `page/index/index.vue` 的 `conf === null` 表示「没配过」,此时完全走原来硬编码的 `stats` 等逻辑,行为和以前一致;只有 `conf` 才有 hero/KPI/面板/区块被接管。配置读失败或求值抛错时设 `confError`,页面顶部显示一条提示并继续用默认内容 —— **宁可退回默认也不能白屏**。
- 面板显隐走 `show(key)`,六个键 `resume|composition|feed|crawler|ai|storage`;一行两块的面板用 `pairSpan(self, other, span)` 在另一块被关掉时铺满 `span-12`,不留半截空行。
- `kpis` 空着会用 `DEFAULT_CONFIG.kpis`(前端兜底);单张卡的计算抛错只跳过它自己。`format: 'number'` 加千分位。
- 注意:命中 `backend` 的接口必须重启后端才生效(`lib/` 是 node 模块,没有热重载);改 `overview.config.js` 本身不用重启,刷新页面即可。

## AI 数据分析(2026-10-31)

- **独立一级入口 `/resource/ai`**(页面 `page/resource/ai.vue` + `page/resource/AiAnalysis.vue`),不再挂在「数据存储」的标签里。打开后可**多选数据集**,AI 会把它们并成一张视图来提问。
- **key 只存在后端**,两处:
  - `backend/.ai-providers.json`:「系统 → AI 管理」(`/system/ai`)页保存的服务商,每条形如 `{id,name,baseUrl,apiKey,model,fallbacks}`,`activeId` 决定当前用哪条。已加进 `backend/.gitignore`。**别把它挪进 `backend/data/`** —— 那个目录被 `/data/` 静态前缀直接暴露,任何人 GET 就能拿到 key。
  - `backend/.env.local`:只作为**内置 OpenRouter** 的默认来源(key / 模型链留空时回退),老配置零迁移。换 key 改这个文件,每次请求都会重读,不用重启。
- **所有服务商都按 OpenAI 兼容协议接**:`POST {baseUrl}/chat/completions`、`GET {baseUrl}/models`。DeepSeek / 智谱 / 硅基流动 / Ollama 都不需要单独写适配器,加一家就是页面上填个 Base URL。
- 存储与 CRUD 在 `backend/lib/aiProviders.js`(`list / resolve / upsert / remove / activate`),`lib/ai.js` 只负责调用;对前端只回 `hasKey` / `keyTail`(末四位),key 原文永不出后端。
- 「今日免费额度」只有 OpenRouter 有(`/auth/key` 的 `free_model_daily_requests`),切到别家时 `quota` 为 `null`,概览页不显示那一行。
- **模型只出「查询计划」,数字由后端算**:`backend/lib/ai.js` 让模型返回 `{ text, chart: { type, title, query } }`,`query` 里只有 dimension/metric/agg/filter/series/limit/sort;聚合由 `runQueryRows()` 在原始数据上跑。不要把整表塞进 prompt,也不要让模型直接吐 labels/values。
- **模型降级链按服务商走**:每条 provider 自己带 `model` + `fallbacks`,`chat()` 依次试;401/403 视为 key 问题中断整条链,5xx/429/网络错误换下一个。内置 OpenRouter 的链来自 `.env.local` 的 `AI_MODEL` / `AI_FALLBACK_MODELS`(默认列表在 `lib/aiProviders.js`)。
- **多数据集并表** `mergeDatasets()`:字段取**交集**(并集会产生大量空值,模型容易拿空字段分组),再注入 `_dataset` 字段记来源。被丢掉的非公共字段写进 `profile.dropped` 并在提示词里明确告诉模型「不要引用」。对比问题走 `dimension=业务字段 + series=_dataset`。
- **前端必须用 `longService`**(`utils/axios.js` 里单独建的 120s 实例),不要用默认实例:默认 `timeout: 5000` 必超时,而且拦截器把 `code === 502` 当登录失效会弹「你已被登出」并跳登录页。
- **分析记录存 localStorage**:`analysisStore.js`,键是 `aiAnalysis:<排序后的数据集 key 用 + 连接>`,一问一答共用一个 `recordId`(删除/清空按它定位)。不落库是故意的,和「开发记录」一样属于本机资产。
- **概览页「AI 运行状态」走 `POST /ai/probe`**(`backend/lib/ai.js` 的 `probe`):并发试一遍模型链,回每个模型的可用性/延迟/tok/s。打开页面只调 `GET /ai/status` 拿名单(不耗额度),点刷新才真探测;`probeTask` 复用进行中的探测,防止连点烧光免费额度(一次 = 每个模型 1 次,免费池 50 次/天)。失败文案由 `upstreamMessage()` 从 `metadata.raw` 挖 —— raw 可能是 JSON(400 地区限制),也可能是纯文本(429 上游限流),两种都要认。
- **生成大屏**走 `utils/aiDashboard.js`:复用 `EChartsCode`(把 option JSON 塞进 `propValue.code`)和 `VText`(标题/结论)。注册表是模块级单例,**必须先 `deepCopy` 再改**。
- 图表 option 按**深色大屏**配色写(浅色文字、深色网格),所以 AI 页里的预览容器是深底(`#0b1a13`),不要改成白底,否则标题和坐标轴看不清。

## 图表连接数据集(2026-11-06)

- 右侧属性面板的「数据源（连接数据集）」(`custom-component/common/DataBind.vue`)让图表直接吃 `backend/data/*.json`,不用手填数字。配置写在组件的 `propValue.dataBinding`:`{dataset, datasetLabel, dimension, metrics[], series, agg, sort, limit}`,跟着大屏一起落盘(`dashboard:<id>`)。
- 聚合与写回全在 `utils/dataBinding.js`。它**不 import 任何 api** —— 导出的查看器(`src/viewer`)也会用到它,而查看器脱离本站,连带 axios 会拖进 router/store。取数函数由 `main.js` 用 `setRowLoader()` 注入(`dataGet`);查看器用 `seedRows()` 塞离线数据。**新增这类工具时守住这条线。**
- `applyBindResult()` 按 `component` 名决定写哪里:Chart → `data.x` + `data.editableTabs`(沿用旧 tab 的样式/request,只换 name/data);Pie/PieY → `series[0].data`;EChartsCode → 解析 `propValue.code` 后改 `xAxis.data` / `series.data`(pie 系走 `{name,value}`,单系列模板 + 多指标时按指标复制系列);DvWidget → `config.data` 或 `config.number`。
- 只在三个地方重算:`dragView/index.vue` 的 `bootstrap()`、`dragView/preview.vue` 的 `created()`、`viewer/Viewer.vue` 的 `prepare()`。失败一律静默 —— 组件里已经存着上一次算好的数字,不能因为后端没起来就把画布清空。
- **`Viewer.vue` 先 `prepare()` 再 `ready = true` 渲染**。Chart/Pie 这类组件在 `data()` 里把 `propValue.data` 抓成局部引用(`chartData`),先渲染一份再把 `propValue` 换成新对象,它们不会重绘。编辑器/preview 能用是因为原地改同一对象。
- 导出(`utils/exportDashboard.js`):先把 `resolveAll` 的结果写进 `data/dashboard.js`,再把用到的数据集原样写进 `data/datasets.js`(`window.__DATASETS__`),并在写出的 `index.html` 里把 datasets.js 插在 dashboard.js **前面**。查看器有数据就现算,没有就用算好的数字,两种情况双击都能看到图。

## 爬虫库(2026-11-06)

- **一级入口「资源 → 爬虫库」`/resource/crawler`**(页面 `page/resource/crawler.vue`)是一个**爬虫目录**:卡片列表(可搜索、按分类筛)+ 详情抽屉,用户选一个爬虫打开就能抓。抓的是**真实数据**,不是演示。它和概览页「爬虫运行状态」用的 `backend/lib/crawler.js`(内存模拟、run 只改状态不联网)**是两套东西**,别混着改。
- 后端实现在 `backend/lib/spider.js`,零依赖,只用 `node:https`。**爬虫注册表是 `SPIDERS` 数组**,一条 = 一个网站的爬虫:`{ id, name, site, origin, category, desc, parser, parse(可选), targets[] }`。加新网站的爬虫就是往数组里加一条,刷新页面卡片网格自动多一张,前端代码不用动;`parse` 不写就用默认的 `table.xl-table-def` 表格解析器,**写了就按自己的 DOM 结构解析**(返回值要 `{ columns, rows }`,row 里至少要有销量或人名字段)。
- **车主之家的 5 个榜单合并成一个爬虫**(不是 5 个爬虫):汽车品牌 `/brand.html`、轿车 `/car.html`、电动车 `/ev.html`、SUV `/suv.html`、车型 `/style.html` 是同一套模板 —— 同一个 `table.xl-table-def`、同一个分页组件。所以只有一个解析器:
  - 按 `<th>` 文案自动认列(`排名/LOGO/车型|品牌名称/厂商/国别/份额/销量/售价`),`*相关` 这种操作列跳过,表头顺序与 `<td>` 顺序一一对应;
  - 翻页读页面里的 `a.next`(SUV 的翻页是 `body-5-N.html` 而不是 `suv-N.html`,靠规则拼 URL 会错);
  - 每页排名都是 1..50,拼完必须重排,否则一个榜里有 5 个第 1 名。
- **字段口径必须和已有月度数据集一致**,否则「数据绑定」和 AI 分析的并表会对不上:品牌页输出 `{month, rank, manufacturer, sales, share:'11.88%', country, logo}`,车型页输出 `{month, rank, model, sales, manufacturer, price:'6.48 - 9.48'}`。改 `spider.js` 的字段映射前先看 `backend/data/brandSalesMonthly.json`。
- 抓完默认写 `backend/data/<target.dataset>.json`(key 是 `brandSalesLive / carSalesLive / evSalesLive / suvSalesLive / styleSalesLive`),并调 `datasets.invalidate(key)` —— 不调的话本进程读到的还是旧缓存。「数据存储」是按目录扫的,所以新文件自动出现,中文名写在 `datasets.LABELS` 里。
- **源站不支持按月传参**,只能抓当前展示的那一期(踩过的坑:`/brand-2026-08.html` 返回 200 但内容还是最新月,`/brand-1-2026-08.html` 直接 404)。要历史月份请用已有的 `*SalesMonthly` 数据集。
- 全量 5 个榜 = 33 个页面,串行 + 页间 250ms,实测 13~16 秒。前端 `api/crawler.js` 的 `spiderRun()` **必须用 `longService`**(120s),默认实例 5 秒必超时。
- 接口:`GET /crawler/spiders` 只回爬虫目录(每条的 site/desc/category/targets/summary)+ 每个榜单上次的摘要 + 运行记录(不含行数据);`POST /crawler/spiders/run` 参数 `{ spiderId, ids, maxPages(0=全部), save, sample }`,返回里 `sample` 是每个榜前 N 行预览。后端同一时刻只允许跑一个爬虫(repeat 会回 429)。
- `lastResults` 的键是 `${spiderId}__${targetId}`(多爬虫的 target id 会撞名),前端 `lastOf(spiderId, targetId)` 按同样的规则拼。
- 运行记录只在内存里(`history` 最多 20 条),重启即空 —— 和「操作日志」「分析记录」的持久化策略不同,别指望刷新后还能看到历史。

### 自定义爬虫(2026-11-18)

- **页面上能自己新增爬虫**:爬虫库网格最后一张虚线「+ 新建爬虫」卡片,填基本信息 + 目标列表 + 解析代码,点保存即生成 `backend/spiders/<id>.js`。卡片上带「自定义」标签和编辑/删除按钮。
- **一爬虫一个文件**,不是往 `SPIDERS` 里堆代码。`backend/lib/mySpiders.js` 负责扫描 `backend/spiders/`、按 **文件 mtime 缓存**解析结果,只对真要跑的爬虫求值;某条写坏只跳过它自己(`customList().broken` 会列出来),不会让整页 500。整个目录已 gitignore(本机资产)。
- 加载用 **`vm` 而不是 `require`**:不污染 `require.cache`,改文件刷新页面就生效、不用重启后端;沙箱里没有 `require/process/fs`,单次执行 3 秒超时。**这不是安全沙箱**(vm 不是安全边界),只适合本机自用。
- 文件格式就是普通 node 模块:`module.exports = { id, name, site, category, desc, targets[], parse }`。`parse` 由页面生成,签名 `function (html, ctx)`,可以直接 `return rows` 数组(不必写 `{columns, rows}`);`ctx` 提供 `{ url, page, origin, absUrl() }`。文件里还注入 `plain()` / `decodeEntities()`。**页面上点保存会整份重写该文件**,手改之后别再点保存。
- 翻页两种方式:`entry` 里放 `{page}` + `pages=N` 按模板拼页;或者 `pages=0` 由页面里的 `a.next` 自动跟。`targetUrl()` 用字符串拼接而不是 `new URL()`,否则 `{}` 会被编码成 `%7B%7D`。
- 自定义爬虫**不走**内置的 `parseMonth()` / `parseTotal()`(那是车主之家模板的文案),`spider.custom` 为真时直接跳过,避免凭空多一个 `month`、把"是否抓全"判错。
- 试跑接口 `POST /crawler/spiders/custom/test`(`{ code, site, entry }`)会真抓一页、只回前 20 行,**不写数据集**;前端编辑器里的「用第一个目标试跑」走它,`longService` 120s。
- 内置爬虫(车主之家 5 个榜)仍然写死在 `SPIDERS`,要改它还是得动 `lib/spider.js`。两者在 `allSpiders()` 里合并,抓取/数据集/卡片逻辑只有一套。
- 保存时后端会先 `vm` 求值一遍生成的文件再落盘,所以语法错误的代码不会留下半成品文件;数据集 key 和 `id` 都有白名单正则(`/^[A-Za-z][A-Za-z0-9_-]{0,39}$/` / `/^[A-Za-z0-9_-]{1,64}$/`),同时堵死路径穿越。

## 已知坏掉的写法(别照抄,也别以为是新引入的 bug)

多个 ECharts 组件里写着 `window.addEventListener('resize', this.resize())` —— 括号位置错了,导致 `resize()` 被立即执行、注册进事件监听的是 `undefined`。**图表实际上从不随窗口 resize**。`operation/chart/chart.vue` 的 `removeEventListener('resize', this.resize())` 同错。这些组件大多也没在 `beforeDestroy` 里 `.dispose()`。新增图表组件请写对,并顺手考虑修旧组件。

## 代码风格(以 `.eslintrc.js` 为准,别凭直觉)

- 4 空格缩进、LF、单引号、**不写分号**(`semi: never`)、多行对象/数组带尾逗号。
- ESLint 基础是 `@vue/airbnb` + `plugin:vue/recommended`,但**关掉了约 40 条规则**(`eqeqeq`、`no-plusplus`、`no-param-reassign`、`prefer-const`、`import/order`、全部 `vuejs-accessibility` 等)。现有代码大量依赖这些关闭项(比如 `==` 比较、`++`)。**不要「顺手修正」这些风格,也不要去开启被关掉的规则。**
- SCSS(stylelint):4 空格;`number-leading-zero: never` → 写 `.5` 不写 `0.5`;`color-function-notation: legacy` → 用 `rgba(0,0,0,.5)` 逗号无空格。
- `@` → `src/`。`jsconfig.json` 里 `jsx` 写成了 `"jsx":"preserve"`(带引号,应为裸值),这是仓库现状,别当成有效配置依赖。

## 上游模板残留(与可视化系统无关)

`src/page/` 下的 `userList`、`roleList`、`accessList`、`log`、`fundData`、`infoManage`,以及 `src/api/` 里的 `resume.js`、`handsomeMe.js`、`projectExperience.js`、`educationAndWork.js` 等,是从 `vue-element-admin` / `visual-drag-demo` 模板带过来的简历/后台管理示例,依赖 6166 后端。`src/utils/env.js` 整个文件是掘金/QQ/微博分享的样板代码。**改可视化功能时不要碰它们,也不要因为它们的存在而以为有完整的后端。**
