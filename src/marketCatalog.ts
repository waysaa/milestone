export const STALL_DESIGNS={
"grain":{elementKind:"stallGrain",label:"谷物摊",goods:["grain","flour"],art:"open wicker grain baskets and pale flour bowls"},
"vegetables":{elementKind:"stallVegetables",label:"鲜蔬摊",goods:["vegetables"],art:"leaf greens, squash and roots in shallow trays"},
"fruit":{elementKind:"stallFruit",label:"鲜果摊",goods:["fruit"],art:"red apples, golden fruit and dark berries in baskets"},
"nuts":{elementKind:"stallNuts",label:"坚果摊",goods:["nuts","kernels"],art:"whole nuts, cracked shells and shelled kernels on a stone slab"},
"freshFish":{elementKind:"stallFreshFish",label:"鲜鱼摊",goods:["fish"],art:"silver whole river fish laid on wet flat stones"},
"driedFish":{elementKind:"stallDriedFish",label:"风干鱼摊",goods:["driedFish"],art:"whole dried fish suspended from tall branch crossbars"},
"shellfish":{elementKind:"stallShellfish",label:"贝蚌摊",goods:["shellfish"],art:"pale shells, opened clams and a shallow washing bowl"},
"meal":{elementKind:"stallMeal",label:"熟食摊",goods:["meal"],art:"primitive clay cooking pot and small serving bowls"},
"milk":{elementKind:"stallMilk",label:"鲜乳摊",goods:["milk"],art:"wooden milking buckets and pale milk in clay jugs"},
"cheese":{elementKind:"stallCheese",label:"凝乳酪摊",goods:["cheese"],art:"small cream-colored cheese rounds on a reed mat"},
"honey":{elementKind:"stallHoney",label:"蜂蜜摊",goods:["honey"],art:"honeycomb pieces and golden honey clay jars"},
"oil":{elementKind:"stallOil",label:"果油摊",goods:["oil"],art:"small clay oil jars, a funnel and nut press baskets"},
"drinks":{elementKind:"stallDrinks",label:"果酿谷饮摊",goods:["drink","grainDrink"],art:"large sealed fermentation jars and drinking cups"},
"pottery":{elementKind:"stallPottery",label:"陶器摊",goods:["pottery"],art:"terracotta jars, small bowls and wide clay platters"},
"textiles":{elementKind:"stallTextiles",label:"织物摊",goods:["cloth","hide"],art:"folded muted wool cloth and soft hide draped over a branch"},
"woven":{elementKind:"stallWoven",label:"编织物摊",goods:["basket","mat","containers"],art:"stacked wicker baskets, rolled reed mats and folded bark boxes"},
"cordage":{elementKind:"stallCordage",label:"草绳渔网摊",goods:["rope","net"],art:"coiled fiber ropes and a fine hanging fishing net"},
"woodenware":{elementKind:"stallWoodenware",label:"木器竹器摊",goods:["bowls","pipes","packFrame"],art:"carved wood bowls, bamboo water pipes and lashed wooden carrying frames"},
"stoneTools":{elementKind:"stallStoneTools",label:"石器摊",goods:["tools","axes"],art:"stone axe heads, fitted stone axes and polished stone tools"},
"sandals":{elementKind:"stallSandals",label:"草鞋摊",goods:["sandals"],art:"pairs of small primitive woven grass sandals on a low rail"},
} as const;
export type StallKind=keyof typeof STALL_DESIGNS;
export const STALL_KINDS=Object.keys(STALL_DESIGNS) as StallKind[];
export const STALL_ELEMENTS=Object.fromEntries(STALL_KINDS.map(kind=>[STALL_DESIGNS[kind].elementKind,{label:STALL_DESIGNS[kind].label,names:[STALL_DESIGNS[kind].label],color:'#ac9374',radius:.78,group:'building' as const,zone:'craft' as const,max:1,covered:false,unlockAt:8}])) as Record<typeof STALL_DESIGNS[StallKind]['elementKind'],{label:string;names:string[];color:string;radius:number;group:'building';zone:'craft';max:number;covered:boolean;unlockAt:number}>;
export function stallKindForElement(kind:string):StallKind|undefined{return STALL_KINDS.find(k=>STALL_DESIGNS[k].elementKind===kind);}

