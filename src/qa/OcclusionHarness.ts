import {PixelPainter,screenPoint,type PixelCamera} from '../pixelRenderer';
import {loadPixelAssets} from '../pixelAssets';
import {VillageRuntime} from '../villageRuntime';
import {groundPlane,fromPlane} from '../pixelProjection';
import {initialEnvironment} from '../environment';
import {waterDistance} from '../terrain';
import type {World,WorldElement} from '../world';
import type {ResidentState} from '../simulation';

// Exercise the real painter and authored atlases on a transparent ground. The
// invisible actor is solely an occlusion probe; no real worlds or saves are used.
const root=document.getElementById('root')!;
document.body.style.cssText='margin:24px;background:#eee7d1;color:#463526;font:16px monospace';
root.style.cssText='display:flex;gap:20px;flex-wrap:wrap';
void loadPixelAssets().then(assets=>{
 root.replaceChildren();
 const seed=1200008016,at={x:8,z:8};
 while(waterDistance(at.x,at.z,seed)<3)at.x+=1;
 const center=groundPlane(at,seed),camera:PixelCamera={...center,scale:90,width:260,height:310};camera.y+=.9;
 const base:World={id:'occlusion-check',layoutVersion:2,seed,theme:'plain',name:'检查',createdAt:0,environment:{...initialEnvironment(),elapsed:600,running:false,weatherOverride:'clear'},elements:[],scenery:[],paths:[],bridges:[],events:[],settlements:[],links:[],markets:[]};
 const tests=[{label:'普通树',species:0},{label:'开花树',species:10},{label:'果树',kind:'orchard'},{label:'柳树',kind:'willow'}] as const;
 for(const test of tests){
  const world=structuredClone(base),element={id:'specimen',kind:'kind'in test?test.kind:'orchard',...at,access:{...at},rotation:0,variant:0,model:0,createdAt:0,boundary:[],settlementId:'main',districtId:'main'} as WorldElement;
  if('species'in test)world.scenery=[{id:'specimen',...at,species:test.species,model:0,scale:1,rotation:0}];else world.elements=[element];
  const runtime=new VillageRuntime(world),painter=new PixelPainter(assets,[],new Map());
  // Isolate sprite alpha from terrain, solar shading and atmospheric overlays.
  Object.assign(painter,{terrain:{draw(){},waterPoints:[]}});
  for(const name of ['water','dapple','shadow','clouds','grade','sunlight','weather','nightLight'] as const)painter.atmosphere[name]=()=>{};
  painter.atmosphere.surface=sprite=>sprite;
  const section=document.createElement('section'),title=document.createElement('h2');title.textContent=test.label;section.append(title);
  const alphas:number[]=[];
  for(const behind of [false,true]){
   const canvas=document.createElement('canvas');canvas.width=camera.width;canvas.height=camera.height;canvas.style.cssText='background:#788357;display:block;border:1px solid #514c34';
   const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
   if(behind){
    // Search a real projected point well inside this specimen's crown.
    const frame='species'in test?test.species===10?assets.garden.frames[0]:assets.natureVariants.frames[test.species]:assets.natureVariants.frames[test.kind==='willow'?5:8],width=camera.scale*('species'in test?3.45:2.7),p=screenPoint(at,camera,seed),ratio=width/frame.baseW,top=p.y+(frame.y-frame.ay)*ratio,head=(top+p.y-camera.scale*.15)/2,foot=head+camera.scale*.65;
    const position=fromPlane(camera.x,camera.y-(foot-camera.height/2)/camera.scale);
    const actor={id:'probe',...position,y:0,inside:false,seated:false,mode:'rest'} as ResidentState;
    // screenPoint's explicit height includes .1 world units.
    Object.assign(actor,fromPlane(camera.x,camera.y-(foot-camera.height/2)/camera.scale,.1));
    runtime.simulation.actors.set(actor.id,actor);
   }
   painter.draw(ctx,world,runtime,camera,null,true,0);
   const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;let max=0;for(let i=3;i<pixels.length;i+=4)max=Math.max(max,pixels[i]);alphas.push(max);
   const label=document.createElement('p');label.textContent=behind?'人物在后方：整张素材淡化':'无遮挡：完整显示';section.append(label,canvas);
  }
  const result=document.createElement('output'),pass=alphas[0]===255&&alphas[1]>0&&alphas[1]<100;
  result.dataset.pass=String(pass);result.textContent=`${pass?'通过':'失败'} · 最大不透明度 ${alphas.join(' → ')}/255`;section.append(result);root.append(section);
 }
}).catch(error=>{root.textContent=String(error);});
