import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {inflateSync} from 'node:zlib';
import {ACTOR_DIRECTIONS,V3_SOURCE_DIRECTIONS,createActorAtlas,directionForFacing,getActorFrame,resolveV3Action,validateV3ActorMetadata,type ActorMetadata,type ActorRequest,type MetadataFrame} from './pixelActors.ts';

type Rect={x:number;y:number;width:number;height:number};
type LifeFrame=MetadataFrame&{source:{file:string;sha256:string;rect:Rect;scale:number;group:string;poseAliasOf?:string|null}};
type LifeMetadata=Omit<ActorMetadata,'frames'>&{standingBodyHeightNative:number;frames:LifeFrame[]};
type Png={width:number;height:number;pixels:Buffer};
const root=new URL('../',import.meta.url),base=new URL('designs/actor-base/v4/',root);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',base),'utf8')) as {version:number;complete:boolean;atlases:{archetype:number;image:string;metadata:string}[]};

/** Decode the actual native RGBA pixels, including PNG row filters, rather than trusting JSON bounds. */
function readPng(file:URL):Png{
 const bytes=readFileSync(file);assert.deepEqual(bytes.subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]));
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
 assert.equal(bytes[24],8,'native atlas must be 8-bit');assert.equal(bytes[25],6,'native atlas must preserve RGBA');assert.equal(bytes[28],0);
 const chunks:Buffer[]=[];
 for(let offset=8;offset<bytes.length;){const length=bytes.readUInt32BE(offset),type=bytes.toString('ascii',offset+4,offset+8);if(type==='IDAT')chunks.push(bytes.subarray(offset+8,offset+8+length));offset+=length+12;}
 const stride=width*4,raw=inflateSync(Buffer.concat(chunks)),pixels=Buffer.alloc(stride*height);
 assert.equal(raw.length,(stride+1)*height);
 for(let y=0;y<height;y++){
  const filter=raw[y*(stride+1)];assert.ok(filter<=4);
  for(let x=0;x<stride;x++){
   const index=y*stride+x,left=x>=4?pixels[index-4]:0,up=y?pixels[index-stride]:0,corner=y&&x>=4?pixels[index-stride-4]:0;
   const p=left+up-corner,da=Math.abs(p-left),db=Math.abs(p-up),dc=Math.abs(p-corner);
   const predictor=filter===0?0:filter===1?left:filter===2?up:filter===3?Math.floor((left+up)/2):da<=db&&da<=dc?left:db<=dc?up:corner;
   pixels[index]=(raw[y*(stride+1)+x+1]+predictor)&255;
  }
 }
 return{width,height,pixels};
}
const rows=manifest.atlases.map(row=>({row,metadata:JSON.parse(readFileSync(new URL(row.metadata,base),'utf8')) as LifeMetadata,png:readPng(new URL(row.image,base))})).sort((a,b)=>a.metadata.archetype-b.metadata.archetype);
const actors=rows.map(({metadata})=>createActorAtlas({} as CanvasImageSource,metadata));
const sourceCache=new Map<string,{width:number;height:number;sha256:string}>();
function sourceInfo(file:string){
 let source=sourceCache.get(file);if(!source){const bytes=readFileSync(new URL(file,root));source={width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),sha256:createHash('sha256').update(bytes).digest('hex')};sourceCache.set(file,source);}return source;
}
function sourceContract(frame:LifeFrame,file:string){
 assert.equal(frame.source.file,file);const source=sourceInfo(file);assert.equal(frame.source.sha256,source.sha256);
 const r=frame.source.rect;assert.ok(r.x>=0&&r.y>=0&&r.width>0&&r.height>0&&r.x+r.width<=source.width&&r.y+r.height<=source.height);
 assert.ok(frame.source.scale>0&&frame.source.scale<1);assert.equal(frame.source.group,file.split('/').at(-1));
}
function inRect(point:{x:number;y:number},r:Rect){return point.x>=r.x&&point.x<=r.x+r.width&&point.y>=r.y&&point.y<=r.y+r.height;}
function alpha(png:Png,x:number,y:number){return x>=0&&y>=0&&x<png.width&&y<png.height?png.pixels[(y*png.width+x)*4+3]:0;}
function opaqueNear(png:Png,point:{x:number;y:number},radius=2){
 for(let y=Math.floor(point.y)-radius;y<=Math.ceil(point.y)+radius;y++)for(let x=Math.floor(point.x)-radius;x<=Math.ceil(point.x)+radius;x++)if(alpha(png,x,y))return true;
 return false;
}
function cropBytes(png:Png,r:Rect){return Buffer.concat(Array.from({length:r.height},(_,y)=>png.pixels.subarray(((r.y+y)*png.width+r.x)*4,((r.y+y)*png.width+r.x+r.width)*4)));}
function phaseFrames(metadata:LifeMetadata,action:string,count:number){
 const frames=metadata.frames.filter(f=>f.action===action);assert.equal(frames.length,V3_SOURCE_DIRECTIONS.length*count);
 for(const direction of V3_SOURCE_DIRECTIONS)assert.deepEqual(frames.filter(f=>f.direction===direction).map(f=>f.frame).sort((a,b)=>a-b),Array.from({length:count},(_,i)=>i));
 assert.equal(metadata.actions.find(a=>a.name===action)?.frames,count);return frames;
}
const facing=new Map<string,number>();
for(let i=0;i<256;i++){const angle=i/256*Math.PI*2;facing.set(directionForFacing(angle),angle);}
const request:ActorRequest={archetypeId:0,variant:0,facing:0,time:0,speed:1,mode:'travel',activity:'walk'};

test('v4 manifest loads ten complete native atlases whose pixels, crops and body landmarks agree',()=>{
 assert.equal(manifest.version,3,'v4 assets retain the compatible v3 metadata format');assert.equal(manifest.complete,true);
 assert.deepEqual(manifest.atlases.map(a=>a.archetype).sort((a,b)=>a-b),Array.from({length:10},(_,i)=>i));
 for(const{row,metadata:m,png}of rows){
  assert.equal(m.archetype,row.archetype);assert.equal(png.width,m.width);assert.equal(png.height,m.height);validateV3ActorMetadata(m);
  assert.ok(m.standingBodyHeightNative>=27&&m.standingBodyHeightNative<=28);
  for(const f of phaseFrames(m,'idle',1))assert.ok(f.rect.height>=27&&f.rect.height<=28,'actual standing pixels match the shared native body scale');
  for(let i=3;i<png.pixels.length;i+=4)assert.ok(png.pixels[i]===0||png.pixels[i]===255,'native alpha has no faint source matte');
  for(const f of m.frames){
   const r=f.rect;assert.ok(cropBytes(png,r).some((value,index)=>index%4===3&&value===255),`${m.archetype}/${f.action}/${f.direction}/${f.frame} contains the complete figure`);
   for(const point of[f.anchor,f.feetGround!,f.grip,f.seat])assert.ok(inRect(point,r),`${m.archetype}/${f.action} landmark stays in its own sprite`);
   assert.deepEqual(f.anchor,f.feetGround);assert.ok(opaqueNear(png,f.feetGround!,3),'sole/knee contact is near the actual body');
  }
 }
});

test('all 400 walk/carry cels and static holds use their new same-person source with empty baskets and valid payload grips',()=>{
 for(const{metadata:m,png}of rows){
  const file=`designs/people-life-2026-11-07/sources/people-${m.archetype}-move.png`,movement=[...phaseFrames(m,'walk',4),...phaseFrames(m,'carry',4)];
  assert.equal(new Set(movement.map(f=>JSON.stringify(f.source.rect))).size,40,'no phase is a metadata alias of another source crop');
  assert.equal(new Set(movement.map(f=>f.source.scale)).size,1,'walking and carrying share one whole-person source scale');
  for(const f of[...movement,...phaseFrames(m,'hold',1)]){
   sourceContract(f,file);assert.equal(f.cargoIncluded,false,'the authored basket is empty; simulated goods remain external');
   assert.ok(f.rect.height>=25&&f.rect.height<=30,'authored weight shifts stay near the shared 28-pixel standing body');
   assert.equal(f.anchor.y,f.rect.y+f.rect.height);assert.ok(opaqueNear(png,f.grip),'payload grip is supported by the authored hand/basket');
  }
  for(const action of['walk','carry'])for(const direction of V3_SOURCE_DIRECTIONS){
   const cels=movement.filter(f=>f.action===action&&f.direction===direction);
   assert.ok(new Set(cels.map(f=>createHash('sha256').update(cropBytes(png,f.rect)).digest('hex'))).size>=2,'an actual movement cycle cannot be four copies of a still');
  }
  for(const direction of ACTOR_DIRECTIONS){
   const carried=getActorFrame(actors,{...request,archetypeId:m.archetype,facing:facing.get(direction)!,cargo:{kind:'grain',amount:2}})!;
   assert.equal(carried.action,'carry-grain');assert.equal(carried.direction,direction);assert.equal(carried.cargoIncluded,false);
   const held=getActorFrame(actors,{...request,archetypeId:m.archetype,facing:facing.get(direction)!,mode:'wait',cargo:{kind:'fish',amount:3},time:12})!;
   assert.equal(held.action,'hold-fish');assert.equal(held.phase,0);assert.equal(held.cargoIncluded,false);
  }
 }
});

test('harvesting, watering, grinding and both conversations select the 100 new authored life cels',()=>{
 const additions=[[0,'harvest'],[1,'water'],[4,'grind'],[3,'social'],[5,'social']] as const;
 for(const[cast,action]of additions){
  const m=rows[cast].metadata,frames=phaseFrames(m,action,4),file=`designs/people-life-2026-11-07/sources/people-${cast}-${action}.png`;
  assert.equal(new Set(frames.map(f=>JSON.stringify(f.source.rect))).size,20);assert.equal(new Set(frames.map(f=>f.source.scale)).size,1);
  for(const f of frames){sourceContract(f,file);assert.equal(f.cargoIncluded,false);}
  for(const direction of ACTOR_DIRECTIONS)for(const mode of action==='social'?['greet','chat','visit']:['work']){
   const logical=action==='social'?'chat':action;assert.equal(resolveV3Action(m,logical),action);
   const frame=getActorFrame(actors,{...request,archetypeId:cast,mode,activity:logical,facing:facing.get(direction)!,time:.3})!;
   assert.equal(frame.action,action);assert.equal(frame.direction,direction);
  }
 }
});

test('retained paddle and seated whole sprites preserve their native pixels and body-relative anchors',()=>{
 for(const{metadata:m,png}of rows){
  const old=JSON.parse(readFileSync(new URL(`designs/actor-base/v3/actors-${m.archetype}.json`,root),'utf8')) as LifeMetadata,oldPng=readPng(new URL(`designs/actor-base/v3/actors-${m.archetype}.png`,root));
  for(const action of['paddle','sit']as const)for(const f of phaseFrames(m,action,action==='paddle'?2:1)){
   const before=old.frames.find(v=>v.action===action&&v.direction===f.direction&&v.frame===f.frame)!;assert.ok(before);
   assert.deepEqual({width:f.rect.width,height:f.rect.height},{width:before.rect.width,height:before.rect.height});
   assert.deepEqual(f.source,before.source);assert.deepEqual(cropBytes(png,f.rect),cropBytes(oldPng,before.rect),'new packing must not redraw the retained oar/body');
   for(const name of['anchor','feetGround','grip','seat']as const){const point=f[name]!,previous=before[name]!;assert.deepEqual({x:point.x-f.rect.x,y:point.y-f.rect.y},{x:previous.x-before.rect.x,y:previous.y-before.rect.y});}
   assert.ok(f.seat.y<f.feetGround!.y,'seat is a body landmark, not the long oar tip');
  }
  for(const paddling of[false,true]){
   const frame=getActorFrame(actors,{...request,archetypeId:m.archetype,mode:'sail',seated:true,paddling,time:.4})!;
   assert.equal(frame.action,paddling?'paddle':'sit');assert.equal(frame.ax,frame.seat.x);assert.equal(frame.ay,frame.seat.y);
  }
 }
});
