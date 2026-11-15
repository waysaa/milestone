import {STALL_DESIGNS, type StallKind} from './marketCatalog.ts';
import {MEDIEVAL_REGISTRATION,MEDIEVAL_WORKSHOP_REGISTRATION} from './medievalRegistration.ts';
import {definition,type ElementKind} from './catalog.ts';
import type {WorldElement} from './world.ts';
/** Independent authored silhouettes. Palette changes never count as new designs. */
export const MEDIEVAL_DESIGNS=[
 {id:'stone-cottage',name:'石砌小屋',width:3.0},
 {id:'narrow-townhouse',name:'高阁民居',width:2.35},
 {id:'courtyard-house',name:'庭院住宅',width:3.25},
 {id:'corner-shop',name:'转角商住屋',width:2.8},
 {id:'double-gable-house',name:'双山墙民居',width:3.25},
 {id:'riverside-house',name:'临河人家',width:3.0},
 {id:'smithy',name:'石炉铁匠铺',width:3.0},
 {id:'bakery',name:'街角面包房',width:3.0},
 {id:'granary',name:'架空粮仓',width:2.8},
 {id:'weaver',name:'织布工坊',width:2.85},
 {id:'pottery',name:'陶器窑坊',width:3.0},
 {id:'carpenter',name:'木匠作坊',width:3.1},
 {id:'guildhall',name:'市政行会厅',width:4.1},
 {id:'clocktower',name:'市集钟楼',width:2.55},
 {id:'keep',name:'石砌城堡',width:4.0},
 {id:'gatehouse',name:'城门楼',width:3.7},
 {id:'market-hall',name:'拱廊集市',width:3.3},
 {id:'inn',name:'旅人客栈',width:3.2},
 {id:'apothecary',name:'草药医馆',width:2.9},
 {id:'warehouse',name:'商栈仓库',width:3.3},
 {id:'windmill',name:'城郊风磨坊',width:3.4},
 {id:'watermill',name:'河岸水磨坊',width:3.15},
 {id:'stable',name:'驿站马厩',width:3.2},
 {id:'fountain',name:'市井喷泉',width:1.7},
 {id:'ochre-porch-house',name:'赭墙门廊小屋',width:2.8},
 {id:'staircase-house',name:'外阶石屋',width:2.9},
 {id:'steep-gable-house',name:'尖山墙住宅',width:2.7},
 {id:'merchant-courtyard',name:'商人合院',width:3.2},
 {id:'turret-townhouse',name:'圆塔街屋',width:2.65},
 {id:'gambrel-house',name:'折檐民居',width:3.1},
 {id:'paired-townhouses',name:'联排双屋',width:3.1},
 {id:'battlement-cottage',name:'平顶石屋',width:2.8},
 {id:'stair-tower-house',name:'阶塔民居',width:3.1},
 {id:'catslide-cottage',name:'长檐小屋',width:2.9},
 {id:'brick-gable-house',name:'红砖阶梯屋',width:2.4},
 {id:'stone-manor',name:'石砌宅邸',width:3.2},
 {id:'potter-bench',name:'陶工工作台',width:1.65},
 {id:'basket-bench',name:'编篮工作台',width:1.6},
 {id:'street-loom',name:'立式织机',width:1.7},
 {id:'brick-oven',name:'砖砌烤炉',width:1.8},
 {id:'smoking-counter',name:'熏制工作台',width:1.8},
 {id:'town-well',name:'街坊水井',width:1.7},
 {id:'stall-bread',name:'面包谷物摊',width:1.75},
 {id:'stall-produce',name:'鲜蔬果品摊',width:1.75},
 {id:'stall-fish',name:'鱼货摊',width:1.75},
 {id:'stall-cloth',name:'织物摊',width:1.75},
 {id:'stall-ceramics',name:'陶器摊',width:1.75},
 {id:'stall-tools',name:'工具摊',width:1.75},
] as const;
export const MEDIEVAL_WORKSHOP_DESIGNS=[
 {id:'tannery',name:'鞣皮工坊',width:2.8},
 {id:'charcoal-kiln',name:'木炭窑',width:1.8},
 {id:'stone-tool-workshop',name:'石作工具坊',width:2.8},
 {id:'salt-boiling-house',name:'煮盐炉',width:1.9},
 {id:'nut-oil-press',name:'坚果榨油坊',width:2.7},
 {id:'nut-shelling-bench',name:'坚果脱壳坊',width:2.5},
 {id:'cheese-dairy',name:'乳酪工坊',width:2.7},
 {id:'bark-container-workshop',name:'树皮容器坊',width:2.6},
 {id:'brick-drying-yard',name:'晾砖场',width:2.7},
 {id:'daub-mixing-yard',name:'泥灰拌料坊',width:2.7},
 {id:'drying-shelter',name:'晾晒棚',width:1.9},
 {id:'rope-net-workshop',name:'绳网工坊',width:2.7},
] as const;
export type MedievalStyle=typeof MEDIEVAL_DESIGNS[number]['id']|typeof MEDIEVAL_WORKSHOP_DESIGNS[number]['id'];
export const MEDIEVAL_HOME_STYLES=[...MEDIEVAL_DESIGNS.slice(0,6),...MEDIEVAL_DESIGNS.slice(24,36)].map(d=>d.id);
const known=new Map<string,{name:string}>([...MEDIEVAL_DESIGNS,...MEDIEVAL_WORKSHOP_DESIGNS].map(d=>[d.id,d]));
export function medievalName(id:string){return known.get(id)?.name;}
/** Functional matching; compatible workshop shells may be shared, never production identity.
 * Walls and unsupported tools deliberately have no building-shaped fallback. */
const MAPPING:Partial<Record<ElementKind,MedievalStyle[]>>={
 fishingShelter:['rope-net-workshop'],fishDryingHut:['drying-shelter'],
 bowlHut:['carpenter'],packFrameHut:['carpenter'],sandalHut:['weaver'],
 milkingHut:['cheese-dairy'],shellfishHut:['warehouse'],brewingHut:['inn'],ferryShelter:['warehouse'],
 reedWorkshop:['basket-bench'],
 meetingHouse:['guildhall'],ritualPole:['clocktower'],communalGranary:['keep'],gate:['gatehouse'],
 granary:['granary'],grainMill:['windmill'],toolHut:['stone-tool-workshop'],axeHut:['stone-tool-workshop'],kilnHut:['pottery'],pottery:['potter-bench'],baskets:['basket-bench'],loomHut:['weaver'],groundLoom:['street-loom'],
 kitchen:['bakery'],doughHut:['bakery'],earthOven:['brick-oven'],fire:['brick-oven'],smokingRack:['smoking-counter'],smokehouse:['smoking-counter'],drying:['drying-shelter'],waterSteps:['town-well'],healingHut:['apothecary'],salveHut:['apothecary'],hideHut:['tannery'],woodYard:['carpenter'],rootCellar:['warehouse'],storyCircle:['fountain'],
 charcoalPit:['charcoal-kiln'],saltHearth:['salt-boiling-house'],oilPressHut:['nut-oil-press'],nutCrackingHut:['nut-shelling-bench'],cheeseHut:['cheese-dairy'],barkContainerHut:['bark-container-workshop'],brickDryingHut:['brick-drying-yard'],daubHut:['daub-mixing-yard'],netMakingHut:['rope-net-workshop'],ropeFrame:['rope-net-workshop'],
};
export function getMedievalStyles(kind:ElementKind):MedievalStyle[]{
 if(kind.startsWith('stall')){const style=medievalStallStyle(kind);return style?[style]:[];}
 return kind==='shelter'?[...MEDIEVAL_HOME_STYLES]:[...(MAPPING[kind]??[])];
}
export function medievalStructure(e:WorldElement){
 // Legacy medieval saves can lack an appearance tag. Resolve without mutating them;
 // ancient/untagged elements must never acquire a medieval appearance implicitly.
 const style=e.medievalStyle??(e.era==='medieval'?getMedievalStyles(e.kind)[Math.abs(e.variant??0)%Math.max(1,getMedievalStyles(e.kind).length)]:undefined);
 const workshopIndex=MEDIEVAL_WORKSHOP_DESIGNS.findIndex(d=>d.id===style);
 const index=workshopIndex>=0?workshopIndex:MEDIEVAL_DESIGNS.findIndex(d=>d.id===style);
 if(index<0)return undefined;
 const design=workshopIndex>=0?MEDIEVAL_WORKSHOP_DESIGNS[index]:MEDIEVAL_DESIGNS[index];
 return {atlas:workshopIndex>=0?'medievalWorkshops' as const:'medievalStructures' as const,index,width:Math.min(design.width,definition(e.kind).radius*2.1+.45),name:medievalElementName(e)??design.name,flip:false};
}
export const MEDIEVAL_INTERACTION_ART=MEDIEVAL_REGISTRATION;
// Smooth-atlas frontage positions share the authored 384px coordinate system.
export const MEDIEVAL_WORKSHOP_INTERACTION_ART=MEDIEVAL_WORKSHOP_REGISTRATION;
export const MEDIEVAL_CRAFT_KINDS:ElementKind[]=['pottery','baskets','groundLoom','earthOven','smokingRack','drying','waterSteps','charcoalPit','saltHearth','ropeFrame','storyCircle'];
/** Both persisted element kinds and live market kinds resolve through one catalog.
 * Several goods share a stall structure, never its stock or functional identity. */
const STALL_STYLE_BY_KIND:Record<StallKind,MedievalStyle>={
 grain:'stall-bread',vegetables:'stall-produce',fruit:'stall-produce',nuts:'stall-produce',
 freshFish:'stall-fish',driedFish:'stall-fish',shellfish:'stall-fish',meal:'stall-bread',
 milk:'stall-produce',cheese:'stall-produce',honey:'stall-produce',oil:'stall-produce',drinks:'stall-produce',
 pottery:'stall-ceramics',textiles:'stall-cloth',woven:'stall-cloth',cordage:'stall-tools',
 woodenware:'stall-tools',stoneTools:'stall-tools',sandals:'stall-cloth',
};
export function medievalStallStyle(kind:string):MedievalStyle|undefined{
 if(Object.hasOwn(STALL_STYLE_BY_KIND,kind))return STALL_STYLE_BY_KIND[kind as StallKind];
 const entry=Object.entries(STALL_DESIGNS).find(([,design])=>design.elementKind===kind);
 if(entry)return STALL_STYLE_BY_KIND[entry[0] as StallKind];
 const legacy:Record<string,MedievalStyle>={marketFood:'stall-bread',marketPottery:'stall-ceramics',marketCloth:'stall-cloth',marketTools:'stall-tools',marketExchange:'stall-produce',marketShade:'stall-produce'};
 return legacy[kind];
}

const FUNCTION_NAMES:Partial<Record<ElementKind,string>>={
 pottery:'陶器工作台',baskets:'编篮工作台',groundLoom:'立式织机',earthOven:'砖砌烤炉',meetingHouse:'市政行会厅',ritualPole:'城镇钟楼',communalGranary:'城堡粮库',gate:'街区门楼',stoneWall:'街区围墙',grainMill:'城郊风磨坊',granary:'城镇粮仓',toolHut:'石作工具坊',axeHut:'石斧装柄坊',kilnHut:'陶器窑坊',loomHut:'织布工坊',kitchen:'街坊厨房',fire:'街坊炊炉',healingHut:'草药医馆',hideHut:'鞣皮工坊',rootCellar:'地窖仓房',storyCircle:'喷泉议事角',woodYard:'木作工坊',drying:'街坊晾晒棚',waterSteps:'街坊汲水井',smokehouse:'熏制工坊',smokingRack:'熏制工作台',fishingShelter:'捕鱼工坊',netMakingHut:'渔网编结坊',fishDryingHut:'鱼干晾制坊',shellfishHut:'贝类处理坊',nutCrackingHut:'坚果脱壳坊',oilPressHut:'坚果榨油坊',doughHut:'面食工坊',brewingHut:'酿饮工坊',milkingHut:'挤奶棚',cheeseHut:'乳酪工坊',salveHut:'药膏工坊',sandalHut:'草鞋编制坊',bowlHut:'木碗工坊',bambooPipeHut:'竹管工坊',barkContainerHut:'树皮容器坊',brickDryingHut:'晾砖场',daubHut:'泥灰拌料坊',packFrameHut:'背架工坊',ferryShelter:'渡船工坊',charcoalPit:'木炭窑',saltHearth:'煮盐炉',ropeFrame:'绳索工作台',reedWorkshop:'芦苇编织坊',dyeWorkshop:'染色工坊',ochreWorkshop:'赭石颜料坊',bedding:'畜栏垫草',restMat:'街坊歇脚席',rockShelter:'岩下歇脚处',
};
export function medievalElementName(e:WorldElement){
 if(e.era!=='medieval'&&!e.medievalStyle)return undefined;
 if(e.kind==='shelter')return e.medievalStyle?medievalName(e.medievalStyle):'城镇民居';
 return FUNCTION_NAMES[e.kind];
}
