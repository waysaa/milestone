# 三维时代

在同一个查看器中探索远古溪湾村、中世纪河港镇、大航海晴帆港、工业时代灰湾和现代海岬市。绑定本机 Codex 或 Antigravity 后，首页打开正在建设的正式城镇。

## 从 npm 安装

在 macOS 上使用 Node.js 22.18 或更高版本。已安装 0.4.0 像素版的用户，请先用旧版运行 `ms uninstall`。

在终端运行以下命令安装正式版，下载时会显示进度条。

```sh
milestone_installer=$(curl -fsSL 'https://cdn.jsdelivr.net/npm/@visawang/milestone@0.5.3/install.mjs') && node --input-type=module -e "$milestone_installer"
```

安装完成后运行 `ms` 打开城镇。终端会立即回到提示符，任务采集在后台运行。已装 0.5.2 或更新版本时，用 `ms update` 升级。

## 本地开发

使用 Node.js 22.18 或更高版本，在仓库根目录运行：

```sh
pnpm install
pnpm dev
```

浏览器会自动打开 [本地三维时代](http://127.0.0.1:5173/)。原有的 [三维查看器书签](http://127.0.0.1:5173/studies/creek-hamlet/index.html) 也可直接使用。只浏览种子城镇时，启动查看器即可。

本机首页的「任务与建设」可绑定本机 Codex 和 Antigravity，读取绑定后各项目的真实请求。每轮用户发言独立成为一个任务，追问和修改也分别计数。同一轮自动续跑沿用原任务。展开任务可读原始请求并定位参与的工地，点工地或建筑可以反查任务。正式城镇在本机保存任务、工地、建设进度与各时代的日历。关页期间继续结算任务，重开时日历从上次离开的时刻续走。每季 30 天，四季为一年。

新城镇每完成一轮任务为当前工地贡献一次，远古首屋在第 5 个任务完成时交付。远古与中世纪满建分别有 200、300 个实物。晴帆港、灰湾与海岬市按种子规划建设。阶段回看、换种和满建预览只影响当前画面，从任务面板可返回正式城镇。普通道路随实物接通。独立的预览书签仍可按种子与步数重现画面。[种子城镇说明](studies/era-growth/README.md)

五代的种子建设、任务归属、界面交互、天气与居民作息见[现行项目规范](docs/ERA_DECISIONS.md#五代共用规范)。各城的容量、布局和收官工程见[各时代的场景与收官](docs/ERA_DECISIONS.md#各时代的场景与收官)。检查实际游戏画面时见[五代现行验收](docs/REGRESSIONS.md#五代现行验收)。模型制作工具见[场景制作说明](studies/creek-hamlet/README.md)。

## 构建与预览

```sh
pnpm build
pnpm preview
```

静态页面和查看器使用的资源输出到 `dist/client/`。旧像素小镇的实现保留在源码中。三维查看器独立运行，无需设置 Codex Hooks 或登录启动项。

## 打包生产版

```sh
pnpm run build:production
```

该命令生成两个产物。网页在 `dist/production/client/`，可将该目录部署到静态站点根路径。macOS 本机安装包在 `dist/production/visawang-milestone-<版本>.tgz`，包含同一份网页和本机建设服务。版本取自 [npm 包清单](packages/milestone/package.json)。

生成启用 PostHog 的安装包时，将公开的项目令牌和数据区域分别通过 `MILESTONE_POSTHOG_TOKEN` 与 `MILESTONE_POSTHOG_REGION`（`US` 或 `EU`）提供给构建命令。首次打开正式城镇时自动开始统计。已有关闭设置继续生效；以 `DO_NOT_TRACK=1 ms` 启动查看器也会停用本次统计。未配置项目时，本机查看器照常运行。

分析首次使用时，按随机安装编号串联 `town_first_opened`、`town_first_task_credited` 和 `town_first_house_built`。回访用 `town_returned`，每个后续活跃自然日记一次。用 `town_progress` 的 `era`、`built`、`capacity` 和 `progress_percent` 看最新正式进度。升级时以现有进度为起点，已发生的任务与首屋不计入新转化。

在 macOS 上运行 `pnpm run test:production` 会从当前源码重新打包、离线安装并检查首次建设、重启和卸载。

在仓库根目录安装本地正式版并启动：

```sh
npm install -g ./dist/production/visawang-milestone-0.5.2.tgz
ms start
```

浏览器会自动打开 [本机五代城镇](http://127.0.0.1:41833/)。安装包记录首次安装时间，启动后自动补记从安装起已完成的本机 Codex 任务。三维版升级沿用原三维城镇。0.4.0 像素版用户应先用旧版 `ms uninstall` 停止旧服务，原像素存档保留，新三维城镇单独建立。Antigravity 从注册钩子后接收任务。完整的停用、卸载与升级步骤见[安装包说明](packages/milestone/README.md)。生产版在打包时移除调试按钮、手动天气和时间、换种、阶段预览以及换季与升代演示。自然换季和正式城镇升代照常运行。开发调试可使用 `pnpm dev`，也可以用上面的普通构建与预览命令。
