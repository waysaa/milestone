import type {PixelAssets,AtlasName} from './pixelAssets.ts';
import type {ProjectedCamera} from './pixelProjection.ts';
import type {World} from './world.ts';
import {interactionSpace} from './interactionSpaces.ts';

export type TerrainComposition={image:ImageBitmap;stats:Record<string,number>;cpuMs:number};
type Job={id:number;world:World;camera:ProjectedCamera;season:number;resolve:(result:TerrainComposition|undefined)=>void};
export const terrainCompositorStats={state:'idle',error:'',completed:0};
const compositors=new WeakMap<PixelAssets,TerrainCompositor>();
const atlases:AtlasName[]=['surfaces','fences','nature'];

/** One active composition and one latest view. Camera input never waits for it. */
export class TerrainCompositor{
 private worker:Worker;private ready=false;private failed=false;private serial=0;private active?:Job;private queued?:Job;
 constructor(assets:PixelAssets){
  terrainCompositorStats.state='starting';this.worker=new Worker(new URL('./terrainCompositor.worker.ts',import.meta.url),{type:'module'});
  this.worker.onmessage=async event=>{
   if(event.data.ready){terrainCompositorStats.state='ready';this.ready=true;this.pump();return;}
   const job=this.active;this.active=undefined;
   if(event.data.error){terrainCompositorStats.error=event.data.error;job?.resolve(undefined);this.fail();return;}
   if(job&&event.data.id===job.id){terrainCompositorStats.completed++;terrainCompositorStats.state='ready';const result=event.data.result;try{const image=await createImageBitmap(result.pixels);job.resolve({image,stats:result.stats,cpuMs:result.cpuMs});}catch{job.resolve(undefined);}}
   this.pump();
  };
  this.worker.onerror=event=>{terrainCompositorStats.error=event.message;this.fail();};
  try{const entries=atlases.map(name=>{const image=assets[name].image as HTMLCanvasElement,pixels=image.getContext('2d')!.getImageData(0,0,image.width,image.height);return[name,{pixels,frames:assets[name].frames.map(({image,...frame})=>frame)}] as const;});
   this.worker.postMessage({assets:Object.fromEntries(entries)},entries.map(([,atlas])=>atlas.pixels.data.buffer));
  }catch{this.fail();}
 }
 private fail(){terrainCompositorStats.state='failed';this.failed=true;this.worker.terminate();this.active?.resolve(undefined);this.queued?.resolve(undefined);this.active=this.queued=undefined;}
 private pump(){if(!this.ready||this.active||!this.queued||this.failed)return;const job=this.queued;this.queued=undefined;this.active=job;terrainCompositorStats.state='composing';try{this.worker.postMessage({id:job.id,world:job.world,camera:job.camera,season:job.season,spaces:job.world.elements.map(e=>({id:e.id,space:interactionSpace(job.world,e)}))});}catch{this.fail();}}
 request(world:World,camera:ProjectedCamera,season:number){
  if(this.failed)return Promise.resolve(undefined);
  this.queued?.resolve(undefined);
  const result=new Promise<TerrainComposition|undefined>(resolve=>{this.queued={id:++this.serial,world,camera,season,resolve};});this.pump();return result;
 }
}

export function supportsTerrainComposition(){return typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'&&typeof createImageBitmap!=='undefined';}
export function composeTerrain(assets:PixelAssets,world:World,camera:ProjectedCamera,season:number){
 if(!supportsTerrainComposition())return;
 try{let compositor=compositors.get(assets);if(!compositor){compositor=new TerrainCompositor(assets);compositors.set(assets,compositor);}return compositor.request(world,camera,season);}catch{return;}
}
