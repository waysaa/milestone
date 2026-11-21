# 中世纪 3D 视觉路线结论：路线 A（Three.js + Blender 资产管线）

日期：2026-11-15  
状态：已确认技术与美术生产方向。当前河港镇的建筑、角色、交通与街区模型见[三时代查看器](../studies/creek-hamlet/README.md)。

---

## 1. 核心结论

1. **剥离“包体绝对轻量化”的早期约束，优先拉满画面上限**：
   - 将 **轻量化安装外壳**（npm CLI `little-town`、Codex Hooks 采集、本地守护进程与 SQLite 存档）与 **高质量视觉资产层** 解耦。
   - 用户只需通过极轻量的 npm CLI 完成安装与工作流挂载；较重的 3D 模型、贴图包或时代资源包可按需懒下载并缓存到本地用户目录，不再为了控制初始源码/首包体积而牺牲画面表现。

2. **视觉参考基线**：
   - 对标 **《Town to City》** 的明快、温润、高可读性 2.5D 微缩立体城镇风格（清晰的斜俯视体积感、柔和微缩移轴景深、丰富的草木地表与夜幕暖光氛围），不采用 *Pillars of Eternity* 类暗沉写实预渲染 CRPG 路线，也不再在低细节像素风或纯代码几何盒子上继续折衷。

3. **采用「路线 A：保留 Web / Three.js 引擎 + 引入 Blender 制作精美 3D 资产」**：
   - **建模与贴图烘焙统一使用 Blender**：中世纪建筑、地标（市政钟楼、教堂、双塔城门、石拱桥、河港码头、半木构民居、工坊、集市摊位）与重点环境道具在 **Blender** 中完成精细建模、倒角、UV 展开及 AO / 光照 / 材质纹理烘焙，导出为经过 Mesh/贴图压缩（Draco / Meshopt + WebP / KTX2）的 `.glb` 资产。
   - **实时渲染沿用 Three.js 管线**：在现有 TypeScript/React + Three.js 技术栈中直接加载 Blender `.glb` 资产，复用任务驱动、存档、时代隔离与相机控制体系，避免迁移到 Godot/Unity 带来的双栈维护和桌面分发包体成本。

---

## 2. 现行构建

河港镇使用 Blender 制作的独立 GLB 和 Draco 压缩场景。模型、场景装配及纹理位于 `studies/creek-hamlet/medieval/`。从仓库根目录运行 `node studies/creek-hamlet/build-preview.mjs --era=medieval` 可重建该时代。

三维查看器单独构建。`vite.config.mjs` 的 `confirmedTown()` 检查正式像素小镇的依赖，npm 发行流程继续使用轻量安装外壳。
