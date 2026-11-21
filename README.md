# 小镇

让真实完成的 AI 工作长成属于你的像素小镇。

三维查看器包含远古溪湾村（200 类）、中世纪河港镇（202 类）、大航海晴帆港（200 类）、工业时代灰湾工业城（213 类）和现代时代海岬市。灰湾有跨区通勤、矿运铁路与河口货运。海岬市的高架列车与跨海公路连接滨海塔群、湖畔住宅区和东湾智造园。[时代场景、图鉴与本机预览](studies/creek-hamlet/README.md)

当前只通过 npm 安装，支持 macOS，需要 Node.js 22.18+ 和本地 Codex。不需要克隆项目、安装开发依赖或启动开发服务器。

```sh
npm install -g ./dist/little-town-local-0.3.0.tgz
little-town setup
```

首次在 Codex「设置 → Hooks」中审阅并信任小镇。之后照常工作，通过固定地址 **http://127.0.0.1:41831/** 或 `little-town open` 打开。首次设置自动配置当前用户的登录启动，`--no-autostart` 可仅手动启动。

只有经 Codex 只读接口核实正常完成的真实根请求才能积累建设次数。自动续跑合并计数，内部工作、子代理、失败与中断不奖励；小元素、普通建筑和地标分别需要 1/2/3 次完成。每个时代的容量为 200 个非居民元素，固定树林与居民单独保留。远古完成后可主动建立独立的中世纪新城；远古地图、居民、任务和建设来源完整保留为只读纪念地图。新城使用独立建设空间，未花完的真实建设次数继续保留，旧任务不会重复奖励。普通 ChatGPT 聊天不自动计入。

发行包只包含已确认的像素小镇，没有人物小样、原版 3D、手动追加和模拟任务入口。历史探索链接回到像素主村，不修改存档。

数据保存在 `~/Library/Application Support/Little Town`，独立于 npm 和插件缓存。升级、停止和卸载接入保留村落、任务记录与进度。

- `little-town open`：打开小镇。
- `little-town status`：查看运行状态。
- `little-town stop`：停止服务、任务唤醒和登录启动；`setup` 重新启用。
- `little-town uninstall`：解除任务接入并停止，保留数据；随后可 `npm uninstall -g little-town-local`。

只有仍保存在旧开发预览来源的村落，才在首次打开前使用 `little-town setup --import-browser` 完成一次导入。

此发行包尚未发布到公共 npm 注册表，上面的命令安装本地 `.tgz`。本地方案约束正常产品入口，不能阻止设备所有者自行修改程序或存档。

## 开发与检查

```sh
pnpm install
pnpm dev
pnpm build:release
pnpm test:town
npm run test:install
```

`build:release` 只生成当前 npm 发行包。发行构建显式复制已确认的像素素材、字体和 UI，校验图片 manifest；人物小样、原版 3D、模型文件与开发依赖不进入包体。历史制作输入留在开发侧，供必要构建和测试使用。

任务核验、时代存档和 npm 接入方式见[本机接入说明](docs/TOWN_PLUGIN.md)。

使用 Homebrew 等动态链接 Node 发行版时，小镇会验证并引用已安装的 Node 运行程序；请保留 Node 依赖。小镇数据仍独立于 npm 安装目录保存，卸载或升级 npm 包不会自动删除进度。
