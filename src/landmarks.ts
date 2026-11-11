import type {WorldElement} from './world.ts';
import {hash} from './random.ts';
export const LANDMARKS={council:{kind:'meetingHouse',at:12,index:0,width:5.2,radius:2.55,label:'议事大屋'},granary:{kind:'communalGranary',at:48,index:1,width:5,radius:2.45,label:'公共谷仓'},ritual:{kind:'ritualPole',at:96,index:2,width:5.1,radius:2.5,label:'祭仪庭院'}} as const;
export type LandmarkRole=keyof typeof LANDMARKS;
export const MAX_LANDMARKS=3;
export const LANDMARK_DESIGNS=[
 {id:'council-original',role:'council',atlas:'landmarks',index:0,width:4.2,label:'议事大屋'},
 {id:'granary-original',role:'granary',atlas:'landmarks',index:1,width:4.7,label:'公共谷仓'},
 {id:'ritual-original',role:'ritual',atlas:'landmarks',index:2,width:4,label:'祭仪庭院'},
 {id:'reed-hall',role:'council',atlas:'landmarkVariants',index:0,label:'双翼苇议棚'},
 {id:'round-house',role:'council',atlas:'landmarkVariants',index:1,label:'树皮圆议屋'},
 {id:'hide-canopy',role:'council',atlas:'landmarkVariants',index:2,label:'兽皮大会棚'},
 {id:'stone-court',role:'council',atlas:'landmarkVariants',index:3,label:'层石议事庭'},
 {id:'branch-arbor',role:'council',atlas:'landmarkVariants',index:4,label:'编枝会客亭'},
 {id:'basket-store',role:'granary',atlas:'landmarkVariants',index:5,label:'架篮公仓'},
 {id:'clay-silos',role:'granary',atlas:'landmarkVariants',index:6,label:'陶廪粮院'},
 {id:'reed-barn',role:'granary',atlas:'landmarkVariants',index:7,label:'苇顶大粮棚'},
 {id:'root-vault',role:'granary',atlas:'landmarkVariants',index:8,label:'坡土根窖'},
 {id:'harvest-house',role:'granary',atlas:'landmarkVariants',index:9,label:'收获磨谷庭'},
 {id:'standing-stones',role:'ritual',atlas:'landmarkVariants',index:10,label:'双石纪念门'},
 {id:'ancestor-cairn',role:'ritual',atlas:'landmarkVariants',index:11,label:'先民叠石台'},
 {id:'reed-circle',role:'ritual',atlas:'landmarkVariants',index:12,label:'苇屏祈愿庭'},
 {id:'ceremonial-hearth',role:'ritual',atlas:'landmarkVariants',index:13,label:'共火礼棚'},
 {id:'grove-arch',role:'ritual',atlas:'landmarkVariants',index:14,label:'双柳结枝门'},
] as const;
export type LandmarkDesign=typeof LANDMARK_DESIGNS[number]['id'];
export function chooseLandmarkDesign(role:LandmarkRole,seed:number):LandmarkDesign{const pool=LANDMARK_DESIGNS.filter(d=>d.role===role);return pool[(seed>>>0)%pool.length].id;}
export function landmarkFor(e:Pick<WorldElement,'landmark'>&Partial<Pick<WorldElement,'landmarkDesign'>>){if(!e.landmark)return;const design=LANDMARK_DESIGNS.find(d=>d.id===e.landmarkDesign&&d.role===e.landmark)??LANDMARK_DESIGNS.find(d=>d.role===e.landmark)!;return{...LANDMARKS[e.landmark],...design};}
export function savedLandmarkDesign(e:WorldElement){return e.landmark?(e.landmarkDesign??chooseLandmarkDesign(e.landmark,hash(e.id))):undefined;}
export const LANDMARK_INTERACTION_ART=[{contact:{x:0,y:-.085},handHeight:0,standX:0},{contact:{x:.13,y:-.12},handHeight:.3,standX:0},{contact:{x:0,y:-.1},handHeight:0,standX:0}] as const;
export const LANDMARK_VARIANT_INTERACTION_ART=Array.from({length:15},(_,i)=>({contact:{x:[0,.08,0,0,0,.06,0,0,0,.04,0,0,0,0,0][i],y:-.045},handHeight:i>=5&&i<10?.18:0,standX:0}));
