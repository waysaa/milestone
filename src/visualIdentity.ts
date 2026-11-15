import {appearanceFor,type World,type WorldElement} from './world.ts';
import type {ResidentState} from './simulation.ts';
import type {EnvironmentSnapshot} from './environment.ts';
import {stallKindForElement} from './marketCatalog.ts';
import {definition} from './catalog.ts';

export type VillagerRole='fisher'|'potter'|'weaver'|'farmer'|'cook'|'elder'|'herder'|'builder'|'forager';
export type HatKind='none'|'conical'|'straw'|'headscarf'|'hood'|'flowerCrown'|'furCap';
export type ToolKind='none'|'rod'|'staff'|'hoe'|'hammer'|'ladle'|'jar'|'basket';

export type VillagerLook={
 role:VillagerRole;
 skin:string;
 hair:string;
 tunic:string;
 accent:string;
 apron?:string;
 cloak?:string;
 hat:HatKind;
 tool:ToolKind;
 hairstyle:number;
 hasBeard:boolean;
 heightScale:number;
 widthScale:number;
 headScale:number;
};

const SKIN_PALETTE=['#e8c29e','#dcb088','#c9946b','#b47e58','#966444','#eecab0'] as const;
const HAIR_PALETTE=['#3b2820','#5b3c28','#855b39','#261d19','#d6ccb8','#6e5846','#9c7852'] as const;
const TUNIC_PALETTE=['#547864','#b86948','#4a6c8c','#c9994a','#8d617a','#748b4e','#9c7453','#687c94'] as const;
const ACCENT_PALETTE=['#e8b84b','#c94f43','#3c6e91','#7ba65a','#d98448','#9e6fa8','#e3d7bd','#569188'] as const;

/** Derive a distinctive character silhouette, occupation garb, and prop from live activity and appearance seed. */
export function villagerLook(element:WorldElement,state?:ResidentState,world?:World):VillagerLook{
 const base=appearanceFor(element.variant,element.archetypeId);
 const activity=state?.activity??element.activity??'rest';
 const target=state?.targetId?world?.elements.find(e=>e.id===state.targetId):undefined;
 const targetKind=target?.kind;
 let role:VillagerRole='forager';
 if(state?.paddling||['fish','angle','prepareFish','sortShells'].includes(activity)||['canoeLanding','fishingNet','fishTrap','fishWeir','fishingShelter','fishDryingHut','shellfishHut'].includes(targetKind??''))role='fisher';
 else if(['pottery','mold','mixDaub','chop','haft'].includes(activity)||['pottery','kilnHut','clayPit','stoneQuarry','toolHut','axeHut','brickDryingHut','daubHut','ochreWorkshop'].includes(targetKind??''))role='potter';
 else if(['weave','rope','net','braid','hang','wash'].includes(activity)||['loomHut','groundLoom','dyeWorkshop','baskets','ropeFrame','reedWorkshop','netMakingHut','sandalHut','clothesline'].includes(targetKind??''))role='weaver';
 else if(['cook','bake','smoke','grind','knead','brew'].includes(activity)||['fire','kitchen','earthOven','grainMill','doughHut','brewingHut','smokehouse','smokingRack','fermentingJars','saltHearth'].includes(targetKind??''))role='cook';
 else if(['feed','milk','strain'].includes(activity)||['corral','feeder','trough','sheep','cow','pig','horse','donkey','milkingHut','cheeseHut'].includes(targetKind??''))role='herder';
 else if(['plant','harvest','sow','water','mixSalve','crack','press'].includes(activity)||['vegetables','millet','wheat','rice','flax','hemp','gourd','taro','lotus','herbs','salveHut','orchard'].includes(targetKind??''))role='farmer';
 else if(base.archetype>=8||['meetingHouse','storyCircle','ritualPole'].includes(targetKind??''))role='elder';
 else if(['carve','assemble','split','fold'].includes(activity)||['woodYard','bowlHut','barkContainerHut','packFrameHut','boatRepair'].includes(targetKind??''))role='builder';

 const hatMap:Record<VillagerRole,HatKind>={
  fisher:'conical',
  farmer:element.variant%3===0?'flowerCrown':'straw',
  weaver:element.variant%2===0?'headscarf':'none',
  potter:'none',
  cook:'headscarf',
  elder:'none',
  herder:element.variant%2===0?'hood':'furCap',
  builder:'none',
  forager:element.variant%4===0?'hood':'none',
 };
 const toolMap:Record<VillagerRole,ToolKind>={
  fisher:activity==='fish'||activity==='angle'?'rod':'basket',
  potter:activity==='chop'||activity==='haft'?'hammer':'jar',
  weaver:'basket',
  farmer:['plant','sow','harvest'].includes(activity)?'hoe':'basket',
  cook:'ladle',
  elder:'staff',
  herder:'staff',
  builder:'hammer',
  forager:'none',
 };
 const apronMap:Partial<Record<VillagerRole,string>>={
  potter:'#c86e4a',
  cook:'#e5cfa5',
  builder:'#8c6244',
  farmer:'#758f55',
 };
 const cloakMap:Partial<Record<VillagerRole,string>>={
  elder:'#8f4a3f',
  herder:'#6f6653',
  weaver:ACCENT_PALETTE[(element.variant+2)%ACCENT_PALETTE.length],
 };

 return{
  role,
  skin:SKIN_PALETTE[base.skin%SKIN_PALETTE.length],
  hair:HAIR_PALETTE[base.hair%HAIR_PALETTE.length],
  tunic:TUNIC_PALETTE[(element.variant+base.cloth)%TUNIC_PALETTE.length],
  accent:ACCENT_PALETTE[(element.variant+base.archetype)%ACCENT_PALETTE.length],
  apron:apronMap[role],
  cloak:cloakMap[role],
  hat:hatMap[role],
  tool:toolMap[role],
  hairstyle:base.hairstyle,
  hasBeard:base.archetype===7||base.archetype===9,
  heightScale:base.height,
  widthScale:base.width,
  headScale:base.head,
 };
}

export type MaterialFamily='timber'|'plaster'|'thatch'|'moss'|'stone'|'hide'|'reed';
export type BuildingArchetype='leanTo'|'teepee'|'domeReed'|'earthCottage'|'longhouse'|'openPavilion'|'kiln'|'stilted'|'dyeFrame'|'mill'|'totem'|'stoneAltar'|'workshop'|'stall'|'pier'|'hearth'|'stoneWork';

export type BuildingVisualSpec={
 archetype:BuildingArchetype;
 primary:MaterialFamily;
 roofColor:string;
 wallColor:string;
 trimColor:string;
 accentColor:string;
 hasFire:boolean;
 hasSmoke:boolean;
 bannerColors?:string[];
};

const STALL_STRIPES:string[][]=[
 ['#c8564b','#f5ead4'],
 ['#3c6e91','#f4ebd9'],
 ['#d49438','#f6eedb'],
 ['#56845b','#f3ecd8'],
 ['#8a5a8c','#f5ead4'],
];

export function buildingVisual(e:WorldElement):BuildingVisualSpec{
 const k=e.kind;
 const stallKind=stallKindForElement(k);
 if(stallKind){
  const stripes=STALL_STRIPES[Math.abs(e.variant)%STALL_STRIPES.length];
  return{archetype:'stall',primary:'timber',roofColor:stripes[0],wallColor:'#8b5d3b',trimColor:stripes[1],accentColor:stripes[0],hasFire:k==='stallMeal',hasSmoke:false,bannerColors:stripes};
 }
 if(k==='shelter'){
  const style=e.variant%6;
  const specs:BuildingVisualSpec[]=[
   {archetype:'leanTo',primary:'timber',roofColor:'#789454',wallColor:'#8a5c3c',trimColor:'#593822',accentColor:'#d9a24b',hasFire:false,hasSmoke:false},
   {archetype:'teepee',primary:'hide',roofColor:'#eddcc0',wallColor:'#c99c6d',trimColor:'#7a482c',accentColor:'#b84f3d',hasFire:true,hasSmoke:true},
   {archetype:'domeReed',primary:'reed',roofColor:'#d8b664',wallColor:'#ba9450',trimColor:'#7a5832',accentColor:'#4c7a7c',hasFire:false,hasSmoke:true},
   {archetype:'earthCottage',primary:'moss',roofColor:'#698b4e',wallColor:'#dfd3ba',trimColor:'#7e8682',accentColor:'#e29642',hasFire:true,hasSmoke:true},
   {archetype:'longhouse',primary:'timber',roofColor:'#9c5b43',wallColor:'#835638',trimColor:'#4b2e1b',accentColor:'#dfaa4b',hasFire:true,hasSmoke:true},
   {archetype:'openPavilion',primary:'reed',roofColor:'#ccb06b',wallColor:'#8e6540',trimColor:'#5e4026',accentColor:'#568173',hasFire:false,hasSmoke:false},
  ];
  return specs[style];
 }
 if(e.landmark==='council'||k==='meetingHouse'){
  const d=e.landmarkDesign;
  if(d==='stone-court')return{archetype:'stoneAltar',primary:'stone',roofColor:'#8c9794',wallColor:'#d8cfb8',trimColor:'#5e6765',accentColor:'#e09a44',hasFire:true,hasSmoke:false};
  if(d==='round-house')return{archetype:'domeReed',primary:'timber',roofColor:'#8f593c',wallColor:'#d6c2a0',trimColor:'#563621',accentColor:'#df9e42',hasFire:true,hasSmoke:true};
  if(d==='hide-canopy')return{archetype:'teepee',primary:'hide',roofColor:'#f0dec0',wallColor:'#b87d52',trimColor:'#6b3f28',accentColor:'#c45342',hasFire:true,hasSmoke:true};
  return{archetype:'longhouse',primary:'timber',roofColor:'#8c523b',wallColor:'#764a2e',trimColor:'#452a18',accentColor:'#ebaa46',hasFire:true,hasSmoke:true};
 }
 if(e.landmark==='granary'||k==='communalGranary'||k==='granary'){
  if(e.landmarkDesign==='clay-silos')return{archetype:'kiln',primary:'plaster',roofColor:'#c4724a',wallColor:'#efe1c4',trimColor:'#855436',accentColor:'#d9a24b',hasFire:false,hasSmoke:false};
  if(e.landmarkDesign==='root-vault')return{archetype:'earthCottage',primary:'moss',roofColor:'#668a4d',wallColor:'#9b8a6b',trimColor:'#7e8682',accentColor:'#d8b35a',hasFire:false,hasSmoke:false};
  return{archetype:'stilted',primary:'reed',roofColor:'#dab35d',wallColor:'#b7894c',trimColor:'#613e24',accentColor:'#df963b',hasFire:false,hasSmoke:false};
 }
 if(e.landmark==='ritual'||k==='ritualPole'){
  if(['standing-stones','ancestor-cairn','stone-court'].includes(e.landmarkDesign??'')){
   return{archetype:'stoneAltar',primary:'stone',roofColor:'#919b97',wallColor:'#b2b8b1',trimColor:'#646c69',accentColor:'#e59740',hasFire:true,hasSmoke:false,bannerColors:['#c8564b','#3c6e91','#df9d36']};
  }
  return{archetype:'totem',primary:'timber',roofColor:'#7c4d31',wallColor:'#946240',trimColor:'#472b19',accentColor:'#c8564b',hasFire:k==='ritualPole',hasSmoke:false,bannerColors:['#c8564b','#3c6e91','#e4ad42']};
 }
 if(['kilnHut','earthOven','brickDryingHut','charcoalPit','fermentingJars'].includes(k)){
  return{archetype:'kiln',primary:'plaster',roofColor:'#c96f4a',wallColor:'#efe2c8',trimColor:'#7d4c33',accentColor:'#ff9138',hasFire:['kilnHut','earthOven','charcoalPit'].includes(k),hasSmoke:['kilnHut','earthOven','charcoalPit'].includes(k)};
 }
 if(['dyeWorkshop','loomHut','clothesline','groundLoom','hideHut','drying'].includes(k)){
  return{archetype:'dyeFrame',primary:'timber',roofColor:'#c2a46c',wallColor:'#855a3b',trimColor:'#523520',accentColor:'#3c6e91',hasFire:false,hasSmoke:false,bannerColors:k==='hideHut'||k==='drying'?['#d6b385','#ba8a5c','#efe0c3']:['#3b638f','#df9d36','#c8564b']};
 }
 if(['grainMill','threshingFloor','doughHut','oilPressHut'].includes(k)){
  return{archetype:'mill',primary:'timber',roofColor:'#d2ad62',wallColor:'#986d48',trimColor:'#5b3c24',accentColor:'#ece1c6',hasFire:false,hasSmoke:false};
 }
 if(['fire','storyCircle','saltHearth'].includes(k)){
  return{archetype:'hearth',primary:'stone',roofColor:'#8e948f',wallColor:'#7a5136',trimColor:'#585e5a',accentColor:'#ff9338',hasFire:true,hasSmoke:true};
 }
 if(['canoeLanding','ferryShelter','boatRepair'].includes(k)){
  return{archetype:'pier',primary:'timber',roofColor:'#b7955b',wallColor:'#895c3c',trimColor:'#553620',accentColor:'#4e8e91',hasFire:false,hasSmoke:false};
 }
 if(['waterSteps','laundry','stoneQuarry','rockShelter','stoneWall'].includes(k)){
  return{archetype:'stoneWork',primary:'stone',roofColor:'#97a19e',wallColor:'#b4bbb4',trimColor:'#646c6a',accentColor:'#599e9f',hasFire:false,hasSmoke:false};
 }
 if(['smokehouse','fishDryingHut','smokingRack'].includes(k)){
  return{archetype:'workshop',primary:'timber',roofColor:'#78543d',wallColor:'#644533',trimColor:'#432c1e',accentColor:'#9bbcd1',hasFire:true,hasSmoke:true};
 }
 const def=definition(k);
 const roofChoices=['#c46c49','#6b8f55','#d2ab5c','#8b5b3e','#4d7a82'];
 const wallChoices=['#eadbc0','#8c5f3f','#b89d72','#969d94'];
 const idx=Math.abs(k.split('').reduce((n,c)=>n*31+c.charCodeAt(0),0)+e.variant);
 return{
  archetype:'workshop',
  primary:def.group==='building'?'timber':'plaster',
  roofColor:roofChoices[idx%roofChoices.length],
  wallColor:wallChoices[idx%wallChoices.length],
  trimColor:'#4d311d',
  accentColor:ACCENT_PALETTE[idx%ACCENT_PALETTE.length],
  hasFire:['kitchen','brewingHut','ochreWorkshop'].includes(k),
  hasSmoke:['kitchen','brewingHut'].includes(k),
 };
}

export type SceneAtmosphere={
 sunColor:string;
 sunIntensity:number;
 ambientColor:string;
 ambientIntensity:number;
 skyTop:string;
 skyBottom:string;
 shadowTint:string;
 fireStrength:number;
 goldenMix:number;
 nightMix:number;
 rain:number;
};

/** Coherent daylight, golden sunrise/sunset, twilight, and rain lighting shared across engines. */
export function sceneAtmosphere(env:EnvironmentSnapshot):SceneAtmosphere{
 const h=env.hour;
 const dawn=Math.max(0,1-Math.abs(h-6.3)/1.8);
 const dusk=Math.max(0,1-Math.abs(h-18.0)/1.9);
 const goldenMix=Math.max(dawn,dusk)*(1-env.rain*.7);
 const day=Math.max(0,Math.min(1,env.daylight*1.15));
 const nightMix=Math.max(0,Math.min(1,1-day*1.25));
 const cloudy=env.weather==='cloudy'?.35:env.rain>0?.55:0;

 const sunColor=goldenMix>.25?'#ffae57':nightMix>.65?'#8ca7d6':cloudy>.2?'#e7ebdf':'#fff3d6';
 const sunIntensity=(0.45+day*1.15)*(1-cloudy*.42)+goldenMix*.45;
 const ambientColor=goldenMix>.25?'#b99bc4':nightMix>.65?'#445a88':cloudy>.2?'#9bb2a6':'#9ec4ba';
 const ambientIntensity=0.58+day*0.42-nightMix*0.24;
 const skyTop=nightMix>.6?'#1d2948':goldenMix>.3?'#7a6a8e':cloudy>.2?'#7f9596':'#62a6be';
 const skyBottom=nightMix>.6?'#30446c':goldenMix>.3?'#f5be78':cloudy>.2?'#b5c4bc':'#cde2d8';
 const shadowTint=nightMix>.6?'#18223d':goldenMix>.3?'#5e4661':'#3f5c4e';
 const fireStrength=Math.min(1,0.35+nightMix*0.9+goldenMix*0.35+env.rain*0.2);
 return{sunColor,sunIntensity,ambientColor,ambientIntensity,skyTop,skyBottom,shadowTint,fireStrength,goldenMix,nightMix,rain:env.rain};
}
