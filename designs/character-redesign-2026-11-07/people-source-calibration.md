# 人物源图只读比例与接触点 QA

原图均已逐张打开：idle、work、bend、rest、carry-a/b、paddle 的十种外貌与行序保持；没有漏掉卷发蓝灰衣男性。work的末行只有3px透明底部余量，人体没有触边，但派生图集仍需足够透明padding。bend为跪蹲、rest为折腿静坐、paddle为双腿下垂坐姿，不能把它们的完整bbox都拉到站高28。paddle的脚和桨都完整，木桨最低点不是身体底部。

可直接读取 `people-source-calibration.json`：

```
people[archetypeId].sources[sourceName].nativePerSourcePixel
```

单位为「每个原PNG像素对应多少native位图像素」，作用于原裁框内的坐标差。每个原型、每个source使用固定一个标量，全部方向和全部phase共享；不能逐帧按bbox高度缩放。`frontHeadSamples` 保留了原图S正面的实际头宽扫描线和坐标，`people-source-metrics.json` 保存逐帧测量。

## 同人 S 正面头宽，原PNG像素

头部测量取alpha≥96的上部轮廓最大横向跨度，双phase取中位数；standing/work/carry搜上部40%，bend/rest50%，paddle42%。这是轮廓标尺，不是分割重画人体。

| ID | idle | work | bend | rest | carry-a | carry-b | paddle |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 61 | 56.5 | 62.5 | 84 | 51.5 | 55 | 53 |
| 1 | 69 | 62.5 | 70.5 | 96 | 59.5 | 64.5 | 56.5 |
| 2 | 60 | 52.5 | 64.5 | 77 | 49.5 | 54.5 | 51 |
| 3 | 61 | 54.5 | 65 | 77 | 52 | 55.5 | 51 |
| 4 | 65 | 60 | 66 | 88 | 56 | 60.5 | 55.5 |
| 5 | 65 | 57 | 68.5 | 95 | 58.5 | 64.5 | 56.5 |
| 6 | 61 | 53.5 | 61.5 | 83 | 50.5 | 53 | 50.5 |
| 7 | 58 | 55.5 | 59 | 77 | 49 | 52.5 | 50.5 |
| 8 | 69 | 57.5 | 67 | 84 | 55.5 | 60 | 54 |
| 9 | 65 | 58.5 | 65 | 80 | 52 | 57 | 53.5 |

## 换算

站立基准 `idleUnit = 28 / 同人idle正面完整站高`。其他work/bend/rest/paddle组先按 `sourceUnit = idleUnit × idle头宽 / source头宽` 校准原图像素单位。保持动作实际形体高度；不能再把低姿态拉高。

例ID0：idle站高132px、头宽61px，`idleUnit=0.212121`。rest头宽84px，所以 `restUnit=0.154040`，其正面133px高变为约20.5native；若直接将rest133px拉成28，头会比待机大约36%。bend应约19.3native；paddle完整图约24.4native，其中还包含桨的额外范围。

carry A/B先以S正面头宽换成同一种源像素单位，再对两图共用一个动作组因子，使A接触姿中位高度为28native。B经过姿保留约26–28.4native的自然高度，不按phase再拉回28。JSON同时提供 `headMatchedNativePerSourcePixel`（严格匹配idle头宽）及最终carry组 `nativePerSourcePixel`（A站高28、周期内头宽一致），明确区分这两个目的。

## 作者图的实际限制

头宽一致不等于全身比例完全一致。按idle头宽校准，work成人约24.5–26.8native，胡须与老人work约21.9–23.5，而idle为28；work原图腿、躯干更短。统一缩放无法同时让头宽和站高都完全相等。carry动作组按28站高要求，个别原型头宽相对idle仍有约数个百分点的差异，JSON中的 `carryHeadRelativeToIdlePercent` 已列出。不能把标尺检查称为已完全统一人物头身；这些差异需在实际运行中判断。

## 接触点

`people-source-contact-points.png/json` 给出第一个原型的原PNG全局像素建议。它们是视觉参考，不是最终生产锚点验收：

- work E 手在伸出的前臂末端，约(99,95)，而脚根约(78,134)；手部与地面锚点不能共用身体中心。
- carry E 篮开口约(114,129)，位于腰腹前；正面可在这里放货物。NE/N篮与货物应按躯干正常遮挡，不能把货物硬叠到背上。
- bend E 手部接地约(138,131)，膝下根点约(86,134)。把身体根点放在双手下，会让蹲姿整个人横向跳动。
- rest E 地面根点在坐骨/折腿底部约(88,200)，不在头、腰或完整矩形中心。
- paddle E0坐骨约(107,157)，E1约(224,160)；S0约(568,151)，S1约(681,155)。这些点在臀部/上腿承重面，明显高于脚底。
- 第一个原型paddle E1脚底约y174，木桨最低约y182；相差8个源像素，约2native。用整图bottom作body floor或seat会让身体随桨叶上下移动。

以头宽作身体单位时，第一原型E的seat Y约为发顶向下1.50个S头宽，S约1.40个S头宽；比使用含桨bbox的固定百分比稳定。它仍需针对十人和各视角，在实际船座与船舷上校验。船上座位锚点、陆地脚底锚点和桨叶范围是三个独立数据。

## 产物

- `people-source-scale-contact.png`：十外貌、七个source的同头宽/动作组比例对照。
- `people-source-contact-points.png`：完整人物上的建议接触点。
- `people-source-qa.html`：独立预览，未被产品引用。
- `people-source-calibration.json`、`people-source-metrics.json`：编译器可读标尺与原始测量。

本轮未修改原PNG、人物manifest/loader、renderer或模拟；未将素材QA等同用户视觉接受。动物和接触影待v3运行初版再查。
