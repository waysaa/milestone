# Milestone 五代三维城镇

需要 macOS、Node.js 22.18 或更高版本，以及已登录的本机 Codex。候选版发布到 npm 后，在终端运行以下两条命令即可安装并打开城镇。

```sh
npm install -g @visawang/milestone@0.5.0-rc.0
ms start
```

如果拿到的是本地候选包，在压缩包所在目录运行 `npm install -g ./visawang-milestone-0.5.0-rc.0.tgz`，然后运行 `ms start`。

用浏览器打开终端显示的本机地址。保持终端运行即可浏览城镇，按 Ctrl+C 关闭查看器。查看器会从这个 npm 包首次安装的时刻补记各项目已完成的请求。退出查看器后完成的任务也会参与建设。正式城镇的日历从关页时续走，任务、工地、建设进度与日历保存在 `~/Library/Application Support/Three Era Town/`。
