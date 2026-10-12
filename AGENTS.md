# AGENTS.md

Vue 2 低代码拖拽大屏编辑器(壹孪 OneTwin 开源核心版)。改代码前先读这份文件。

## 环境与命令

```bash
npm run dev      # vue-cli-service serve,默认 http://localhost:8080
npm run build    # 唯一的有效验证手段,约 40s
npm run lint     # 见下方警告,别信它
```

- **Windows 上直接敲 `npm` 会报 PowerShell 执行策略错误**(`npm.ps1` 被禁)。用 `npm.cmd` / `npx.cmd`,或换 cmd。
- **没有测试框架**(devDependencies 里无 jest/vitest/cypress)。**不要编造测试命令**。验证只能靠 `npm run build`,或改完手动开 `/dragHome/index` 点一遍。
- `vue.config.js` 里 `lintOnSave: false` → dev server 不跑 lint,语法错误只在编译时报。
- 后端 API 走 `src/utils/axios.js` 里硬编码的 `baseURL: 'http://localhost:6166/'`(远程地址被注释)。`vue.config.js` **没有配 devServer.proxy**,所以后端必须真的跑在 6166,否则登录/用户/角色/菜单接口全挂。没有 `.env` 文件,`src/utils/env.js` 里的 `process.env.VUE_APP_URL` 恒为 `undefined`。
- 仓库里**没有 `.git/` 和 `.husky/`**,所以 `prepare: husky install` 形同虚设,`lint-staged` 的 pre-commit 不会触发。`scripts/verify-commit.js` 是**孤儿死代码**,package.json 和任何 husky 配置都没引用它。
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
- **持久化只有 localStorage**,键名 `canvasData` 和 `canvasStyle`。预览/截图也是先写这两个键再 `window.open` 路由 `preview`,没有后端保存。
- `Toolbar.vue` 的 `mounted()` 会用**本机屏幕尺寸**覆盖 `canvasStyleData.width/height` —— store 里 1920×1080 的默认值进编辑器后不成立。
- 键盘快捷键在 `src/utils/shortcutKey.js`,用 `window.onkeydown = ...`(**会覆盖别的全局处理器**),且 `store.state.isInEdiotr` 为 false 时直接 return。快捷键冲突优先改这里,别在组件里加全局监听。
- 图层面板(`RealTimeComponentList.vue`)是**倒序**显示的(`transformIndex` = `length - 1 - index`)。它的 `deleteComponent()` 忽略了传入的 index,依赖 `curComponentIndex`。

## 已知坏掉的写法(别照抄,也别以为是新引入的 bug)

多个 ECharts 组件里写着 `window.addEventListener('resize', this.resize())` —— 括号位置错了,导致 `resize()` 被立即执行、注册进事件监听的是 `undefined`。**图表实际上从不随窗口 resize**。`operation/chart/chart.vue` 的 `removeEventListener('resize', this.resize())` 同错。这些组件大多也没在 `beforeDestroy` 里 `.dispose()`。新增图表组件请写对,并顺手考虑修旧组件。

## 代码风格(以 `.eslintrc.js` 为准,别凭直觉)

- 4 空格缩进、LF、单引号、**不写分号**(`semi: never`)、多行对象/数组带尾逗号。
- ESLint 基础是 `@vue/airbnb` + `plugin:vue/recommended`,但**关掉了约 40 条规则**(`eqeqeq`、`no-plusplus`、`no-param-reassign`、`prefer-const`、`import/order`、全部 `vuejs-accessibility` 等)。现有代码大量依赖这些关闭项(比如 `==` 比较、`++`)。**不要「顺手修正」这些风格,也不要去开启被关掉的规则。**
- SCSS(stylelint):4 空格;`number-leading-zero: never` → 写 `.5` 不写 `0.5`;`color-function-notation: legacy` → 用 `rgba(0,0,0,.5)` 逗号无空格。
- `@` → `src/`。`jsconfig.json` 里 `jsx` 写成了 `"jsx":"preserve"`(带引号,应为裸值),这是仓库现状,别当成有效配置依赖。

## 上游模板残留(与可视化系统无关)

`src/page/` 下的 `userList`、`roleList`、`accessList`、`log`、`fundData`、`infoManage`,以及 `src/api/` 里的 `resume.js`、`handsomeMe.js`、`projectExperience.js`、`educationAndWork.js` 等,是从 `vue-element-admin` / `visual-drag-demo` 模板带过来的简历/后台管理示例,依赖 6166 后端。`src/utils/env.js` 整个文件是掘金/QQ/微博分享的样板代码。**改可视化功能时不要碰它们,也不要因为它们的存在而以为有完整的后端。**
