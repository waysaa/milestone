# 溪湾村 3D 样板

本目录含 177 种独立 GLB 模型、村落布局、角色动作与 Three.js 离线查看器。预览使用自己的模拟时钟。正式小镇的任务、存档和 npm 构建由各自的入口管理。

在仓库已安装 JS 依赖、本机可运行 Blender 5.3 和带 Pillow、NumPy 的 Python 3 时，从本目录运行：

```sh
node build-preview.mjs
```

可通过环境变量 `BLENDER`、`PYTHON` 指定可执行文件。设计图目录可作为唯一的位置参数传入，程序将校验 177 张原稿并生成本地对照图。生成完成后用浏览器打开本目录的 `index.html`。

`source/hamlet.py` 从模型和布局生成整个村落的 Blender 工程与 GLB。`source/region.py` 定义外村街区和摊位工位。`source/residents.js` 负责骨骼绑定和行进路线，`source/worker-motion.js` 负责步态和职业动作。独立 GLB 已随工程保存，可直接用 Blender 导入编辑。
