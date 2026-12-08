# Milestone 五代三维城镇

需要 macOS、Node.js 22.18 或更高版本，以及本机 Codex 或 Antigravity（agy）。如果已安装 0.4.0 像素版，请先用旧版执行 `ms uninstall`。

## 查看安装进度

首次安装或从 0.5.0、0.5.1 升级时，在终端运行以下命令。它会下载随正式包发布的小安装器，再从 npm 获取最新正式版。

```sh
(
  installer_dir=$(mktemp -d) || exit 1
  trap 'rm -f "$installer_dir/install.mjs"; rmdir "$installer_dir"' EXIT
  curl -fsSL 'https://cdn.jsdelivr.net/npm/@visawang/milestone@0.5.2/install.mjs' -o "$installer_dir/install.mjs" &&
    node "$installer_dir/install.mjs"
)
```

从 0.5.2 起，后续升级只需运行 `ms update`。终端显示已下载大小和速度，当仓库提供总大小时还会显示百分比和预计剩余时间。下载完成后，安装器核对 npm 公布的 SHA-512 校验值，再安装并清理临时包。

也可通过常规命令 `npm install -g @visawang/milestone` 安装，终端输出由 npm 控制。

## 打开城镇

运行 `ms` 或 `ms start` 会在默认浏览器中打开城镇。服务已运行时，再次执行可直接打开同一座城镇。保持首次启动的终端运行，按 Ctrl+C 可关闭查看器。升级后，关闭旧查看器再运行 `ms` 即可使用新版本。

Codex 的记录从这个 npm 包首次安装的时刻补记。Antigravity 从钩子开始接收事件时收录。关闭查看器后完成的任务也会参与建设。正式城镇的日历从关页时续走，任务、工地、建设进度与日历保存在 `~/Library/Application Support/Three Era Town/`。

「已消耗 token 数」汇总当前城镇跨项目、跨时代的实际用量，包括进行中的任务和已取消任务产生的用量。自动续跑属于原请求。总数只累加已记录的用量。建设只在任务正常完成后结算。

## 使用统计

正式版默认向 PostHog 发送使用统计。此前已关闭统计的安装会保留原选择。要在关闭统计的模式下使用，请先退出正在运行的查看器，再用 `DO_NOT_TRACK=1 ms` 启动。本机生成一个随机安装编号，记录首次打开、按本机自然日计算的回访、首次真实任务贡献、首屋建成，以及当前时代的已建数量、建设容量和进度。只发送事件所需字段，包括版本和首次任务的来源。任务内容、项目路径和城镇存档保存在本机。离线事件等待恢复网络后发送。

## 停用与卸载

首次打开本机首页时，采集器在 `~/.gemini/config/hooks.json` 注册名为 `three-era-town` 的 Antigravity 钩子。在该条目设置 `"enabled": false` 可单独停用它。要解除整套接入，关闭查看器后依次运行：

```sh
ms uninstall
npm uninstall -g @visawang/milestone
```

第一条命令停止后台采集器并移除本产品的钩子。城镇数据保留，以后重新安装并运行 `ms start` 可继续建设。

## 从 0.4.0 像素版升级

请在安装新版前，用 **0.4.0 的** `ms uninstall` 先停止旧后台服务并解除旧任务接入。旧版像素城镇继续保存在 `~/Library/Application Support/Little Town/`，需要回看时可以重装 `@visawang/milestone@0.4.0` 并使用 `ms setup`。首次运行五代三维版会建立独立城镇，后续三维版本沿用 `Three Era Town` 存档。
