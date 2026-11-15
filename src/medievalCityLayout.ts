import type {CityTrafficRoute} from './medievalCityTraffic.ts';
export const CITY_WIDTH=1440,CITY_HEIGHT=1000;
export type CityPlot={id:string;label:string;x:number;y:number;width:number;atlas:'structures'|'civic';index:number;depth?:number};
/** An authored city composition, NOT a projection of ancient settlement parcels. */
export const CITY_PLOTS:readonly CityPlot[]=[
 {id:'stone-house',label:'石屋与花园',x:485,y:250,width:202,atlas:'structures',index:0},
 {id:'merchant-house',label:'临街商人宅',x:227,y:322,width:221,atlas:'structures',index:4},
 {id:'townhall',label:'钟楼市政厅',x:745,y:405,width:270,atlas:'civic',index:0},
 {id:'church',label:'圣光礼拜堂',x:1210,y:397,width:310,atlas:'civic',index:1},
 {id:'smithy',label:'铁匠工坊',x:175,y:535,width:250,atlas:'structures',index:6},
 {id:'inn',label:'金麦旅店',x:327,y:717,width:238,atlas:'structures',index:17},
 {id:'warehouse',label:'河港货栈',x:1241,y:633,width:236,atlas:'structures',index:19},
 {id:'garden-house',label:'花园石屋',x:986,y:320,width:175,atlas:'structures',index:26},
 {id:'river-house',label:'河岸木构民居',x:991,y:788,width:228,atlas:'structures',index:1},
 {id:'gatehouse',label:'南城门',x:256,y:927,width:282,atlas:'civic',index:2},
 {id:'harbor',label:'帆船码头',x:1325,y:812,width:233,atlas:'civic',index:3},
 {id:'market-produce',label:'果蔬摊',x:587,y:526,width:127,atlas:'structures',index:42},
 {id:'market-cloth',label:'织物摊',x:925,y:526,width:121,atlas:'structures',index:45},
 {id:'market-bakery',label:'面包摊',x:823,y:656,width:128,atlas:'structures',index:44},
];
export const CITY_PLACES=[...CITY_PLOTS.map(p=>({id:p.id,x:p.x,y:p.y})),{id:'bridge',x:992,y:870},{id:'civic-garden',x:755,y:565},{id:'orchard-court',x:670,y:785}];
/** Main streets are designed before traffic. No automatic trace of old paths. */
export const CITY_TRAFFIC_ROUTES:readonly CityTrafficRoute[]=[
 {id:'market-west',kind:'walk',requires:['townhall','smithy'],points:[{x:364,y:364},{x:410,y:446},{x:476,y:509},{x:678,y:592},{x:763,y:548}]},
 {id:'market-east',kind:'walk',requires:['townhall','church'],points:[{x:907,y:336},{x:1000,y:390},{x:1081,y:459},{x:1062,y:566},{x:947,y:613}]},
 {id:'garden-lane',kind:'walk',requires:['garden-house','inn'],points:[{x:455,y:679},{x:533,y:704},{x:692,y:742},{x:801,y:782},{x:840,y:836}]},
 {id:'quayside',kind:'walk',requires:['harbor','warehouse'],points:[{x:1113,y:598},{x:1195,y:646},{x:1254,y:683},{x:1300,y:702}]},
 {id:'market-cart',kind:'cart',requires:['warehouse','townhall'],points:[{x:1090,y:610},{x:1060,y:564},{x:1050,y:482},{x:1020,y:433},{x:965,y:411}]},
 {id:'bridge-cart',kind:'cart',requires:['bridge','gatehouse'],points:[{x:843,y:792},{x:923,y:808},{x:1027,y:829},{x:1140,y:851}]},
];
export type CityTree={x:number;y:number;width:number;index:number};
export const CITY_TREES:readonly CityTree[]=[
 {x:45,y:140,width:138,index:0},{x:137,y:115,width:128,index:1},{x:310,y:106,width:128,index:0},{x:430,y:76,width:120,index:1},{x:660,y:160,width:141,index:0},{x:830,y:105,width:129,index:1},{x:941,y:72,width:132,index:0},{x:1100,y:101,width:128,index:1},{x:1366,y:135,width:148,index:0},
 {x:56,y:332,width:146,index:1},{x:105,y:245,width:118,index:2},{x:385,y:304,width:74,index:3},{x:40,y:535,width:146,index:0},{x:487,y:447,width:147,index:0},{x:581,y:373,width:113,index:1},{x:918,y:371,width:74,index:3},
 {x:1365,y:388,width:116,index:0},{x:1383,y:537,width:137,index:1},{x:1121,y:632,width:127,index:0},{x:711,y:725,width:122,index:0},{x:813,y:820,width:118,index:1},{x:1085,y:798,width:110,index:0},
 {x:67,y:738,width:142,index:1},{x:120,y:597,width:138,index:0},{x:39,y:950,width:139,index:0},{x:403,y:966,width:122,index:1},{x:1390,y:978,width:170,index:0},{x:1298,y:1008,width:116,index:2},
];
