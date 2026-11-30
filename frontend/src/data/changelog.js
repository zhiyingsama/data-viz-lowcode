/**
 * 系统开发记录（增删改总账）。
 *
 * 这里是「概览 → 近期改动」的**开发记录**数据源：记的是这个系统从 0 到现在
 * 做过哪些增加、删减和调整，而不是用户点了几下（用户操作流水在
 * utils/activityStore.js，走 localStorage）。
 *
 * 为什么放在代码里而不是后端：
 *   1. 它是开发过程的一部分，跟着 git 走才有意义，放数据库里反而会丢；
 *   2. 打包时直接内联，不额外发请求，预览页/离线导出也不会 404。
 *   代价是改完要重新构建才生效，对「开发记录」这种低频内容可以接受。
 *
 * 新增一条的写法：往数组**最前面**插一条，字段照抄下面任意一条即可。
 *   type: 'add' 新增 | 'remove' 删减 | 'change' 调整 | 'fix' 修复
 *   date: 'YYYY-MM-DD'
 *   area: 一句话说清改的是哪块（侧栏 / 数据层 / 预览 …）
 *   detail: 可选，补充文件路径或数字
 */

export const CHANGELOG = [
    // ------------------------------------------------------------ 2026-11-08
    {
        id: 'c-20261108-canvas-rgb',
        date: '2026-11-08',
        phase: '编辑器',
        area: '编辑器 / 画布设置',
        type: 'add',
        title: '画布背景色支持直接填 R/G/B 数值',
        detail: '「画布设置 → 背景色」原来只有取色器，选不准颜色时只能反复拖。'
            + '现在色板下面多一行 R / G / B 三个输入框（0~255），改一个通道立刻写回背景色，'
            + '旁边同时显示当前色值；用色板选色时三个数字也会自动跟着变，两边双向同步。'
            + '解析支持 #abc / #aabbcc / #aabbccdd / rgb() / rgba()，改通道时保留原有透明度；'
            + '写回统一成 #rrggbb（带透明度则 rgba()），预览和导出用同一份 canvasStyleData，无需改别处。'
            + '改的是 components/CanvasAttr.vue。',
    },
    {
        id: 'c-20261108-chart-zoom',
        date: '2026-11-08',
        phase: '编辑器',
        area: '编辑器 / 柱形折线图设置',
        type: 'add',
        title: '柱形/折线图的「图表设置」新增放大和滚动条',
        detail: '「图表设置 → 图表公共样式」新增三个控件：允许放大（鼠标滚轮缩放、按住拖动平移）、'
            + '显示滚动条（图表底部一条可拖动/拉伸的轴）、初始显示比例（100% 全显示，60% 就先只看前 60%）。'
            + '缩放自动挂在分类轴上：竖向柱图缩 X 轴，横向柱图缩 Y 轴；'
            + '开滚动条时若「容器下边距」小于 64 会自动撑到 64，避免滚动条压住 X 轴文字。'
            + '配置存在 propValue.style.dataZoom（enabled / slider / start / end），跟大屏一起落盘；'
            + '老组件没有这个字段时按关闭处理，打开属性面板会自动补齐。'
            + '改的是 chart.vue、charEdit.vue 和注册表里 Chart 的默认 style。',
    },
    {
        id: 'c-20261108-bind-plainwords',
        date: '2026-11-08',
        phase: '编辑器',
        area: '编辑器 / 图表数据源',
        type: 'change',
        title: '图表连数据源的字段名换成大白话，加了实时效果预览',
        detail: '原来「维度 / 指标 / 拆分系列 / 聚合」四个词太专业，改成「按什么分类 / 统计哪个数 / 再拆开对比 / '
            + '怎么算一个数」，每项后面带一个问号图标，悬停有例子（按「品牌」分类，每个品牌就是一根柱子）。'
            + '「数据集」改叫「数据表」，「聚合」的选项改成「加起来 / 取平均 / 数个数 / 取最大 / 取最小」，'
            + '「排序」选项改成「保持原顺序 / 从大到小 / 从小到大」。面板顶部加三步引导，'
            + '配置过程中实时显示一句人话预览（效果：按「品牌」分成若干组，把「销量」加起来，从大到小排，只显示前 10 条），'
            + '「已连接」那句描述也一并口语化。只改文案与布局，聚合逻辑和 dataBinding 的存储结构没动。',
    },
    // ------------------------------------------------------------ 2026-11-06
    {
        id: 'c-20261106-crawler-library',
        date: '2026-11-06',
        phase: '资源',
        area: '资源 / 爬虫库',
        type: 'add',
        title: '新增「爬虫库」，真抓 xl.16888.com 的 5 个汽车销量榜',
        detail: '资源下新增「爬虫库」目录页：卡片列表 + 详情抽屉，点开一个爬虫就能选榜单、抓取、看结果；'
            + '后端 lib/spider.js 用 SPIDERS 注册表，以后加别的网站的爬虫只需往数组里加一条，页面自动多一张卡。'
            + '第一条爬虫是车主之家：汽车品牌 / 轿车 / 电动车 / SUV / 车型 5 个榜单页面同构（同一个 table.xl-table-def、'
            + '同一个分页组件），所以只写一个解析器：按表头文案自动认列、从页面的「下一页」跟翻页，5 个入口共用。'
            + '抓下来的字段和已有月度数据集完全一致（品牌页 month/rank/manufacturer/sales/share/country/logo，'
            + '车型页 month/rank/model/sales/manufacturer/price），默认直接写入 backend/data/*SalesLive.json，'
            + '「数据存储」和「AI 分析」立刻可用。实测 5 个榜全量 33 页 / 1646 行 / 约 16 秒。'
            + '新增 backend/lib/spider.js、page/resource/crawler.vue，路由 /resource/crawler、'
            + '侧栏「资源 → 爬虫库」；接口 GET /crawler/spiders、POST /crawler/spiders/run'
            + '（前端走 longService，默认 5 秒实例必超时）。',
    },
    {
        id: 'c-20261106-chart-bind',
        date: '2026-11-06',
        phase: '编辑器',
        area: '编辑器 / 图表数据源',
        type: 'add',
        title: '图表可以直接连接数据集，不用再手填数字；导出时把数据一起打包',
        detail: '右侧属性面板新增「数据源（连接数据集）」：选数据集 → 维度 → 指标（可多个）→ 可选拆分系列 → '
            + '聚合（求和/平均/计数/最大/最小）→ 排序 → 条数上限，点「连接数据」就自动算出 x 轴和各系列。'
            + '支持柱形/折线图、饼图、圆环图、ECharts代码，以及 DataV 的滚动排行/胶囊图/活动环图/锥形柱图/数字翻牌。'
            + '绑定配置存在组件 propValue.dataBinding 上，打开大屏、预览都会重算一次；'
            + '导出时先把数字写进 data/dashboard.js，再把用到的数据集原样打包成 data/datasets.js，'
            + '查看器优先用打包的数据现算，拿不到就用算好的数字，双击 index.html 一定有数据。'
            + '新增 utils/dataBinding.js、common/DataBind.vue，改了 exportDashboard.js / viewer/Viewer.vue / '
            + 'main.js（注入取数函数）/ dragView 的 index 与 preview。',
    },
    {
        id: 'c-20261106-ai-switch',
        date: '2026-11-06',
        phase: 'AI',
        area: 'AI 分析 / 顶部状态条',
        type: 'add',
        title: 'AI 分析页顶部加了服务商下拉，一点就切换当前模型',
        detail: '下拉列出后端已配好的全部服务商（右栏显示主模型），切换走 /ai/providers/activate，和「AI 管理」页共用 activeId 并持久化到 backend/.ai-providers.json，之后每次分析、概览页探测都跟着变。没填 key 的置灰，旁边留了「管理」直达。文件 AiAnalysis.vue、backend/lib/ai.js（/ai/status 多回 providers 清单）',
    },
    // ------------------------------------------------------------ 2026-11-04
    {
        id: 'c-20261104-night-mode',
        date: '2026-11-04',
        phase: '外壳',
        area: '顶栏 / 全局主题',
        type: 'change',
        title: '顶栏「新建大屏」换成日夜切换：太阳 / 月亮一点就翻面',
        detail: '夜间整套 token 换深绿版，页面、卡片、表格、弹窗、下拉一起变，不持久化（刷新回日间）。变量挂在 body.is-night 上，Element 挂 body 的弹层才读得到。文件 styles/theme.scss、layout/home.vue、layout/headNav.vue',
    },
    {
        id: 'c-20261104-thumb-960',
        date: '2026-11-04',
        phase: '资产',
        area: '缩略图',
        type: 'fix',
        title: '大屏缩略图从 480px 提到 960px，概览页封面不再糊',
        detail: '质量 .72 → .8 并开高质量重采样，单张约 28KB；撞 5MB 配额时退回旧封面重写，不让保存失败。文件 utils/thumbnail.js、utils/dashboardStore.js。旧大屏要重新保存一次才换新图',
    },
    {
        id: 'c-20261104-ai-providers',
        date: '2026-11-04',
        phase: 'AI',
        area: '系统 / AI 管理',
        type: 'add',
        title: '新增「AI 管理」页：手动填 key 接任意 OpenAI 兼容服务',
        detail: '每条约 Base URL + API Key + 主模型 + 备用链，可设当前、测连通、拉模型列表；配置存 backend/.ai-providers.json（已 gitignore），对前端只回末四位。内置 OpenRouter 的 key 留空即回退 .env.local，老配置零迁移。文件 backend/lib/aiProviders.js、backend/lib/ai.js、page/system/ai.vue',
    },
    // ------------------------------------------------------------ 2026-11-03
    {
        id: 'c-20261103-probe-fix',
        date: '2026-11-03',
        phase: '概览页',
        area: '概览 / AI 运行状态',
        type: 'fix',
        title: '探针不再误判思考型模型，并显示今日免费额度',
        detail: 'max_tokens 由 128 提到 512：lightning 答两个字也要先想约 190 token，128 会 100% 判失败（实测 4096 时 3.1s 正常返回）。另调 /auth/key 读 free_model_daily_requests，面板显示「今日额度 n/50」并剩 5 次以内标红，该接口不计次',
    },
    {
        id: 'c-20261103-ai-probe',
        date: '2026-11-03',
        phase: '概览页',
        area: '概览 / AI 运行状态',
        type: 'add',
        title: '「最近编辑」换成「AI 运行状态」，可一键探测每个模型',
        detail: '新增 POST /ai/probe：并发试一遍模型链，返回是否可用、延迟和 tok/s；失败时展示上游真实原因（地区限制、上游限流、思考占满 token）。打开页面只读 /ai/status 拿名单不耗额度，点刷新才真正探测，连点会复用同一次。文件 backend/lib/ai.js、backend/server.js、page/index/index.vue',
    },
    {
        id: 'c-20261103-ai-models',
        date: '2026-11-03',
        phase: 'AI 数据分析',
        area: '数据层 / 模型链',
        type: 'change',
        title: '模型链换成 5 个免费模型，去掉 flint',
        detail: '主模型 super-vl，降级依次 ultra-550b / gemma-4-26b / lightning / gemma-4-31b。实测 lightning 是纯 reasoning 模型，1400 token 全花在思考上、拿不到 content，只能排在后面；两个 gemma 受 Google AI Studio 地区限制与限流影响，多数时候不可用。文件 backend/.env.local',
    },
    // ------------------------------------------------------------ 2026-11-02
    {
        id: 'c-20261102-donut-dot',
        date: '2026-11-02',
        phase: '概览页',
        area: '概览 / 组件构成',
        type: 'change',
        title: '引导线标签补回对应颜色的圆点',
        detail: '圆点落在引导线末端（labelX 与折点之间），颜色取该分组原色；为让开圆点把 elbowX/lineX/labelX 各外移 4px。文件 page/index/index.vue',
    },
    {
        id: 'c-20261102-donut-leader-line',
        date: '2026-11-02',
        phase: '概览页',
        area: '概览 / 组件构成',
        type: 'change',
        title: '组件构成改成「环形图居中 + 引导线标签」，去掉下方图例',
        detail: '标签两行：第一行分组名，第二行「N 个 · 占比」；同侧标签按角度排序后做最小间距推挤，避免叠字。文件 page/index/index.vue',
    },
    // ------------------------------------------------------------ 2026-11-01
    {
        id: 'c-20261101-overview-resume',
        date: '2026-11-01',
        phase: '概览页',
        area: '概览 / 主操作入口',
        type: 'change',
        title: '「大屏产出趋势」换成「继续编辑」主操作卡，新建/继续编辑从顶部挪进来',
        detail: '趋势图数据源（新建数 + 本地保存流水）平时几乎全空，改成左侧最近一块大屏的缩略图、右侧竖排两个按钮；顺带删掉 barHeight/months 等计算属性',
    },
    // ------------------------------------------------------------ 2026-10-31
    {
        id: 'c-20261031-ai-analysis',
        date: '2026-10-31',
        phase: 'AI 数据分析',
        area: 'AI 分析（新一级菜单）/ 数据存储 / 编辑器',
        type: 'add',
        title: '新增独立「AI 分析」页，可选多个数据集联立分析并一键生成大屏',
        detail: '后端 lib/ai.js 接 OpenRouter（key 只在 backend/.env.local），模型只出查询计划、聚合在后端真算；多数据集按公共字段并表并注入 _dataset 做来源对比；前端 /resource/ai 支持多选数据集、问答历史、生成大屏',
    },
    // ------------------------------------------------------------ 2026-10-30
    {
        id: 'c-20261030-page-skin',
        date: '2026-10-30',
        phase: '页面皮肤统一',
        area: '我的大屏 / 背景素材 / 本地目录',
        type: 'change',
        title: '这三个页面换成统一标题块与卡片皮肤',
        detail: '统一用 PageHead（标题 + 说明 + 右侧操作），卡片改米白底、圆角 14、绿色悬停描边；结构和功能都没动',
    },
    {
        id: 'c-20261030-dataset-group',
        date: '2026-10-30',
        phase: '数据存储分组',
        area: '数据存储',
        type: 'change',
        title: '数据集改成按所属大屏分组，侧栏「数据存储」可展开选分组',
        detail: '后端加 /data/groups 与数据集 group 字段；下拉箭头贴右、分组名左对齐，切分组走 ?group= 过滤',
    },
    // ------------------------------------------------------------ 2026-10-27
    {
        id: 'c-20261027-donut',
        date: '2026-10-27',
        phase: '外壳与概览重构',
        area: '概览页',
        type: 'change',
        title: '「组件构成」改为统计组件库 4 个模块的占比',
        detail: '数据源从「大屏里用了多少组件」换成注册表条目数（图表 18 / 基础 10 / 边框 13 / 装饰 12），加组件或新模块会自动出现在环形图里',
    },
    {
        id: 'c-20261027-changelog',
        date: '2026-10-27',
        phase: '外壳与概览重构',
        area: '概览页',
        type: 'add',
        title: '新增本文件，概览「近期改动」改成开发记录 + 我的操作两栏',
        detail: '开发记录读 src/data/changelog.js，列表内部滚动，不再折叠展开',
    },
    {
        id: 'c-20261027-logfix',
        date: '2026-10-27',
        phase: '外壳与概览重构',
        area: '操作日志',
        type: 'fix',
        title: '修操作日志表格全空白：列名和后端字段对不上',
        detail: '改为 用户名/IP/浏览器/结果/时间，并让关键字与日期筛选真正生效',
    },
    {
        id: 'c-20261027-shell',
        date: '2026-10-27',
        phase: '外壳与概览重构',
        area: '外观',
        type: 'add',
        title: '后台换成深绿侧栏 + 米白内容区的新皮肤',
        detail: 'styles/theme.scss、layout/leftMenu.vue、layout/headNav.vue',
    },
    {
        id: 'c-20261027-token',
        date: '2026-10-27',
        phase: '外壳与概览重构',
        area: '样式',
        type: 'add',
        title: '抽出 --dv-* 设计 token，Element 默认色只在 .admin 内覆盖',
        detail: '避免把深色编辑器一起染绿',
    },
    {
        id: 'c-20261027-sidebar',
        date: '2026-10-27',
        phase: '外壳与概览重构',
        area: '侧栏',
        type: 'change',
        title: '侧栏宽度 180 → 248（折叠 35 → 72），改成分组菜单',
        detail: '工作台 / 资源 / 系统三组，当前项带金色竖条',
    },
    {
        id: 'c-20261027-headnav',
        date: '2026-10-27',
        phase: '外壳与概览重构',
        area: '顶栏',
        type: 'change',
        title: '顶栏重做：大屏搜索、日期、用户下拉、新建大屏',
        detail: '搜索框回车直接打开命中的大屏',
    },
    {
        id: 'c-20261027-pagehead',
        date: '2026-10-27',
        phase: '外壳与概览重构',
        area: '组件',
        type: 'add',
        title: '新增页面标题组件 PageHead',
        detail: 'components/PageHead.vue',
    },
    {
        id: 'c-20261027-overview',
        date: '2026-10-27',
        phase: '外壳与概览重构',
        area: '概览页',
        type: 'change',
        title: '概览页改成卡片式仪表盘',
        detail: '四个指标沿用原内容，另加趋势、组件构成、近期改动、爬虫状态、最近编辑、资源快照',
    },
    {
        id: 'c-20261027-activity',
        date: '2026-10-27',
        phase: '外壳与概览重构',
        area: '数据层',
        type: 'add',
        title: '新增系统改动流水 activityStore',
        detail: '大屏增删改都埋点，同类同目标 5 分钟内合并计数',
    },
    {
        id: 'c-20261027-crawler',
        date: '2026-10-27',
        phase: '外壳与概览重构',
        area: '后端',
        type: 'add',
        title: '新增采集任务接口 /crawler/status|run|toggle',
        detail: 'backend/lib/crawler.js，内存模拟：运行 4 秒后自动结算',
    },
    {
        id: 'c-20261027-chartfix',
        date: '2026-10-27',
        phase: '外壳与概览重构',
        area: '组件',
        type: 'fix',
        title: '修 chart.vue 的 resize 监听写错、销毁不 dispose、cancelRequest 报错',
        detail: '原先每次销毁都抛 TypeError',
    },

    // ------------------------------------------------------------ 2026-10-26
    {
        id: 'c-20261026-preset',
        date: '2026-10-26',
        phase: '预设风格',
        area: '编辑器',
        type: 'add',
        title: '新增「预设风格」下拉，每项带内联 SVG 缩略图',
        detail: 'custom-component/common/presets.js、PresetPicker.vue、PresetThumb.vue',
    },

    // ------------------------------------------------------------ 2026-10-24
    {
        id: 'c-20261024-store',
        date: '2026-10-24',
        phase: '资产化重构',
        area: '数据层',
        type: 'add',
        title: '大屏读写收敛到 dashboardStore（两层键）',
        detail: 'dashboards 存元信息、dashboard:<id> 存画布，避免每次保存重写整表',
    },
    {
        id: 'c-20261024-thumb',
        date: '2026-10-24',
        phase: '资产化重构',
        area: '数据层',
        type: 'add',
        title: '新增缩略图工具，保存时自动截图',
        detail: 'utils/thumbnail.js，缩到 480px 宽转 JPEG(0.72)，约 17KB/张',
    },
    {
        id: 'c-20261024-pages',
        date: '2026-10-24',
        phase: '资产化重构',
        area: '页面',
        type: 'add',
        title: '新增「我的大屏」资产列表与本地目录二级页',
        detail: 'page/dashboards/index.vue、page/dashboard/index.vue',
    },
    {
        id: 'c-20261024-menu',
        date: '2026-10-24',
        phase: '资产化重构',
        area: '信息架构',
        type: 'remove',
        title: '删掉后端菜单接口与四组模板菜单，改为写死 MENU_TREE',
        detail: '菜单不再依赖 6166',
    },
    {
        id: 'c-20261024-rbac',
        date: '2026-10-24',
        phase: '资产化重构',
        area: '页面',
        type: 'remove',
        title: '删掉用户 / 角色 / 权限三套示例页及对应 api',
        detail: 'userList、roleList、accessList、api/{user,role,menu,access}.js',
    },
    {
        id: 'c-20261024-footer',
        date: '2026-10-24',
        phase: '资产化重构',
        area: '布局',
        type: 'remove',
        title: '删掉 footerNav 与面包屑',
        detail: '顶栏已承担导航，面包屑在资产化菜单下没有意义',
    },
    {
        id: 'c-20261024-editor',
        date: '2026-10-24',
        phase: '资产化重构',
        area: '编辑器',
        type: 'change',
        title: '编辑器改为必须带 ?id= 打开，载入后清空撤销历史',
        detail: '否则按撤消会退回上一块大屏',
    },
    {
        id: 'c-20261024-preview',
        date: '2026-10-24',
        phase: '资产化重构',
        area: '预览',
        type: 'fix',
        title: '修预览一片黑：先静默保存再开新标签页',
        detail: '预览页只读 dashboard:<id>，读不到编辑器内存状态',
    },
    {
        id: 'c-20261024-scale',
        date: '2026-10-24',
        phase: '资产化重构',
        area: '预览',
        type: 'change',
        title: '预览缩放改成整块画布 CSS transform: scale',
        detail: '按 min(窗宽/设计宽, 窗高/设计高) 等比缩放，组件不再被拉变形',
    },
    {
        id: 'c-20261024-assets',
        date: '2026-10-24',
        phase: '资产化重构',
        area: '资源',
        type: 'add',
        title: '新增背景素材库与数据集浏览',
        detail: '/resource/assets、/resource/datasets，后端 lib/assets.js、lib/datasets.js',
    },

    // ------------------------------------------------------------ 2026-10-17
    {
        id: 'c-20261017-split',
        date: '2026-10-17',
        phase: '仓库重排',
        area: '工程',
        type: 'change',
        title: '仓库按前后端拆成 frontend/ 与 backend/',
        detail: '根目录 23 个条目搬进 frontend/，git 识别 346 条重命名，历史完整保留',
    },
    {
        id: 'c-20261017-backend',
        date: '2026-10-17',
        phase: '仓库重排',
        area: '后端',
        type: 'add',
        title: '新增零依赖 node:http 后端',
        detail: 'backend/，无 node_modules，监听 6166，数据在内存表里',
    },
    {
        id: 'c-20261017-images',
        date: '2026-10-17',
        phase: '仓库重排',
        area: '资源',
        type: 'remove',
        title: '清理模板自带的大批宣传图与头像',
        detail: 'public/image/*、src/assets/img/* 共 60 余张，与可视化功能无关',
    },

    // ------------------------------------------------------------ 2026-10-13
    {
        id: 'c-20261013-init',
        date: '2026-10-13',
        phase: '项目起步',
        area: '工程',
        type: 'add',
        title: '初始化仓库并接入 .gitattributes 统一 LF',
        detail: 'onetwin 开源核心版，Vue 2 + Element UI + ECharts + DataV',
    },
    {
        id: 'c-20261013-echarts',
        date: '2026-10-13',
        phase: '项目起步',
        area: '组件',
        type: 'add',
        title: '新增 ECharts 代码组件与 9 个 DataV 组件',
        detail: 'busunessConponents/operation 下',
    },
    {
        id: 'c-20261013-fixes',
        date: '2026-10-13',
        phase: '项目起步',
        area: '组件',
        type: 'fix',
        title: '修装饰组件居中、直线交互、圆角失效',
        detail: '编辑态下三类组件的表现问题',
    },
]

export default CHANGELOG
