# 中世纪 3D 视觉路线结论：路线 A（Three.js + Blender 资产管线）

日期：2026-11-15  
状态：已确认技术与美术生产方向（原型样板已落地，正式建筑 `.glb` 资产待后续 Blender 制作接入）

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

## 2. 路线 A 样板间基线（已验证）

已在 QA 预览目录建立独立样板间，验证了“脱离纯程序卡通盒、接近成品质感”的核心渲染组合，且不污染现有确认版像素生产构建：

- **预览入口**：`tests/preview/route-a-demo.html`
- **交互外壳**：`src/qa/RouteADemo.tsx`（支持 `golden` 黄金午后 / `noon` 正午晴空 / `dusk` 蓝调华灯 3 套光照、后处理/移轴开关、机位切换与沉浸观景）
- **材质与后处理**：`src/qa/routeADemo/routeAMaterials.ts`
  - 512×512 无缝 PBR 反照率 + Bump 法线凹凸贴图
  - 顶点垂直 AO 烘焙（消除地面接触悬浮感）
  - 自定义 GLSL 河水着色器（双层流动波纹、岸边泡沫、太阳高光）
  - 自定义 `TiltShiftVignetteShader`（微缩移轴景深与暗角）
- **场景与布局**：`src/qa/routeADemo/routeABuildings.ts`、`src/qa/routeADemo/routeAScene.tsx`
  - 中央钟楼市政广场、集市摊位、左前城墙双塔城门、前景石拱桥、右下河港码头与帆船
  - `InstancedMesh` 批量渲染 3,400 株摇曳草叶与 460 朵野花
  - 异步加载 `/public/models/woodland/*.glb` 树林与 `/public/models/animals/*.glb` 动物
  - 10 盏暖色 `PointLight` 配合 `EffectComposer`（`RenderPass` → `UnrealBloomPass` → `ShaderPass(TiltShiftVignetteShader)` → `OutputPass`）

---

## 3. 生产隔离与后续落地步骤

1. **生产构建隔离保持不变**：`vite.config.mjs` 的 `confirmedTown()` 门禁继续阻止 `three`、`@react-three` 与 `src/qa/` 原型代码进入当前确认版像素 `dist/client` 包。
2. **后续正式制作流程**：
   - 按中世纪城市清单分批在 **Blender** 中制作建筑与地标 `.glb`（统一米制尺度、原点踩地、门前交互锚点与材质通道）。
   - 用 Blender `.glb` 替换路线 A 样板中当前程序拼装的几何建筑，并补充真实阴影/烘焙光照贴图验证（同机位白天/黄昏/夜景实机截图对比验收）。
   - 完成资产层与独立下载/缓存机制后，再将 3D 中世纪时代正式接入主应用时代切换流。
