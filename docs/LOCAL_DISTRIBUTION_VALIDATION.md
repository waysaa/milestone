# npm 纯像素版验证 · 2026-11-11

## 当前交付：0.3.0

按用户最新决定，npm 是唯一安装格式，发行包只保留已确认的像素小镇。0.2.0 的 Mac 应用、DMG、独立插件归档、人物演示与原版 3D 均不再发行。

- TypeScript、Vite 和 npm 打包通过。构建入口直接加载 MainVillageApp，像素渲染运行时与天气设置不再依赖探索用的 3D 组件。构建检查拒绝 CharacterDemo、ProductDemo、旧 App、Village/Atmosphere 3D 模块、Three.js 与 React Three Fiber 进入生成的 chunk。
- 显式公共素材目录只包含 pixel、fonts、ui 和筛选后的图片 manifest。63 张像素图片与原始记录逐项相同，尺寸、裁剪、锚点、编码哈希和源像素均未改动；总字节数按保留记录重算。
- 最终归档为 dist/little-town-local-0.3.0.tgz，11,279,602 字节（约 11 MB）。只含一个 HTML 主入口，不含人物小样、GLB 模型、3D 网页、开发依赖或 Node 二进制。前端主 JS 从约 1.67 MB 降至 574,318 字节；仍有原有的大 chunk 提示。
- 构建成功后清理旧 DMG、Mac 应用目录、独立插件目录/归档及旧版 npm 包，dist 中仅保留当前 npm 归档。内部 Codex 任务适配器仍在 npm 包内，由 setup 安装，不作为另一种交付方式。
- 59 项相关自动检查全部通过，无失败、无跳过。覆盖真实完成核对、自动续跑合并、去重、1/2/3 次门槛、并发预留、200 上限、完整来源、用量、升级、持久化、正式入口与实际 npm 安装生命周期。
- 实际 npm 离线全局安装、首次设置、重复打开单实例、当前用户 LaunchAgent、停止、卸载重装及独立副本重开通过。检查在隔离数据/端口/Codex 配置中执行，保留村落和任务；不自动信任 Hook、不新建 AI 聊天、不触发模型工作。
- 人物页、原版 3D 和对应旧查询链接返回像素主村；人物演示图片与模型路径返回 404。场景、任务和进度不因旧链接访问而改变。
- 实际浏览器读取最终包的 33 元素隔离村落，像素场景完成渲染；设置、独立速度、暂停/继续、按钮缩放、沉浸模式及 Escape 恢复正常。旧 3D 地址回到主村，data-style 为 pixel，建设进度不变，控制台无错误；没有人物/3D 切换、手动追加或模拟任务按钮。检查图未进入 Git。
- Codex 只读接口识别包内两个 Skill 与八个 Hook。存档仍位于独立的 Little Town 数据目录；真实用户村落未重建或删除。

## 使用与边界

```sh
npm install -g ./dist/little-town-local-0.3.0.tgz
little-town setup
```

需要 macOS、Node.js 22.18+ 和本地 Codex。首次由用户在 Codex「设置 → Hooks」审阅并信任小镇，之后通过 http://127.0.0.1:41831/ 打开。

`pnpm build:release` 生成当前 npm 包；`pnpm test:town` 检查核心与本机接入，构建后 `npm run test:install` 检查归档和实际 npm 生命周期。也可用 TOWN_NPM_CLI 指定 npm CLI 的 JS 文件。本次未重跑历史 tests/town-browser.mjs 脚本，已删除其被取消的演示/3D 检查步骤；以上页面检查通过 Browser 完成。

当前仅生成本地 npm 归档，尚未发布到公共注册表。纯本地方案约束正常产品入口，不能阻止设备所有者修改程序或存档。功能验证不等于用户已接受新的视觉变化；本次保留已确认像素素材与画面。
