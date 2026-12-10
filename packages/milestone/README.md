# 发呆角落

一个放在电脑角落的三维小镇。接入本机 Codex 或 Antigravity 后，每轮核实完成的任务都会为城镇添一份建设进度。

需要 macOS、Node.js 22.18 或更高版本，以及本机 Codex 或 Antigravity（agy）。如果已安装 0.4.0 像素版，请先用旧版执行 `ms uninstall`。

## 安装

在终端运行这条命令安装 npm 最新正式版。终端会显示安装包的下载进度条。

```sh
milestone_installer=$(curl -fsSL 'https://cdn.jsdelivr.net/npm/@visawang/milestone@0.5.3/install.mjs') && node --input-type=module -e "$milestone_installer"
```

已装 0.5.2 或更新版本时，运行 `ms update` 就能升级。下载完成后，安装器核对 npm 公布的 SHA-512 校验值，再安装并清理临时包。

常规命令 `npm install -g @visawang/milestone` 也可安装，下载提示由 npm 控制。

## 打开城镇

运行 `ms` 或 `ms start` 会在默认浏览器中打开城镇并归还终端。正式城镇默认在 [127.0.0.1:41833](http://127.0.0.1:41833/) 打开。如果其他程序占用了端口，查看器会自动尝试后续端口。升级后再次运行 `ms` 会打开新版。关闭浏览器标签页或运行 `ms stop` 后，后台采集器仍会处理任务。Mac 关机或重启后，运行一次 `ms` 就能恢复采集并补记能读取的任务。

Codex 的记录从这个 npm 包首次安装的时刻补记。Antigravity 从钩子开始接收事件时收录。关闭查看器后完成的任务也会参与建设。正式城镇的日历从关页时续走，任务、工地、建设进度与日历保存在 `~/Library/Application Support/Three Era Town/`。

从远古升入下一时代时，城镇按本代种子直接建好前 100 项，接下来的任务从第 101 项开始建设。已有存档从下次升代起采用这个开局。

第一次操作后，小镇低音量播放当季配乐。点中车辆、动物或工地可以听到对应声音。右下角的扬声器可静音，旁边的箭头可分别调整背景音乐、天气环境和点击音量。

「已消耗 token 数」汇总当前城镇跨项目、跨时代的实际用量，包括进行中的任务和已取消任务产生的用量。自动续跑属于原请求。总数只累加已记录的用量。建设只在任务正常完成后结算。

## 四季配乐

五个时代共用四首背景音乐，每季一首。项目随包提供压缩后的立体声音频，支持离线播放。

| 季节 | 曲目 | 作者 | 授权 |
| --- | --- | --- | --- |
| 春 | [Piano_Refreshing](https://peritune.com/blog/2016/07/13/piano_refreshing/) | PeriTune（むつき醒） | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 夏 | [道なりに](https://ontama-m.com/ongaku_rpg_machi.html) | takai（音楽の卵） | [作者使用条款](https://ontama-m.com/ongaku.html) |
| 秋 | [Porch Swing Days - slower](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100715) | Kevin MacLeod（incompetech.com） | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 冬 | [Childhood](https://www.scottbuckley.com.au/library/childhood/) | Scott Buckley（www.scottbuckley.com.au） | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

## 使用统计

正式版默认向 PostHog 发送使用统计。此前已关闭统计的安装会保留原选择。要在关闭统计的模式下使用，先运行 `ms stop`，再运行 `DO_NOT_TRACK=1 ms`。本机生成一个随机安装编号，记录首次打开、按本机自然日计算的回访、首次真实任务贡献、首屋建成，以及当前时代的已建数量、建设容量和进度。只发送事件所需字段，包括版本和首次任务的来源。任务内容、项目路径和城镇存档保存在本机。离线事件等待恢复网络后发送。

## 停用与卸载

首次打开本机首页时，采集器在 `~/.gemini/config/hooks.json` 注册名为 `three-era-town` 的 Antigravity 钩子。在该条目设置 `"enabled": false` 可单独停用它。要解除整套接入，依次执行以下命令。

```sh
ms uninstall
npm uninstall -g @visawang/milestone
```

第一条命令关闭查看器、停止后台采集器并移除本产品的钩子。城镇数据保留，以后重新安装并运行 `ms` 可继续建设。

## 从 0.4.0 像素版升级

请在安装新版前，用 **0.4.0 的** `ms uninstall` 先停止旧后台服务并解除旧任务接入。旧版像素城镇继续保存在 `~/Library/Application Support/Little Town/`，需要回看时可以重装 `@visawang/milestone@0.4.0` 并使用 `ms setup`。首次运行五代三维版会建立独立城镇，后续三维版本沿用 `Three Era Town` 存档。
