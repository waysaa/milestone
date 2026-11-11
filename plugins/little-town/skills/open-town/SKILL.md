---
name: open-town
description: 打开小镇、查看 AI 工作带来的建设成果，或查看小镇当前是否运行。用于用户提到打开我的小镇、看看村落、查看小镇连接时。
---

使用本 SKILL.md 所在目录向上两级找到插件根目录，运行 `runtime/node runtime/cli.mjs open --no-open`。它会按需启动共享的本地小镇并打开页面；日常任务记录由 Hook 自动处理。

查询连接状态时运行 `runtime/node runtime/cli.mjs status`。报告实际结果；如果尚未完成首次设置，使用同一插件的 `setup-town` 入口。保持当前村落与所有进度，不重新生成世界。

读取命令返回的 `url`，使用宿主的浏览器打开工具在当前聊天旁展示；宿主没有浏览器打开工具时，重新运行命令并去掉 `--no-open`，使用系统浏览器。
