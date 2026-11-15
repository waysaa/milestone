import {groundLOD} from './terrainTiles';
import {medievalUrbanGround} from './medievalGround';
import {seamlessSurfaceTile} from './surfacePattern';
import {paddedGroundCamera} from './terrainRaster';
import {groundRaster,fullGroundReady} from './terrainRasterCache';
import {definition,isAnimal,isField} from './catalog';
import {elementBoundary,elementRadius,type World} from './world';
import {waterDistance,groundHeight,type Point} from './terrain';
import {fromPlane} from './pixelProjection';
import {random,hash} from './random';
import {marketCourt,marketBoundary,marketsFor} from './markets';
import {pathHeight,onBridge,samplePolyline} from './navigation';
import {environmentAt} from './environment';
import {PATH_SURFACES,type PathSurface} from './pathSurface';
import {designedRoads,roadClearance,roundedRoadPoints} from './roadDesign';
import {interactionSpace} from './interactionSpaces';
import {screenPoint,type ProjectedCamera as PixelCamera} from './pixelProjection';
import {composeTerrain} from './terrainCompositor';
import type {GroundRaster} from './terrainRaster';
import {rasterCanvas as canvas} from './rasterCanvas';
import {spriteBounds} from './spriteBounds';
import type {PixelAssets,Sprite} from './pixelAssets';

type Raster={key:string;camera:PixelCamera;image:HTMLCanvasElement;water:Point[];provisional?:boolean};
function releaseRaster(image:HTMLCanvasElement){if('close' in image)(image as unknown as ImageBitmap).close();}
const revisions=new WeakMap<object,number>();let revision=0;
function identity(value:object){let n=revisions.get(value);if(n===undefined){n=++revision;revisions.set(value,n);}return n;}
export function tracePolygon(ctx:CanvasRenderingContext2D,points:{x:number;y:number}[]){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();}
const spritePlates=new Map<string,HTMLCanvasElement>();let spritePlateBytes=0;
export function paintSprite(ctx:CanvasRenderingContext2D,s:Sprite,p:{x:number;y:number},width:number,flip=false,filter='none'){
 const r=width/s.baseW,ax=(s.ax-s.x)*r,ay=(s.ay-s.y)*r;
 // Large authored cutouts otherwise evict each other on every mature-village
 // frame. A few reusable resolution levels bound both memory and zoom churn;
 // the final destination and anchor still use the exact requested scale.
 const rasterScale=Math.min(1,2**(Math.ceil(Math.log2(Math.max(r,1/64))*2)/2));
 const w=Math.max(1,Math.round(s.w*r)),h=Math.max(1,Math.round(s.h*r)),key=[identity(s.image),s.x,s.y,s.w,s.h,filter,rasterScale,!!s.smooth].join(':');let plate=spritePlates.get(key);if(plate){spritePlates.delete(key);spritePlates.set(key,plate);}
 if(!plate&&s.w*rasterScale*s.h*rasterScale<1_000_000){plate=canvas();plate.width=Math.max(1,Math.ceil(s.w*rasterScale));plate.height=Math.max(1,Math.ceil(s.h*rasterScale));const c=plate.getContext('2d',{willReadFrequently:true})!;c.imageSmoothingEnabled=!!s.smooth;c.imageSmoothingQuality='high';c.filter=filter;c.drawImage(s.image,s.x,s.y,s.w,s.h,0,0,plate.width,plate.height);spritePlates.set(key,plate);spritePlateBytes+=plate.width*plate.height*4;while(spritePlates.size>2048||spritePlateBytes>32*1024*1024){const oldest=spritePlates.keys().next().value!,image=spritePlates.get(oldest)!;spritePlateBytes-=image.width*image.height*4;spritePlates.delete(oldest);image.width=image.height=0;}}
 ctx.save();ctx.imageSmoothingEnabled=!!s.smooth;ctx.imageSmoothingQuality='low';ctx.translate(s.smooth?p.x:Math.round(p.x),s.smooth?p.y:Math.round(p.y));if(flip)ctx.scale(-1,1);if(plate){ctx.filter='none';ctx.drawImage(plate,s.smooth?-ax:Math.round(-ax),s.smooth?-ay:Math.round(-ay),w,h);}else{ctx.filter=filter;ctx.drawImage(s.image,s.x,s.y,s.w,s.h,s.smooth?-ax:Math.round(-ax),s.smooth?-ay:Math.round(-ay),w,h);}ctx.restore();
 return spriteBounds(s,p,width,flip);
}


/** Cache only static ground. Environment lighting and living motion remain separate. */
export class PixelTerrain{
 private illustrated=false;private image=canvas();private key='';private cachedCamera:PixelCamera|null=null;private padding=320;private origin={x:0,y:0};private patterns=new Map<string,CanvasPattern>();private frames:Raster[]=[];private grounds:Raster[]=[];waterPoints:Point[]=[];
 private waitingRaster:PixelCamera|null=null;
 private overview:Raster|null=null;
 private pending:{builder:PixelTerrain;iterator:Generator<void>;camera:PixelCamera;key:string;fallback:Raster;cpuMs:number;started:number;job?:Promise<void>;ready?:boolean}|null=null;
 readonly stats={redraws:0,groundRedraws:0,cacheHits:0,lastRedrawMs:0,groundMs:0,roadsMs:0,vegetationMs:0,sampleMs:0,maskMs:0,waterMs:0,rasterStride:3,pending:0,maxSliceMs:0};
 constructor(private assets:PixelAssets,private sampler?:(camera:PixelCamera)=>GroundRaster){}
 /** Worker-only static composition. The living scene never enters this worker. */
 compose(world:World,camera:PixelCamera,season:number){this.stats.groundRedraws=0;for(const _ of this.redraw(world,camera,season)){}return this.image;}
 pattern(ctx:CanvasRenderingContext2D,index:number,size=128){
  if(this.illustrated)return this.illustratedPattern(ctx,index,size);
  const key=index+':'+size;if(!this.patterns.has(key)){const s=this.assets.surfaces.frames[index],tile=canvas();tile.width=tile.height=size;const t=tile.getContext('2d',{willReadFrequently:true})!;t.imageSmoothingEnabled=false;const inset=6;t.drawImage(s.image,s.x+inset,s.y+inset,s.w-inset*2,s.h-inset*2,0,0,size,size);if(index<3||index===4){t.fillStyle=index===4?'#687b45':index===0?'#8e8464':'#a39a78';t.globalAlpha=index===4?.28:index===0?.57:.3;t.fillRect(0,0,size,size);}this.patterns.set(key,ctx.createPattern(seamlessSurfaceTile(tile),'repeat')!);}const pattern=this.patterns.get(key)!;pattern.setTransform(new DOMMatrix().translate(this.origin.x%(size*2),this.origin.y%(size*2)));return pattern;}

 /** Smooth, low-contrast surfaces for the illustrated era. Texture frequency is
  * intentionally much lower than ancient pixel tiles; no simulated grain. */
 private illustratedPattern(ctx:CanvasRenderingContext2D,index:number,size:number){
  const key='illustrated:'+index+':'+size;
  if(!this.patterns.has(key)){
   const tile=canvas();tile.width=tile.height=size;const t=tile.getContext('2d',{willReadFrequently:true})!;
   const colors=['#c9bc9c','#d6c8ad','#c8bca2','#a58e68','#a4b56d','#a99b72','#7c9b7b','#5e999a'];
   t.fillStyle=colors[index]??colors[0];t.fillRect(0,0,size,size);
   if(index===1||index===2){
    // Quiet offset stone courses: soft seams, no noisy per-stone chips.
    const h=size/8,w=size/4;t.lineWidth=Math.max(.5,size/160);t.strokeStyle='#9f967a';t.globalAlpha=.35;
    for(let row=0;row<8;row++)for(let col=-1;col<5;col++){
     const x=col*w+(row%2)*w/2,y=row*h;t.strokeRect(x,y,w,h);
    }
   }else if(index===3){
    t.strokeStyle='#796b50';t.globalAlpha=.22;t.lineWidth=1;for(let y=0;y<size;y+=size/8){t.beginPath();t.moveTo(0,y);t.lineTo(size,y);t.stroke();}
   }else if(index===7){
    t.strokeStyle='#c1d4c5';t.globalAlpha=.16;t.lineWidth=Math.max(.6,size/110);for(let i=0;i<5;i++){const y=(i+.5)*size/5,x=(i*31)%size;t.beginPath();t.moveTo(x,y);t.lineTo(Math.min(size,x+size*.12),y);t.stroke();}
   }
   this.patterns.set(key,ctx.createPattern(tile,'repeat')!);
  }
  const pattern=this.patterns.get(key)!;pattern.setTransform(new DOMMatrix().translate(this.origin.x%(size*2),this.origin.y%(size*2)));return pattern;
 }
 draw(ctx:CanvasRenderingContext2D,world:World,viewCamera:PixelCamera,prepare=false){
  this.illustrated=world.era==='medieval';ctx.imageSmoothingEnabled=this.illustrated;ctx.imageSmoothingQuality='high';
  const camera={...viewCamera,scale:groundLOD(viewCamera.scale)};
  if(this.waitingRaster&&fullGroundReady(world.seed,world.profile,this.waitingRaster)){const waiting=this.waitingRaster;this.frames=this.frames.filter(f=>f.image!==this.image);this.grounds=this.grounds.filter(f=>f.camera.x!==waiting.x||f.camera.y!==waiting.y||f.camera.scale!==waiting.scale);this.waitingRaster=null;this.key='';}
  const season=environmentAt(world.environment,world.seed).visualSeason,key=[world.id,world.seed,season,world.era??'ancient',identity(world.elements),identity(world.paths),identity(world.markets??world.settlements),camera.scale.toFixed(1),camera.width,camera.height].join(':');
  const cached=this.cachedCamera,dx=cached?(cached.x-camera.x)*camera.scale:Infinity,dy=cached?(cached.y-camera.y)*camera.scale:Infinity;
  if(this.pending||this.key!==key||Math.abs(dx)>this.padding-50||Math.abs(dy)>this.padding-50){
   this.key=key;this.padding=Math.min(400,Math.max(240,Math.round(camera.width*.22)));
   const hit=this.frames.find(f=>f.key===key&&Math.abs((f.camera.x-camera.x)*camera.scale)<this.padding-50&&Math.abs((f.camera.y-camera.y)*camera.scale)<this.padding-50);
   if(hit){if(this.pending?.ready)releaseRaster(this.pending.builder.image);this.pending=null;this.stats.pending=0;this.image=hit.image;this.cachedCamera=hit.camera;this.waterPoints=hit.water;this.waitingRaster=hit.provisional?hit.camera:null;this.stats.cacheHits++;}
   else{
    const prefix=[world.id,world.seed,season].join(':')+':',fallback=[...this.frames,...(this.overview?[this.overview]:[])].find(f=>f.key.startsWith(prefix)&&Math.abs(f.camera.x-camera.x)+camera.width/(2*camera.scale)<f.camera.width/(2*f.camera.scale)&&Math.abs(f.camera.y-camera.y)+camera.height/(2*camera.scale)<f.camera.height/(2*f.camera.scale))??this.overview??this.frames[0];
    if(!this.pending||this.pending.key!==key||Math.abs(this.pending.camera.x-camera.x)*camera.scale>this.padding-50||Math.abs(this.pending.camera.y-camera.y)*camera.scale>this.padding-50){if(this.pending?.ready)releaseRaster(this.pending.builder.image);const builder=new PixelTerrain(this.assets),target=paddedGroundCamera(camera,this.padding);builder.grounds=[...this.grounds];builder.patterns=this.patterns;this.pending={builder,iterator:builder.redraw(world,target,season),camera:target,key,fallback:fallback!,cpuMs:0,started:performance.now()};const task=this.pending;const job=composeTerrain(this.assets,world,target,season);if(job)task.job=job.then(result=>{if(this.pending!==task){result?.image.close();return;}if(result){builder.image=result.image as unknown as HTMLCanvasElement;Object.assign(builder.stats,result.stats);task.cpuMs=result.cpuMs;task.ready=true;}else task.job=undefined;});}
    const task=this.pending,start=performance.now();let done=!!task.ready;if(!task.job)do{done=!!task.iterator.next().done;}while(!done&&(performance.now()-start<(prepare?8:3)));const sliceMs=performance.now()-start;task.cpuMs+=sliceMs;this.stats.pending=done?0:1;if(!prepare&&fallback)this.stats.maxSliceMs=Math.max(this.stats.maxSliceMs,sliceMs);
    if(!done){const f=task.fallback;if(!f){ctx.fillStyle='#70956a';ctx.fillRect(0,0,camera.width,camera.height);return;}const ratio=viewCamera.scale/f.camera.scale;ctx.drawImage(f.image,Math.round(viewCamera.width/2+(f.camera.x-viewCamera.x)*viewCamera.scale-f.camera.width*ratio/2),Math.round(viewCamera.height/2-(f.camera.y-viewCamera.y)*viewCamera.scale-f.camera.height*ratio/2),Math.round(f.camera.width*ratio),Math.round(f.camera.height*ratio));this.waterPoints=f.water;return;}
    const builder=task.builder;this.image=builder.image;this.cachedCamera=task.camera;this.waitingRaster=builder.waitingRaster;this.waterPoints=builder.waterPoints;this.grounds=builder.grounds;const count=this.stats.redraws+1,hits=this.stats.cacheHits,groundCount=this.stats.groundRedraws+builder.stats.groundRedraws,maxSliceMs=this.stats.maxSliceMs;Object.assign(this.stats,builder.stats,{redraws:count,cacheHits:hits,groundRedraws:groundCount,lastRedrawMs:task.cpuMs,maxSliceMs});this.pending=null;const frame={key,camera:this.cachedCamera,image:this.image,water:this.waterPoints,provisional:!!this.waitingRaster};const oldOverview=this.overview;this.frames.unshift(frame);const retired=this.frames.splice(3);if(!this.overview||!this.overview.key.startsWith(prefix)||frame.camera.scale<this.overview.camera.scale)this.overview=frame;for(const old of [...retired,...(oldOverview&&oldOverview!==this.overview?[oldOverview]:[])])if(old!==this.overview&&!this.frames.some(f=>f.image===old.image))releaseRaster(old.image);
   }
  }
  const base=this.cachedCamera!,ratio=viewCamera.scale/base.scale;ctx.drawImage(this.image,Math.round(viewCamera.width/2+(base.x-viewCamera.x)*viewCamera.scale-base.width*ratio/2),Math.round(viewCamera.height/2-(base.y-viewCamera.y)*viewCamera.scale-base.height*ratio/2),Math.round(base.width*ratio),Math.round(base.height*ratio));
 }

 private *redraw(world:World,camera:PixelCamera,season:number):Generator<void>{
  this.illustrated=world.era==='medieval';this.image.width=camera.width;this.image.height=camera.height;const detail=this.image.getContext('2d',{willReadFrequently:true})!;detail.imageSmoothingEnabled=this.illustrated;detail.imageSmoothingQuality='high';let ctx=detail;
  this.origin={x:camera.width/2-camera.x*camera.scale,y:camera.height/2+camera.y*camera.scale};
  const grass=this.pattern(ctx,4,Math.max(24,Math.round(camera.scale*2.4))),water=this.pattern(ctx,7,Math.max(32,Math.round(camera.scale*3.2))),soil=this.pattern(ctx,5,Math.max(20,Math.round(camera.scale*1.5)));
  const corners=[[-100,-100],[camera.width+100,-100],[-100,camera.height+100],[camera.width+100,camera.height+100]].map(([x,y])=>fromPlane(camera.x+(x-camera.width/2)/camera.scale,camera.y-(y-camera.height/2)/camera.scale));
  const minX=Math.floor(Math.min(...corners.map(p=>p.x)))-8,maxX=Math.ceil(Math.max(...corners.map(p=>p.x)))+8,minZ=Math.floor(Math.min(...corners.map(p=>p.z)))-8,maxZ=Math.ceil(Math.max(...corners.map(p=>p.z)))+8;
  const groundStart=performance.now(),groundKey=[world.seed,world.profile,world.era??'ancient',season,camera.scale.toFixed(1),camera.width,camera.height].join(':'),ground=this.grounds.find(f=>f.key===groundKey&&f.camera.x===camera.x&&f.camera.y===camera.y);
  if(ground){ctx.drawImage(ground.image,0,0);this.waterPoints=ground.water;this.waitingRaster=ground.provisional?ground.camera:null;}
  else{
  const image=canvas();image.width=camera.width;image.height=camera.height;ctx=image.getContext('2d',{willReadFrequently:true})!;ctx.imageSmoothingEnabled=this.illustrated;ctx.fillStyle=this.illustrated?'#609b9b':'#27777d';ctx.fillRect(0,0,camera.width,camera.height);ctx.globalAlpha=this.illustrated?1:.13;ctx.fillStyle=water;ctx.fillRect(0,0,camera.width,camera.height);ctx.globalAlpha=1;this.waterPoints=[];
  // Resolve the height field into two small masks. Compositing the original
  // textures once avoids thousands of textured triangle fills and internal seams.
  const sampleStart=performance.now();let raster=this.sampler?.(camera)??groundRaster(world.seed,world.profile,camera);while(!raster){yield;raster=groundRaster(world.seed,world.profile,camera);}const mw=raster.width,mh=raster.height,mask=canvas(),tint=canvas();this.stats.sampleMs=performance.now()-sampleStart;this.stats.rasterStride=camera.width/mw;const maskStart=performance.now();mask.width=tint.width=mw;mask.height=tint.height=mh;this.waitingRaster=raster.provisional?camera:null;
  const mc=mask.getContext('2d',{willReadFrequently:true})!,tc=tint.getContext('2d',{willReadFrequently:true})!,alpha=mc.createImageData(mw,mh),color=tc.createImageData(mw,mh);
  alpha.data.set(raster.alpha);color.data.set(raster.color);
  mc.putImageData(alpha,0,0);tc.putImageData(color,0,0);
  yield;
  const land=canvas();land.width=camera.width;land.height=camera.height;const lc=land.getContext('2d',{willReadFrequently:true})!;lc.imageSmoothingEnabled=this.illustrated;lc.fillStyle=grass;lc.fillRect(0,0,camera.width,camera.height);lc.globalCompositeOperation='destination-in';lc.imageSmoothingEnabled=true;lc.drawImage(mask,0,0,mw,mh,0,0,camera.width,camera.height);lc.globalCompositeOperation='source-atop';
  if(season>=2){lc.fillStyle='#baa368';lc.globalAlpha=.25;lc.fillRect(0,0,camera.width,camera.height);}ctx.drawImage(land,0,0);ctx.imageSmoothingEnabled=true;ctx.globalAlpha=this.illustrated?.35:1;ctx.drawImage(tint,0,0,mw,mh,0,0,camera.width,camera.height);ctx.globalAlpha=1;ctx.imageSmoothingEnabled=this.illustrated;
  yield;
  this.stats.maskMs=performance.now()-maskStart;const waterStart=performance.now();
  // Water animation sampling is independent of landscape triangulation / zoom.
  let waterChunk=performance.now();for(let ix=Math.floor(minX/1.44);ix<Math.ceil(maxX/1.44);ix++)for(let iz=Math.floor(minZ/1.44);iz<Math.ceil(maxZ/1.44);iz++){if(performance.now()-waterChunk>3){yield;waterChunk=performance.now();}const x=ix*1.44,z=iz*1.44;if(waterDistance(x,z,world.seed)<-.65&&hash(x.toFixed(1)+z.toFixed(1))%3===0)this.waterPoints.push({x,z});}
  this.stats.waterMs=performance.now()-waterStart;detail.drawImage(image,0,0);this.grounds.unshift({key:groundKey,camera:{...camera},image,water:this.waterPoints,provisional:!!this.waitingRaster});this.grounds.length=Math.min(3,this.grounds.length);this.stats.groundRedraws++;ctx=detail;
  }
  this.stats.groundMs=performance.now()-groundStart;yield;const roadStart=performance.now();let chunkStart=performance.now();
  for(const e of world.elements){if(performance.now()-chunkStart>4){yield;chunkStart=performance.now();}if(!['home','building','craft','community'].includes(definition(e.kind).group)&&!e.landmark)continue;const at=screenPoint(e,camera,world.seed);if(at.x< -180||at.x>camera.width+180||at.y< -180||at.y>camera.height+180)continue;const space=interactionSpace(world,e);if(!space.registered)continue;
   // Scuff only the last metre of the real doorstep approach. The convex hull
   // of an around-the-side walk filled a large fan underneath every building.
   let remaining=1;const trail=[space.point];for(let i=space.approach.length-2;i>=0&&remaining>0;i--){const a=trail.at(-1)!,b=space.approach[i],d=Math.hypot(a.x-b.x,a.z-b.z);if(d<.001)continue;const u=Math.min(1,remaining/d);trail.push({x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u});remaining-=d;}
   const r=random(hash(e.id+'door-wear'));for(const p of samplePolyline(trail,.19)){const radius=.09+r()*.065,poly=Array.from({length:7},(_,i)=>{const a=i/7*Math.PI*2,d=radius*(.75+r()*.4);return screenPoint({x:p.x+Math.cos(a)*d,z:p.z+Math.sin(a)*d},camera,world.seed);});tracePolygon(ctx,poly);ctx.fillStyle=soil;ctx.globalAlpha=.085;ctx.fill();}ctx.globalAlpha=1;
  }
  // Collision parcels reserve space; they are not visible foundations. Only
  // planted fields need a complete cultivated soil footprint.
  for(const e of world.elements){if(performance.now()-chunkStart>3){yield;chunkStart=performance.now();}if(!isField(e.kind))continue;const poly=elementBoundary(e).map(p=>screenPoint(p,camera,world.seed));tracePolygon(ctx,poly);ctx.fillStyle=['rice','lotus','taro'].includes(e.kind)?this.pattern(ctx,6,85):soil;ctx.globalAlpha=.85;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle='#788e4e55';ctx.lineWidth=camera.scale*.065;ctx.lineJoin='round';ctx.stroke();}
  for(const market of marketsFor(world)){if(market.version===2)continue;const poly=marketCourt(market).map(p=>screenPoint(p,camera,world.seed));tracePolygon(ctx,poly);ctx.fillStyle=soil;ctx.globalAlpha=.12;ctx.fill();ctx.globalAlpha=1;}
  const urbanGround=medievalUrbanGround(world),urbanCells=new Map<string,typeof urbanGround.cells>();
  for(const cell of urbanGround.cells){
   if(performance.now()-chunkStart>3){yield;chunkStart=performance.now();}
   const half=cell.size/2,poly=[{x:cell.x-half,z:cell.z-half},{x:cell.x+half,z:cell.z-half},{x:cell.x+half,z:cell.z+half},{x:cell.x-half,z:cell.z+half}].map(p=>screenPoint(p,camera,world.seed));
   if(poly.every(p=>p.x<0||p.x>camera.width||p.y<0||p.y>camera.height))continue;
   tracePolygon(ctx,poly);ctx.fillStyle=this.pattern(ctx,PATH_SURFACES.indexOf('stone'),64);ctx.globalAlpha=cell.tone==='civic'?.92:cell.tone==='market'?.86:.72;ctx.fill();
   ctx.fillStyle=this.illustrated?(cell.tone==='civic'?'#e6d7bc':cell.tone==='market'?'#d7c6a8':'#d1c19f'):(cell.tone==='civic'?'#b0aba1':cell.tone==='market'?'#b7a88c':'#a29986');ctx.globalAlpha=.08;ctx.fill();ctx.globalAlpha=1;
  }
  for(const cell of urbanGround.cells){const key=Math.floor(cell.x/4)+':'+Math.floor(cell.z/4);const list=urbanCells.get(key)??[];list.push(cell);urbanCells.set(key,list);}
  const roads=designedRoads(world),groups=new Map<string,{surface:PathSurface;width:number;path:Path2D}>();
  // Project the footprint of each path in the ground plane. A screen-space
  // stroke made uphill lanes as broad as highways and acute intersections huge.
  for(const road of roads){
   if(performance.now()-chunkStart>4){yield;chunkStart=performance.now();}
   if(this.illustrated){
    // A single stroked centreline avoids a giant self-overlapping union of
    // thousands of circles, which stalls software Canvas path tessellation.
    const points=roundedRoadPoints(road,roads).map(p=>screenPoint(p,camera,world.seed));
    if(points.length<2)continue;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.lineCap=ctx.lineJoin='round';
    ctx.strokeStyle='#b3a589';ctx.globalAlpha=.25;ctx.lineWidth=Math.max(.8,camera.scale*(road.width*.75+.08));ctx.stroke();
    ctx.strokeStyle=road.surface==='boardwalk'?'#b29b73':road.surface==='stone'?'#d6c8ad':'#c9bc9c';ctx.globalAlpha=.94;ctx.lineWidth=Math.max(.65,camera.scale*road.width*.75);ctx.stroke();ctx.globalAlpha=1;continue;
   }
   const points=samplePolyline(roundedRoadPoints(road,roads),.22),width=Math.round(road.width/.035)*.035,key=road.surface+':'+width;let group=groups.get(key);if(!group){group={surface:road.surface,width,path:new Path2D()};groups.set(key,group);}
   for(let i=1;i<points.length;i++){
    if(performance.now()-chunkStart>3){yield;chunkStart=performance.now();}
    const a=points[i-1],b=points[i],mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2};if(world.bridges.some(bridge=>onBridge(mid,bridge)))continue;
    const length=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=-(b.z-a.z)/length,nz=(b.x-a.x)/length,half=width/2,poly=[{x:a.x+nx*half,z:a.z+nz*half},{x:b.x+nx*half,z:b.z+nz*half},{x:b.x-nx*half,z:b.z-nz*half},{x:a.x-nx*half,z:a.z-nz*half}].map(p=>screenPoint(p,camera,world.seed,groundHeight(p.x,p.z,world.seed)));
    group.path.moveTo(poly[0].x,poly[0].y);for(const p of poly.slice(1))group.path.lineTo(p.x,p.y);group.path.closePath();
    // Round joins have a real ground footprint, without long miter spikes.
    for(const p of[a,b]){const ring=Array.from({length:10},(_,j)=>screenPoint({x:p.x+Math.cos(-j*Math.PI/5)*half,z:p.z+Math.sin(-j*Math.PI/5)*half},camera,world.seed));group.path.moveTo(ring[0].x,ring[0].y);ring.slice(1).forEach(p=>group!.path.lineTo(p.x,p.y));group.path.closePath();}
   }
  }
  ctx.lineJoin=ctx.lineCap='round';
  // Every shoulder goes down before any interior so junctions stay connected.
  for(const g of groups.values()){if(performance.now()-chunkStart>3){yield;chunkStart=performance.now();}ctx.strokeStyle=this.illustrated?'#b3a589':'#91906a';ctx.globalAlpha=this.illustrated?.14:.2;ctx.lineWidth=camera.scale*.12;ctx.stroke(g.path);}ctx.globalAlpha=1;
  for(const surface of PATH_SURFACES)for(const g of groups.values())if(g.surface===surface){if(performance.now()-chunkStart>3){yield;chunkStart=performance.now();}ctx.fillStyle=this.pattern(ctx,PATH_SURFACES.indexOf(surface),surface==='boardwalk'?84:64);ctx.globalAlpha=g.width<.245?.64:.94;ctx.fill(g.path);ctx.globalAlpha=1;}
  this.stats.roadsMs=performance.now()-roadStart;yield;const vegetationStart=performance.now();chunkStart=performance.now();
  // Index local blockers once, rather than testing every plant candidate against
  // every path and element in a late village.
  const blockers=new Map<string,{x:number;z:number;radius:number}[]>(),roadBins=new Map<string,typeof roads>();
  const index=<T,>(map:Map<string,T[]>,item:T,minX:number,maxX:number,minZ:number,maxZ:number)=>{for(let x=Math.floor(minX/4);x<=Math.floor(maxX/4);x++)for(let z=Math.floor(minZ/4);z<=Math.floor(maxZ/4);z++){const k=x+':'+z;let list=map.get(k);if(!list){list=[];map.set(k,list);}list.push(item);}};
  for(const e of world.elements){const radius=elementRadius(e);index(blockers,{x:e.x,z:e.z,radius},e.x-radius-.5,e.x+radius+.5,e.z-radius-.5,e.z+radius+.5);}
  for(const m of world.markets??[])for(const s of m.stalls)index(blockers,{...s,radius:.6},s.x-1.1,s.x+1.1,s.z-1.1,s.z+1.1);
  for(const road of roads){const r=road.width/2+.2;index(roadBins,road,Math.min(road.a.x,road.b.x)-r,Math.max(road.a.x,road.b.x)+r,Math.min(road.a.z,road.b.z)-r,Math.max(road.a.z,road.b.z)+r);}
  const free=(p:Point,margin:number)=>{const bx=Math.floor(p.x/4),bz=Math.floor(p.z/4),k=bx+':'+bz;for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const c of urbanCells.get((bx+dx)+':'+(bz+dz))??[])if(Math.abs(p.x-c.x)<=c.size/2+margin&&Math.abs(p.z-c.z)<=c.size/2+margin)return false;return roadClearance(p,roadBins.get(k)??[])&&(blockers.get(k)??[]).every(e=>Math.hypot(p.x-e.x,p.z-e.z)>e.radius+margin);};
  const detailStep=this.illustrated?2:1,startX=Math.floor(minX/detailStep)*detailStep,startZ=Math.floor(minZ/detailStep)*detailStep;
  for(let gx=startX;gx<maxX;gx+=detailStep)for(let gz=startZ;gz<maxZ;gz+=detailStep){if(performance.now()-chunkStart>4){yield;chunkStart=performance.now();}const r=random(world.seed+hash('bank:'+gx+':'+gz)),p={x:gx+r()*.7,z:gz+r()*.7},d=waterDistance(p.x,p.z,world.seed);if(d<.05||d>.65||!free(p,.35)||this.illustrated)continue;const at=screenPoint(p,camera,world.seed);paintSprite(ctx,this.assets.fences.frames[12+hash(gx+':'+gz)%4],at,camera.scale*(.62+r()*.3));}
  for(let gx=startX;gx<maxX;gx+=detailStep)for(let gz=startZ;gz<maxZ;gz+=detailStep){if(performance.now()-chunkStart>4){yield;chunkStart=performance.now();}const i=hash(gx+':'+gz);const r=random(world.seed+i);if(this.illustrated||r()<.84)continue;const p={x:gx+r(),z:gz+r()},at=screenPoint(p,camera,world.seed);if(at.x< -30||at.y< -30||at.x>camera.width+30||at.y>camera.height+30||waterDistance(p.x,p.z,world.seed)<.55||!free(p,.45))continue;const flowers=i%7===0,index=flowers?13:i%9===0?15:14;paintSprite(ctx,this.assets.nature.frames[index],at,camera.scale*(flowers?.48:.29));}
  this.stats.vegetationMs=performance.now()-vegetationStart;
 }
}
