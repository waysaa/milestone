import {paintIllustratedWater} from './illustratedWater';
import {illustratedFenceSegments,paintIllustratedFence} from './illustratedFence';
import {paintIllustratedCrop} from './illustratedCrop';
import {illustratedBridgeView,paintIllustratedBridge} from './illustratedBridge';
import {paintWindmillRotor} from './medievalMotion';
import {medievalStructure,MEDIEVAL_DESIGNS,medievalStallStyle} from './medievalArt';
import {sampleMedievalTraffic} from './medievalTransport';
import {markedElement,markerPosition,markerRadius,type SceneLocator} from './sceneLocator';
import {communalStyle} from './homeAppearance';
import {buildingPalette} from './buildingPalette';
import {landmarkFor} from './landmarks';
import {structureArt} from './structureArt';
import {structureRaster} from './structureRaster';
import {spriteRaster} from './spriteRaster';
import {spriteVisible} from './spriteBounds';
import {overviewSpan} from './worldPlan';
import {dockSurfaces} from './waterfront';
import {EXPANSION_ART_KINDS} from './expansionArt';
import {EXPANSION_GOODS} from './expansionCatalog';
import {STALL_KINDS,stallKindForElement,type StallKind} from './marketCatalog';
import {pixelResidentPlacement} from './pixelResidentPlacement';
import {pixelBridgeView} from './pixelBridgeView';
import {paintPixelBridge} from './pixelBridge';
import {definition,isAnimal,isField,isCrossing,type ElementKind} from './catalog';
import {elementBoundary,elementName,elementRadius,capacity,type World,type WorldElement} from './world';
import {woodlandSpriteIndex} from './elementSprite';
import {sceneryName} from './sceneInfo';
import {groundHeight,waterDistance,type Point} from './terrain';
import {groundPlane,planePoint,fromPlane,screenPoint,preciseScreenPoint} from './pixelProjection';
export {screenPoint} from './pixelProjection';
import {activeLinks,activeSettlements} from './settlement';
import {isMainVillage,sampleWaterway} from './mainVillageWorld';
import {environmentAt} from './environment';
import {pointInside,transformPolygon,edgeDistance} from './footprints';
import {random,hash} from './random';
import {onBridge} from './navigation';
import type {VillageRuntime} from './villageRuntime';
import {MainVillageSimulation} from './mainVillageSimulation';
import {LivingVillageSimulation} from './livingSimulation';
import type {PixelAssets,AtlasName,Sprite} from './pixelAssets';
import {PixelTerrain,paintSprite} from './pixelTerrain';
import {PixelAtmosphere,paintEffect} from './pixelAtmosphere';
import {STRUCTURE_FRAMES,EFFECT_FRAMES,shelterSpriteIndex,LIVING_FACILITIES,LIVING_OBJECTS,LIVING_CROPS} from './pixelStructures';
import {getActorFrame,type PixelActors} from './pixelActors';
import {actorPlate,paintActorSprite} from './pixelActorPaint';
import {getAnimalFrame,type PixelAnimals} from './pixelAnimals';
import {marketsFor,MARKET_NAMES,MARKET_GOODS} from './markets';
import {GOODS_NAMES} from './goods';
import {fieldLayout} from './fieldWork';
import {interactionSpace} from './interactionSpaces';
export type PixelCamera={x:number;y:number;scale:number;width:number;height:number};
export type Hit={id:string;left:number;top:number;right:number;bottom:number;title:string;detail:string};
type Draw={depth:number;pass?:number;run:()=>void};
// Authored doorstep registration in each complete shelter image, measured from its cutout.
const SHELTER_DOORS=[ [.47,.94],[.67,.94],[.61,.94],[.57,.94],[.29,.94],[.50,.94], [.44,.94],[.74,.94],[.29,.94],[.41,.94],[.24,.94],[.50,.94], [.45,.94],[.21,.94],[.62,.94],[.38,.94],[.28,.94],[.50,.94] ];
const buildingKinds=['shelter0','shelter1','shelter2','shelter3','shelter4','shelter5','granary','kilnHut','loomHut','kitchen','meetingHouse','toolHut','healingHut','hideHut','grindingStone','pottery','smokingRack','drying','baskets','retiredMachine','laundry','clothesline','canoe','fire'];
const buildings=Object.fromEntries(buildingKinds.map((k,i)=>[k,i]));
const dockFrames=new WeakMap<Sprite,Sprite>();
function dockFrame(source:Sprite){let frame=dockFrames.get(source);if(!frame){frame={...source,ax:source.x+source.w*.5,ay:source.y+source.h*.66};dockFrames.set(source,frame);}return frame;}
const props:Partial<Record<ElementKind,number>>={gate:1,waterSteps:2,fishTrap:3,fallenLog:4,stoneWall:5,toolRack:11,stones:13,feeder:8,trough:2,haystack:8,bedding:8,ropeFrame:9,scrapingBeam:10,mortar:11,fishWeir:0,fishingNet:10,boatRepair:18,flume:18,irrigation:18,hollowStump:4,birdNest:21,rockShelter:23};
const lifeProps:Partial<Record<ElementKind,number>>={trough:0,feeder:1,waterSteps:2,earthOven:3,irrigation:4,flume:5,fishingNet:6,boatRepair:7,mortar:8,toolRack:9,scrapingBeam:10,groundLoom:11,fishWeir:12,bedding:13,hollowStump:14,birdNest:15,rockShelter:16,stones:17};
const plants:Partial<Record<ElementKind,number>>={flowers:13,herbs:13,berries:11,hazel:11,mushrooms:15,reeds:12,bamboo:10,fern:14,moss:14};
export function fitPixelCamera(world:World,width:number,height:number,close:boolean,focusId:string,recent:string|null):PixelCamera{
 const site=world.settlements.find(s=>s.id===focusId)??world.settlements[0],market=marketsFor(world).find(m=>m.id===focusId),event=world.events.find(e=>e.id===recent);let target=groundPlane(close&&event?event.focus:market?.center??site.center,world.seed),span=market?13:isMainVillage(world)?20:19;
 if(world.plan?.frame.layout==='watershed'){if(!close){target={...world.plan.center};span=overviewSpan(world.plan.frame,width,height);}else span=world.era==='medieval'?18:market?14:22;return{x:target.x,y:target.y,scale:height/span,width,height};}
 if(world.plan&&world.plan.frame.width<=40&&world.plan.frame.height<=25){const p=world.plan;if(!close||focusId===world.settlements[0].id&&!event){target={x:p.center.x,y:p.center.y+.85};span=Math.max(p.frame.height+(close?6.5:10),(p.frame.width+(close?4:7))/(width/height));}else span=market?13:17;return{x:target.x,y:target.y,scale:height/span,width,height};}
 if(!close&&world.plan){target={...world.plan.center};span=Math.max(world.plan.frame.height+6,(world.plan.frame.width+8)/(width/height));}else if(!close){const points=[...world.elements,...marketsFor(world).flatMap(m=>m.stalls),...activeLinks(world).flatMap(l=>l.points)].map(p=>groundPlane(p,world.seed)),xs=points.map(p=>p.x),ys=points.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);target={x:(minX+maxX)/2,y:(minY+maxY)/2};span=Math.max(30,(maxY-minY+7)*height/Math.max(150,height-100),(maxX-minX+9)/(width/height));}
 return{x:target.x,y:target.y,scale:height/span,width,height};
}

function polygon(ctx:CanvasRenderingContext2D,points:{x:number;y:number}[]){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();}
export class PixelPainter{
 hits:Hit[]=[];activity:{id:string;action:string;direction:string;phase:number;cargo?:string;x:number;z:number;mode:string}[]=[];private draws:Draw[]=[];private shadows:(()=>void)[]=[];private lightEmitters:{x:number;y:number;groundX?:number;groundY?:number;strength?:number}[]=[];private terrain:PixelTerrain;readonly atmosphere:PixelAtmosphere;
 constructor(readonly assets:PixelAssets,readonly actors:PixelActors,readonly animals:PixelAnimals){this.terrain=new PixelTerrain(assets);this.atmosphere=new PixelAtmosphere(assets);}
 warmBridges(ctx:CanvasRenderingContext2D,world:World,cameras:PixelCamera[]){for(const camera of cameras)for(const b of world.bridges){if(world.era==='medieval'){const v=illustratedBridgeView(b,camera,world.seed);for(const front of[false,true])paintIllustratedBridge(ctx,v,camera.scale,front);continue;}const v=pixelBridgeView(b,camera,world.seed,this.assets.livingCrossings.frames);for(const front of [false,true])paintPixelBridge(ctx,v.frame,v.chosen.flip,v.rotation,v.ratio,{x:0,y:0},b.rise??0,camera.scale,front);}}
 get terrainStats(){return this.terrain.stats;}

 readonly drawStats={terrainMs:0,layoutMs:0,shadowMs:0,spriteMs:0,atmosphereMs:0,draws:0};
 private preparing=false;private spritesOnly=false;
 warmSprites(...args:Parameters<PixelPainter['draw']>){this.spritesOnly=true;try{this.draw(...args);}finally{this.spritesOnly=false;}}
 prepare(...args:Parameters<PixelPainter['draw']>){this.preparing=true;try{this.draw(...args);}finally{this.preparing=false;}}
 draw(ctx:CanvasRenderingContext2D,world:World,runtime:VillageRuntime,camera:PixelCamera,recent:string|null,reduced:boolean,wallTime:number,locator?:SceneLocator){
  const frameStart=performance.now(),env=environmentAt(world.environment,world.seed),time=runtime.simulation.time,animationTime=runtime.animationTime;if(!this.spritesOnly)this.terrain.draw(ctx,world,camera,this.preparing);const terrainEnd=performance.now();if(this.preparing)return;ctx.imageSmoothingEnabled=world.era==='medieval';this.hits=[];this.draws=[];this.shadows=[];this.activity=[];this.lightEmitters=[];
  if(world.era==='medieval')paintIllustratedWater(ctx,camera,world.seed,this.terrain.waterPoints,animationTime,reduced);else{this.atmosphere.water(ctx,camera,world,this.terrain.waterPoints,animationTime,reduced);this.atmosphere.dapple(ctx,camera,world,animationTime,reduced);}
  type Options={pass?:number;actor?:boolean;grounded?:boolean;flip?:boolean;height?:number;depth?:number;filter?:string;element?:WorldElement;detail?:string;offset?:{x:number;y:number};shadow?:boolean;contact?:boolean;before?:(p:{x:number;y:number},width:number)=>void;after?:(p:{x:number;y:number},width:number)=>void;alpha?:number;title?:string;id?:string;emitter?:boolean};
  const drawFrame=(source:Sprite|undefined,point:Point,width:number,options:Options={})=>{if(!source)return;const original=options.grounded?structureRaster(source,width/camera.scale):source,frame=options.actor?original:spriteRaster(original,width),projected=preciseScreenPoint(point,camera,world.seed,options.height),p={x:source.smooth?projected.x+(options.offset?.x??0):Math.round(projected.x+(options.offset?.x??0)),y:source.smooth?projected.y+(options.offset?.y??0):Math.round(projected.y+(options.offset?.y??0))};if(!spriteVisible(frame,p,width,camera,options.flip))return;
   if(options.shadow!==false)this.shadows.push(()=>{const stable=options.actor?actorPlate(frame,width):undefined;this.atmosphere.shadow(ctx,stable?.sprite??frame,p,stable?.drawWidth??width,env,options.flip,options.grounded);if(options.grounded)this.atmosphere.foundation(ctx,frame,p,width,env,options.flip);});if(options.contact)this.shadows.push(()=>this.atmosphere.contact(ctx,p,camera.scale,env));
   this.draws.push({pass:options.pass,depth:options.depth??projected.y+(options.offset?.y??0),run:()=>{const e=options.element,born=(e?.id??options.id)?runtime.birthTimes.get((e?.id??options.id)!):undefined,age=born===undefined?2:runtime.simulation.time-born,entrance=reduced||((runtime.simulation instanceof MainVillageSimulation||runtime.simulation instanceof LivingVillageSimulation)&&runtime.simulation.paused)||age>=1?1:Math.max(.05,1-Math.pow(1-age,3)+Math.sin(age*Math.PI)*.07),rect=(()=>{const targetWidth=options.actor?actorPlate(frame,width*entrance).drawWidth:width*entrance;ctx.save();ctx.globalAlpha=options.alpha??1;options.before?.(p,targetWidth);const lit=frame.smooth?frame:this.atmosphere.surface(frame,env,e&&!frame.smooth&&!e.medievalStyle&&!e.landmark&&['home','building'].includes(definition(e.kind).group)?buildingPalette(e):undefined),bounds=options.actor?paintActorSprite(ctx,lit,p,targetWidth,options.flip,options.filter):paintSprite(ctx,lit,p,targetWidth,options.flip,options.filter);options.after?.(p,targetWidth);ctx.restore();return bounds;})();
    if(e||options.id)this.hits.push({id:e?.id??options.id!,...rect,title:options.title??elementName(e!),detail:options.detail??(e?.kind==='shelter'?`已入住 ${world.elements.filter(p=>p.homeId===e.id).length} 人 / 可住 ${capacity(e)} 人`:`${definition(e!.kind).label} · ${world.settlements.find(s=>s.id===e!.settlementId)?.name??''}`)});
    if(world.era!=='medieval'&&options.grounded&&e&&e.kind!=='fire'&&waterDistance(e.x,e.z,world.seed)>.8)this.atmosphere.baseGrass(ctx,frame,p,width,camera.scale,hash(e.id),env,options.flip);
    if(e?.kind==='shelter'&&!frame.smooth){
     const anchor=SHELTER_DOORS[shelterSpriteIndex(e.variant,e.model)],r=width/frame.baseW,door={x:p.x+((frame.entranceX??frame.x+frame.w*anchor[0])-frame.ax)*r,y:p.y+((frame.entranceY??frame.y+frame.h*anchor[1])-frame.ay)*r},x=door.x+camera.scale*.12,y=door.y-camera.scale*.06;ctx.save();ctx.fillStyle='#8f6248';ctx.fillRect(Math.round(x)-2,Math.round(y),4,2);ctx.fillStyle='#c29160';ctx.fillRect(Math.round(x)-1,Math.round(y)-1,3,1);ctx.restore();this.lightEmitters.push({x,y:y-1,groundX:door.x,groundY:door.y,strength:.52});
    }
    if(world.era!=='medieval'&&e?.improvement&&!isCrossing(e.kind)){const detail=this.assets.livingWoodland.frames[3+e.improvement%3],at=screenPoint({x:e.x+.5,z:e.z+.3},camera,world.seed);paintSprite(ctx,detail,at,camera.scale*.45);}
    if(options.emitter){const ratio=width/frame.baseW,fire=frame.fireX!==undefined,smoke=frame.chimneyX!==undefined,ex=smoke?frame.chimneyX!:frame.fireX??frame.ax,ey=smoke?frame.chimneyY!:frame.fireY??frame.ay;const at={x:p.x+(options.flip?-1:1)*(ex-frame.ax)*ratio,y:p.y+(ey-frame.ay)*ratio};if(fire)this.lightEmitters.push({x:p.x+(frame.fireX!-frame.ax)*ratio,y:p.y+(frame.fireY!-frame.ay)*ratio});if(fire&&smoke){this.atmosphere.hearth(ctx,{x:p.x+(frame.fireX!-frame.ax)*ratio,y:p.y+(frame.fireY!-frame.ay)*ratio},camera.scale,world,animationTime,reduced,true,false,e?.variant??0);}this.atmosphere.hearth(ctx,at,camera.scale,world,animationTime,reduced,fire&&!smoke,smoke,e?.variant??0);}
    if(e&&['smokehouse','charcoalPit','saltHearth'].includes(e.kind)){const at={x:p.x+width*.04,y:p.y-width*.16};this.lightEmitters.push({...at,groundX:p.x,groundY:p.y,strength:.7});}
   }});
  };
  const sprite=(name:AtlasName,index:number,point:Point,width:number,options:Options={})=>drawFrame(this.assets[name].frames[index],point,width,options);
  const foliage=env.visualSeason===2?'sepia(.5) saturate(1.3) hue-rotate(345deg)':env.visualSeason===1?'saturate(1.05) brightness(.95)':'none';
  // Fade each complete tree, including its trunk and root detail, to reveal life behind it.
  const simpleActors=this.actors[0]?.metadata.version===3,actorPlacements=new Map([...runtime.simulation.actors.values()].filter(a=>!a.inside).map(a=>[a.id,pixelResidentPlacement(world,a,camera,simpleActors)])),visibleActors=[...runtime.simulation.actors.values()].filter(a=>!a.inside&&!a.seated),visiblePeople=visibleActors.map(a=>actorPlacements.get(a.id)!.screen);
  for(const a of visibleActors){const target=a.mode==='work'?world.elements.find(e=>e.id===a.targetId):undefined;if(target)visiblePeople.push(preciseScreenPoint(target,camera,world.seed));}
  for(const e of world.elements.filter(e=>e.landmark)){const p=preciseScreenPoint(e,camera,world.seed),half=landmarkFor(e)!.width*camera.scale*.23;visiblePeople.push(p,{x:p.x-half,y:p.y},{x:p.x+half,y:p.y});}
  const crownAlpha=(frame:Sprite,at:Point,width:number)=>{const p=preciseScreenPoint(at,camera,world.seed),ratio=width/frame.baseW,left=p.x+(frame.x-frame.ax)*ratio,right=left+frame.w*ratio,top=p.y+(frame.y-frame.ay)*ratio,bottom=p.y-camera.scale*.15;let alpha=1;for(const a of visiblePeople){const head=a.y-camera.scale*.65;if(a.y>=p.y||a.x<=left||a.x>=right||head<=top||head>=bottom)continue;const edge=Math.min(a.x-left,right-a.x,head-top,bottom-head);alpha=Math.min(alpha,1-.88*Math.min(1,edge/(camera.scale*.35)));}return alpha;};
  for(const t of world.scenery){if(world.era==='medieval'){const index=t.botany==='flower'?4:t.species===5?5:t.species>=10?2:t.species%5===3?3:t.species%2;const width=camera.scale*t.scale*(index===4?1.35:3.0),frame=this.assets.illustratedNature.frames[index];sprite('illustratedNature',index,t,width,{filter:foliage,alpha:index===4?1:crownAlpha(frame,t,width),id:t.id,title:sceneryName(t),detail:'初始景观'});continue;}if(t.botany==='flower'){sprite('garden',4+t.species,t,camera.scale*t.scale*1.4,{shadow:false,filter:foliage,id:t.id,title:sceneryName(t),detail:'初始景观'});continue;}const at=screenPoint(t,camera,world.seed),width=3.45*t.scale*camera.scale;if(at.x< -width||at.x>camera.width+width||at.y< -width||at.y>camera.height+width||waterDistance(t.x,t.z,world.seed)<.25)continue;const flowering=t.species>=10,index=flowering?t.species-10:t.model*10+t.species,atlas=flowering?'garden':'natureVariants';sprite(atlas,index,t,width,{filter:world.profile==='living'&&foliage==='none'?['hue-rotate(10deg) saturate(.85)','hue-rotate(18deg) saturate(.78)','saturate(.85)'][t.species%3]:foliage,alpha:crownAlpha(this.assets[atlas].frames[index],t,width),id:t.id,title:sceneryName(t),detail:'初始景观',before:p=>this.atmosphere.root(ctx,p,camera.scale*t.scale,hash(t.id)),after:p=>this.atmosphere.root(ctx,p,camera.scale*t.scale,hash(t.id),true,env)});}
  for(const e of world.elements){
   const scale=camera.scale,kind=e.kind;if(kind==='person'||kind==='cargoCanoe'&&runtime.simulation.boats.has(e.id))continue;
   if(!isAnimal(kind)){const at=screenPoint(e,camera,world.seed),margin=scale*Math.max(4,elementRadius(e)*2);if(at.x< -margin||at.x>camera.width+margin||at.y< -margin||at.y>camera.height+margin)continue;}
   if(world.era==='medieval'&&['flowers','fern','moss','berries','hazel'].includes(kind)){sprite('illustratedNature',4,e,scale*(kind==='hazel'?1.4:1.05),{element:e,filter:foliage});continue;}
   if(isField(kind)){
    const boundary=e.boundary,xs=boundary.map(p=>p.x),zs=boundary.map(p=>p.z),index=['rice'].includes(kind)?18:['millet','wheat','flax','hemp'].includes(kind)?17:['gourd','taro','lotus'].includes(kind)?19:16;
    const grain=['rice','millet','wheat','flax','hemp'].includes(kind);for(const [i,p]of fieldLayout(e).crops.entries()){if(world.era==='medieval'){const at=preciseScreenPoint(p,camera,world.seed);this.draws.push({depth:at.y,run:()=>paintIllustratedCrop(ctx,at,scale,kind,i)});continue;}sprite(kind==='herbs'?'floweringHerbs':'livingCrops',kind==='herbs'?(hash(e.id)+i%2)%6:LIVING_CROPS[kind as keyof typeof LIVING_CROPS]??0,p,scale*(kind==='herbs'?1.05:kind==='flax'?.86:kind==='gourd'?1.15:grain?.71:.79),{filter:'none',shadow:false});}
    if(world.era!=='medieval'&&e.improvement){const p=transformPolygon([{x:boundary[0].x*.65,z:boundary[0].z*.65}],e,e.rotation)[0];sprite('livingWoodland',3+e.improvement%3,p,scale*.65,{shadow:false});}
    const p=screenPoint(e,camera,world.seed);this.hits.push({id:e.id,left:p.x-scale*1.2,right:p.x+scale*1.2,top:p.y-scale*.7,bottom:p.y+scale*.6,title:elementName(e),detail:'沿着保存的田界种植，村民在这里劳作，再沿小径运走收成。'});continue;
   }
   if(kind==='orchard'||kind==='willow'){if(world.era==='medieval'){const index=kind==='willow'?5:2,width=scale*2.7;sprite('illustratedNature',index,e,width,{element:e,filter:foliage,alpha:crownAlpha(this.assets.illustratedNature.frames[index],e,width)});continue;}const index=e.model*10+(kind==='willow'?5:e.variant%3===1?9:8),width=scale*2.7;sprite('natureVariants',index,e,width,{element:e,filter:foliage,alpha:crownAlpha(this.assets.natureVariants.frames[index],e,width),before:p=>this.atmosphere.root(ctx,p,scale,hash(e.id)),after:p=>this.atmosphere.root(ctx,p,scale,hash(e.id),true,env)});continue;}
   if(isAnimal(kind)){const a=runtime.animals.get(e.id),at=a??e,frame=getAnimalFrame(this.animals,{kind,facing:a?.facing??e.rotation,time,walking:a?.walking??false,seed:e.variant,reducedMotion:reduced,night:env.night,feeding:!!a&&a.step%3===0,behavior:a?.behavior,actionTime:a?.actionTime,gait:a?.gait});drawFrame(frame,at,scale*1.3,{element:e,flip:frame?.flip,actor:true,before:frame?(p,w)=>this.atmosphere.contact(ctx,{x:p.x,y:p.y+(frame.supportOffset?.y??0)*w/frame.baseW},scale*1.2,env):undefined});continue;}
   if(world.era==='medieval'&&['corral','gardenFence','stoneWall'].includes(kind)){
    for(const segment of illustratedFenceSegments(e,camera,world.seed))this.draws.push({depth:segment.depth,run:()=>{paintIllustratedFence(ctx,segment,scale);this.hits.push({id:e.id,...segment.bounds,title:kind==='stoneWall'?'石砌矮墙':kind==='corral'?'木栏畜圈':'菜园木篱',detail:'沿保存的真实边界建造，保留原有活动范围。'});}});continue;
   }
   if(kind==='corral'||kind==='gardenFence'){
    if(e.improvement)sprite('livingWoodland',3+e.improvement%3,e.access,scale*.65,{shadow:false});
    const poly=elementBoundary(e),frames=this.assets.fences.frames;
    for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],distance=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.round(distance/1.05));
     for(let j=0;j<n;j++){const aa={x:a.x+(b.x-a.x)*j/n,z:a.z+(b.z-a.z)*j/n},bb={x:a.x+(b.x-a.x)*(j+1)/n,z:a.z+(b.z-a.z)*(j+1)/n},ap=screenPoint(aa,camera,world.seed),bp=screenPoint(bb,camera,world.seed),reversed=bp.x<ap.x,from=reversed?bp:ap,to=reversed?ap:bp,angle=Math.atan2(to.y-from.y,to.x-from.x),gate=kind==='corral'&&i===0&&j===0,start=gate?4:kind==='gardenFence'?8:0,choice=frames.slice(start,start+4).filter(s=>Math.abs((s.endB?.x??0)-(s.endA?.x??0))>24).reduce((best,s)=>Math.abs((s.screenAngle??0)-angle)<Math.abs((best.screenAngle??0)-angle)?s:best,frames[start]),ea=choice.endA!,eb=choice.endB!,sx=eb.x-ea.x;
      if(Math.abs(sx)<1)continue;const upright=camera.scale*(kind==='gardenFence'?.33:.43)/Math.max(60,Math.min(ea.y,eb.y)-choice.y),ax=(to.x-from.x)/sx,by=(to.y-from.y-upright*(eb.y-ea.y))/sx,depth=(preciseScreenPoint(aa,camera,world.seed).y+preciseScreenPoint(bb,camera,world.seed).y)/2;
      this.draws.push({depth,run:()=>{ctx.save();ctx.translate(from.x,from.y);ctx.transform(ax,by,0,upright,0,0);ctx.drawImage(choice.image,choice.x,choice.y,choice.w,choice.h,choice.x-ea.x,choice.y-ea.y,choice.w,choice.h);ctx.restore();this.hits.push({id:e.id,left:Math.min(ap.x,bp.x)-8,right:Math.max(ap.x,bp.x)+8,top:Math.min(ap.y,bp.y)-camera.scale*.5,bottom:Math.max(ap.y,bp.y)+6,title:elementName(e),detail:'连续的编枝围栏，牲畜活动范围与实际畜栏边界一致。'});}});
     }
    }continue;
   }
   if(kind==='canoeLanding')continue;
   if(isCrossing(kind)){if(e.improvement)sprite('livingWoodland',3+e.improvement%3,e.access,scale*.65,{shadow:false});continue;}
   const medieval=medievalStructure(e);if(medieval&&!stallKindForElement(kind)){
    if(e.medievalStyle==='windmill'&&!this.assets[medieval.atlas].frames[medieval.index]?.smooth){
     const rotor=structureRaster(this.assets.medievalMotion.frames[1],medieval.width);
     sprite('medievalMotion',0,e,scale*medieval.width,{element:e,grounded:true,title:medieval.name,after:(p,width)=>{const lit=this.atmosphere.surface(spriteRaster(rotor,width),env);paintWindmillRotor(ctx,lit,p,width,animationTime,reduced);}});
    }else sprite(medieval.atlas,medieval.index,e,scale*medieval.width,{element:e,grounded:true,title:medieval.name});
    continue;
   }
   const woodland=woodlandSpriteIndex(kind,e.variant);
   if(woodland!==undefined){sprite('livingWoodland',woodland,e,scale*(kind==='bamboo'?2.4:kind==='reeds'?1.55:kind==='flowers'?1.65:1.55),{element:e,flip:e.model===1});continue;}
   if(stallKindForElement(kind))continue;
   const art=structureArt(e);if(art){sprite(art.atlas,art.index,e,scale*art.width,{element:e,grounded:true,flip:art.flip,emitter:['fire','kilnHut','kitchen','earthOven','charcoalPit','smokehouse','saltHearth'].includes(kind),title:landmarkFor(e)?.label});continue;}
   const landmark=landmarkFor(e);if(landmark){sprite('landmarks',landmark.index,e,scale*landmark.width,{element:e});continue;}
   const newBuilding=EXPANSION_ART_KINDS.indexOf(kind as typeof EXPANSION_ART_KINDS[number]);if(newBuilding>=0){sprite('expansionStructures',newBuilding,e,scale*3.2,{element:e});continue;}
   if(kind==='shelter'&&e.variant%6===4){sprite('communalHomes',communalStyle(e),e,scale*4.05,{element:e});continue;}
   if(kind==='shelter'){sprite('livingShelters',shelterSpriteIndex(e.variant,e.model),e,scale*(e.variant%6===4?4.05:3.2),{element:e});continue;}
   if(kind==='grainMill'){sprite('compactMill',0,e,scale*3.35,{element:e});continue;}
   const authoredFacility=(LIVING_FACILITIES as Partial<Record<string,number>>)[kind];
   if(authoredFacility!==undefined){sprite('livingFacilities',authoredFacility+e.model*8,e,scale*(kind==='meetingHouse'?3.5:2.8),{element:e,emitter:true});continue;}
   const authoredObject=(LIVING_OBJECTS as Partial<Record<string,number>>)[kind];
   if(authoredObject!==undefined){sprite('livingObjects',authoredObject,e,scale*(definition(kind).radius*1.8+.35),{element:e,emitter:['charcoalPit','smokehouse','saltHearth'].includes(kind)});continue;}
   const facility=(STRUCTURE_FRAMES as Partial<Record<string,number>>)[kind];
   if(kind==='fire'){sprite('facilities',STRUCTURE_FRAMES.hearth,e,scale*1.65,{element:e,emitter:true});continue;}
   if(facility!==undefined){const index=facility;const width=(definition(kind).group==='building'?3.25:kind==='laundry'?2:1.8)*scale;sprite('facilities',index,e,width,{element:e,emitter:true});continue;}
   if(lifeProps[kind]!==undefined){sprite('props-life',lifeProps[kind]!,e,scale*(kind==='rockShelter'?2.8:1.6),{element:e,flip:e.model===1});continue;}
   const bindex=buildings[kind];
   if(bindex!==undefined)sprite('buildings',bindex,e,scale*1.65,{element:e});
   else if(plants[kind]!==undefined)sprite('nature',plants[kind]!,e,scale*(kind==='bamboo'?2.4:1.35),{element:e,filter:foliage,flip:e.model===1});
   else if(props[kind]!==undefined)sprite('props',props[kind]!,e,scale*(kind==='rockShelter'?2.6:1.55),{element:e,flip:e.model===1});
  }
  for(const vehicle of sampleMedievalTraffic(world,runtime.simulation.time)){
   const direction=planePoint(Math.sin(vehicle.facing),0,Math.cos(vehicle.facing));
   const column=direction.x>=0?(direction.y<0?0:1):(direction.y<0?3:2),phase=reduced||!vehicle.moving?0:Math.floor(vehicle.wheelDistance*5)%2;
   sprite('medievalTransport',column+phase*4+(vehicle.loaded?0:8),vehicle,camera.scale*1.65,{id:vehicle.id,title:'城镇货运马车',detail:vehicle.phase==='loading'?'在货栈装货':vehicle.phase==='unloading'?'在目的地卸货':vehicle.phase==='returning'?'沿街返回':'沿街运输',contact:true});
  }
  const docks=dockSurfaces(world);for(const d of docks){const element=d.elementId?world.elements.find(e=>e.id===d.elementId):undefined,source=element?this.assets.livingObjects.frames[14]:this.assets.facilities.frames[STRUCTURE_FRAMES.dock],frame=dockFrame(source);drawFrame(frame,d.center,camera.scale*(element?2.6:2.35),{height:d.height,element,shadow:false});}
  if(isMainVillage(world)){const d=sampleWaterway(world.seed).dock;sprite('facilities',STRUCTURE_FRAMES.dock,{x:(d.land.x+d.water.x)/2,z:(d.land.z+d.water.z)/2},camera.scale*2.35,{height:0});}
  for(const b of world.bridges){
   if(world.era==='medieval'){const v=illustratedBridgeView(b,camera,world.seed);this.draws.push({depth:Math.min(v.a.y,v.b.y)-camera.scale*1.5,run:()=>paintIllustratedBridge(ctx,v,camera.scale,false)});this.draws.push({depth:Math.max(v.a.y,v.b.y)+camera.scale*.15,run:()=>paintIllustratedBridge(ctx,v,camera.scale,true)});this.hits.push({id:b.id??'bridge-'+b.x,...v.bounds,title:b.kind==='wetlandWalk'?'河岸木桥':'石拱桥',detail:'沿真实桥面连接两岸，居民与马车由桥面通行。'});continue;}
   const {a,bb,chosen,frame,ratio,mid,rotation}=pixelBridgeView(b,camera,world.seed,this.assets.livingCrossings.frames);
   const paintBridge=(front:boolean)=>{paintPixelBridge(ctx,frame,chosen.flip,rotation,ratio,mid,b.rise??0,camera.scale,front);this.hits.push({id:b.id??'bridge-'+b.x,left:Math.min(a.x,bb.x)-camera.scale*.4,right:Math.max(a.x,bb.x)+camera.scale*.4,top:Math.min(a.y,bb.y)-camera.scale*1.6,bottom:Math.max(a.y,bb.y)+camera.scale*.3,title:definition(b.kind??'logBridge').label,detail:'两端接入真实岸路，居民从桥面通行，独木舟从原木桥下经过。'});};this.draws.push({depth:Math.min(a.y,bb.y)-camera.scale*1.5,run:()=>paintBridge(false)});this.draws.push({depth:Math.max(a.y,bb.y)+camera.scale*.15,run:()=>paintBridge(true)});
  }
  const boatSeats=new Map<string,{x:number;y:number}>();
  for(const b of runtime.simulation.boats.values()){const forward=planePoint(Math.sin(b.facing),0,Math.cos(b.facing));
   const moving=[...runtime.simulation.actors.values()].some(a=>a.paddling&&a.mode==='sail'&&Math.hypot(a.x-b.x,a.z-b.z)<.8);
   if(moving){const tail={x:b.x-Math.sin(b.facing)*.8,z:b.z-Math.cos(b.facing)*.8},p=screenPoint(tail,camera,world.seed,-.1);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(-forward.y,forward.x)-Math.PI/2);paintEffect(ctx,this.assets.effects.frames[EFFECT_FRAMES.wake[reduced?0:Math.floor(time*3)%2]],0,0,camera.scale*1.35,.48);ctx.restore();}
   const index=forward.x>=0?forward.y>0?5:4:forward.y>0?6:7,frame=this.assets.paddling.frames[index],ratio=camera.scale*2.9/frame.baseW,offset={x:((frame.seatX??frame.ax)-frame.ax)*ratio,y:((frame.seatY??frame.ay)-frame.ay)*ratio};boatSeats.set(b.id,offset);const bridgeDepth=preciseScreenPoint(b,camera,world.seed,-.06).y;sprite('paddling',index,b,camera.scale*2.9,{height:-.06,depth:bridgeDepth,pass:0});if(b.cargo){const p={x:b.x+Math.sin(b.facing)*.4,z:b.z+Math.cos(b.facing)*.4};sprite('props-life',19,p,camera.scale*.57,{height:-.06,offset,depth:bridgeDepth+.002,pass:0});}}
  const newCargo:Record<string,number>={wood:0,stone:1,charcoal:2,pigment:3,honey:4,salt:5,drink:6};
  const extraCargo:Record<string,number>={basket:0,rope:1,hide:2,mat:3,fruit:4,nuts:5,mushrooms:6,fiber:7};
  const cargoSprite=(cargo:{kind:string},p:Point,height:number,depth?:number)=>{const kind=cargo.kind,expansion=Object.keys(EXPANSION_GOODS).indexOf(kind);if(expansion>=0){sprite('expansionGoods',expansion,p,camera.scale*.7,{height,depth});return;}if(extraCargo[kind]!==undefined){sprite('livingGoods',extraCargo[kind],p,camera.scale*.48,{height,depth});return;}if(newCargo[kind]!==undefined){sprite('livingCargo',newCargo[kind],p,camera.scale*.55,{height,depth});return;}if(kind==='grain')sprite('props',7,p,camera.scale*.54,{height,depth});else if(kind==='pottery'||kind==='clay')sprite('props',6,p,camera.scale*.43,{height,depth});else if(kind==='tools')sprite('props-life',9,p,camera.scale*.45,{height,depth});else{const index=({fish:19,vegetables:20,water:18,flour:21,meal:22,fiber:23,cloth:23} as Record<string,number>)[kind]??20;sprite('props-life',index,p,camera.scale*.55,{height,depth});}};
  for(const market of marketsFor(world))for(const stall of market.stalls){
   const authored=STALL_KINDS.indexOf(stall.kind as StallKind),index=({food:18,pottery:19,textiles:20,tools:21} as Partial<Record<string,number>>)[stall.kind]??18,stock=runtime.simulation.marketStocks.get(stall.id)??{},front=planePoint(stall.access.x-stall.x,0,stall.access.z-stall.z),back=front.y>0;
   if(world.era==='medieval')sprite('medievalStructures',MEDIEVAL_DESIGNS.findIndex(d=>d.id===medievalStallStyle(stall.kind)),stall,camera.scale*1.75,{grounded:true,flip:front.x<0,id:stall.id,title:MARKET_NAMES[stall.kind],detail:'中世纪集市 · '+MARKET_GOODS[stall.kind].map(k=>`${GOODS_NAMES[k]} ${stock[k]??0}`).join(' · ')});
   else sprite(authored>=0?'expansionStalls':back?'fences':'facilities',authored>=0?authored:back?index-2:index,stall,camera.scale*(authored>=0?2.05:1.65),{grounded:true,flip:front.x<0,id:stall.id,title:MARKET_NAMES[stall.kind],detail:`${world.settlements.find(s=>s.id===market.settlementId)?.name??''}的集市 · ${MARKET_GOODS[stall.kind].map(k=>`${GOODS_NAMES[k]} ${stock[k]??0}`).join(' · ')}`});
   Object.entries(stock).filter(([,n])=>(n??0)>0).slice(0,3).forEach(([kind],i)=>cargoSprite({kind},{x:stall.access.x+.18*(i-1),z:stall.access.z},groundHeight(stall.access.x,stall.access.z,world.seed)+.12));
  }
  const communal=new Map(runtime.simulation instanceof LivingVillageSimulation?[...runtime.simulation.gatherings.values()].flatMap(g=>g.participants.map((id,i)=>[id,{g,place:g.places[i]}]as const)):[]);
  for(const e of world.elements.filter(e=>e.kind==='person')){
   const state=runtime.simulation.actors.get(e.id);if(!state||state.inside)continue;
   const frame=getActorFrame(this.actors,{era:world.era,archetypeId:e.archetypeId??e.variant%10,variant:e.variant,facing:state.facing,time,speed:state.speed,mode:state.mode,activity:state.activity,cargo:state.cargo,seated:state.seated,paddling:state.paddling,reducedMotion:reduced,paused:(runtime.simulation instanceof MainVillageSimulation||runtime.simulation instanceof LivingVillageSimulation)&&runtime.simulation.paused,motionKey:`${runtime.id}:${world.id}:${world.seed}:${world.createdAt}:${e.id}`});
   if(frame)this.activity.push({id:e.id,action:frame.action,direction:frame.direction,phase:frame.phase,cargo:state.cargo?.kind,x:state.x,z:state.z,mode:state.mode});
   const simple=simpleActors,{height:actorHeight,dock,screen:actorScreen}=actorPlacements.get(state.id)!,p=screenPoint(state,camera,world.seed,actorHeight),workTarget=state.activity!=='milk'&&(state.mode==='work'||communal.has(e.id)&&state.mode!=='travel')?world.elements.find(e=>e.id===state.targetId&&!isField(e.kind)):undefined,depthBase=Math.max(actorScreen.y,workTarget&&interactionSpace(world,workTarget).registered?preciseScreenPoint(workTarget,camera,world.seed).y+.05:-Infinity)+(state.seated?camera.scale*.1:0),depth=dock?Math.max(depthBase,preciseScreenPoint(dock.center,camera,world.seed,dock.height).y+.1):depthBase,onDeck=!state.seated&&(!!dock||world.bridges.some(b=>onBridge(state,b))),boat=state.seated?[...runtime.simulation.boats.values()].sort((a,b)=>Math.hypot(a.x-state.x,a.z-state.z)-Math.hypot(b.x-state.x,b.z-state.z))[0]:undefined,offset=boat?boatSeats.get(boat.id):undefined;
   const held=simple&&frame&&state.cargo&&(/^(carry|hold)-/.test(frame.action)),paintHeld=held?(at:{x:number;y:number},width:number)=>{const kind=state.cargo!.kind,index=({grain:0,vegetables:1,fish:2,meal:3,flour:4,fiber:5,cloth:6,tools:7} as Partial<Record<string,number>>)[kind],contents=index===undefined?undefined:this.assets['cargo-contents'].frames[index],r=width/frame.baseW,flip=frame.flip,hand={x:at.x+(frame.grip.x-frame.ax)*r*(flip?-1:1),y:at.y+(frame.grip.y-frame.ay)*r};const expansion=Object.keys(EXPANSION_GOODS).indexOf(kind);if(kind==='basket')return;if(expansion>=0)paintSprite(ctx,this.assets.expansionGoods.frames[expansion],hand,width*.55,flip);else if(contents)paintActorSprite(ctx,contents,hand,width,flip);else if(extraCargo[kind]!==undefined)paintSprite(ctx,this.assets.livingGoods.frames[extraCargo[kind]],hand,width*.14,flip);else if(newCargo[kind]!==undefined)paintSprite(ctx,this.assets.livingCargo.frames[newCargo[kind]],hand,width*.19,flip);else paintSprite(ctx,kind==='water'?this.assets['props-life'].frames[18]:this.assets.props.frames[6],hand,width*.21,flip);}:undefined,back=frame&&['N','NE','NW'].includes(frame.direction);
   drawFrame(frame,state,camera.scale*(frame?.smooth ? .65 : 1.3),{pass:state.seated?0:undefined,actor:true,element:e,title:state.marketStallId?`${elementName(e).split(' · ')[0]} · 集市摊主`:elementName({...e,activity:state.activity}),height:actorHeight,depth,offset,flip:frame?.flip,detail:state.taskLabel??'正沿小径劳作、休息，与伙伴相遇。',shadow:!state.seated&&!onDeck,contact:simple&&!state.seated&&!onDeck,before:onDeck||back?(at,width)=>{if(onDeck)this.atmosphere.contact(ctx,at,camera.scale,env);if(back)paintHeld?.(at,width);}:undefined,after:back?undefined:paintHeld});
   if(['fish','angle'].includes(state.activity)&&!state.paddling&&['work','sail'].includes(state.mode)){
    const at={x:state.x+Math.sin(state.facing)*1.25,z:state.z+Math.cos(state.facing)*1.25};if(waterDistance(at.x,at.z,world.seed)<-.1){const bob=screenPoint(at,camera,world.seed,-.11);this.draws.push({depth:bob.y+.1,run:()=>{const radius=1+(reduced?0:(time*.32+e.variant*.01)%1)*camera.scale*.13;ctx.save();ctx.globalAlpha=.48;ctx.strokeStyle='#d5e9ce';ctx.beginPath();ctx.ellipse(bob.x,bob.y,radius,radius*.38,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle='#c76445';ctx.fillRect(Math.round(bob.x),Math.round(bob.y)-2,2,2);ctx.restore();}});}
   }
   // During processing, the real input leaves the hands and sits at the workspace.
   // Traveling and waiting use the authored held-object pose; v3 adds real cargo at its hand anchor.
   if(state.cargo&&state.mode==='work'&&!held&&!frame?.cargoIncluded){const target=world.elements.find(v=>v.id===state.targetId),dx=target?target.x-state.x:Math.sin(state.facing),dz=target?target.z-state.z:Math.cos(state.facing),distance=Math.hypot(dx,dz)||1,at=target&&interactionSpace(world,target).registered?interactionSpace(world,target).contact:{x:state.x+dx/distance*.35,z:state.z+dz/distance*.35};cargoSprite(state.cargo,at,groundHeight(at.x,at.z,world.seed)+.08);}
   // The complete body and basket remain authored frames; only the actual simulated goods are overlaid.
   if(state.mode==='greet'||state.mode==='chat')this.draws.push({depth:depth+.3,run:()=>{ctx.fillStyle='#fff2ce';ctx.beginPath();ctx.roundRect(p.x-12,p.y-camera.scale*(simple?1.15:1.4),25,14,6);ctx.fill();ctx.fillStyle='#5f402b';for(let j=0;j<3;j++)ctx.fillRect(p.x-7+j*6,p.y-camera.scale*(simple?1.15:1.4)+6,2,2);}});
  }
  if(runtime.simulation instanceof LivingVillageSimulation)for(const g of runtime.simulation.gatherings.values())if(g.kind==='meal'&&g.phase==='together'&&g.food){const at={x:g.places.reduce((n,p)=>n+p.x,0)/g.places.length,z:g.places.reduce((n,p)=>n+p.z,0)/g.places.length};cargoSprite({kind:'meal'},at,groundHeight(at.x,at.z,world.seed)+.05);}
  if(runtime.simulation instanceof MainVillageSimulation||runtime.simulation instanceof LivingVillageSimulation){const sim=runtime.simulation;for(const [id,stock]of sim.stocks){const e=world.elements.find(e=>e.id===id),space=e?interactionSpace(world,e):undefined,at=(space?.registered?space.approach.at(-2):e?.access)??(id==='main-dock'&&sim instanceof MainVillageSimulation?sim.waterway.dock.land:null);if(!at)continue;const angle=e?.rotation??0,goods=Object.entries(stock).filter(([,v])=>(v??0)>0).flatMap(([kind,n])=>Array.from({length:Math.min(2,Math.ceil((n??0)/5))},()=>kind)).slice(0,4);goods.forEach((kind,i)=>{const p={x:at.x+Math.cos(angle)*(.48+i%2*.25),z:at.z-Math.sin(angle)*(.48+i%2*.25)};cargoSprite({kind},p,groundHeight(p.x,p.z,world.seed)+Math.floor(i/2)*.2);});}}
  const layoutEnd=performance.now();this.shadows.forEach(draw=>draw());const shadowEnd=performance.now();
  // Paint on the ground before sprites, so the selected subject and nearby
  // scenery naturally cover the far side of its marker.
  const primary=markedElement(world,recent,locator);if(primary){const at=markerPosition(primary,runtime),p=screenPoint(at,camera,world.seed,at.y),radius=camera.scale*(markerRadius(primary)+.16);ctx.save();ctx.strokeStyle='#e5ce92';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(p.x,p.y,radius,radius*.4,0,0,Math.PI*2);ctx.stroke();ctx.restore();}
  this.draws.sort((a,b)=>(a.pass??1)-(b.pass??1)||a.depth-b.depth).forEach(d=>d.run());const spriteEnd=performance.now();
  this.atmosphere.clouds(ctx,camera,world,animationTime,reduced);this.atmosphere.grade(ctx,camera,world);this.atmosphere.sunlight(ctx,camera,world,animationTime,reduced);this.lightEmitters.forEach(p=>this.atmosphere.nightLight(ctx,p,camera.scale,world,animationTime,reduced));this.atmosphere.weather(ctx,camera,world,animationTime,reduced);
  Object.assign(this.drawStats,{terrainMs:terrainEnd-frameStart,layoutMs:layoutEnd-terrainEnd,shadowMs:shadowEnd-layoutEnd,spriteMs:spriteEnd-shadowEnd,atmosphereMs:performance.now()-spriteEnd,draws:this.draws.length});
 }
}
