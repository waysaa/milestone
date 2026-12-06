# 当前三维时代工作规范（2026-11-28）

修改五代首页、场景、模型或建设服务时，以[五代共用规范](docs/ERA_DECISIONS.md#五代共用规范)和[各时代的场景与收官](docs/ERA_DECISIONS.md#各时代的场景与收官)为准。复现种子、动态检查和美术验收的记录方式见[五代现行验收](docs/REGRESSIONS.md#五代现行验收)。下方较早的像素城镇、界面和发行要求适用于对应的历史版本。

五代共用悬浮状态窗和选中详情。实际建筑、人物、列车等运具及工地可以点选，预设路面、背景轨道和地基只参与遮挡。实物自身高亮，详情使用同步的原色模型，支持旋转预览与视野跟随。正式城镇和预览均取消实物搬迁、交换及其专用代码。游戏内每天一种自动天气，本机左下角提供调试入口。居民按镇内时刻正常步行收工，街上和船上的人物均面向行进方向。画面稳定性须覆盖五代、各类种子与镜头运动。

五代三维冬景在屋顶与野外使用固定积雪，保留路面、轨道和运具的原材质。前三代草尖亮点与夜间萤火分别控制，远古亮草覆盖全图干燥草地，单位面积密度为原始密度的 56%。工业铁路以实际绘轨和行车线路校验建筑净空，旧城镇保留实物与任务的对应关系。

# 港区栈道与前两代水面（2026-11-28）

晴帆港木栈道的直段、转角和码头接头在移动镜头时都要稳定。远古和中世纪的水面采用缓慢、局部分散的反光，避免整片平行横纹。近看应能辨认水流，拉远时细纹自然减弱。

# 正式城镇与本机任务（2026-12-01）

正式城镇绑定本机 Codex 后，每轮用户请求独立计为一个任务，补充和返修也各自计数。同一轮的自动续跑沿用原任务，核实完成后贡献一次。正式城镇在本机保存。种子书签和阶段预览无需绑定，预览进度只保留在当前页面内存。界面须能从原始请求定位到具体工地，并从实物查回任务。五代工期、远古首屋及收官条件见[时代决定](docs/ERA_DECISIONS.md)。复查同一目标的多轮返修能分别计数、跨时代同日结算和五代实际施工画面。

# 五代建设与种子对照（2026-11-27）

从三维首页复查每一代的开局、中途和满建。用同机位的多个种子比较住宅、生产设施、地标、交通工具与实际载货，再用近景确认门面和主体完整入镜。成长菜单须从当前种子的建设顺序取实物名称和步数，点进该阶段应能看到对应模型。阶段预览和时代切换沿用各自的建设进度，跨时代返回沿用当页的种子与阶段。审图材料放在仓库外。详见[时代决定](docs/ERA_DECISIONS.md)和[回归记录](docs/REGRESSIONS.md)。

# 海岬市现代住宅（2026-11-26）

住宅要从街区远景就能分辨村落、花园别墅和市区住宅。村屋围绕果园、菜圃与共用小巷，别墅留庭院，联排与公寓靠近城市中心。以建筑体量、屋顶结构和实际用地形成差异。复查同一种子同机位的住宅近景和高楼背景。

海岬市先定港口进城口、市中心、村口市场和公共绿地，再排主街与住宅街面。岸边和内城各有稳定街向，转折集中在街口、岬角或两个片区交界。禁止将整片路网和地块一起旋拧，也不要为每小块地铺满四边车道。高楼周边先过渡到中层公寓和联排，村屋围绕市场、果园和小巷。复查同种子、同机位的完整街区，并对照[25 个建成案例](docs/MODERN_CITY_CASE_STUDY.md)。

# 当前三维时代决策（2026-11-24）

修改时代场景前先读[三维时代产品与美术决定](docs/ERA_DECISIONS.md)及[回归记录](docs/REGRESSIONS.md)。远古、中世纪、大航海使用种子，前两代建设容量分别为 200、300 个实物，后三代沿用各自种子的原始满建用地和容量。新增建筑款式可用于已有地块。大航海以原版 3D 晴帆港六区、海岸和船队为基准，按泊位、作业场和用地确定容量。大航海各项建设围绕港口展开，军舰与商船分港靠泊，满建的繁华来自舰队、装卸、修船和补给。背景住宅从简，山脊和坡脚连续过渡。工业、现代使用各自独立的 3D 场景。普通道路随设施自动接通，桥与码头各占一个建设名额。发布前种子、建设进度及种子时钟只保留在当前页面内存中，只有用户明确要求时才保存。中世纪在原地图与原最远机位内扩大实际建设区。

# 产品启动入口（2026-11-23）

三维时代查看器是默认首页，也是本地开发与产品构建的入口。旧像素小镇保留源码和存档，退出产品启动流程。启动三维时代时无需启动旧守护进程、Codex Hooks 或登录启动项。此决定覆盖下文有关默认像素首页和插件启动的历史要求。

# 最新技术与视觉路线结论（2026-11-15）
- **核心架构结论（路线 A：Three.js + Blender 资产管线）**：将轻量安装外壳（npm CLI / Hooks / 本地守护进程）与重度视觉资产层解耦，不再用小包体积限制画面上限。实时渲染保留现有 Web/Three.js 技术栈（PBR、AO、GLSL 水体、实例化草地、暖色点光源群、Bloom 与移轴后处理）；正式中世纪建筑与地标统一采用 **Blender 建模、UV 展开并烘焙纹理/AO 导出压缩 `.glb`** 的方式生产，逐步替换原型期的程序几何拼装建筑。详见 [docs/MEDIEVAL_3D_BLENDER_ROUTE.md](docs/MEDIEVAL_3D_BLENDER_ROUTE.md)。

# 最新视觉纠正（2026-11-12）
用户明确否定当前中世纪实际成果：不能保留远古时代的设计理念。当前“远古布局+新素材”的实现未通过视觉验收，已冻结，禁止将继续微调该布局当作重做。下一版需独立中世纪场景：以已认可示意图的中央市政广场、临街街区、左前城墙城门、前景石桥和右下河港组织空间；只复用非视觉任务/存档机制，不复用远古地块、地形或导航反推道路。先用同机位真实引擎画面对照验收，不以单元测试通过替代美术验收。

# Prototype Instructions

## Approved spacious illustrated medieval era (2026-11-12, latest)

- The user rejected the dense/pixel medieval implementation, approved the spacious 2.5D concept, and requested implementation without pixel texture. The medieval era uses smooth flat illustrated sprites, calm ground, a generous market square and readable varied buildings with purposeful horse-cart traffic. This supersedes pixel-only appearance for medieval, not ancient.
- Independent era maps, archived ancient saves, verified task growth, npm distribution and per-map capacity remain. Preserve the previous uncommitted experiments and user data; do not reset or replace real saves.
- Match the actual selected reference rather than just desaturating or smoothing old pixel art. Functional tests are not aesthetic approval. Do not commit or push without a separate request.


## Independent medieval era (2026-11-12)

- The user approved independent maps per era: preserve the complete ancient settlement and its task provenance as an archive, then start a separately growing medieval town. Do not overwrite or rearrange the ancient map. Only the active era receives construction; historical viewing is read-only.
- Integrate the detailed medieval plan before implementation. Make the new era visibly urban, with genuinely diverse architecture, streets, market/workshop districts and purposeful horse-cart traffic. Palette swaps and renamed identical structures do not count as diversity.
- Retain verified real-task-only rewards, per-map capacity and npm-only Pixel distribution. Avoid loading two active simulations. Test archive/reload/transition interruptions, transport routes, asset-cache budgets and full-town interaction performance.
- Technical and visual QA are not user aesthetic acceptance. No commit or push was requested for this implementation.


## Confirmed pixel product and npm-only distribution (2026-11-11)

- Ship only the confirmed Pixel town. Character/room demos, Original 3D, retained prototype viewers and their model/image assets are private explorations and must not enter the production dependency graph, public entry points or npm payload. This supersedes earlier requests to ship an independent 3D page. Old exploration bookmarks may return to the Pixel town without modifying saved progress.
- npm is the only installation format. Do not generate or distribute a Mac app, DMG or standalone plugin archive. Keep the internal Codex task adapter, durable runtime, fixed loopback URL and user-level login startup needed by npm setup. Preserve worlds, residents, tasks, credits, provenance and all progress.
- Continue verified-task-only construction, the 200 non-resident element limit and the approved Pixel art/UI. Do not reintroduce debug growth or simulated-task APIs.

## Local distribution and verified growth (2026-11-11)

- Historical delivery proposal: Mac plus npm. Superseded by the npm-only decision above; the shared data directory, fixed address and login startup still apply.
- Remove manual growth, simulated tasks and debug/event-injection HTTP routes from official builds. Keep normal weather, speed, pause and exploration settings. Only independently verified, normally completed real Codex root requests earn construction credit. Never accept a hook's claimed completion as proof. Preserve historical debug/imported progress honestly.
- First-time Hook trust remains a user action; do not auto-trust. Keep review media outside Git.

## 200-element experience completion (2026-11-10)

- Prosperity is one point per non-resident element in `world.elements`, capped at 200. Residents and the separate fixed natural scenery do not consume this limit. Building task costs remain independent at 1/2/3 completions.
- At 200, stop all new reward/debug/batch growth and show “体验完成，请期待后续内容”. Keep the living scene and task collection running. Check grouped founding, dependency structures and parallel reservations before committing so they cannot exceed the remaining slots.
- Preserve existing saves, earned credits and provenance. Do not delete over-cap imported elements; treat those saves as complete. UI progress is linear from 0 to 200, with no intermediate-stage reset, and remains a number-free visual bar.

## Approved runtime image compression (2026-11-10)

- The user accepted the complete landmark atlas comparison with approximately 90% fewer bytes and requested the same standard for all runtime image assets. This supersedes the older lossless-only requirement for those shipped images; high-quality resampling and lossy WebP are allowed.
- Preserve authored logical dimensions, crop rectangles, foot/seat/grip anchors, every animation frame, identities and saves. Keep native small character/cargo art readable; use the overall byte target without damaging tiny silhouettes to satisfy a per-file ratio.
- Keep necessary build sources and test inputs as sources. Use an explicit image manifest to separate encoded resolution from authored coordinates, update encoded hashes honestly, and keep originals/review comparisons outside Git. The selected landmark result has user visual acceptance; other assets still require actual scene checks.

## Independent original 3D page (2026-11-10)

- The town page and current material-density preview use Pixel only; remove their Pixel/Original 3D switch and ignore saved renderer preferences. Retain the complete original 3D renderer and content as a separately addressable page at `/original-3d.html`, included in local/plugin builds. Preserve explicit old 3D bookmarks by routing them to that independent entry.
- Preserve all worlds, tasks, residents, fixed scenery and construction progress. Keep the existing 200-material scene available in an independent 3D preview without regenerating or rearranging it. Save its address outside the main page; no 3D promotion or switch is needed on the Pixel page.

## Autumn visuals in winter and button-only zoom (2026-11-10)

- Remove falling snow, accumulation, winter whitening and winter-only scene assets. Winter keeps its season name and clock but uses autumn terrain, foliage, crop and structure visuals. Snow is no longer a weather choice or automatic weather; migrate legacy snow overrides to cloudy without resetting world progress, time, speeds or pause.
- Manual map zoom uses only the plus/minus buttons, with bounded reusable steps. Wheel, trackpad pinch/gesture and keyboard plus/minus must not zoom the map; retain panning, exact scene locating, both renderers and shared camera state.
- Ground/water surface patterns must join without horizontal or vertical repeat seams. Preserve authored source pixels and stable world anchoring while fixing their cached repetition.


## Current era material target: 200 (2026-11-10)

- Use at most 200 constructed non-resident elements as the current era's capacity/density target, superseding the tentative 150-element proposal. Residents and fixed natural scenery remain separate from this count.
- Continue density previews from the existing world rather than regenerating terrain or rearranging established elements. The former 150-material preview now continues to exactly 200; retain the surrounding fixed forest and both banks' settlements.

## No permanent map captions (2026-11-10)

- Remove the always-visible settlement, camp and market caption cards from the map in both renderers. Do not show category copy such as 中心聚落、小聚落、往来与交换 or 交换集市 over the landscape. Preserve object selection, exact locating markers and the requested compact HUD and inspectors.

## Fixed forest and two-bank settlement planning (2026-11-10)

- The surrounding seeded forest is permanent natural scenery, including during the one-resident/one-dog opening. Do not clear it with constructed elements or count it toward an era's material total. Repair previously erased backdrops from the saved seed, construction plan and exact exits without resetting progress or granting rewards.
- New watershed plans must reserve a reachable settlement across the river and keep each settlement's homes and land facilities on its own bank. Preserve existing saved layouts; a disposable preview may be re-planned on the same terrain to review the correction.
- A fraction of planned parcel count does not establish visual land occupancy. Judge the proposed 150-material era threshold with the fixed forest, both banks and the unchanged farthest overview before choosing the final threshold.

## Only ongoing and completed tasks (2026-11-10)

- The task list contains only 进行中 and 已完成. Remove waiting, unknown, interrupted/paused and failed task records instead of retaining extra states. Release their unbuilt reward reservations; the next task chooses a suitable reward again.
- Preserve earned credits, completed-task provenance, built elements and village progress. Prune old discarded states on upgrade; internal verification may continue without showing extra task states or awarding unconfirmed work.

## Scene animation follows life speed (2026-11-10)

- Fire, smoke, water flow, wind motion and other visible scene animation follow the same persistent speed as residents and animals, defaulting to 2×. Daylight, season and weather progression retain their independent 5× default. Both renderers share the same animation phase and life pause; daylight previews must not freeze scene motion.

## Complete occluder fading and companion opening (2026-11-10)

- When a tree obscures a resident, fade the complete authored sprite and its root details uniformly. Never redraw a lower slice or trunk at full opacity. Apply this consistently to woodland trees, flowering trees, orchards and willows; preserve their source pixels and selection bounds.
- New main villages and deliberate restarts begin with exactly one resident and one dog near the camera center, with no prebuilt structures, crops, paths or reward decorations. Retain fixed natural woodland, terrain and the surveyed future construction plan. This supersedes the older five-founder starting layout; existing saved villages retain their progress.
- The original resident may camp outdoors until the first real home is built, then acquire that home without teleporting. Additional residents still require actual housing and food. Initial inhabitants have no fabricated task provenance or rewards.

## Approved reed-and-hide UI and immersion (2026-11-10)

- Use the selected second design, 草编与兽皮, throughout the town page: pale hide surfaces, slender tied reed frames, dark brown copy, moss green primary actions and clay red destructive actions. Apply it to dialogs, inspectors, both HUDs, settings, notices, labels and all related controls; keep windows compact at desktop size.
- Place an icon-only immersion button immediately left of zoom. While active, hide all information overlays, labels, selection markers and controls, leaving the living scene visible. Keep simulation, task collection and construction running; preserve camera and progress. Escape restores the UI; offer an unobtrusive lower-right exit that appears on hover or keyboard focus.
- Preserve actual task provenance, usage and exact element location. Initial/imported elements must remain honestly unassociated with real requests. Keep both renderers, the independent 2×/5× defaults and the single ongoing/completed task list.
- Keep review captures and generated design boards outside Git. Engineering and design QA do not establish the user's aesthetic acceptance.

## Independent pace and unified tasks (2026-11-10)

- Default residents, animals, work and transport to 2×; default daylight, seasons, weather and environmental animation to 5×. Expose independent persistent speed controls. Old shared-speed saves adopt these defaults without resetting their moment, world or pause state. Preserve shared runtime ownership, background pause, manual previews and both renderers.
- The top-right panel is one task list split into 进行中 and 已完成. Remove the separate 历史 tab and 其他会话 fold. Show each root request individually, including multiple tasks from the same conversation; search all saved tasks and allow incremental access to older completions.
- Running requests show a spinner. A newly completed request stays in its current list position while green fills its whole row from left to right, then a check appears; afterward it moves to 已完成. Initial load, usage backfills and reload must not replay completion feedback or rewards. Respect reduced motion.
- Retain task details, actual root-request token usage and every associated generated element, including all contributors to multi-credit construction and grouped rewards. Clicking a task's generated element retains the existing exact scene locator and inspector.

## Compact town information (2026-11-10)

- Remove the 小镇 / 人物 switch from the town page. Keep the character demo independently accessible; later character work belongs on its own page.
- The top-left HUD shows a compact era tag, settlement name, season, weather and live time. Show prosperity as a progress bar without visible numbers. Keep 我的星球 and the old large information card removed. This follows the user's latest 2026-11-10 correction.
- Keep top-right construction information compact and consistent with the pixel scene: muted earth/reed colors, crisp stepped frames, small authored reward previews and concise progress. Show at most two sessions by default and fold additional sessions away. Avoid large rounded white panels, decorative headings and repeated explanatory copy.
- The top-right panel must also expose the complete generated-element history and its corresponding tasks, including every element from grouped growth and all credits spent on buildings. Keep initial/imported elements and debug growth visibly distinct when no real task association exists. Search and incremental display must never discard older records.
- Apply the same scene-matched pixel styling to the entire town page, including element/resident/goal inspectors, task history, connection and restart dialogs, construction notices, debug and weather controls, buttons and zoom. Updating only the two top panels is insufficient.
- Clicking a history element must locate that exact element in the scene with the same ground marker and label styling as newly generated elements. Follow live resident/animal/boat positions, reveal offscreen targets, and keep the marker until the detail is closed or another target is selected. Do not replay construction, alter progress or consume the pending reward queue to implement locating.
- Direct scene selection also shows a persistent ground marker, including natural scenery, without moving the camera. Clickable objects use a selection pointer on hover; empty land retains the drag gesture. Remove the redundant category label above inspector titles and keep the inspector compact.
- Show actual root-request token usage in task details when available, including merged automatic continuations. Persist it with task provenance; missing usage stays unavailable. Backfilling usage must never award credit again or replay construction.
- Preserve town progress, residents, deliveries, both renderers and task collection. UI checks do not establish the user's aesthetic acceptance.

## Approved AI-work companion plugin (2026-11-09)

- Implement the town product as a reusable local core and viewer, initially distributed as a Codex plugin containing bundled runtime, Hooks, and setup/open Skills. Users should not need development dependencies. Future AI-tool adapters share the same user data and construction rules.
- Automatically collect new local Codex requests after enablement. Each conversation accumulates independently; one normally completed top-level request earns one credit. Merge automatic continuations by root request, exclude internal tool/subagent work, and verify terminal status through read-only Codex APIs. Interrupted, failed and unknown states do not earn rewards.
- Automatically choose and reserve specific suitable rewards: small elements cost 1 completion, ordinary buildings 2, landmarks 3. Fulfil the displayed design and location, preserve landmark eligibility/three-total cap, and keep debug growth from consuming reserved goals.
- Preserve the current village, identities, homes, cargo, two renderers and character demo. Persist task records while the page is closed, replay new construction sequentially on return, guide the camera once after a batch, and retain existing background/clock pause rules.
- Use top-left world information, top-right per-conversation construction cards, a collapsed bottom-left debug panel, and only zoom buttons at bottom right. Scene selection shows material name/acquisition time; residents show saved random name/current live activity.
- Store canonical progress outside plugin installation files; preserve it across upgrade/reinstall. Import the existing browser village with validation, retain other worlds, and prevent old browser mirrors from restoring explicitly cleared data. Keep review media temporary and out of Git.

## Golden clear-weather sunrise and sunset (2026-11-09)

- The user finds clear-weather dawn and dusk insufficiently golden. Make the 06:00/18:00 manual previews visibly golden, with warm lit roofs/tree crowns, outward golden rays and water reflections, while retaining cooler shaded areas and smooth transition to later blue hour/night.
- Do not let elevation-only direct light collapse at the horizon while the blue night overlay dominates. Keep the clear-weather effect distinct from cloudy/rainy light; preserve normal noon colors, shared clock/pause, existing saves and both renderers. Technical checks do not establish aesthetic acceptance.

## Outward sunlight and grounded building art (2026-11-09)

- Follow the user's red-line sketch: sunlight fans outward on both sides from a shared source above the page, with increasing width down the scene. Avoid an isolated bright ellipse or milky upper-screen wash; retain soft edges, coherent day/weather and the shared clock.
- The user rejected the repeated dark fan beneath buildings. Do not render collision/reservation parcels or the convex hull of an around-the-side entrance route as generic brown foundations. Preserve cultivated field soil; use only restrained, localized wear at real entrances.
- The old carved ritual landmark looks pasted above the page. Inspect other buildings too: use consistent world pixel density, clean opaque structural cutouts and close contact shadows shaped by the actual pillar/stone/base alpha. Preserve source PNG pixels, architecture choice, footprints, residents, entrances, cargo and saves. Keep real solar shadows distinct from doorstep wear and local contact occlusion.

## Prominent landmarks, natural woodland edges and complete exploration (2026-11-09)

- The user first found landmarks invisible, then rejected the enlarged result as too large and incongruous. Keep landmarks proportionate: new structures about 1.4–1.7 times an ordinary roof's width, with simpler primitive materials and distinct silhouettes; reduce the older tall structures further. Ordinary roofs still need breathing room. Preserve coordinates, residents, homes, deliveries and progress; do not rebuild the current village.
- Add **15 new landmark designs** to the original three, with saved, seed-specific selection from the 18-design pool. A world may grow **at most three landmarks total**, never three of every design. Preserve chosen designs through reload, later growth and renderer switching. Pixel and Original 3D share the choice and corresponding useful gathering/storage activity.
- The entire area visible at the farthest zoom must remain reachable and displayable after zooming. Derive panning bounds from that exact overview rectangle, including natural margins and aspect-ratio space; keep Pixel and Original 3D on the same camera/world.
- Building areas must not reveal a straight rectangular construction cutoff. New placement follows an irregular clearing with larger structural clearances; soften saved outskirts with layered woodland while retaining existing parcels and access.
- The user now explicitly wants the map surrounded by forest. This supersedes the earlier blanket prohibition of perimeter woodland: use irregular depth, clustered species and open river corridors rather than a uniformly spaced tree wall.
- Randomly leave **one or two land exits**, visibly connected to village paths. Survey real dry, unobstructed routes; save the seed-specific exits and forest so reload/zoom cannot reroll them. Keep entrance corridors clear of trees and future construction.
- Enlarge the top-edge sunlight footprint and radiate from a small source into a wider, smoothly fading fan. Keep coherent day/weather behavior, clear contours, shared pause/time and no hard triangles, rectangles or fog. Downpour must be far denser than drizzle, with stronger rain streaks and ground/water impacts.
- Continue local desktop/browser verification, preserve both renderers, keep review media out of Git, and leave aesthetic acceptance to the user.

## Resource cleanup and lossless delivery (2026-11-08)

- The user canceled the large upload and explicitly does not want review screenshots. Keep only current runtime assets and the source/test inputs required to build and validate them; remove review images/videos, rejected concepts and obsolete source archives from the repository and uploads. This supersedes earlier instructions to retain those repository media archives. Preserve actual browser worlds and saved progress.
- Compress retained art without changing visible pixels, alpha, frame size or contact/seat registration. Prefer lossless encoding, verify decoded RGBA equality, and keep source hashes consistent with the encoded files. Keep current Pixel and Original 3D functional.
- Do not publish the abandoned large local commit as an ancestor: replace the unpublished commit after cleanup so its removed media do not remain in uploaded Git history. Remove temporary upload refs created for that attempt.
- Do not accumulate screenshots and recordings in Git during future checks. Keep only small necessary fixtures and textual validation results; generate visual checks locally on demand.

## Visible operation, building variety and edge sunlight (2026-11-08)

- Preserve the current grown village, saved layout, residents, homes and live deliveries. The user reports a resident stuck in a planted herb parcel, missing merchants, boats drawing over bridges, disembarking people drawing under piers and no visible bridge pedestrians. Diagnose actual state and repair movement and occlusion together.
- Every newly grown stall must acquire a real resident merchant with a reachable, visually clear position behind or beside the counter; keep home and identity and provide opening/closing and customer interaction. Never substitute decorative people or allow deliveries to wait forever for an unstaffable stall.
- Architectural variety is a core product requirement. Repeated communal longhouses need genuinely different silhouettes, primitive structures and materials within the saved footprints, rather than color-only variants. Refine other repeated visual patterns and foreground/background hierarchy without moving the saved town.
- Make flowering herbs legible at the actual village zoom, and make river/tributary motion plainly observable at normal speed. Keep water masks, shared clock, pause and same-canoe behavior.
- The user now explicitly requests stronger luminous sunlight entering from the top page edge. This supersedes the blanket avoidance of edge light above: use a brighter, smoothly fading edge source and soft coherent rays tied to sun/day/weather, without hard rectangles, harsh triangles, fog or a sun sticker. Keep existing surface lighting, dawn and sunset.
- Verify actual planted-parcel exit, staffed market opening, pedestrian bridge crossing, complete boat-under-bridge and landing sequences, building variety and fixed-scene light/motion at desktop size. Functional evidence does not constitute the user's aesthetic acceptance.

## Expanded living village and researched pixel lighting (2026-11-08)

- This supersedes the one-screen size, waterwheel retention and prior population defaults below. The user wants the current full world's width and height each multiplied by 1.5: a fixed 45.6 × 28.5 buildable frame, with continuous natural background, bounded panning and free pointer-anchored zoom. Keep Pixel and Original 3D on the same world, view and simulation.
- The user explicitly chose to delete/rebuild only the current living main village without making a new backup. Preserve other worlds and existing historical backups. Write and verify the new main-village save before removing superseded active main-village keys; never revive the discarded village through a fallback or stale HMR state.
- Initial main-village population is exactly **5** (the final correction supersedes the proposed 12). Subsequent population growth is about 1.5 times the previous rate, gated by real homes and food; limits become world 144 / main 72 / hamlet 18. Reserve sufficient housing and related working districts before filling land.
- Remove the waterwheel asset and runtime feature. Redirect dependent water work to primitive manual collection; adapt retained legacy references without invalidating other saves. Add coherent river/tributary flow, rooted tree/soil transitions and clear east-to-west sunlight with nuanced dawn, sunset and twilight, without a sky window, sun sticker, fog or dominant screen-space beams.
- Add 5x, 10x and 20x alongside the existing speeds, including 2x. All life, water, weather, boats and daylight share the clock and pause rules. Add a persistent 1/5/10 growth-event selector: sequential entrances, one camera adjustment after a batch; founding remains a grouped event. Recover pending batches safely after reload and cancel them on restart.
- Grow markets one independent stall at a time, with at least 20 supply-related stall types rather than a fixed four-stall compound. Each stall needs its own saved footprint, access, stock and real resident merchant/customer activity.
- Add 20 genuinely new functional buildings with distinct models and matching whole-person actions, including legible shore/boat fishing. Preserve simplified human identities, real cargo handoffs, home assignments and same-canoe trips. A generic work fallback does not satisfy missing activity art.
- The user explicitly requested research of classic pixel-game assets and lighting, including Stardew Valley and Octopath Traveler, followed by complete implementation of this refinement. Read [the source-grounded study and production checks](docs/PIXEL_ART_LIGHTING_STUDY.md). It also includes Sea of Stars' official same-scene lighting sequence. Research images are design references only, never product assets.
- Ground quality in unified pixel scale, material/contour hierarchy, real root/foot/tool contact, surface-aware world lighting and coherent water flow. Check fixed-scene dawn/noon/sunset/twilight/night and continuous motion at actual desktop sizes before claiming completion. Automated tests remain separate from user visual acceptance.

## Scene coherence and compact viewing (2026-11-08)

- The user rejected the remaining messy road network, rigid river/tributary edges, intermittent drag flashes/spikes, faint cranes, tilted mechanical-looking waterwheel and crude weak top lighting. Repair these together and inspect related rendering defects in actual desktop motion.
- Keep the selected human Pixel direction and Original 3D comparison. Preserve existing layouts, inhabitants, homes, cargo, canoe identity and progress while changing presentation.
- The user explicitly chose to shrink the entire world and authorized rebuilding the current living main village. Use a separate v4 save, preserve the exact v3 (or v2 fallback) source as backup and keep other worlds untouched. The new buildable frame is 30.4 × 19 projected world units, approximately the previous settlement close view; preserve it through reload and terrain restart. Fit the main village and two independently planned hamlets inside it, with a complete default one-screen framing and bounded detail views. Do not implement the request only as a drag limit on the old large map.
- Roads should join at actual crossings, avoid redundant triangular detours and use narrow ground-projected footprints with rounded bends and subdued grass/soil transitions. Retain saved navigation routes; a reachable object does not automatically need a formal road.
- Keep riverbanks on one world-anchored sampling lattice. Never show a coarse temporary shoreline and then swap in a finer shape while dragging. Existing water/terrain geometry remains the shared source for navigation and placement.
- Cranes need solid readable whole-body sprites. Waterwheels need stable upright supports and an independently rotating wheel around a fixed axle. Top lighting should fade continuously, with soft directional shafts and no cropped rectangles or hard triangular edges.
- Functional rendering checks, measured cold/cached/steady costs and the user's visual/experience acceptance remain separate.

## Roads, work and watchable daily life (2026-11-08)

- The user requested a complete reconsideration of roads: distinguish busy shared routes, local approaches and field paths; do not draw a formal dead-end road for every plant or animal. Ground the approach in comparable games and keep it primitive.
- Optimize actual desktop zoom/framing and mature scenes. Preserve shared simulation speed, background pause, identities, homes, deliveries, active canoe trips and saved layouts. Report cold redraw, cached switching and steady animation separately.
- Work must happen at the actual useful location: cultivation inside the currently planted parcel, movement between work points, and collection of existing stock distinct from harvesting. Inspect other work and community details as well.
- The intended outcome is an increasingly lively, prosperous settlement that remains enjoyable to watch without interaction. Add useful detail and connected activities where appropriate; type counts and moving crowds alone do not prove that outcome. Visual and experience acceptance remain with the user.

## Approved compact districts and clear lighting (2026-11-08)

- Execute the selected refinement plan while retaining the current Pixel art direction and Original 3D comparison. Back up and rebuild only the current living main village with a separate v3 save; retain v2 and other v5 worlds.
- Capture the current main village's overview at migration and fix the new buildable width and height at 80% of that reference. Preserve those dimensions through restart/theme changes. Keep a full-screen canvas, continuous natural background, bounded panning and fixed overview framing; no island edge, ring fence or fog wall.
- Plan complete settlement/district outlines, adjacent cultivated parcels, orchard tree slots, housing, civic space, supporting facilities and access before growth. Later growth fills or expands inside those planned regions. Grain processing, storage, fruit gathering, textiles, husbandry and waterfront work must form legible related clusters.
- Maintain one main village and 2–4 hamlets, population limits96/48/12 and at least100 real semantic types. Once land fills, continue internal planting, facility improvements and lived community events rather than extending the map.
- Fix the rabbit's false transparent background and foot anchors; inspect all other sprite edges. Animate a separate waterwheel around a fixed axle while its support and flume remain still. Keep bridge routes in navigation but remove their ground-road drawing and align visible deck/rail/person layers.
- Remove all fog/haze, including 3D distance fog and the mist weather choice. Migrate legacy mist to cloudy. Keep outlines clear during rain and night.
- Provide visible grounded warm night light, independent glow/flame anchors, world-anchored cloud shadows on roofs and ground, and restrained sunlight from the top of the canvas including dawn/sunset. Rain has depth, varied drops, coherent wind and ground/water impacts.
- Keep live deliveries, resident identities, home assignments, same-canoe trips, shared clock, background pause, reduced motion and speeds. New internal growth queues activity without interrupting existing cargo. Save explicit plans, cultivated parcels and improvements.
- Check actual desktop scenes and motion at1440×900 and1280×800, three landforms, all day/weather states and bounded late growth; technical tests remain distinct from user visual acceptance.

## Approved 100-element living-world rebuild (2026-11-07)

- Rebuild the current main-village world with a new, separately versioned save; retain the old sample as backup and preserve the other v5 worlds. The user explicitly authorized rebuilding the current main village.
- Complete the ancient-era development line, not a cross-era transition. Establish one main settlement and 2–4 independently laid-out hamlets, with purposeful inhabitants and transport.
- Increase population limits by 50%: world 96, main settlement 48, each hamlet 12. More inhabitants are not a substitute for visual richness.
- Provide at least 100 genuinely distinct, individually designed element types. Residents, flowers, animals, shelters, bridges, landings and transport are eligible growth objects. Appearance variants do not inflate the type count.
- Consecutive growth clicks must produce different primary types; prioritize unseen suitable types and broad category rotation. Geography, capacity, supporting facilities, real access and actual usefulness remain mandatory. Bridges must connect real dry approaches and preserve navigation.
- Substantially vary materials, silhouettes, crops, terrain, village shapes and visible activities. Yellow straw roofs must remain a minority (at most one third of covered buildings). Compare equal-population scenes to assess richness rather than filling the screen with more people.
- Every type needs explicit art direction, full footprint, habitat/placement conditions and meaningful dynamic or resident interaction. Keep simplified whole-image human sprites and authored animal motions; no procedural segmented inhabitants or placeholders.
- Preserve the selected pixel direction and Original 3D comparison, fixed isometric camera, continuous map, compact controls, local persistence, unified speed/background pause and transient deliveries. Acceptance remains with the user, separately from functional verification.


## Product decisions

- Build a local visual POC of a task-powered ancient village, using the first selected low-poly concept as the art-direction reference.
- Keep the isometric camera fixed. Prioritize visual quality and clear construction feedback over rotation controls.
- Use one button to randomly generate a new living element; founding a satellite settlement is an occasional grouped event with shelter, fire, local food and two pioneers. Do not map work categories to fixed scene elements, and do not implement Hooks, real task collection, accounts, or cloud services in this POC.
- Preserve distinct seeded worlds and their progress locally in the browser. The first era contains camp, village, settlement, and thriving-home milestones.
- Fill the entire browser viewport with the village canvas. Keep controls compact and floating above the scene; do not reserve separate header or task-panel space in the canvas layout.
- Do not include postcard saving or image export.
- Make the ancient era feel primitive: varied branch lean-tos, hide tents, reed shelters, earth shelters and communal huts, rough logs, stone tools, gathering and small cultivation plots. Avoid finished timber-frame houses, tiled-looking roofs, glass windows and elaborate porches.
- Let the larger landscape keep growing, with flowing water and animated residents walking, carrying, fishing and working. Preserve the fixed isometric camera and distinct locally saved worlds.
- Keep the camera angle fixed; close/overview framing is switched with floating controls so daily life stays readable and the full settlement network remains accessible. Acceptance is desktop-only.
- The landscape must extend continuously past every screen edge. Do not use a circular island, a raised disc, an exposed soil rim, or perimeter trees/fences arranged in a ring. The camera can pan over the land while retaining its fixed isometric angle.
- Residents must read as organic human characters rather than robots: shaped bodies, articulated knees/elbows, natural weight shifts, varied pacing and deliberate work/rest cycles. Avoid rigid cuboid limbs and synchronized swinging motions.
- The segmented procedural human designs were rejected repeatedly. Replace that approach with complete artist-made, skinned characters and cohesive authored animations; use solid clothed silhouettes, clear skin/hair/clothing color blocks and readable individual activities. Extra anatomical detail does not count as visual acceptance.
- Generate a broad, balanced mix of elements: residents, sparse varied shelters, vegetable patches, rice paddies, flowers, herbs, fruit trees, berries, mushrooms, reeds and primitive daily-life facilities. Houses must remain a small minority and keep breathing room.
- Repeated rigid quadrilateral farm plots and similarly isolated geometric patches are a visual refinement concern. Research natural field boundaries and transitions into the surrounding terrain before choosing an implementation.
- Residents are generated elements, not a fixed crowd that only grows with a task count. Seed and persist distinct appearances: skin tone, age, hair color and silhouette, build and rough hide/woven clothing. Avoid medieval buckles, armor, tailored fantasy outfits and identical haircuts.
- Distribute activities across planting, harvesting, watering, fishing, crafting pottery, weaving, cooking, resting, chatting, sowing, stone work, carrying, walking and celebration. Most residents should not be walking or carrying wood.
- Every newly generated element needs a visible entrance, a localized highlight and a name tag. Bring an offscreen new element into view; preserve reduced-motion support.
- Give each world a seeded landform identity: river plain, mountain valley or lake wetland. Share the same height, slope and water sampling between rendering, placement and movement; reset reseeds only the current world, while reload preserves progress.
- Build one central settlement and 2–4 gradually established hamlets on one continuous map. Seed village sites, orientation, family groups, small field patches and the road/water network independently. Keep natural land or water between settlements; do not reuse a universal bank grid or spread a single monoculture across the world. Reserve homes and civic space before filling gardens.
- Gate population growth by actual home capacity, food support and available access. Shelter variants hold 2, 3, 4, 4, 6 and 2 residents; every resident has a specific home. Favor missing supporting facilities, prevent streaks and cap the world at 96 residents, the main settlement at 48 and each hamlet at 12 (the approved 50% increase supersedes the former 64/32/8 limits). Compute housing, food and activity needs per settlement.
- Provide at least ten distinguishable character archetypes with different hair silhouettes, faces, builds, ages and primitive clothing. The first ten residents use different archetypes; these are appearance variants rather than fixed job classes.
- Keep authored work/walk animation near original speed (individual 0.95–1.15), with short work pauses. Residents travel to real facilities, work, rest and occasionally face a partner, greet and chat with wordless dot bubbles; apply a 30-second minimum social cooldown.
- Connect settlements with terrain-aware footpaths, primitive creek bridges and dugout canoes. Visitors depart, board, paddle, land, greet locals and return; most people stay in their home settlement. Pioneers travel one way and then live in their new hamlet. Keep the same canoe through each round trip.
- Keep the close view for daily life and add a whole-world overview, clickable village labels and a compact settlement menu. Only growth and deliberate village selection guide the camera.
- Visual and interaction acceptance is desktop-only; do not spend time validating phone sizes.
- For this multi-settlement redesign, discard old layouts rather than migrating their progress. Start the v4 save separately; thereafter preserve world seeds, explicit elements, districts, access paths, appearances and home assignments locally. Runtime movement and social state are transient.


## Approved v5 redesign (2026-11-07)

- The user explicitly approved rebuilding all existing worlds for this redesign. Use a separate v5 save and remove the old v4 save only after v5 saves successfully. Preserve v5 seeds, layouts, appearances, assignments and progress thereafter.
- Treat this as a substantial visual redesign. Reference Dawn of Man for primitive life, Foundation for organic layouts and field transitions, Against the Storm for functional silhouettes, ISLANDERS for low-poly composition, and Roots of Pacha for daily village life. Adapt all architecture to primitive materials.
- Remove the repeated 2×3 farm-placement grid and the identical rectangular field meshes. Use six field organizations with explicit saved outlines, terrain-aware orientation, planted areas and soft transitions. Replacing every rectangle with the same oval also fails the goal.
- Provide ten distinguishable tree silhouettes with three structural variants each and eighteen domestic shelter models across the six existing capacity classes. Functional buildings need visibly different structures and working spaces, not only new names or colors. Do not use tiled-looking straw roofs.
- Add sixty genuinely new element types beyond the original fifteen, including waterwheel and laundry facilities, functional huts, animals, fences, crops and woodland details. Full footprints, access, relations to water and facilities, housing reservations and navigable channels govern placement.
- Use complete artist-made animal models with authored locomotion and idle/work clips. Keep animals within their actual enclosure when assigned one, and keep wild species mostly in natural land.
- Default to a twenty-minute day and seven-day seasons. Weather is simulated locally and season-aware; snow belongs to winter. Day/night/weather affect daily activities without resource loss, building damage or population death.
- A compact floating environment control supports automatic flow, pause and manual previews. Only the visible, active world's clock advances. Background tabs, closed pages and inactive worlds do not catch up offline.
- Save field boundaries, model variations and explicit scenery. Growth may clear the occupied parcel but must not reshuffle the rest of a forest. Runtime movement and social state remain transient.

## Pending visual feedback (2026-11-07)

- The user reported repeated animal side-falling and an uncomfortable overall v5 style. The current breadth of assets and passing checks do not constitute visual acceptance.
- The user asked to discuss the style approach before further visual implementation. Keep proposed art-direction changes pending until selected; preserve current v5 worlds and progress.
- The user clarified the primary experiential reference as Cities: Skylines translated into a primitive settlement: a place worth watching while people travel, transport runs, buildings function and construction changes the settlement. Prioritize coherent settlement simulation, readable built fabric, purposeful traffic and visible cause and effect.
- Keep the era primitive. Express transport through residents, carried goods and dugout canoes, with homes, fields, workshops, stores and landings connected by legible terrain-aware routes. Modern architecture and vehicles are not implied by this reference.
- Evaluate the next proposal through a continuously watchable main-village slice: residents emerge from homes, undertake connected work and delivery activities, and return; adding a facility visibly changes those flows. Detailed production, logistics and construction mechanics remain proposals to discuss before implementation.

## Approved main-village sample (2026-11-07)

- The user approved implementing a continuously operating main-village slice connecting housing, roads, pedestrian flows and transport, together with fixing the animal side-fall bug.
- Keep the sample separate from existing v5 worlds and their progress. The current sample has its own entrance and local layout save; production, cargo and movement run as a transient demonstration.
- Connect real residents and facilities through collection, carrying, delivery, processing and home/rest stages. Visible goods must correspond to the simulated handoff. Keep the same fishing canoe across repeated trips.
- The user explicitly took over visual and experience acceptance. At handoff, freeze the visual presentation and report functional evidence separately; do not label the sample visually accepted.

## Alternate visual style exploration (2026-11-07)

- The user explicitly asked to retain the current main-village design and try a completely different visual style. Keep the existing preview, assets and v5/sample progress intact; preserve a source-and-assets baseline before exploring.
- New style candidates must change the visual language of buildings, people, vegetation, materials and UI together. A palette, lighting or postprocessing change alone does not satisfy this request.
- Keep the confirmed experience of a continuously watchable primitive settlement: readable housing, roads, human activity and transport. Explore visual concepts before selecting a new implementation; candidate styles are not yet approved.
- Implement any selected alternate style independently so it can be compared with the retained design. Do not replace the current baseline or treat the request as rejection of it.

## Alternate style feedback, second round (2026-11-07)

- The user rejected the first hand-painted 2.5D and clay concepts. The pixel concept was closest, but still felt strongly AI-generated; none of that first set is selected for implementation.
- The user asked to investigate actual 2D simulation/farming games, Cities: Skylines, Stardew Valley and The Legend of Zelda: Breath of the Wild for new directions. Use actual game screenshots as visual grounding and translate their visual language into a primitive settlement; do not merely mention game names in a prompt.
- Keep the retained running design and its saves unchanged. The next round remains visual exploration; final visual acceptance belongs to the user.

## Selected switchable pixel style (2026-11-07)

- The user explicitly selected the attached rich isometric pixel image, preserved at `designs/pixel-style-selected.png`. This attachment is the source of truth even though it comes from an earlier exploration set.
- Implement the pixel treatment as an alternate renderer and UI skin, with a visible Original / Pixel switch. Retain the original 3D renderer, art assets and access to the retained design.
- Style changes must share the same world, element positions, saves and running resident/transport simulation. Switching must not reset progress, reroll the world, duplicate the simulation clock or interrupt deliveries.
- Pixel rendering uses complete authored sprite images and animation frames; do not rebuild figures from segmented procedural body parts. Original skinned characters remain available in the 3D style.
- Preserve the gameplay, environment controls, growth, panning, overview and settlement selection. A static background picture with animated dots does not satisfy this request.

## Historical wilderness style (removed by later decision)

- The user requested a third design from the supplied Breath of the Wild inspired image, preserved at `designs/wild-style-selected.png`, with product logic unchanged.
- This historical choice is superseded by the era-evolution decision below. Remove the running Wilderness renderer, skin and runtime assets; retain Original 3D and Pixel.
- Match the reference's luminous meadow, layered yellow-green foliage, loose golden thatch, primitive hide/branch structures, turquoise water and quiet rounded teal controls. Keep authored whole-character animation frames, including work/rest and paddling.
- Preserve existing v5 and main-village saves and the retained visual baselines. Functional verification and user visual acceptance remain separate.

## Five-reference visual exploration (2026-11-07)

- The user requested one concept image each grounded in actual screenshots of SimCity BuildIt, 搬砖之王—猫咪打工经营模拟器, 桃源深处有人家, 这城有良田, and the attached detailed isometric pixel-town image. Research actual visual sources before generating; do not substitute game names in prompts for screenshots.
- This round is visual exploration only. Retain the three running designs, assets, worlds and progress; none of these new candidates is selected for implementation yet. Translate art direction into the primitive village and preserve its existing product logic.

## Approved era evolution and pixel overhaul (2026-11-07)

- The user decided that visual fidelity should evolve with eras, inspired by Evoland. The ancient era uses the current selected pixel direction as its foundation. Future eras' exact art treatments remain undecided.
- Remove the Wilderness style from the running product and migrate its old style preference/URLs to Pixel. Retain the original 3D renderer and assets as a selectable comparison, sharing the same live world and simulation.
- Substantially improve the existing Pixel view after inspecting actual running states: complete contours, coherent multi-direction walking/work/carrying, goods held at real hand anchors, varied primitive architecture and market facilities, joined roads with earth/pebble/stone/wood surfaces, animated furnace smoke/fire/water, sunlight/shadows/clouds and visible sky conditions, and correct dry-land trees.
- The listed defects are examples, not the whole scope. Inspect the complete desktop scene and interactions, preserve seeds/assignments/progress, and repair invalid legacy tree positions without rerolling the remaining forest. Keep technical checks and the user's visual acceptance separate.

## Regression knowledge

- Read the relevant entries in [docs/REGRESSIONS.md](docs/REGRESSIONS.md) when changing generation, terrain, population, character art, transport or persistence. Record confirmed new issues with root cause, status and a reproducible check.
- Suitable placement must not become a fixed village template. Compare several seeds at the same growth stage for different village sites, orientation, small field patches and connection shapes.
- Reserve future housing parcels and civic space before planting or routing; check that growth can progress past capacity thresholds without deadlocking.
- Keep movement outside entrance-scale transforms; preserve seated states through sailing segment boundaries; compute departures against all home residents.
- Treat automated correctness, desktop visual review and user acceptance as separate evidence. Do not claim visual acceptance from passing tests.
- The current permission to rebuild old worlds applies to this multi-settlement redesign only; preserve future saved progress unless a new compatibility decision is made.

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.

## Character simplification feedback (2026-11-07)

- The user rejected the current Pixel people: many feet appear detached from the ground, some appearances are much larger than others, and facial/anatomical detail is unnecessary at village scale. Redesign all Pixel people as smaller, simpler coherent whole sprites with a narrow shared adult height/build range. Distinguish individuals through hair silhouettes, skin and cloth color blocks instead of giant heads or bodies.
- Use a consistent weight-bearing foot contact and matching ground shadow through standing, walking, carrying and working; boats keep a separate seated anchor. Preserve all resident identities, assignments, movement, deliveries and saved progress, and keep Original 3D available.
- The implemented Pixel replacement uses ten simplified whole-image appearances with a shared small standing scale; ground and seat anchors are separate. Eight directions use five authored views and whole-image mirrors. Work/posture groups may share a few simple motions; visual acceptance remains with the user.
- The user also reported overly thick animal outlines. Preserve the authored animal art and motion, remove unnecessary extra contour expansion, and check thin legs at actual game size. Technical checks do not constitute visual acceptance.

## Sustainable character-production exploration (2026-11-07)

- The user said the simplified people look substantially better, but individual detail polishing remains too costly. They asked to consider product/design changes, robots or slimes that balance visual appeal and sustainable production effort.
- This is a strategy discussion, not approval to replace the current inhabitants, setting, renderer or saves. Keep the running Pixel and Original 3D versions intact until a direction is selected.
- Compare complete experience and ongoing production cost, including movement directions, cargo contact, facilities, boats and work states; a new character skin alone is insufficient. Preserve the value of an observable growing settlement with purposeful traffic and visible cause and effect when proposing alternatives.

## Factory-direction individuality requirement (2026-11-07)

- The user is considering a Factorio / Dyson Sphere Program inspired production-line direction and raised the loss of each person's distinct city as a core concern. Preserve recognizable world individuality at comparable progress, including settlement/factory shape, routes and visible operation, when evaluating this candidate.
- This remains product exploration, not approval to replace the village or its saves. Shared machine assets and automatic growth proposals must account for distinct seeded worlds; task categories must not become fixed industry assignments.
- The user said a world without people feels like a dead city and is undesirable. Keep visible inhabitants and a sense of lived community central when evaluating factory ideas; machine and cargo motion alone does not satisfy the desired vitality. This feedback does not select a new character style or authorize implementation.

## Mechanical-transport decision and slime exploration (2026-11-07)

- The user explicitly decided not to pursue mechanical transport / conveyor belts. The factory-conveyor proposal above is an abandoned candidate, not an implementation direction.
- The user next asked to evaluate slime inhabitants. Explore whether slimes can sustain the sense of a lived community and each world's individuality while reducing character-production effort; the concern about an empty, lifeless world remains relevant.
- This request is a discussion of the slime candidate, not approval to replace people, assets, runtime styles or saved progress. Keep the running versions intact while evaluating the concept.

## Approved independent slime save (2026-11-07)

- The user subsequently explicitly approved implementation: preserve the existing design, open a new independent slime save, and switch with tabs. Keep Original 3D and the current Pixel design accessible with their existing saves; slime is its own save realm, not a migration or a reskin of the user's old progress.
- Keep the slime world pixel styled for now. Redesign housing, lamps, workspaces, goods and transport to suit soft-bodied inhabitants, including low broad entrances and work surfaces. Do not leave human hand tools, hand-held cargo or human paddling poses attached to slime bodies.
- Slimes remain residents with names, homes, purposeful journeys, exchanges, work/rest and social behavior. The abandoned mechanical conveyor direction remains out of scope.
- The pre-slime source/assets baseline and browser-save snapshot are preserved at `designs/baselines/pre-slime-2026-11-07/`; do not overwrite that baseline. New world layouts, identities and growth persist independently. Only the visible world advances; switching tabs must not destroy the session's ongoing deliveries or advance the inactive world.
- Functional checks and the user's visual acceptance remain separate. The user retains visual and experience acceptance of the new slime world.

## Return to human Pixel residents (2026-11-07)

- The user rejected the slime result and explicitly asked to remove it, return to the existing human Pixel design, and continue refining it. The independent slime approval above is superseded: remove its runtime tab, renderer branches, code and assets rather than keeping it as an option. Retired slime URLs/preferences open Pixel; never reinterpret its save as the retained human village.
- Preserve the retained human v5/main-village layouts, progress, identities, housing assignments and Original 3D comparison. A successful save of the retained world may clean up the corresponding abandoned slime key; a failed save must not delete anything.
- Investigate the reported movement flicker from actual running motion and source frames. Distinguish texture/shape changes, ground/grip registration, fractional pixel sampling, facing changes and animation timing; do not mask the defect merely by slowing people down or freezing their heads.
- Enrich coherent whole-person actions and daily life using actually inspected external motion references. Record source links and the observed poses/timing used; do not invent human work gestures or replace the selected simple character style with a different one.
- The user asked for a sky/sun/cloud design proposal and an honest explanation if it does not fit the current map. Evaluate the existing tiny sky window and cloud/light effects before proposing changes. Keep sky/camera redesign pending; do not change the fixed isometric continuous-map presentation merely to expose a horizon without a selected proposal.

## Main-village interaction refinement (2026-11-07)

- The user said the human Pixel result looks substantially better and requested direct refinement: eliminate the white flash when adding an element, including the highlight's later removal; retain the canvas rather than clearing it for camera updates.
- Remove the main-village sample's six-growth ceiling in both UI and placement. Continue finding actual dry, nonoverlapping, reachable expansion parcels while preserving existing elements and saved progress.
- Remove the top-right sky window and the user-facing delivery counter. Keep the underlying resident/cargo/boat simulation operating; the counter is not a product requirement.
- Add a deliberate restart control that generates a fresh terrain seed and resets only the current main-village sample. Ordinary reload continues the saved sample; other worlds remain intact.
- Markets need actual resident merchants, purposeful paths, tending and customer interaction, and return-home behavior. Retain each merchant's home and identity; a static decorative figure is insufficient.
- Merchant positions must also be readable in the fixed projection. Check actual idle, held-goods and customer-interaction frames against the stall and neighboring roofs; reachable positions alone do not prove visibility. Preserve the counter apron when placing future expansions.
- Add compact persistent 0.5x, 1x, 2x and 4x time controls. Daylight, residents, boats, work and animals advance together, respecting life pause, background-tab pause and existing manual environment previews.

## Independent character-life demo (2026-11-08)

- The user authorized a separate character product inside this project, switched with 小镇 / 人物 tabs. Retain existing town renderers, worlds, camera state and saves; only the visible product advances. Tab switching must not reset or migrate town progress.
- Match the selected original flat 2D adult character: clear contours, cel-like color/shadow blocks, exaggerated cold posture, large character in an empty autumn room. Do not replace it with glossy 3D or pixel art.
- Keep the demo deliberately small: underwear and bare feet, then a ragged short-sleeve shirt, ragged trousers, worn shoes, an old bed, and a closed window. Each step retains prior items. Provide Next, Back and Reset; no real-task API or rewards integration.
- Use only a subtle whole-character shiver, reduced as clothes accumulate and eased to a stop after the window is installed. No walking, cheering or extra character actions. Support reduced motion, a readable mobile layout and local-only progress for this demo.

## Garden village and animal continuity (2026-11-09)

- Implement the approved 57 × 35.625 main-village frame (25% larger on both axes). Rebuild only the current living main village into v6, initially five residents and unchanged population caps. Verify the new save before removing superseded active main-village keys; no new backup, no effect on other worlds or historical backups, no stale HMR resurrection.
- The farthest free zoom equals the fixed whole-world overview and buildable extent. Keep continuous natural background and pointer-anchored zoom in both renderers.
- Audit all fourteen animals in five authored views across walking, quiet and feeding actions. Preserve whole-body identity, consistent torso scale, real support-foot contact, shadows and continuous lowering/raising; horse and donkey need eight grounded walk phases with distance-synchronized gait. No segmented-body animation or freezing to hide defects.
- Night animals follow species-specific rest/activity cycles, never a global motion ban. Preserve enclosures, useful-work locks, one clock, pause and reduced motion.
- Build a garden village with four new flowering trees and eight new flower families, saved explicit plant positions, connected supply clusters, small housing groups and meaningful unbuilt spaces. Add prominent primitive council, ritual and grain-storage landmarks through 12/48/96 growth milestones, with full footprints, working entrances and real activity. No church or medieval architecture.
- Cache terrain in fixed world chunks with a few LOD levels, sample in workers, coalesce camera inputs and avoid synchronous whole-ground rebuilds. Reuse stable shoreline geometry and keep only latest requested views.
- Strengthen soft top-edge sunlight, coherent surface lighting and visible water glints including noon. Land has soft changing light patches; UI stays stable. All effects share the simulation clock and pause rules.
- Check both desktop sizes, three landforms/two seeds, initial/12/48/96/300/600 growth, cold/cached/steady/interactive timing, all animals and daylight/weather. Keep review media temporary, runtime art lossless and visual acceptance with the user.

- Additional approved color feedback (2026-11-09): architecture remains too monochrome. Use coherent but richer materials across the whole product: ivory hide, red bark, blue-gray stone/clay, moss/reed green, ochre walls and restrained dyed textiles. Give landmarks and supply districts recognizable palette accents rather than recoloring every roof brown/yellow.
