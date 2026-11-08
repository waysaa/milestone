import {solarLighting} from './solarLighting';
import {waterFlow} from './waterFlow';
import {fromPlane as groundFromPlane} from './pixelProjection';
import {environmentAt,type EnvironmentSnapshot} from './environment';
import type {World} from './world';
import type {PixelAssets,Sprite} from './pixelAssets';
import type {PixelCamera} from './pixelRenderer';
import {screenPoint} from './pixelRenderer';
import {groundHeight,waterDistance} from './terrain';
import {fromPlane} from './pixelProjection';
import {elementBoundary} from './world';
import {pointInside} from './footprints';
import {random,hash} from './random';
import {EFFECT_FRAMES as F} from './pixelStructures';

export function pixelLight(env:EnvironmentSnapshot){const s=solarLighting(env);return{...s,night:s.night*.62};}
export function paintEffect(ctx:CanvasRenderingContext2D,s:Sprite,x:number,y:number,width:number,alpha=1){ctx.save();ctx.globalAlpha*=alpha;ctx.drawImage(s.image,s.x,s.y,s.w,s.h,Math.round(x-width/2),Math.round(y-width*s.h/s.w/2),Math.round(width),Math.round(width*s.h/s.w));ctx.restore();}

export class PixelAtmosphere{
 private masks=new Map<Sprite,HTMLCanvasElement>();private surfaces=new WeakMap<Sprite,Map<string,Sprite>>();private flowCache=new Map<string,{x:number;z:number;dx:number;dz:number;speed:number;phase:number;length:number}[]>();
 constructor(private assets:PixelAssets){}
 shadow(ctx:CanvasRenderingContext2D,s:Sprite,p:{x:number;y:number},width:number,env:EnvironmentSnapshot,flip=false){
  const light=pixelLight(env);if(light.strength<.01)return;
  if(!this.masks.has(s)){const mask=document.createElement('canvas');mask.width=Math.ceil(s.w);mask.height=Math.ceil(s.h);const c=mask.getContext('2d',{willReadFrequently:true})!;c.drawImage(s.image,s.x,s.y,s.w,s.h,0,0,s.w,s.h);c.globalCompositeOperation='source-in';c.fillStyle='#18362e';c.fillRect(0,0,mask.width,mask.height);if(this.masks.size>550){const oldest=this.masks.keys().next().value!;this.masks.get(oldest)!.width=0;this.masks.delete(oldest);}this.masks.set(s,mask);}
  const r=width/s.baseW,ax=(s.ax-s.x)*r,ay=(s.ay-s.y)*r;
  ctx.save();ctx.globalAlpha=light.strength;ctx.globalCompositeOperation='multiply';ctx.translate(p.x,p.y);ctx.transform(flip?-1:1,0,-light.dx*light.length,light.dy*light.length,0,0);ctx.drawImage(this.masks.get(s)!,-ax,-ay,s.w*r,s.h*r);ctx.restore();
 }
 contact(ctx:CanvasRenderingContext2D,p:{x:number;y:number},scale:number,env:EnvironmentSnapshot){
  // The small authored contact patch shares the sprite's weight-bearing foot point.
  // It is independent of the sun's longer projected silhouette.
  ctx.save();ctx.globalCompositeOperation='multiply';paintEffect(ctx,this.assets.effects.frames[F.groundShadow],p.x,p.y+.5,scale*.32,.28-solarLighting(env).night*.1);ctx.restore();
 }
 clouds(ctx:CanvasRenderingContext2D,camera:PixelCamera,world:World,time:number,reduced:boolean){
  const env=environmentAt(world.environment,world.seed),drift=reduced?0:time*env.wind*.26,spanX=camera.width/camera.scale,spanY=camera.height/camera.scale;
  ctx.save();ctx.globalCompositeOperation='multiply';
  for(let gx=Math.floor((camera.x-spanX-drift)/18);gx<=Math.ceil((camera.x+spanX-drift)/18);gx++)for(let gy=Math.floor((camera.y-spanY)/14);gy<=Math.ceil((camera.y+spanY)/14);gy++){
   const r=random(world.seed+gx*947+gy*127);if(r()>(env.weather==='clear'?.32:.72))continue;
   const wx=gx*18+r()*7+drift,wy=gy*14+r()*6,x=camera.width/2+(wx-camera.x)*camera.scale,y=camera.height/2-(wy-camera.y)*camera.scale;
   if(x< -400||x>camera.width+400||y< -300||y>camera.height+300)continue;
   paintEffect(ctx,this.assets.effects.frames[F.cloudShadow],x,y,camera.scale*(8+r()*7),(env.weather==='clear'?.14:.24)*(1-solarLighting(env).night*.55));
  }ctx.restore();
 }
 surface(sprite:Sprite,env:EnvironmentSnapshot):Sprite{
  const sun=solarLighting(env),key=[Math.round(env.hour*4),env.weather].join(':');let cache=this.surfaces.get(sprite);if(cache?.has(key))return cache.get(key)!;
  if(!cache){cache=new Map();this.surfaces.set(sprite,cache);}if(cache.size>1){for(const old of cache.values())(old.image as HTMLCanvasElement).width=0;cache.clear();}const image=document.createElement('canvas');image.width=Math.ceil(sprite.w);image.height=Math.ceil(sprite.h);const c=image.getContext('2d',{willReadFrequently:true})!;c.imageSmoothingEnabled=false;c.drawImage(sprite.image,sprite.x,sprite.y,sprite.w,sprite.h,0,0,image.width,image.height);
  const side=Math.max(-1,Math.min(1,-sun.dx)),gradient=c.createLinearGradient(0,image.height*.18,image.width,image.height*.18),cool=sun.direct*(.075+sun.warmth*.2),warm=sun.direct*(.045+sun.warmth*.4),t=(side+1)/2;gradient.addColorStop(0,`rgba(${Math.round(54+(255-54)*t)},${Math.round(80+(239-sun.warmth*39-80)*t)},${Math.round(105+(206-sun.warmth*83-105)*t)},${cool*(1-t)+warm*t})`);gradient.addColorStop(.5,`rgba(250,209,158,${sun.warmth*sun.direct*.055})`);gradient.addColorStop(1,`rgba(${Math.round(255-(255-54)*t)},${Math.round(239-sun.warmth*39+(80-239+sun.warmth*39)*t)},${Math.round(206-sun.warmth*83+(105-206+sun.warmth*83)*t)},${warm*(1-t)+cool*t})`);c.globalCompositeOperation='source-atop';c.fillStyle=gradient;c.fillRect(0,0,image.width,image.height);
  const result={...sprite,image,x:0,y:0,ax:sprite.ax-sprite.x,ay:sprite.ay-sprite.y};cache.set(key,result);return result;
 }
 grade(ctx:CanvasRenderingContext2D,camera:PixelCamera,world:World){
  const env=environmentAt(world.environment,world.seed),sun=solarLighting(env);ctx.save();
  if(sun.night>0){ctx.fillStyle=`rgba(15,29,58,${sun.night*.54})`;ctx.fillRect(0,0,camera.width,camera.height);}
  if(sun.warmth>.01){ctx.globalCompositeOperation='soft-light';ctx.fillStyle=`rgba(244,177,112,${sun.warmth*(1-sun.cloud)*.19})`;ctx.fillRect(0,0,camera.width,camera.height);}
  if(env.weather!=='clear'){ctx.globalCompositeOperation='multiply';ctx.fillStyle=`rgba(135,157,177,${env.rain?.11:.065})`;ctx.fillRect(0,0,camera.width,camera.height);}ctx.restore();
 }
 sunlight(ctx:CanvasRenderingContext2D,camera:PixelCamera,world:World){
  const sun=solarLighting(environmentAt(world.environment,world.seed));if(sun.night>.985)return;
  const phase=Math.max(0,Math.min(1,(environmentAt(world.environment,world.seed).hour-6)/12)),x=camera.width*(.16+phase*.68),height=camera.height,intensity=(1-sun.night)*(1-sun.cloud)*(.43+sun.warmth*.3);
  ctx.save();ctx.globalCompositeOperation='screen';
  // The source is outside the top edge; every lobe has a transparent soft edge.
  ctx.save();ctx.translate(x,-height*.055);ctx.scale(camera.width*.68,height*.47);
  const halo=ctx.createRadialGradient(0,0,0,0,0,1);halo.addColorStop(0,`rgba(255,237,190,${intensity})`);halo.addColorStop(.18,`rgba(255,222,157,${intensity*.65})`);halo.addColorStop(.55,`rgba(249,205,135,${intensity*.18})`);halo.addColorStop(1,'rgba(245,201,135,0)');ctx.fillStyle=halo;ctx.fillRect(-1,-1,2,2);ctx.restore();
  for(let i=0;i<3;i++){ctx.save();ctx.translate(x+(i-1)*camera.width*.095,height*.11);ctx.rotate((phase-.5)*.42+(i-1)*.09);ctx.scale(camera.width*(.026+i*.008),height*(.42+i*.03));const ray=ctx.createRadialGradient(0,0,0,0,0,1);ray.addColorStop(0,`rgba(255,235,186,${intensity*.13})`);ray.addColorStop(.45,`rgba(252,219,163,${intensity*.07})`);ray.addColorStop(1,'rgba(251,220,166,0)');ctx.fillStyle=ray;ctx.fillRect(-1,-1,2,2);ctx.restore();}
  ctx.restore();
 }
 root(ctx:CanvasRenderingContext2D,p:{x:number;y:number},scale:number,seed:number,front=false,env?:EnvironmentSnapshot){
  const r=random(seed);ctx.save();ctx.globalCompositeOperation=front?'source-over':'multiply';ctx.globalAlpha=front?1:.32;
  if(!front){ctx.fillStyle='#6b6040';ctx.beginPath();for(let i=0;i<9;i++){const a=i/9*Math.PI*2,d=scale*(.27+r()*.19),x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d*.34;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();ctx.fill();}
  else{for(let i=0;i<26;i++){ctx.fillStyle=env?.season===3?(i%2?'#dbe1cf':'#ecedde'):(i%2?'#657844':'#7c8a4c');const x=Math.round(p.x+(r()-.5)*scale*.92),y=Math.round(p.y+scale*(.03+r()*.2)),blade=Math.max(1,Math.round(scale*(.025+r()*.06)));ctx.fillRect(x,y,Math.max(1,Math.round(scale*.045)),blade);}}ctx.restore();
 }
 hearth(ctx:CanvasRenderingContext2D,emitter:{x:number;y:number},scale:number,world:World,time:number,reduced:boolean,fire=true,smoke=true,seed=0){
  const env=environmentAt(world.environment,world.seed);
  if(fire){const night=solarLighting(env).night;if(night>.01){ctx.save();ctx.globalAlpha*=night;const glow=ctx.createRadialGradient(emitter.x,emitter.y,0,emitter.x,emitter.y,scale*1.3);glow.addColorStop(0,'#ffc65d70');glow.addColorStop(1,'#d5842600');ctx.fillStyle=glow;ctx.fillRect(emitter.x-scale*1.3,emitter.y-scale*1.3,scale*2.6,scale*2.6);ctx.restore();}const frame=Math.floor(time*6+seed)%4;paintEffect(ctx,this.assets.effects.frames[F.flame[frame]],emitter.x,emitter.y-scale*.16,scale*.42,.92-env.rain*.18);}
  if(smoke){for(let i=0;i<5;i++){const age=reduced?i*.17:(time*.21+i*.19+seed*.001)%1,frame=Math.min(5,Math.floor(age*6)),x=emitter.x+age*scale*(env.wind*.9)+Math.sin(age*5+seed)*scale*.035,y=emitter.y-scale*(.38+age*1.4);paintEffect(ctx,this.assets.effects.frames[F.smoke[frame]],x,y,scale*(.32+age*.55),(1-age)*.56);}}
 }
 nightLight(ctx:CanvasRenderingContext2D,p:{x:number;y:number;groundX?:number;groundY?:number;strength?:number},scale:number,world:World,time:number,reduced:boolean){
  const night=solarLighting(environmentAt(world.environment,world.seed)).night;if(night<.01)return;
  const sourceStrength=p.strength??1,strength=sourceStrength*night,radius=scale*(1.55+Math.min(1,sourceStrength)*1.25),pulse=reduced?1:1+Math.sin(time*2.1+p.x*.01)*.025,gx=p.groundX??p.x,gy=p.groundY??p.y+scale*.15;
  ctx.save();ctx.globalCompositeOperation='screen';
  ctx.save();ctx.translate(gx,gy);ctx.scale(1,.43);const ground=ctx.createRadialGradient(0,0,0,0,0,radius);ground.addColorStop(0,`rgba(255,162,57,${.26*strength*pulse})`);ground.addColorStop(.45,`rgba(236,125,37,${.13*strength})`);ground.addColorStop(1,'rgba(214,104,28,0)');ctx.fillStyle=ground;ctx.fillRect(-radius,-radius,radius*2,radius*2);ctx.restore();
  const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius*.8);glow.addColorStop(0,`rgba(255,207,112,${.28*strength})`);glow.addColorStop(.25,`rgba(249,165,65,${.13*strength})`);glow.addColorStop(1,'rgba(235,132,36,0)');ctx.fillStyle=glow;ctx.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);
  ctx.fillStyle=strength>.7?'#ffd995':'#ffc66c';ctx.globalAlpha=.9;ctx.fillRect(Math.round(p.x)-1,Math.round(p.y)-2,2,3);ctx.restore();
 }
 weather(ctx:CanvasRenderingContext2D,camera:PixelCamera,world:World,time:number,reduced:boolean){
  const env=environmentAt(world.environment,world.seed);if(reduced||!env.rain&&!env.snow)return;
  if(env.snow){const r=random(world.seed+280);ctx.save();ctx.fillStyle='#edf1e8';ctx.globalAlpha=.75;for(let i=0;i<180;i++){const x=(r()*camera.width+time*(3+r()*4))%camera.width,y=(r()*camera.height+time*(10+r()*8))%camera.height;ctx.fillRect(Math.round(x),Math.round(y),2,2);}ctx.restore();return;}
  const cell=110/camera.scale,spanX=camera.width/camera.scale,spanY=camera.height/camera.scale,solids=world.elements.filter(e=>['shelter','grainMill','granary','kilnHut','kitchen','meetingHouse','loomHut'].includes(e.kind)).map(elementBoundary);
  ctx.save();ctx.lineCap='round';ctx.strokeStyle='#c8e0e9';
  for(let layer=0;layer<3;layer++)for(let ix=Math.floor((camera.x-spanX*.6)/cell);ix<Math.ceil((camera.x+spanX*.6)/cell);ix++)for(let iy=Math.floor((camera.y-spanY*.7)/cell);iy<Math.ceil((camera.y+spanY*.7)/cell);iy++){
   const r=random(world.seed+ix*2971+iy*831+layer*8173);if(r()>env.rain*.9)continue;
   const plane={x:(ix+r())*cell,y:(iy+r())*cell},point=fromPlane(plane.x,plane.y),water=waterDistance(point.x,point.z,world.seed)<0,at=screenPoint(point,camera,world.seed,water?0:groundHeight(point.x,point.z,world.seed)),height=85+layer*43,velocity=(150+layer*55)*(.8+r()*.4),phase=((time*velocity/height+r()*7)%1+1)%1,wind=(10+env.wind*18)*(1-phase),x=at.x-wind,y=at.y-height*(1-phase),len=3+layer*2+r()*2;
   ctx.globalAlpha=(.16+layer*.085)*(1-solarLighting(env).night*.35);ctx.lineWidth=layer===2?1.15:1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(10+env.wind*18)/height*len,y+len);ctx.stroke();
   if(phase>.91&&at.x>0&&at.x<camera.width&&at.y>0&&at.y<camera.height&&!solids.some(poly=>pointInside(point,poly))){const u=(phase-.91)/.09;ctx.globalAlpha=(1-u)*.38;if(water){ctx.beginPath();ctx.ellipse(at.x,at.y,1+u*4,.6+u*1.5,0,0,Math.PI*2);ctx.stroke();}else{ctx.fillStyle='#bdd4cc';ctx.fillRect(Math.round(at.x-u*2),Math.round(at.y-2+u*2),1,1);ctx.fillRect(Math.round(at.x+u*2),Math.round(at.y-2+u*2),1,1);}}
  }ctx.restore();
 }
 water(ctx:CanvasRenderingContext2D,camera:PixelCamera,world:World,_points:{x:number;z:number}[],time:number,reduced:boolean){
  const env=environmentAt(world.environment,world.seed),sun=solarLighting(env),corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>groundFromPlane(camera.x+x*camera.width/camera.scale/2,camera.y+y*camera.height/camera.scale/2)),cell=9;
  const x0=Math.floor(Math.min(...corners.map(p=>p.x))/cell)-1,x1=Math.ceil(Math.max(...corners.map(p=>p.x))/cell)+1,z0=Math.floor(Math.min(...corners.map(p=>p.z))/cell)-1,z1=Math.ceil(Math.max(...corners.map(p=>p.z))/cell)+1;
  ctx.save();ctx.lineCap='butt';ctx.lineWidth=1;ctx.strokeStyle=sun.warmth>.35?'#f4d39b':'#b2d7ce';
  for(let ix=x0;ix<=x1;ix++)for(let iz=z0;iz<=z1;iz++){
   const key=`${world.seed}:${ix}:${iz}`;let particles=this.flowCache.get(key);if(!particles){const r=random(hash(key));particles=[];for(let i=0;i<78;i++){const point={x:(ix+r())*cell,z:(iz+r())*cell};if(waterDistance(point.x,point.z,world.seed)>-.45)continue;const flow=waterFlow(point,world.seed);particles.push({...point,...flow,phase:r(),length:.3+r()*.5});}this.flowCache.set(key,particles);if(this.flowCache.size>400)this.flowCache.delete(this.flowCache.keys().next().value!);}
   for(const p of particles){const phase=((time*p.speed/5.8+p.phase)%1),offset=(phase-.5)*5.8,q={x:p.x+p.dx*offset,z:p.z+p.dz*offset},tail={x:q.x-p.dx*p.length,z:q.z-p.dz*p.length};if(waterDistance(q.x,q.z,world.seed)>-.18||waterDistance(tail.x,tail.z,world.seed)>-.18)continue;const a=screenPoint(q,camera,world.seed,-.12),b=screenPoint(tail,camera,world.seed,-.12);if(a.x<0||a.x>camera.width||a.y<0||a.y>camera.height)continue;const origin=groundFromPlane(world.plan?.center.x??camera.x,world.plan?.center.y??camera.y),cross=(q.x-origin.x)*sun.world.z-(q.z-origin.z)*sun.world.x,reflection=Math.exp(-Math.pow((cross-Math.sin((env.hour-12)/12*Math.PI)*3)/2.6,2))*sun.warmth*(1-sun.cloud);ctx.strokeStyle=reflection>.12?'#f7c185':'#b2d7ce';ctx.globalAlpha=Math.sin(phase*Math.PI)**.65*(.2+sun.direct*.12+reflection*.34)*(1-sun.night*.55);if(reflection<=.18){ctx.beginPath();if(p.phase<.3){ctx.globalAlpha*=.45;ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);}else{const crestA={x:q.x+p.dz*p.length*.33,z:q.z-p.dx*p.length*.33},crestB={x:q.x-p.dz*p.length*.33,z:q.z+p.dx*p.length*.33};if(waterDistance(crestA.x,crestA.z,world.seed)>-.18||waterDistance(crestB.x,crestB.z,world.seed)>-.18)continue;const ca=screenPoint(crestA,camera,world.seed,-.12),cb=screenPoint(crestB,camera,world.seed,-.12);ctx.moveTo(ca.x,ca.y);ctx.lineTo(a.x+p.dx*.8,a.y);ctx.lineTo(cb.x,cb.y);}ctx.stroke();}if(reflection>.18){const glint={x:q.x+p.dz*(.16+p.length*.8),z:q.z-p.dx*(.16+p.length*.8)};if(waterDistance(glint.x,glint.z,world.seed)<-.18){const end=screenPoint(glint,camera,world.seed,-.12);ctx.strokeStyle='#ffd291';ctx.globalAlpha=Math.sin(phase*Math.PI)**2*reflection*.58*(1-sun.night);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(end.x,end.y);ctx.stroke();}}}
  }ctx.restore();
 }
 sky(ctx:CanvasRenderingContext2D,width:number,height:number,world:World,time:number,reduced:boolean){
  const env=environmentAt(world.environment,world.seed),index=env.night?F.skyNight:env.hour<8||env.hour>16?F.skyDusk:F.skyDay,s=this.assets.effects.frames[index];ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,width,height);ctx.drawImage(s.image,s.x,s.y,s.w,s.h,0,0,width,height);
  const sunTime=env.night?((env.hour+5)%24)/12:Math.max(0,Math.min(1,(env.hour-5.5)/14.5)),x=20+sunTime*(width-40),y=height*(.78-Math.sin(sunTime*Math.PI)*.57);paintEffect(ctx,this.assets.effects.frames[env.night?F.moon:F.sun],x,y,env.night?21:25,env.rain?.35:1);
  const clouds=env.weather==='clear'?2:5;for(let i=0;i<clouds;i++){const drift=reduced?0:time*(1+i*.15),cx=((i*71+world.seed%57+drift)%(width+75))-35,cy=env.weather==='clear'?height*.76+i*12:22+(i*17%Math.max(25,height-38));paintEffect(ctx,this.assets.effects.frames[env.rain||env.snow?F.cloudRain:i%2?F.cloudLarge:F.cloudSmall],cx,cy,50+i%2*25,env.weather==='clear'?.38:.88);}
  if(env.rain||env.snow){ctx.fillStyle=env.snow?'#f8f7e8':'#d5e7e4';for(let i=0;i<16;i++){const x=(i*23+world.seed)%width,y=((i*17+(reduced?0:time*35))%(height+5));ctx.fillRect(x,y,1,env.snow?1:3);}}
 }
}
