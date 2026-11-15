import type {PixelAssets,AtlasName} from './pixelAssets.ts';
import type {ProjectedCamera} from './pixelProjection.ts';
import type {World} from './world.ts';
import {interactionSpace} from './interactionSpaces.ts';

export type TerrainComposition={image:ImageBitmap;stats:Record<string,number>;cpuMs:number};
type Job={decoding?:boolean;id:number;world:World;camera:ProjectedCamera;season:number;resolve:(result:TerrainComposition|undefined)=>void};
export const terrainCompositorStats={state:'idle',error:'',completed:0};
const compositors=new WeakMap<PixelAssets,TerrainCompositor>();
const atlases:AtlasName[]=['surfaces','fences','nature'];

/** One active composition and one latest view. Camera input never waits for it. */
export class TerrainCompositor{
 private worker:Worker;private ready=false;private failed=false;private serial=0;private active?:Job;private queued?:Job;private watchdog?:ReturnType<typeof setTimeout>;
 constructor(assets:PixelAssets){
  terrainCompositorStats.state='starting';this.worker=new Worker(new URL('./terrainCompositor.worker.ts',import.meta.url),{type:'module'});
  this.armTimeout(15000,'Terrain worker startup timed out');
  this.worker.onmessage=async event=>{
   if(this.failed)return;
   if(event.data.ready){if(this.ready)return;this.clearTimeout();terrainCompositorStats.state='ready';this.ready=true;this.pump();return;}
   if(event.data.error&&!this.ready){terrainCompositorStats.error=event.data.error;this.fail();return;}
   const job=this.active;if(!job||event.data.id!==job.id||job.decoding)return;
   if(event.data.error){terrainCompositorStats.error=event.data.error;this.fail();return;}
   // Bitmap creation is part of the job: retain its watchdog and active slot
   // until decoding settles, rather than leaving a promise stranded forever.
   job.decoding=true;const result=event.data.result;
   try{
    const image=await createImageBitmap(result.pixels);
    if(this.failed||this.active!==job){image.close();return;}
    this.clearTimeout();this.active=undefined;terrainCompositorStats.completed++;terrainCompositorStats.state='ready';
    job.resolve({image,stats:result.stats,cpuMs:result.cpuMs});
   }catch{
    if(this.failed||this.active!==job)return;
    this.clearTimeout();this.active=undefined;terrainCompositorStats.state='ready';job.resolve(undefined);
   }
   this.pump();
  };
  this.worker.onerror=event=>{terrainCompositorStats.error=event.message;this.fail();};
  try{const entries=atlases.map(name=>{const image=assets[name].image as HTMLCanvasElement,pixels=image.getContext('2d')!.getImageData(0,0,image.width,image.height);return[name,{pixels,frames:assets[name].frames.map(({image,...frame})=>frame)}] as const;});
   this.worker.postMessage({assets:Object.fromEntries(entries)},entries.map(([,atlas])=>atlas.pixels.data.buffer));
  }catch{this.fail();}
 }
 private clearTimeout(){if(this.watchdog!==undefined){clearTimeout(this.watchdog);this.watchdog=undefined;}}
 private armTimeout(ms:number,message:string){this.clearTimeout();this.watchdog=setTimeout(()=>{terrainCompositorStats.error=message;this.fail();},ms);}
 private fail(){this.clearTimeout();terrainCompositorStats.state='failed';this.failed=true;this.worker.terminate();this.active?.resolve(undefined);this.queued?.resolve(undefined);this.active=this.queued=undefined;}
 private pump(){if(!this.ready||this.active||!this.queued||this.failed)return;const job=this.queued;this.queued=undefined;this.active=job;terrainCompositorStats.state='composing';this.armTimeout(30000,'Terrain composition timed out');try{this.worker.postMessage({id:job.id,world:job.world,camera:job.camera,season:job.season,spaces:job.world.elements.map(e=>({id:e.id,space:interactionSpace(job.world,e)}))});}catch{this.fail();}}
 request(world:World,camera:ProjectedCamera,season:number){
  if(this.failed)return Promise.resolve(undefined);
  this.queued?.resolve(undefined);
  const result=new Promise<TerrainComposition|undefined>(resolve=>{this.queued={id:++this.serial,world,camera,season,resolve};});this.pump();return result;
 }
}

export function supportsTerrainComposition(){return typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'&&typeof createImageBitmap!=='undefined';}
export function composeTerrain(assets:PixelAssets,world:World,camera:ProjectedCamera,season:number){
 // Illustrated terrain uses the bounded main-thread compositor with the mask
 // sampler worker; avoid platform-dependent OffscreenCanvas bitmap stalls.
 if(world.era==='medieval'||!supportsTerrainComposition())return;
 try{let compositor=compositors.get(assets);if(!compositor){compositor=new TerrainCompositor(assets);compositors.set(assets,compositor);}return compositor.request(world,camera,season);}catch{return;}
}
