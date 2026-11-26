# 三维时代查看器

从仓库根目录运行 `pnpm dev`。页首控制五个时代的切换、天气、速度和相机，每次加载一个场景。旧书签进入对应时代。通过 `file://` 打开旧书签时使用本机开发服务。

## 远古与中世纪

远古模型来自本目录的 `models/` 和种子模型库，中世纪使用 `medieval/models/` 和种子时代新增的 Blender 模型。种子、建设配额、保存和验证见[种子城镇制作说明](../era-growth/README.md)。编译发布直接打包可用 GLB。用 Blender 编辑源材质或重新生成单件模型时，可分别运行中世纪的 `catalog_batch.py` 与 `build.py`。大航海与前两代共用部分制作工具及场景控制代码。

## 大航海时代晴帆港

晴帆港按种子测绘海港，使用 Blender 原港的建筑、港工和船队。每镇从一人一犬开始，逐步揭示泊位、船舶和相连的街坊。可查阅 200 款原版模型。[晴帆港满建](sailing/index.html?seed=137&step=full) · [港城制作说明](../sail-harbor/port/README.md)

## 灰湾工业城与海岬市

工业按种子规划灰湾的矿运铁路和新厂区，保留原有钢厂、住宅尺度、线路图与跟车。现代打开海岬市原场景，保留港岛、大陆、机场和海陆空交通。[灰湾满建线路图](industrial/index.html?seed=10&step=full&view=valley&map=1) · [海岬市机场](modern/index.html?view=airport)
