# 中世纪时代：沿河集市城镇

状态：2026-11-12 用户已批准独立时代地图并授权实施。视觉目标不是用户已验收的截图；实现、自动化检查与审美验收分别记录。

## 1. 产品与存档

远古达到200个非居民元素后，玩家主动选择进入中世纪。按钮不伪造任务或建设credit。迁移先构造并验证完整新世界，再在一次事务中保存：旧时代完整快照、建设来源、任务、余额和新的活动时代。失败不得写入半个世界。重复请求不再迁移或奖励。

旧城保留原样，通过时代切换查看，不继续建设或消耗credit。只有当前时代运行动画/建设队列；查看旧城时不得把旧城环境时间覆盖到新城。已完成任务不可在新纪元再次奖励；跨纪元正在进行的任务正常完成后只奖励一次。剩余已赚credit保留并说明来源，不静默清零。

每个时代独立200非居民元素，居民、固定自然景观继续按原语义处理。暂不实现第三时代。新城先有小型定居点，标为时代初始配套，不伪称由新任务建造。历史快照与活跃世界使用独立持久化记录；不把中世纪写回旧远古浏览器镜像。

## 2. 城市构图

保留固定等角像素视角和57×35.625的地图预算，新地图使用独立确定性seed。复用已经验证的土地、通路和两岸规划算法，不在旧城上重新规划。

两岸各自有可达住宅与作业区。中心为集市广场，主街连接桥头、工坊与住宅；支路接最近的公共道路而非所有房屋放射连接中心。街道随实际建筑激活，不提前显示全部未来路网。石板用于城市主街，卵石用于支路，土路用于农田。实际水岸和桥梁通行条件优先于美术位置。

街区性格：中心集市（招牌、彩色棚、井与开放广场）、木梁住宅街（高低错落的双坡/交叉屋顶）、产业街（炉口、货栈与院落）、河岸（卸货和船运）、外缘（农田、果园、局部城墙）。不强制城墙围成闭环，以免阻断既有路径。

保留不少于约25%的可见开放空间作为道路、庭院与绿色间隔。地标沿用比例预算，不以巨大城堡遮住居民。每座地标交付必须包含占地、图像遮挡范围和门前站位；地面不重叠并不代表屋顶不会挡人。

## 3. 素材与多元化

每个建筑有稳定的saved style ID、明确功能、独立轮廓、门槛锚点与可读的材料组合。换色、镜像、改名称不计为新造型。房屋、工坊、公共建筑和防御结构必须有真正不同的体量。

完整设计目标约50种建筑轮廓：住宅18、生产仓储12、商业8、公共8、防御6，实际可按共享功能调整。首个可运行版本要交付至少24种独立结构并列出确切素材清单，不把待制作项说成完成。相邻3栋住宅强烈避免重复，同类轮廓从未使用项优先；稳定选择存档，重载不变。

主材：暖白灰泥、深色木梁、冷灰石基；屋顶有暗红瓦、灰蓝板岩、少量褐瓦，亮色只给旗帜/商铺棚布。不同街区有主色比例，而非逐屋随机彩虹。所有图像保持同一像素密度、光照方向、透明裁边和地面接触。原型图、审阅板不入发行包。

小物件服务于功能：面包篮只在烤坊，柴堆在工坊，桶箱在货栈，井附近留取水站位，晾衣在居住院落。固定树林保留，不能为城市感清空背景森林。无独立行为的附件烘焙在完整建筑图中，避免无意义实体与定时器。

## 4. 马车与城市生活

交通不是自由漂浮的装饰。已建仓库/工坊/市场形成服务端点，马车沿真实、连通且可通行的道路往返，停车装卸后返回。道路未连通时不生成路线，不使用穿过房屋或河面的直线补偿。最多3辆可见马车；路网/建筑变化才重建路线，逐帧只取样位置。

首版货运马车与居民步行、已有船运并存。马车是环境交通表现，不伪造真实任务、生产收入或资源结算。后续客运、驿站等功能必须有对应需求才扩展，不能用无意义车辆充数。暂停、生活速度、后台冻结和减少动态效果使用共享时钟。车头方向、车身/马匹连接、车轮落地、停车点和转弯必须在实际视角检查。

## 5. 时代成长节奏

初始定居点使新材质、新屋顶和铺装立刻可见，但绝大部分地块空置。真实任务继续建设，按现有1/2/3 credit成本选择具体可用地块。早期先生活与市场基础，中期工坊和街区，后期比例受控的地标与城镇边界。继承身份在新城使用独立实体ID和来源引用，不复制旧任务奖励。未迁入居民留在远古档案，不宣称全体迁入。

进度条展示当前时代成长，历史入口展示两个时代各自成果。达到中世纪上限不假装已经有第三时代，生活与任务记录继续。

## 6. 性能预算及历史回归

已有回归：重复长棚即便改色仍被认为雷同；地标8.4–8.8放大违和；Canvas静态合成曾183.7ms；旧拖缩绘制P95 42.6ms；素材板超32MiB缓存上限曾造成每帧淘汰重建。

必须保留Worker底图、视图请求合并、有界LRU、显示分辨率缓存、七档缩放预热及已完成底图过渡。新素材按实际解码工作集测缓存，不只看WebP下载体积。不加载两个活跃时代的完整模拟。马车路网缓存有界，世界切换释放旧引用；不每帧遍历全图寻路。

验收分别测冷启动、预热后静态、七档缩放、往返拖动、满200元素+居民+固定森林、雨夜和运输。报告绘制P95、整帧间隔、长帧、缓存内存、持续运行增长与切换等待。现有M4Pro记录1440×900绘制P95 14.3ms只是基线，不等于整帧60fps。未实测的设备不宣称通过。

## 7. 验证与交付

- 保存迁移、重复点击、失败回滚、重载、跨时代任务、credit来源、历史查看和只读限制。
- 确定性生成、多个seed、道路可达性、桥梁安全、无重叠、入口站位、相邻轮廓差异和200上限。
- 马车路径完全来自合法道路，断路不生成、时间一致、缓存不随帧增长。
- 构建、相关测试、npm发行与安全检查。不能重新加入debug增长API或独立3D/人物依赖。
- 实际截图：新城初始/中期/成熟、总览与近景、至少多seed。静态结构和交通运动都需要实际浏览器验证。
- 明确记录实现项、未完成项、检查通过/失败/未跑项。未经用户要求不提交、不推送、不部署。

## 8. 当前首版实现边界

已落地独立地图、事务迁移与只读远古档案；中世纪额外沿街填充住宅，并在保留生产链、未来通路及碰撞约束下减少重复地块。样本住宅规划从19增至30，另外三种子分别39、37、27；额外规划约234–305ms。没有为了声称达到50栋而绕过验证。完整城市路网仍继承两岸分区拓扑，尚非重新设计的连续高密度城墙城。普通城市主支街统一铺石，花园/田间保留土路，桥岸结构保留木栈道，取代上文早期石板主街加卵石支路设想。

素材为36种完整建筑轮廓（其中18种住宅）、6种工作台、6种条纹棚市场，共48个场景精灵；另有16帧马车（四向、两种步态、空载/载货）。图集运行图片合计约578KB。不同建筑的门槛、裁边与宽度预算单独登记。

马车最多3辆，使用缓存路网，在实际可达端点往返；货物是统一环境表现而非独立物流经济。磨坊叶片/水轮暂为静态。居民继续使用已有完整动作图集，中世纪服装尚未制作，不能把居民美术算成完成。

实际浏览器检查与性能数值见 MEDIEVAL_UI_QA.md；绘制耗时不等于整帧帧率，开发服务器结果也不等于跨设备发行性能。完整设计目标中尚未完成的角色、细化城市拓扑和长期性能测试保留为后续工作，不纳入已完成声明。

### 本轮自动化检查（2026-11-12）

- TypeScript 检查、发行构建通过；构建保留 >500KB 主包体积提示，尚未宣称代码分包优化完成。
- `npm test`：225/225 通过。
- `npm run test:town`：60/60 通过，含迁移事务、任务去重、服务与安装运行时单测。
- `npm run test:sites`：4/4 通过。
- 发行包内容检查通过。安装端到端烟测的 macOS 登录启动阶段曾返回 Bootstrap error 5，按独立环境问题继续诊断，不将其计为通过。
- 实际隔离满城经正常任务流程累计241次到200：30住宅、17种住宅造型、44种已出现样式、32居民、3辆马车。旧城往返查看及所有车路线段碰撞检查通过。用户真实存档未迁移。

安装烟测后续结论：原测试在重复 setup 时漏传 `--no-autostart`，因此临时数据目录下仍误调用了真实用户域 launchctl。现改为默认手动启动隔离检查，真实登录启动仅在显式 `TOWN_TEST_REAL_LOGIN=1` 时运行。本轮 `test:install` 2/2、补充 `desktop-install` 4/4 均通过；真实 macOS 登录启动未验证，没有修改真实启动项或系统设置。

## Latest approved visual reset: spacious illustrated 2.5D

The previous dense pixel-town implementation was rejected. The approved concept is a calm, high-angle flat 2.5D medieval market town: generous civic square, separated readable streets, gardens between small blocks, warm plaster/timber/terracotta/blue-slate architecture, a river crossing and visible carts. Medieval appearance must be smooth illustrated artwork, not resampled pixel assets. Ancient remains pixel styled.

Implementation is not a static image background. Authored buildings, foliage and people remain individually rendered and selectable. Paths drive movement and deliveries. Era transitions and provenance are retained from the safe underlying implementation, while the rejected surface treatment is replaced. Historical unsubmitted experiments were backed up outside the repository before changes.

Visual acceptance requires real screenshots against the approved concept at both neighborhood and whole-map views. Avoid over-densification: new medieval housing surveys favor 24 total planned homes, safe spacing and broad civic clearings; the total 200-element budget is unchanged and never bypassed with disguised objects. Do not automatically rearrange any existing user's saved town.

### 2026-11-12 implementation verification (smooth rebuild)

- Independent generated illustrated atlases replace medieval structures (48), functional workshops (12), vegetation (6), residents (four distinct outfits with ten stable simulation identities), and horse carts (four views, loaded/empty).
- Smooth alpha and high-quality sampling are maintained from original sprites through caches; medieval render paths do not quantize to the ancient pixel grid. Ancient art, identity metadata and save behavior remain unchanged.
- New-era residential survey targets 24 homes, minimum infill spacing 3.8 world units and a 4.2-unit open civic center. Existing saves are not destructively replanned.
- The whole-art windmill and watermill are intentionally static, rather than compositing the retired pixel rotor into new art. People include whole authored work and paddle poses; walking uses two distinctive gait poses with standing transition poses.
- The legacy image set retains its original 90% source-byte reduction. New smooth art has a separate 6 MiB runtime budget, rather than silently imposing destructive low-resolution compression. Manifest byte counts/hashes are genuine.
- Automatic checks: full suite 253/253; town/service/security/era tests 61/61; installation/release tests 2/2; final illustration/asset/watch tests 13/13; production build successful. A built-app browser review uses an isolated synthetic completed town and does not modify user saves or pretend to verify a real Codex task event.
- Additional final pass: smooth vector bridges follow actual bridge endpoints and split-depth occlusion; saved corral/garden/stone-wall boundaries render as smooth fence/wall segments; fields retain saved crop positions but render smooth plant silhouettes. All current `building` kinds resolve to an appropriate illustrated shell, including missing-style legacy medieval elements, without changing the saved elements.
- Simulation-only benchmark (synthetic full town, 232 elements / 32 residents / 3 cart routes): 540 warmed Node samples, p50 0.515 ms, p95 0.678 ms, max 15.714 ms; initialization 318.94 ms. This is not a browser render/FPS claim.
- Remaining art scope: some small production tools/waterfront objects, boats and animals still retain legacy authored art. These are not newly illustrated variants; do not advertise complete asset-by-asset replacement or all-new animal animation.
- Browser QA infrastructure: M4 native browser bridge unavailable; cloud raw loopback is isolated from official browser, and direct Chromium fails on forbidden socket creation. An official local `sites-preview` daemon is being used instead, without creating or deploying a Site. Do not confuse static asset review or the Node benchmark with a completed browser acceptance pass.

### Browser regression found during acceptance
The real browser reached the new UI but stalled in scene terrain preparation. This was not treated as a passing screenshot. Investigation produced bounded initial priming, shared actor atlas decoding, interaction-worker watchdogs and bitmap-decode watchdogs, a reduced-complexity medieval road path, and a medieval-only fallback to sliced static terrain composition rather than platform-dependent OffscreenCanvas bitmap composition. Browser acceptance is still required after these changes; the last fully completed automatic suite was 268/268 and the current worker-focused checks are 6/6. Some production build chunks exceed the Vite 500 kB warning threshold; build succeeds but no claim of universally smooth 60 FPS is made.
- Final automatic rerun after bounded smooth-water rendering: 269/269 tests passed, production build passed. Latest complete isolated review archive: `time-review/flat-medieval-local-review.zip` outside the repository. No Git commit/push or production installation was performed; actual user saves were not modified.

### QA harness correction
The isolated preview API initially returned response revision 1 while its snapshot had revision 485. The client correctly polled using snapshot revision 485; the harness incorrectly returned the entire snapshot on every poll, repeatedly replacing object identities and invalidating terrain caches. This was a test harness error, not evidence that the production API behaves this way. The harness now returns the actual snapshot revision and omits unchanged snapshots. Earlier green-ground captures must be rechecked against the corrected harness. Worker watchdog regression fixes remain independently covered by tests.

## Superseding user rejection: independent-city reset
The user rejected the actual result as still following ancient-era design, unlike the accepted reference. Existing work is preserved but NOT accepted. Stop polishing the inherited procedural layout. The next scene must be authored around a central townhall square, coherent street-facing blocks, front-left city wall/gate, foreground stone bridge and lower-right river/harbor. Ancient task/save logic may be reused, not its visual spatial plan. Compare a real daylight/no-HUD engine frame to the approved image before broad integration.
