# 人类连续移动与生活动作 v4

本轮保留既有十个 v3 外貌、五个真实源视角 E / SE / S / NE / N，以及既有住房、人物分配、路线和存档。图像生成使用完整人物连续姿势，不拼接头、躯干或肢体。所有生成原 PNG 在 `sources/` 保持生成工具返回的原始字节；`.source.json` 记录提示词和来源链。以下为研究与工程记录，不代表用户视觉验收。

## 实际观看的动作参考

| 动作 | 原作者来源及实际观察 | 转译与范围 |
| --- | --- | --- |
| 步行 | [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html)，[官方实时 viewer](https://quaternius.com/animviewer.html) 的 `UAL1_Source/Walk`。独立浏览器中实际播放并捕获四个不同相位，见 `references/quaternius-walk-poses.png`。脚有接触、通过、交换，膝肘弯曲，上身不随四肢大幅摇晃。 | 保留当前十人皮肤、头发和粗布身份，只借鉴接触与交替规律。每人同一完整 40 帧源中的前四列为步行。 |
| 双手搬运 | 同一官方 viewer 的 `UAL2_Source/Walk_Carry`，见 `quaternius-carry-selected-*` / `quaternius-carry-poses.png`。观察双肘屈曲、两手稳定在腹前，下肢继续步行。 | 以双手托住同一个空编篮，篮和手不随着摆臂分离；真实货物由运行时在握点叠加。不是把作者模型或道具搬进产品。 |
| 弯身采收 | 同一官方 viewer 的 `UAL2_Source/Farm_Harvest`，见 `quaternius-harvest-farm-*` / `quaternius-harvest-poses.png`。实际脚站稳，腰和膝逐步屈曲，一只手向低处伸出、收回再起身。 | ar0 新 `harvest` 四相，保持完整双腿和脚。前伸的手可比脚更低，脚根单独标记；不把其映射成播种或所有作业。 |
| 浇水 | Cup Nooble 的 [Sprout Lands Working Hard Update](https://cupnooble.itch.io/sprout-lands-asset-pack/devlog/342479/working-hard-update) 的实际公开[浇水 GIF](https://img.itch.zone/aW1nLzgxNTEyNTMuZ2lm/original/f0xwbV.gif)，下载并实际逐帧看前 16 相，见 `sprout-watering.gif` 和 `sprout-watering-poses.png`。道具先抬起、倾斜、出水，再恢复。 | ar1 新 `water` 四相。作者的现代浇水壶改为原始陶罐，人体不照搬兔子跳动；双脚站稳，双手支持罐身，水滴不当作脚底。 |
| 交谈 | 官方 viewer 的 `UAL1_Source/Idle_Talking` 实际播放，见 `quaternius-talk-selected-*` / `quaternius-talk-poses.png`。另一研究者独立播放捕获八相，见 `quaternius-talk-social-observed.png`。双肘屈曲，胸腹前小幅交替手势，脚不迈步。 | ar3 / ar5 新 `social`，各四相，映射 greet / chat。没有伪造高举挥手动作。 |
| 手石磨谷 | [University of Colorado Museum 官方教学页](https://www.colorado.edu/cumuseum/programs/schools-and-groups/colorado-archaeology-classroom/ancient) 链接的 [Grinding Corn Using a Mano and Metate](https://www.youtube.com/watch?v=0-fq4D_uoho)，实际播放约 22–24 秒；`cu-grinding-22.png` 和 `cu-grinding-pose-0/1.png` 留存观看画面。观察手掌压住手石，肘伸展推向前方、弯曲收回，并伴随躯干前倾。 | ar4 新 `grind` 四相，只转译手石推拉原理；保留原始粗布与赤足，不复制示范者现代服装。视频脚不完整可见，人物站姿及低工台高度是产品适配，不宣称是视频原姿态。未烘焙整座磨台。 |
| 坐地休息（研究，未在本轮替换） | 官方 viewer `UAL1_Source/GroundSit_Idle`，见 `quaternius-groundsit_idle-selected-*` / `quaternius-groundsit_idle-poses.png`。膝外张、手放膝/腿，躯干变化小。 | 本轮继续使用保留的 v3 rest，避免为增加动作名而重映射既有姿势。 |

另实际查看 Sprout Lands 的 [翻土 GIF](https://img.itch.zone/aW1nLzgxNTEyNDUuZ2lm/original/haqTgP.gif) 与 [砍树 GIF](https://img.itch.zone/aW1nLzgxNTEyNDEuZ2lm/original/5VFXUt.gif)，逐帧图在 references；本轮没有增加这些工具动作。`UAL2_Source/Yes` 实际是竖拇指，不能当成点头，亦未使用。

### 无效/不作参考的捕获

早期 `quaternius-wave-*` / `wave-all-*` 是空搜索或旧动作/T 站姿，不能作为挥手证据；`quaternius-carry-all-*` 点错列表行；早期 `quaternius-sit-*` 未明确选中目标；`quaternius-water-farm-*` 实际选到 Swim_Fwd；`quaternius-farm-farm-*` 初次泛搜索没有确证 clip。均不参与生成提示或实现判断。YouTube `cu-grinding-pose-3.png` 有缓冲圈，不能当作准确连续相位。原捕获保留作排错证据。

## 输出、标尺与接地点

- 每人一张 8 列 × 5 行移动原图：每行对应一个真实视角；前四列 walk0–3，后四列 carry0–3。原图总计 400 个完整人物。carry0 另作 hold 别名，没有额外重画。
- life 各 4 列 × 5 行：ar0 harvest、ar1 water、ar4 grind、ar3/5 social，共 100 个新完整姿势。只适用于对应身份，其余身份保留原作业动作。
- 每个完整源组使用一个固定最近邻缩放比例。移动组以整组站姿中位数 28 native 为标尺；生活组以 phase0 恢复/站姿为 28 native，其他蹲姿自然降低，绝不逐帧按外框拉高。工具、水滴不决定身体身高。
- `feetGround` 统一为脚底的下缘坐标，站姿 `y == 图像高度`，和保留的 v3 idle 相同。生活动作明确标注赤足承重区域中心与下缘；手、陶罐、手石、水滴不参与接地点。`qa/life-*-native-contact.png` 展示旧 idle 与四个新相位对照，绿线是世界地面，红短线是脚根。
- 编译只做完整图像的 alpha96 提取、整体最近邻缩放和图集打包。原图不改；不粘贴头部、不拼人体、不按帧拉伸。编译器为 `scripts/build-pixel-people-v4-supplemental.py --all`。
- 人物运行文件为 `designs/actor-base/v4/actors-0..9.png/json` 和 `manifest.json`。manifest 保持 schema `version:3`，路径独立，加载方式 `loadPixelActors({version:'v3',manifestUrl:'/pixel/v4/manifest.json'})`。
- 最终 1000 帧：400 新移动 + 50 hold 别名 + 450 逐像素保留的静态/原工作/坐姿/船桨 + 100 新 life。保留帧的 RGBA、相对脚根、握点和座位锚点均逐项比较；记录在 `qa/export-validation.json`。
- 空篮没有烘焙货物，`cargoIncluded:false`；实际 goods 仍由运行时绘制。原有船上坐姿和桨动作不在此轮改动。
- `cargo-contents.png/json` 另含八种无容器的篮内物品，避免把完整粮篮、鱼篮或食盘叠在空篮上。所有内容宽8 native，以人物共同像素比例和篮口锚点绘制；水与陶泥/陶器仍使用原有罐图。源图及提示词在 `sources/cargo-contents.*`，导出脚本 `scripts/build-pixel-cargo-contents.py` 只提取完整内容簇、最近邻缩放与打包。

## 当前验证边界

独立检查得到十人 walk/carry 中位体高均为 28 native，和 idle 的差异为 0–3.7%。全体相邻头部先配准后色差指标由旧源 27.4% 降至 12.7%，轮廓 IoU .927 至 .959；这只是色块/轮廓稳定性的工程证据。自然身体位移与衣摆摆臂继续保留，不能由该指标推出全身动作已经通过用户审美验收。完整报告在 `docs/qa/people-motion-final.md`。运行时持物、设施配合与整体观看体验仍以实际场景和用户反馈为准。
