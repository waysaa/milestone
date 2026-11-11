---
name: setup-town
description: 首次设置、连接或修复小镇插件与本机 Codex 的连接。用于用户明确要求设置小镇、检查连接、停止运行或卸载接入时。
---

运行插件目录下的 `runtime/node runtime/cli.mjs setup --no-open`，使用本 SKILL.md 所在目录向上两级找到插件根目录。它会启动共享本地程序并打开小镇，不需要安装开发依赖。

首次使用时说明：桌面客户端打开「设置（Settings）→ Hooks」，或点击聊天输入框附近的「Review hooks」，查看并信任「小镇」的 Hook。使用 Codex CLI 时可输入 `/hooks`。随后正常使用 Codex 即可自动积累建设进度。不要绕过 Hook 信任检查。

页面会将当前浏览器已有村落转入独立的本机数据目录。保留现有村落、居民和其他世界；有现有数据时沿用，不能为修复连接而重建。

连接故障时先运行 `runtime/node runtime/cli.mjs status`，必要时再次运行 `setup`。程序重复启动会复用同一个实例，数据位于 `~/Library/Application Support/Little Town`。

用户明确要求停止时运行 `stop`。用户要求卸载时运行 `uninstall`，再使用宿主的插件卸载入口解除接入，保留数据。只有明确要求删除村落数据时，运行 `clear-data --confirm`。

报告实际启动或诊断结果。不能用模拟事件宣称真实 Codex 已连接，也不能为设置小镇创建新会话或触发 AI 任务。

读取命令返回的 `url`，使用宿主的浏览器打开工具在当前聊天旁展示；宿主没有浏览器打开工具时，重新运行命令并去掉 `--no-open`，使用系统浏览器。
