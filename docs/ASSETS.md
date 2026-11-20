# 城镇资源

远古溪湾村的独立 GLB 在 `studies/creek-hamlet/models/`，中世纪河港镇的模型和服装纹理在 `studies/creek-hamlet/medieval/`。晴帆港使用 `studies/sail-harbor/port/port.glb.gz` 和该目录的 `catalog.json`。对应的 Blender 源文件、时代入口与构建命令见[三时代查看器](../studies/creek-hamlet/README.md)。

## 本机小镇与制作输入

- `public/`：当前运行素材、图集注册数据和原始3D模型及许可。
- `designs/`：当前素材的构建输入及提示；`actor-base` 是当前人物图集的编译基础，不随应用发布。
- `tests/fixtures/`：必要的地形、存档、运行状态和旧格式人物回归输入，不随应用发布。
- `tests/preview/`：需要时打开的本地检查入口，不保存截图或录像到Git。

像素小镇的运行图片由 `public/image-assets.json` 记录编码尺寸和绘制坐标。重新生成图集后，按[运行图片压缩说明](RUNTIME_IMAGE_COMPRESSION.md)更新 WebP 与清单。保留的 PNG 制作源可用 `scripts/compress-assets.py` 无损优化。
