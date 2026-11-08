# 已采用动物轮廓 B

运行实现只删除 `src/pixelAnimals.ts` 中最后的四邻域alpha外扩，并删除不再使用的额外墨线颜色常量。覆盖率采样、调色、透明门槛、帧画布padding、物种尺度、逐帧坐标、脚底锚点、方向与运动选择保持。素材缓存版本为 `20261107-authored-directions-6-author-outline`。

验证：

- `node --experimental-strip-types --test src/pixelAnimals.test.ts`：5/5。覆盖作者线保留、透明邻居不被填色、缩小后的两条单像素细腿与腿间间隔，以及原有方向/觅食/元数据检查。
- 浏览器前后比较全部640个动作条目：几何和锚点变化0，保留身体颜色变化0，新增alpha像素0，仅移除59873个二次外扩像素（该数含不同动作条目共用姿势，和独立源姿势审计口径不同）。
- 原来的7张PNG及对应7份JSON共14个文件SHA256全部相同。
- 隔离浏览器上下文1440×900实际场景与运动后截图已打开检查，脚部没有因这次删除外扩而断开，页面错误0。未改用户原有存档。人物仍是该时刻运行中的旧人物；本次不更改人物或共享renderer。

场景证据：`docs/qa/pixel-animals-author-outline-scene.png`、`pixel-animals-author-outline-corral.png`、`pixel-animals-author-outline-scene-motion.png`。完整数值结果在 `pixel-animals-author-outline-runtime-check.json`。这次验证与用户最终视觉接受分别报告。
