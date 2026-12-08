# Milestone 五代三维城镇

需要 macOS、Node.js 22.18 或更高版本，以及本机 Codex 或 Antigravity（agy）。候选版发布到 npm 后，在终端运行以下两条命令即可安装并打开城镇。

```sh
npm install -g @visawang/milestone@0.5.0-rc.0
ms start
```

如果拿到的是本地候选包，在压缩包所在目录运行 `npm install -g ./visawang-milestone-0.5.0-rc.0.tgz`，然后运行 `ms start`。

用浏览器打开终端显示的本机地址。保持终端运行即可浏览城镇，按 Ctrl+C 关闭查看器。Codex 的记录从这个 npm 包首次安装的时刻补记。Antigravity 从钩子开始接收事件时收录。关闭查看器后完成的任务也会参与建设。正式城镇的日历从关页时续走，任务、工地、建设进度与日历保存在 `~/Library/Application Support/Three Era Town/`。


「已消耗 token 数」汇总当前城镇跨项目、跨时代的实际用量，包括进行中的任务和已取消任务产生的用量。自动续跑属于原请求。总数只累加已记录的用量。建设只在任务正常完成后结算。

## 停用与卸载

首次打开本机首页时，采集器在 `~/.gemini/config/hooks.json` 注册名为 `three-era-town` 的 Antigravity 钩子。在该条目设置 `"enabled": false` 可单独停用它。要解除整套接入，关闭查看器后依次运行：

```sh
ms uninstall
npm uninstall -g @visawang/milestone
```

第一条命令停止后台采集器并移除本产品的钩子。城镇数据保留，以后重新安装并运行 `ms start` 可继续建设。

## 从 0.4.0 像素版升级

请在安装新版前，用 **0.4.0 的** `ms uninstall` 先停止旧后台服务并解除旧任务接入。旧版像素城镇继续保存在 `~/Library/Application Support/Little Town/`，需要回看时可以重装 `@visawang/milestone@0.4.0` 并使用 `ms setup`。首次运行五代三维版会建立独立城镇，后续三维版本沿用 `Three Era Town` 存档。
