# 小镇时代还原查看器

远古溪湾村有 200 种独立 GLB 模型。中世纪河港镇有 200 种独立 GLB 模型。大航海时代晴帆港另有 200 类独立模型。三个时代在页首切换，每次只加载所选时代的场景。预览使用自己的模拟时钟。正式小镇的任务、存档和 npm 构建由各自的入口管理。

在仓库已安装 JS 依赖、本机可运行 Blender 5.3 和带 Pillow、NumPy 的 Python 3 时，从本目录运行：

```sh
node build-preview.mjs
```

可通过环境变量 `BLENDER`、`PYTHON` 指定可执行文件。设计图目录可作为唯一的位置参数传入，程序将校验 177 张原稿并生成本地对照图。生成完成后用浏览器打开本目录的 `index.html`。

`source/hamlet.py` 从模型和布局生成整个村落的 Blender 工程与 GLB。`source/region.py` 定义外村街区和摊位工位。`source/residents.js` 负责骨骼绑定和行进路线，`source/worker-motion.js` 负责步态和职业动作。独立 GLB 已随工程保存，可直接用 Blender 导入编辑。

## 中世纪河港镇

第二批 [100 项元素设计与比例说明](../../docs/MEDIEVAL_RIVER_TOWN_100.md) 从 011 续编至 110。现有河港样板的双塔城门尖顶高 12.89 米，面包坊屋脊高 6.07 米，市政钟塔高 9.73 米。

这一级用石拱、半木构、瓦片叠层和织物褶皱表现城市分工。广场、桥头和港口在总览下各有清晰轮廓，石材、木纹与衣料的细节留到近看。

只重建河港镇时运行 `node build-preview.mjs --era=medieval`。只重建溪湾村可用 `--era=ancient`。如果有 10 张原始 PNG 设计稿，加上 `--medieval-designs=/path/to/plates` 可重制角色衣料贴图并在逐件查看时显示原稿对照。

`medieval/build.py` 在 Blender 里装配两岸、城门、坊市、外港等街区及全部 200 项元素，烘焙材质纹理与接触暗部，输出含 UV 的 Draco 压缩 GLB、可编辑的场景工程和本机可查看的渲染图。已生成的单件模型在 `medieval/models/`。编辑建筑、居民、交通和场景分别使用同目录的 `architecture.py`、`townsfolk.py`、`transport.py` 和 `riverfront.py`。

第二批模型由 `medieval/catalog_batch.py` 制作，`medieval/districts.py` 将它们安放到河港两岸。如果有图册中的 100 张 WebP，可以传入 `--expansion-designs=/path/to/images` 显示逐件原稿对照。095–110 的独立 GLB 内含工作动作。城镇的运粮车、染布转运和客渡上下客按预览时钟运行。

河港镇打开时展示石桥两岸。可从街区视角进入钟楼广场、外港、陶工巷、居民街、花园、麦田或桥头早市，也可在“跟随”里选一艘船沿河浏览。街区研究、设计和机件见[河港镇街区与河运](../../docs/MEDIEVAL_RIVER_WARDS.md)。111–117 位于 `medieval/civic.py`，街道活动与交通位于 `medieval/wards.py` 和 `source/ward-life.js`。


远古图鉴 178–200 包含上游渡口的蒙皮舟棚、撑圈皮舟和拾贝人，东部换种院的陶钵席和选种人，以及集会地的悬木鼓与观日石环。模型在 `source/creek_trades.py`，布点在 `source/designs.json`。

中世纪图鉴 118–200 依次包含建筑 15 种、公共地标 6 种、交通 9 种、人物 14 种、植物 16 种和街区设施 23 种。街区从南岸纸匠街延伸到北坡修院、东岸海事巷和西边果园。外港新增一条短驳皮货航线，船上的皮捆随靠泊装卸。各区有独立街景机位，跟随菜单可选择湿纸递送人、巡廊修士和跑街送信人。`medieval/borough_sites.py` 记录每件模型的街区与位置，`medieval/borough.py` 定义模型、街道和工作路线。

## 大航海时代晴帆港

第三个时代入口位于中世纪右侧。晴帆港分六个街区，40 类船队包含战船、货船、客船和作业船。其余 160 类涵盖建筑、人物、街具、物产植被与港工。场景选取、图鉴检视、船舶航线和离线构建见[晴帆港设计与使用说明](../sail-harbor/port/README.md)。
