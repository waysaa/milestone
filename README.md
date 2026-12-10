# 发呆角落

为了做这个小世界，我前后花了 3 张重置卡。

每天打开网页，都有人教你怎么用 AI 多做一点、快做一点。我想给电脑留个角落，写代码卡壳、改方案改到脑子嗡嗡响的时候，可以切过来发会儿呆。起初只是看看小狗散步，回过神来才发现，镇上新盖的房子都和自己做过的事有关。

## 从 npm 安装

适用于 macOS，需要 Node.js 22.18 或更高版本。想让任务驱动建设，本机还需装有 Codex 或 Antigravity。已安装 0.4.0 像素版的用户，请先用旧版运行 `ms uninstall`。

运行下面的命令安装 npm 最新正式版，下载时会显示进度条。

```sh
milestone_installer=$(curl -fsSL 'https://cdn.jsdelivr.net/npm/@visawang/milestone@0.5.3/install.mjs') && node --input-type=module -e "$milestone_installer"
```

安装后运行 `ms` 打开城镇。任务采集在后台运行，关闭浏览器后完成的任务也会参与建设。已装 0.5.2 或更新版本时，用 `ms update` 升级。[完整安装与卸载说明](packages/milestone/README.md)

## 小镇靠你做过的任务长大

开局只有一个人和一条狗，在野外露营。接入本机 Codex 或 Antigravity 后，写一个新功能、追问一个细节，或者让 AI 按新思路再改一版，每轮核实完成的任务都给当前工地一份进度。同一轮自动续跑沿用原任务。

第 1 个任务完成，小屋架起木梁。第 3 个完成，墙体开始围起来。第 5 个完成，小人终于有了自己的家。

镇上的建筑还可以「查户口」。点开一栋房子或一处工地，可以拖动旋转 3D 模型，查看参与建设的原始请求和完成时间。从「任务与建设」也能反过来找到对应工地。左上角会记下跨项目、跨时代的已记录 token 用量。原始请求、城镇存档和建设进度都保存在本机。

## 从一人一犬到海滨都市

从远古升入下一时代时，城镇按本代种子直接建好前 100 项，接下来的任务从第 101 项开始建设。已有存档从下次升代起采用这个开局。

第一次操作后，小镇低音量播放当季配乐。点中车辆、动物或工地可以听到对应声音。右下角的扬声器可静音，旁边的箭头可分别调整背景音乐、天气环境和点击音量。

每次新开局都有自己的世界种子。河道怎么弯、港口朝哪开、街区怎么排，会随种子变化。城镇一路走过五个时代，解锁后还可以回看旧城。

| 时代 | 城镇风景 |
| --- | --- |
| 远古 · 溪湾村 | 篝火、草屋、独木舟，满建 200 项。 |
| 中世纪 · 河港镇 | 城门、广场、手工作坊和载货马车，满建 300 项。 |
| 大航海 · 晴帆港 | 军港与商港分泊，忙着装卸、修船和补给，以旗舰收官。 |
| 工业 · 灰湾工业城 | 高炉、砖造车间和沿铁轨穿过厂区的列车。 |
| 现代 · 海岬市 | 高楼中心、海滨游乐园、花园别墅和科教生态园。 |

## 来发会儿呆

镇上一季 30 天。清晨和黄昏有暖色的光，入夜后篝火照亮营地，草丛和林边偶尔能看到萤火虫。跨季的午夜会有一段短转场，冬天屋顶和野外会覆上积雪。

居民白天沿街干活，收工后走回家。想看看他们去哪儿，点中一个居民、开局那条狗，或一列正在过弯的火车，再点「视野跟随」。也可以打开右下角的「沉浸模式」，把菜单和数字藏起来，留一块安静运转的小镇在副屏上。

等你终于改完一个棘手的 Bug，抬头看见镇上又多了一盏灯，那些刚写过的代码，也有了一个看得见的去处。

## 四季配乐

五个时代共用四首背景音乐，每季一首。项目随包提供压缩后的立体声音频，支持离线播放。

| 季节 | 曲目 | 作者 | 授权 |
| --- | --- | --- | --- |
| 春 | [Piano_Refreshing](https://peritune.com/blog/2016/07/13/piano_refreshing/) | PeriTune（むつき醒） | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 夏 | [道なりに](https://ontama-m.com/ongaku_rpg_machi.html) | takai（音楽の卵） | [作者使用条款](https://ontama-m.com/ongaku.html) |
| 秋 | [Porch Swing Days - slower](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100715) | Kevin MacLeod（incompetech.com） | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 冬 | [Childhood](https://www.scottbuckley.com.au/library/childhood/) | Scott Buckley（www.scottbuckley.com.au） | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

## 本地开发

在仓库根目录运行以下命令，浏览器会打开本地查看器。旧书签也可照常使用，种子预览可通过书签重现。

```sh
pnpm install
pnpm dev
```

[本地查看器](http://127.0.0.1:5173/) · [种子城镇说明](studies/era-growth/README.md) · [场景制作说明](studies/creek-hamlet/README.md)

五代的建设、任务归属、天气与居民作息见项目规范。实际场景的复查步骤见回归记录。 [项目规范](docs/ERA_DECISIONS.md#五代共用规范) · [场景与收官](docs/ERA_DECISIONS.md#各时代的场景与收官) · [回归记录](docs/REGRESSIONS.md#五代现行验收)

## 构建与打包

普通构建输出到 `dist/client/`。

```sh
pnpm build
pnpm preview
```

生产构建输出到 `dist/production/client/`，并生成包含网页和本机建设服务的 macOS npm 安装包。正式包保留自然换季和城镇升代，手动天气、换种和阶段预览可在开发与普通构建预览里使用。

```sh
pnpm run build:production
version=$(node -p 'require("./packages/milestone/package.json").version')
npm install -g "./dist/production/visawang-milestone-$version.tgz"
ms
```

在 macOS 上，`pnpm run test:production` 会重新打包并验证离线安装、首次建设、重启和卸载。

### 使用统计

自行打包时，可通过 `MILESTONE_POSTHOG_TOKEN` 和 `MILESTONE_POSTHOG_REGION`（`US` 或 `EU`）设置公开项目令牌与数据区域。正式版首次打开城镇时自动开始统计，已关闭统计的安装会保留原选择。可先运行 `ms stop`，再用 `DO_NOT_TRACK=1 ms` 启动查看器，停用本次统计。

用随机安装编号串联 `town_first_opened`、`town_first_task_credited` 和 `town_first_house_built`。回访用 `town_returned`，每个后续活跃自然日记一次。用 `town_progress` 的 `era`、`built`、`capacity` 和 `progress_percent` 查看正式城镇进度。升级时以现有进度为起点，首次转化只记录后续发生的事件。

## 许可证

项目原创代码和文档采用 MIT 许可。模型、美术和字体等素材按各自注明的许可使用。 [MIT 许可证](LICENSE) · [素材说明](docs/ASSETS.md)
