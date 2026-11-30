# DATA-VIZ · 低代码大屏编辑器

Vue 2 拖拽式大屏/看板编辑器：左侧组件库拖到画布、右侧改属性，画布数据存浏览器 localStorage，可导出独立查看器。附带数据存储、AI 数据分析、爬虫库、概览配置等模块。

仓库分两半：

```
frontend/   Vue 2 前端（vue-cli 5 构建），静态文件，可托管到 GitHub Pages
backend/    零依赖 Node 后端（node:http，无 npm 依赖），必须单独跑
```

前端所有接口都打后端，**只部署前端等于功能不可用**（登录、数据集、AI、爬虫全部依赖后端）。

---

## 本地运行

需要 Node 18+。

```bash
# 1. 起后端（默认 http://localhost:6166）
cd backend
node server.js

# 2. 另开一个终端起前端（http://localhost:8080）
cd frontend
npm install
npm run dev
```

测试账号：`admin` / `zhangsan` / `lisi`，密码都是 `123456`。

前端默认连 `http://localhost:6166/`。要连别的后端地址，在 `frontend/.env.local` 里写：

```
VUE_APP_API_BASE_URL=https://your-backend.example.com/
```

`npm run build` 的产物在 `frontend/dist`。

---

## 部署：前端 GitHub Pages + 后端 Render

### 一、后端起在 Render（长期免费）

1. 登录 [Render](https://render.com)，`New` → `Blueprint`，选择本仓库。
2. Render 会自动读根目录的 `render.yaml`，创建 `data-viz-backend` 服务（Root Directory=`backend`，启动命令 `npm start`）。
3. 部署完成后拿到公网地址，形如 `https://data-viz-backend.onrender.com`。
4. 打开这个地址的 `/health`，返回 200 即成功。
5. （可选）在服务的 `Environment` 里加 `OPENROUTER_API_KEY`，AI 分析才能用。

> 免费层是长期免费的：$0/月、不需要信用卡，每月 750 实例小时（一个月最多 744 小时，够一个服务整月跑）。代价是 15 分钟无请求会休眠，别人下次访问要等约 1 分钟唤醒。
> 后端数据（爬虫抓取结果、新增的自定义爬虫、AI 服务商配置）在临时磁盘上，**重新部署会丢失**；仓库里自带的 `backend/data/*.json` 会随部署恢复。
> 备选 Railway：免费层每月只有 $1 额度，常驻服务跑不满一个月，不建议长期用，所以默认选 Render。

### 二、前端发到 GitHub Pages

1. 仓库 `Settings` → `Pages` → `Build and deployment` → `Source` 选 **GitHub Actions**。
2. 仓库 `Settings` → `Secrets and variables` → `Actions` → `Variables` → 新建变量：
   - 名字：`API_BASE_URL`
   - 值：上一步的 Render 地址，**结尾带斜杠**，例如 `https://data-viz-backend.onrender.com/`
3. 推送到 `main` 分支，`.github/workflows/deploy-pages.yml` 会自动构建并发布。
4. 发布完成后地址是 `https://<你的用户名>.github.io/<仓库名>/`。

`API_BASE_URL` 没配时会回落到 `http://localhost:6166/`，别人打开会接口报错——先配变量再部署。

### 三、AI 分析（可选）

AI 分析需要一个大模型 API Key，默认走 OpenRouter：

- 在 Render 服务的 `Environment` 里填 `OPENROUTER_API_KEY`；
- 或部署后进站内「系统 → AI 管理」添加服务商并填 Key（存在后端的临时磁盘上）。

不配也能用平台其他功能，只是 AI 分析会提示未配置。

---

## 已知限制

- 大屏与 AI 分析记录存在 **浏览器 localStorage**，换浏览器/设备看不到。
- 后端是内存 + 临时文件，重启后爬虫历史、自定义爬虫、AI 服务商配置会重置。
- GitHub Pages 是静态托管，无法跑后端；想单仓库全搞定需要把后端搬到支持 Node 的平台（如本项目用的 Render）。
- 全仓 ESLint/Stylelint 基线本来就有大量告警，`npm run lint` 退出码非 0 属正常。

## 目录速查

- `frontend/src/page/` 页面；`frontend/src/custom-component/` 拖拽组件库
- `frontend/src/utils/dashboardStore.js` 大屏读写；`frontend/src/utils/axios.js` 后端地址
- `backend/server.js` 路由入口；`backend/lib/` 数据集、AI、爬虫、概览配置
- `render.yaml` 后端部署描述；`.github/workflows/deploy-pages.yml` 前端发布流水线
