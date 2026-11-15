import {medievalActorFrame} from './medievalActorClothes.ts';
import type {Sprite} from './pixelAssets';
import {loadImageAsset,logicalImageAsset} from './imageAssets.ts';
import {planePoint} from './pixelProjection.ts';
import type {Cargo} from './goods';
import {newActorMotionState,sampleActorMotion,actorPhaseAtCycle,type ActorMotionState,type MotionSpec} from './actorMotion.ts';

export const ACTOR_DIRECTIONS=['E','SE','S','SW','W','NW','N','NE'] as const;
export type ActorDirection=typeof ACTOR_DIRECTIONS[number];
export type ActorPoint={x:number;y:number};
export type ActorFrame=Sprite&{action:string;direction:ActorDirection;phase:number;cargoIncluded:boolean;grip:ActorPoint;seat:ActorPoint;feetGround:ActorPoint;flip:boolean;sourceVersion:2|3};
export type MetadataFrame={index:number;action:string;direction:ActorDirection;frame:number;duration:number;rect:{x:number;y:number;width:number;height:number};anchor:ActorPoint;feetGround?:ActorPoint;grip:ActorPoint;seat:ActorPoint;cargoIncluded:boolean};
export type ActorMetadata={version:2|3;style?:'illustrated';width:number;height:number;cellWidth:number;cellHeight:number;archetype:number;frames:MetadataFrame[];actions:MotionSpec[];actionMap?:Record<string,string>};
export const V3_SOURCE_DIRECTIONS=['E','SE','S','NE','N'] as const;
const V3_MIRROR_DIRECTIONS:Partial<Record<ActorDirection,ActorDirection>>={E:'W',SE:'SW',NE:'NW'};
export const V3_REQUIRED_ACTIONS={idle:1,walk:4,carry:4,hold:1,work:2,bend:2,rest:1,sit:1,paddle:2} as const;
export type ActorLoadOptions={version?:'v3';manifestUrl?:string;allowIncomplete?:boolean};
type ActorManifest={version:3;complete:boolean;atlases:{archetype:number;image:string;metadata:string}[]};
export type ActorAtlas={image:CanvasImageSource;metadata:ActorMetadata;frames:Map<string,ActorFrame>};
export type PixelActors=ActorAtlas[];
export type ActorRequest={era?:'ancient'|'medieval';archetypeId:number;variant:number;facing:number;time:number;speed:number;mode:string;activity:string;cargo?:Cargo;seated?:boolean;paddling?:boolean;reducedMotion?:boolean;paused?:boolean;motionKey?:string};
const pending=new Map<string,Promise<PixelActors>>();
type Playback={clock:ActorMotionState;lastFrame?:ActorFrame};
const playbacks=new WeakMap<PixelActors,Map<string,Playback>>();
const outputFrames=new WeakMap<ActorAtlas,Map<string,ActorFrame>>();

/** Canvas coordinates: positive x is right, positive y is down. */
export function directionForScreen(dx:number,dy:number):ActorDirection{
 if(Math.abs(dx)+Math.abs(dy)<1e-8)return'S';
 const octant=Math.round(Math.atan2(dy,dx)/(Math.PI/4));return ACTOR_DIRECTIONS[(octant+8)%8];
}
export function directionForFacing(facing:number):ActorDirection{const p=planePoint(Math.sin(facing),0,Math.cos(facing));return directionForScreen(p.x,-p.y);}
export function actorAnimation(request:ActorRequest){
 if(request.seated)return request.paddling?'paddle':['fish','angle'].includes(request.activity)&&['work','sail'].includes(request.mode)?'boatFish':'sit';
 if(['travel','board','land'].includes(request.mode))return request.cargo?'carry-'+request.cargo.kind:'walk';
 if(request.cargo&&(['wait','rest','greet','chat','visit'].includes(request.mode)||['carry','walk'].includes(request.activity)))return'hold-'+request.cargo.kind;
 if(request.mode==='greet')return'greet';if(request.mode==='chat'||request.mode==='visit')return'chat';
 if(request.mode==='rest')return'rest';if(request.mode==='wait')return'idle';
  return request.activity==='walk'?'idle':request.activity;
}
export function actorPhase(request:ActorRequest,action:MotionSpec){
 if(request.reducedMotion||request.paused)return 0;
 if((action.name==='carry'||action.name.startsWith('carry-'))&&!['travel','board','land'].includes(request.mode))return 0;
 const duration=Math.max(.05,action.duration),speed=Math.max(.95,Math.min(1.15,request.speed)),offset=request.variant%997/71;
 const walking=action.name==='walk'||action.name==='carry'||action.name.startsWith('carry-'),quiet=['idle','rest','sit','paddle','hold'].includes(action.name)||action.name.startsWith('hold-'),pause=walking||quiet?0:.45+request.variant%8*.09;
 const cycle=duration/speed+pause,t=((request.time+offset)%cycle+cycle)%cycle;
 return actorPhaseAtCycle(Math.max(0,t-pause)*speed/duration,action);
}
export function getActorFrame(actors:PixelActors,request:ActorRequest):ActorFrame|undefined{
 const atlas=actors[((request.archetypeId%10)+10)%10];if(!atlas)return;
 const logical=actorAnimation(request);let name=logical;if(atlas.metadata.version===3)name=resolveV3Action(atlas.metadata,name);let action=atlas.metadata.actions.find(a=>a.name===name);if(!action){name='idle';action=atlas.metadata.actions.find(a=>a.name===name);}if(!action)return;
 let phase:number,direction:ActorDirection,playback:Playback|undefined;
 // Inspection calls without an instance key retain the original pure contract:
 // sampling another view or time cannot change any future sample.
 if(!request.motionKey){phase=actorPhase(request,action);direction=directionForFacing(request.facing);}
 else{
  let states=playbacks.get(actors);if(!states){states=new Map();playbacks.set(actors,states);}
  const key=request.motionKey;playback=states.get(key);
  if(!playback){playback={clock:newActorMotionState()};states.set(key,playback);if(states.size>2048)states.delete(states.keys().next().value!);}
  if(request.time<(playback.clock.lastTime??request.time)-1e-6)playback.lastFrame=undefined;
  const moving=name==='walk'||name==='carry'||name.startsWith('carry-'),quiet=moving||['idle','rest','sit','paddle','hold'].includes(name)||name.startsWith('hold-'),p=planePoint(Math.sin(request.facing),0,Math.cos(request.facing)),angle=Number.isFinite(p.x+p.y)?Math.atan2(-p.y,p.x):Math.PI/2;
  const sampled=sampleActorMotion(playback.clock,{time:request.time,angle,speed:Math.max(.95,Math.min(1.15,request.speed)),duration:Math.max(.05,action.duration),pause:quiet?0:.45+request.variant%8*.09,group:moving?'locomotion':name+':'+logical,locomotion:moving,seedOffset:request.variant%997/71,frozen:!!(request.reducedMotion||request.paused)});
  if(sampled.frozen&&playback.lastFrame)return request.era==='medieval'&&atlas.metadata.style!=='illustrated'?medievalActorFrame(playback.lastFrame,request.archetypeId):playback.lastFrame;
  const stationaryCarry=(name==='carry'||name.startsWith('carry-'))&&!['travel','board','land'].includes(request.mode);
  phase=stationaryCarry?0:actorPhaseAtCycle(sampled.cycle,action);direction=ACTOR_DIRECTIONS[sampled.direction];
 }
 const frame=atlas.frames.get(`${name}/${direction}/${phase}`);if(!frame)return;
 const shown=atlas.metadata.version===3&&/^(carry|hold)-/.test(logical)?logical:frame.action,cacheKey=`${name}/${direction}/${phase}/${shown}/${request.seated?'seat':'ground'}`;
 let cache=outputFrames.get(atlas);if(!cache){cache=new Map();outputFrames.set(atlas,cache);}
 let resolved=cache.get(cacheKey);
 if(!resolved){resolved=shown===frame.action&&!request.seated?frame:{...frame,action:shown,...(request.seated?{ax:frame.seat.x,ay:frame.seat.y}:{})};cache.set(cacheKey,resolved);}
 if(playback)playback.lastFrame=resolved;return request.era==='medieval'&&atlas.metadata.style!=='illustrated'?medievalActorFrame(resolved,request.archetypeId):resolved;
}
/** All anchors use global source-atlas coordinates, including mirrored frames. */
export function actorAnchorOffset(frame:ActorFrame,anchor:ActorPoint,width:number){const ratio=width/frame.baseW;return{x:(anchor.x-frame.ax)*ratio*(frame.flip?-1:1)||0,y:(anchor.y-frame.ay)*ratio||0};}

export function resolveV3Action(metadata:ActorMetadata,logical:string){
 const has=(name:string)=>metadata.actions.some(a=>a.name===name);
 if(has(logical))return logical;
 if(logical.startsWith('carry-'))return'carry';if(logical.startsWith('hold-'))return'hold';
 const mapped=metadata.actionMap?.[logical];if(mapped)return mapped;
 if(['plant','harvest','sow','wash','feed'].includes(logical))return'bend';
 if(['water','fish','pottery','weave','cook','chop','chat','greet','celebrate','hang','grind','bake','smoke','rope'].includes(logical))return'work';
 return'idle';
}

export function validateV3ActorMetadata(metadata:ActorMetadata,complete=true){
 const illustrated=metadata.style==='illustrated';
 if(metadata.version!==3||(illustrated?(metadata.cellWidth!==128||metadata.cellHeight!==192):(metadata.cellWidth!==48||metadata.cellHeight!==64))||!Number.isInteger(metadata.archetype)||metadata.archetype<0||metadata.archetype>9)throw Error('Invalid v3 actor identity or cell scale');
 if(!(metadata.width>0&&metadata.height>0))throw Error('Invalid v3 atlas dimensions');
 const actions=new Map(metadata.actions.map(a=>[a.name,a])),keys=new Set<string>();
 if(actions.size!==metadata.actions.length)throw Error('Duplicate v3 action');
 if(complete)for(const [name,count]of Object.entries(V3_REQUIRED_ACTIONS))if((actions.get(name)?.frames??0)<count)throw Error('Incomplete v3 action '+name);
 for(const a of actions.values()){if(!Number.isInteger(a.frames)||a.frames<1||!Number.isFinite(a.duration)||a.duration<=0)throw Error('Invalid v3 timing '+a.name);if(a.frameDurations&&(a.frameDurations.length!==a.frames||a.frameDurations.some(d=>!Number.isFinite(d)||d<=0)))throw Error('Invalid v3 frame timing '+a.name);}
 for(const f of metadata.frames){
  const key=`${f.action}/${f.direction}/${f.frame}`,a=actions.get(f.action),r=f.rect;
  if(keys.has(key))throw Error('Duplicate v3 frame '+key);keys.add(key);
  if(!V3_SOURCE_DIRECTIONS.includes(f.direction as typeof V3_SOURCE_DIRECTIONS[number])||!a||!Number.isInteger(f.frame)||f.frame<0||f.frame>=a.frames)throw Error('Invalid v3 source view or phase '+key);
  if(![r.x,r.y,r.width,r.height].every(Number.isFinite)||r.x<0||r.y<0||r.width<=0||r.height<=0||r.x+r.width>metadata.width||r.y+r.height>metadata.height)throw Error('Invalid v3 crop '+key);
  for(const [name,p]of Object.entries({anchor:f.anchor,feetGround:f.feetGround,grip:f.grip,seat:f.seat}))if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))throw Error('Missing v3 '+name+' '+key);
  if(f.anchor.x!==f.feetGround!.x||f.anchor.y!==f.feetGround!.y)throw Error('V3 standing anchor must equal feetGround '+key);
 }
 for(const a of actions.values())for(const direction of V3_SOURCE_DIRECTIONS)for(let phase=0;phase<a.frames;phase++)if(!keys.has(`${a.name}/${direction}/${phase}`))throw Error('Missing v3 complete whole frame '+a.name+'/'+direction+'/'+phase);
}

/** Pure atlas construction also supports local inspection tools without loading the app. */
export function createActorAtlas(image:CanvasImageSource,metadata:ActorMetadata,allowIncomplete=false):ActorAtlas{
 if(metadata.version===3)validateV3ActorMetadata(metadata,!allowIncomplete);
 const frames=new Map<string,ActorFrame>();
 for(const f of metadata.frames){const r=f.rect,base={image,...(metadata.style==='illustrated'?{smooth:true}:{}),x:r.x,y:r.y,w:r.width,h:r.height,baseW:metadata.cellWidth,baseH:metadata.cellHeight,ax:f.anchor.x,ay:f.anchor.y,action:f.action,direction:f.direction,phase:f.frame,cargoIncluded:f.cargoIncluded,grip:f.grip,seat:f.seat,feetGround:f.feetGround??f.anchor,flip:false,sourceVersion:metadata.version} satisfies ActorFrame;
  frames.set(`${f.action}/${f.direction}/${f.frame}`,base);
  const mirrored=metadata.version===3?V3_MIRROR_DIRECTIONS[f.direction]:undefined;if(mirrored)frames.set(`${f.action}/${mirrored}/${f.frame}`,{...base,direction:mirrored,flip:true});
 }
 return{image,metadata,frames};
}

type ActorImage=Awaited<ReturnType<typeof loadImageAsset>>&{logical:CanvasImageSource};
async function loadAtlas(imageUrl:string,metadataUrl:string,archetype:number,version:2|3,images:Map<string,Promise<ActorImage>>,allowIncomplete=false){
 // A manifest may share artwork between identities. Decode and normalize once,
 // but retain each identity's own metadata and frame map. Scope to this load so
 // a failed manifest retry cannot retain rejected image promises.
 let image=images.get(imageUrl);
 if(!image){image=loadImageAsset(imageUrl).then(asset=>({...asset,logical:logicalImageAsset(asset)}));images.set(imageUrl,image);}
 const[asset,response]=await Promise.all([image,fetch(metadataUrl)]);if(!response.ok)throw Error('Actor metadata '+archetype);const metadata=await response.json() as ActorMetadata;
 if(metadata.version!==version||metadata.archetype!==archetype||metadata.width!==asset.width||metadata.height!==asset.height)throw Error('Actor atlas dimensions '+archetype);
 return createActorAtlas(asset.logical,metadata,allowIncomplete);
}

/** Load the current complete actor set; older formats remain fixture-only. */
export function loadPixelActors(options:ActorLoadOptions={}):Promise<PixelActors>{
 const version=options.version??'v3',manifestUrl=options.manifestUrl??'/pixel/v9/manifest.json',key=version+'/'+manifestUrl+'/'+!!options.allowIncomplete;
 const existing=pending.get(key);if(existing)return existing;
 const task=(async()=>{
  const response=await fetch(manifestUrl);if(!response.ok)throw Error('V3 actor manifest unavailable');const manifest=await response.json() as ActorManifest;
  if(manifest.version!==3||(!manifest.complete&&!options.allowIncomplete)||manifest.atlases.length!==10||new Set(manifest.atlases.map(a=>a.archetype)).size!==10)throw Error('V3 actor set is not complete');
  const images=new Map<string,Promise<ActorImage>>(),base=new URL(manifestUrl,location.href),atlases=await Promise.all(manifest.atlases.map(a=>loadAtlas(new URL(a.image,base).href,new URL(a.metadata,base).href,a.archetype,3,images,options.allowIncomplete)));
  return atlases.sort((a,b)=>a.metadata.archetype-b.metadata.archetype);
 })().catch(e=>{pending.delete(key);throw e;});pending.set(key,task);return task;
}
