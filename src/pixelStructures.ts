/** Authored v2 atlas indices. Variations are saved model choices, never runtime rerolls. */
export const STRUCTURE_FRAMES={
 granary:0,kilnHut:1,loomHut:2,kitchen:3,meetingHouse:4,toolHut:5,
 healingHut:6,hideHut:7,grindingStone:8,pottery:9,smokingRack:10,drying:11,
 baskets:12,laundry:14,clothesline:15,earthOven:16,groundLoom:17,
 marketFood:18,marketPottery:19,marketCloth:20,marketTools:21,marketExchange:22,marketShade:23,
 hearth:28,dock:29,
} as const;
export const PIXEL_STRUCTURE_KEYS=Object.keys(STRUCTURE_FRAMES) as (keyof typeof STRUCTURE_FRAMES)[];
export const LIVING_FACILITIES={granary:0,kilnHut:1,loomHut:2,kitchen:3,meetingHouse:4,toolHut:5,healingHut:6,hideHut:7} as const;
export const LIVING_OBJECTS={storyCircle:0,ritualPole:1,restMat:2,rootCellar:3,beeTree:4,threshingFloor:5,smokehouse:6,reedWorkshop:7,dyeWorkshop:8,fermentingJars:9,saltHearth:10,logBridge:11,steppingStones:12,wetlandWalk:13,canoeLanding:14,cargoCanoe:15,clayPit:16,stoneQuarry:17,woodYard:18,charcoalPit:19,ochreWorkshop:20,ropeFrame:21,baskets:22,waterSteps:23,drying:24} as const;
export const LIVING_CROPS={vegetables:0,rice:1,millet:2,wheat:3,flax:4,hemp:5,gourd:6,taro:7,lotus:8,herbs:9} as const;
export function shelterSpriteIndex(variant:number,model:number){return Math.max(0,Math.floor(model)%3)*6+Math.max(0,Math.floor(variant)%6);}
export const EFFECT_FRAMES={skyDay:0,skyDusk:1,skyNight:2,cloudSmall:3,cloudLarge:4,cloudRain:5,sun:6,moon:7,cloudShadow:8,smoke:[9,10,11,12,13,14],flame:[15,16,17,18],ripple:[19,20,21,22],wake:[23,24],glint:[25,26],dust:[27,28],groundShadow:29} as const;
export const FENCE_FRAMES={branch:[0,1,2,3],gate:[4,5,6,7],wattle:[8,9,10,11],bankReeds:12,bankRoots:13,bankPebbles:14,bankGrass:15,marketFoodBack:16,marketPotteryBack:17,marketClothBack:18,marketToolsBack:19,logBench:20,barterBaskets:21,waterJarStand:22,fishDryingBundle:23} as const;
