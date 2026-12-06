import {landmarkDesigns} from '../modern-harbor/city-landmark-plan.js';

// Entries point to the scene builder that currently owns each shape.
export const modernSources = [
  ['residential-architecture.js','home','orchardCottage:果园石板小屋 longhouse:木廊长屋 barnHome:折顶谷仓住宅 porchHouse:围廊平房 gablePair:错层双拼住宅 poolVilla:泳池叠层别墅 patioVilla:内院廊架别墅 butterflyVilla:蝶形屋顶别墅 hipVilla:四坡顶花园别墅 rowHouses:砖砌联排住宅 galleryFlats:退台外廊公寓'],
  ['residential-architecture.js','civic','orchard:社区果园 allotment:居民菜圃 villageGreen:村口休憩亭 rainGarden:雨水花园 pergolaCourt:藤架庭园'],
  ['residential-architecture.js','home','gableRow:山墙里弄 courtFlats:双翼庭院公寓 lanternLofts:天窗阁楼公寓'],
  ['residential-architecture.js','home','aframeCabin:三角林木屋 courtyardFarm:石墙合院农舍 conservatoryCottage:温室花房村舍 saltboxHome:长坡海风木屋 cantileverVilla:悬挑海景玻璃宅 mediterraneanVilla:拱廊白墙别墅 steppedHillVilla:退台阶梯别墅 pavilionVilla:八角凉亭花园宅 greenTerraceFlats:立体绿廊公寓 artDecoCorner:弧角装饰风公寓 skybridgeFlats:连廊双塔公寓 mansardBrownstone:曼萨德褐石联排'],
  ['residential-architecture.js','home','medTerracottaCottage:红瓦白墙村屋 jpCedarCottage:雪松町屋村舍 jpCourtyardMachiya:格栅庭院町屋 bioGreenRoofHome:覆绿屋顶村屋 decoBrickCottage:装饰风砖饰小屋 decoBayHome:弧窗砖墙住宅 nordicFjordVilla:峡湾叠檐别墅 nordicPinePavilion:松木林亭别墅 medArchVilla:券廊石院别墅 bioCanopyVilla:林冠空中别墅 decoSunburstVilla:旭日纹顶别墅 decoBrickManor:装饰风红砖庄园 nordicTimberFlats:北欧木构公寓 nordicSawtoothRow:锯齿天窗联排 medLoggiaFlats:地中海拱廊公寓 medTerraceRow:陶瓦梯台联排 jpTimberGridFlats:木格障子公寓 jpSteppedConcreteRow:清水混凝土联排'],
  ['tower-families.js','industry','nordicDiagrid:峡湾斜格木塔 nordicSlopedCrown:斜冠北欧塔 nordicFjordFin:峡湾竖肋塔 nordicCopperStep:铜冠阶梯塔 medStoneArcadeTower:拱廊石塔 medTerracottaCrown:陶冠白塔 medLouverPrism:遮阳棱柱塔 medBellSpireTower:滨海钟冠塔 jpMetabolistCapsules:代谢胶囊塔 jpCedarMonolith:杉木竖格塔 jpEngawaPagoda:叠檐现代塔 jpSplitAtrium:双翼中庭塔 bioForestSpire:垂直森林塔 bioGreenBridgeTwins:绿桥双塔 bioWindFunnel:生态风道塔 bioHangingTerraces:悬台花园塔 decoChryslerSpire:旭日银冠塔 decoBrassSetback:黄铜退台塔 decoStreamlineTower:流线装饰塔 decoClockPylon:钟塔摩天楼'],
  ['districts.js','civic','musicLawn:草坪音乐台 waterGarden:睡莲庭园'],
  ['districts.js','home','house:独立小屋 tiledVilla:瓦顶别墅 midrise:临街公寓 shorelineApartments:岸线公寓'],
  ['city-architecture.js','home','mewsHouse:里巷排屋 brickCourt:砖砌院宅 oceanFlats:海景公寓 workshopLofts:工坊公寓'],
  ['districts.js','trade','terraceHotel:梯台旅馆 pavilionHotel:庭阁酒店'],
  ['districts.js','landmark','skyGate:空廊双塔 gardenTower:退台花园塔'],
  ['districts.js','industry','skyline:办公高层'],
  ['harbor-blocks.js','industry','warehouseWedge:楔形仓库 dockWorks:港区工场 exchangeTower:交易塔楼'],
  ['harbor-blocks.js','trade','boulevardArcade:大道骑楼'],
  ['city-architecture.js','civic','postHall:邮政钟楼'],
  ['civic.js','civic','gallery:海岬美术馆 science:星海科学馆 library:城市图书馆 greenhouse:植物温室 hospital:社区医院 school:南湾学园 athletics:运动场 plaza:市民广场 campusHall:西湾大学教学楼 researchHub:科创研发中心 amphitheater:滨水露天剧场公园'],
  ['civic.js','industry','solarPark:光伏生态电站 windFarm:滨海风电研发园 ecoLogistics:智慧物流与垂直农场'],
  ['civic.js','access','terminal:南湾渡轮站'],
  ['civic.js','trade','market:中央市场 retail.0:面包房 retail.1:花房 retail.2:海角书店 retail.3:咖啡社 retail.4:唱片行 retail.5:单车铺 retail.6:鲜果市集 retail.7:面馆 retail.8:海湾影院'],
  ['districts.js','civic','aquaticCenter:水上中心 court:球场 park:街心公园 lakePark:湖滨公园'],
  ['mainland.js','access','airport:机场 passengerStation:中央客站 railYard:铁路编组场'],
  ['road-vehicles.js','transport','sedan:轿车 hatch:两厢车 wagon:旅行车 suv:运动型车 mpv:多用途车 pickup:皮卡'],
  ['mobile-models.js','transport','bikeModel:自行车 ferryModel:渡轮 trainModel:地铁 feederModel:支线船 intercityModel:城际列车'],
  ['mobile-models.js','transport','catamaran:双体通勤渡轮 sunDeck:露台观景渡轮 launch:单层快艇'],
  ['bay.js','transport','sloop:单桅帆船 cabinCruiser:舱式游艇 dayCat:双体帆船 runabout:敞篷汽艇'],
  ['landmarks.py','landmark','waterfront.1:潮汐塔 waterfront.2:电视塔 waterfront.3:滨海音乐厅 harbor-light:岬角灯站'],
  ['planting.js','scenery','tree:街树 palm:棕榈'],
  ['mobile-models.js','resident','commuter:通勤者 shopper:购物居民 student:学生 jogger:慢跑者 worker:工人'],
  ['mobile-models.js','transport','scooter:小型摩托车'],
  ['airliner.js','transport','airlinerModel:干线客机'],
  ['streetlights.js','furniture','lamp:单臂街灯'],
  ['civic.js','furniture','bench:广场长椅'],
  ['south-bay.js','furniture','signalPosts:交叉口信号灯 busShelters:候车雨棚'],
  ['south-bay.js','access','cyclePromenade:滨水骑行道 containerQuay:集装箱码头'],
].flatMap(([source,group,entries])=>entries.split(' ').map(pair=>{
  const [id,name]=pair.split(':');
  return {id,name,group,source};
}));

for (const [id, {name, family}] of Object.entries(landmarkDesigns)) {
  modernSources.push({id, name, group:family === 'bridge' ? 'access' : 'landmark', source:'city-landmark-models.js'});
}
