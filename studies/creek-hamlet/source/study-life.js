import * as THREE from 'three';

const clamp=THREE.MathUtils.clamp;
const smooth=f=>f*f*(3-2*f);
const fraction=(t,start,end)=>clamp((t-start)/(end-start),0,1);

function sample(keys,t) {
  let end=1;
  while(end<keys.length-1&&keys[end][0]<t)end++;
  const a=keys[end-1],b=keys[end],f=smooth(fraction(t,a[0],b[0]));
  return a.map((v,i)=>v+(b[i]-v)*f);
}

export function studyClip(root) {
  const channels=[];
  root.traverse(obj=>{
    if(!obj.userData.studyBeats)return;
    const keys=JSON.parse(obj.userData.studyBeats),first=keys[0];
    const position=obj.position.clone().sub(new THREE.Vector3(first[1],first[3],-first[2]));
    const angle=obj.rotation.clone().reorder('YZX');
    angle.x-=first[4];angle.y-=first[6];angle.z+=first[5];
    channels.push({obj,keys,position,angle,scale:obj.scale.clone().divideScalar(first[7])});
  });
  return t=>{
    for(const {obj,keys,position,angle,scale} of channels){
      const [,x,y,z,rx,ry,rz,size]=sample(keys,t);
      obj.position.set(position.x+x,position.y+z,position.z-y);
      obj.rotation.set(angle.x+rx,angle.y+rz,angle.z-ry,'YZX');
      obj.scale.copy(scale).multiplyScalar(size);
    }
  };
}

function trail(points) {
  return new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),false,'centripetal');
}
function onPath(obj,path,f,back=false) {
  const p=path.getPointAt(f),d=path.getTangentAt(f);
  obj.position.x=p.x;obj.position.z=p.z;
  const angle=Math.atan2(d.z,-d.x);
  obj.rotation.y=angle+(back?Math.PI:0);
  return p;
}
const bridgeLevel=z=>Math.abs(z-7.53)<4.8?Math.max(.055,1.545-1.57*(Math.abs(z-7.53)/4.8)**1.6):.055;
const millRoad=[[-19,16.65],[-14,17.35],[-8.2,17.8],[-7.73,14.1],[-7.73,12.31],[-7.73,7.53],[-7.73,2.73],
  [-7.73,-2.4],[-7.73,-5.2],[-7.73,-9.25],[-14,-9.6],[-22.6,-9.35],[-23.1,-5.20],[-28,-5.05],[-34,-5.20],[-38.7,-5.20]];
const flourRoad=[[-38.7,-5.2],[-34,-5.20],[-28,-5.05],[-23.1,-5.20],[-22.6,-9.35],[-14,-9.6],[-7.6,-9.3],[-4.7,-9.14],[-2.34,-8.32]];
const blueRoad=[[31.8,-1.1],[33.7,-.7],[34.9,-2.4],[35.8,-7.25],[38.3,-9.0],[40.6,-10.6]];
const clothMarket=[[40.6,-15.9],[42,-18.7],[37.9,-20.4],[31.8,-20.6],[25,-20],[24.8,-12.0],[24.3,-8.4],[18,-9.3],[14,-10.3],[12.2,-11.6]];

export function districtLife(models,world) {
  const clips=new Map();
  for(let id=95;id<=110;id++)clips.set(id,studyClip(models.get(id)));
  const barrow=models.get(47),wheel=barrow.getObjectByProperty('name','Barrow_wheel')||
    barrow.children.find(c=>c.name.startsWith('Barrow')&&c.name.includes('wheel'));
  const load=barrow.children.find(c=>c.name.includes('load'));
  const mill=trail(millRoad),flour=trail(flourRoad),dye=trail(blueRoad),market=trail(clothMarket);
  const flourActor=models.get(96).children.find(c=>c.name.startsWith('worker'));
  const flourBag=flourActor.children.find(c=>c.name.includes('Flour_delivery'));
  const deliveredBag=flourBag?.clone();
  if(deliveredBag){
    models.get(96).add(deliveredBag);deliveredBag.position.set(1.29,.73,.44);
    deliveredBag.rotation.y=Math.PI/2;
  }
  const actorBase=models.get(96).position.clone();
  const runner=world.children.find(o=>o.userData.carriesCloth),ferry=models.get(49);
  const ferryStart=ferry.position.clone();
  const outbound=models.get(102).children.filter(c=>c.name.startsWith('worker'));
  const inbound=models.get(103).children.find(c=>c.name.startsWith('worker'));
  const gangway=models.get(101).children.find(c=>c.name.includes('plank'));
  const sourceGrain=models.get(48).children.find(c=>c.name.includes('grain'));
  const legs=root=>{
    const result=[];
    root?.traverse(child=>{if(child.userData.strideSide)result.push(child);});
    return result;
  };
  const carterLegs=legs(barrow),carrierLegs=legs(runner);
  function walk(parts,distance,amplitude){
    for(const leg of parts)leg.rotation.x=leg.userData.strideSide*.39*amplitude*Math.sin(distance*5.5);
  }
  const stories=[0,1,2].map(index=>({type:'story',index,root:new THREE.Object3D()}));
  function tick(t,env=0){
    const grain=t%145;
    const start=10,arrive=59,depart=76,home=125;
    const out=grain<depart;
    const f=out?smooth(fraction(grain,start,arrive)):1-smooth(fraction(grain,depart,home));
    const p=onPath(barrow,mill,f,!out);
    barrow.position.y=bridgeLevel(p.z);
    if(wheel)wheel.rotation.z=mill.getLength()*f/.32;
    const passage=out?fraction(grain,start,arrive):fraction(grain,depart,home);
    walk(carterLegs,mill.getLength()*f,4*passage*(1-passage));
    if(load)load.visible=grain>=7&&grain<64;
    if(sourceGrain)sourceGrain.visible=grain<7||grain>132;
    clips.get(95)(fraction(grain,59,70));
    const delivery=fraction(grain,94,104);
    clips.get(96)(delivery);
    if(flourBag){
      flourBag.visible=grain>=70&&grain<104;
      deliveredBag.visible=grain>=104&&grain<119;
    }
    if(grain<94||grain>107){
      const returning=grain>107;
      const u=returning?1-smooth(fraction(grain,107,136)):smooth(fraction(grain,70,94));
      const fp=flour.getPointAt(u),d=flour.getTangentAt(u);
      flourActor.position.x=fp.x-actorBase.x-.87*u;flourActor.position.z=fp.z-actorBase.z;
      flourActor.rotation.y=Math.atan2(d.z,-d.x)+(returning?Math.PI:0)-Math.PI/2;
    }
    clips.get(97)(fraction(grain,104,116));
    const dyeTime=(t+12)%82;
    clips.get(98)(fraction(dyeTime,0,8));
    clips.get(99)(fraction(dyeTime,23,32));
    clips.get(100)(fraction(dyeTime,43,52));
    if(runner){
      runner.visible=(dyeTime>=8&&dyeTime<23)||(dyeTime>=52&&dyeTime<78);
      const toMarket=dyeTime>=52,route=toMarket?market:dye;
      const u=toMarket?fraction(dyeTime,52,78):fraction(dyeTime,8,23);
      onPath(runner,route,u);
      walk(carrierLegs,route.getLength()*u,Math.min(1,12*u,12*(1-u)));
    }
    const ft=t%60;
    const crossing=ft<=12?1-smooth(ft/12):ft<40?0:ft<52?smooth((ft-40)/12):1;
    ferry.position.x=ferryStart.x+.51*Math.sin(Math.PI*crossing);
    ferry.position.z=ferryStart.z+crossing*4.46;
    ferry.position.y=ferryStart.y+.012*Math.sin(t*1.8);
    ferry.rotation.y=.15*Math.sin(crossing*Math.PI)*(ft>40?-1:1);
    clips.get(101)(fraction(ft,12,19));clips.get(102)(fraction(ft,19,27));clips.get(103)(fraction(ft,28,37));
    if(gangway&&ft>=37)gangway.rotation.x=-1.23*smooth(fraction(ft,37,40));
    for(const actor of outbound){
      actor.visible=ft<29;
      if(ft<12){actor.position.z+=ferry.position.z-ferryStart.z;actor.position.x+=ferry.position.x-ferryStart.x}
    }
    if(inbound){
      inbound.visible=ft<55;
      if(ft>=40){inbound.position.z+=ferry.position.z-ferryStart.z;inbound.position.x+=ferry.position.x-ferryStart.x}
    }
    for(let id=104;id<=109;id++)clips.get(id)(((t+id*1.71)%11)/11);
    const hour=(10.3+env*24/700)%24;
    clips.get(110)(hour>=18?fraction(hour,18,18.20):hour<6?1:0);
    const grainFocus=grain<7?models.get(48):grain<59?barrow:grain<70?models.get(95):
      grain<104?flourActor:grain<119?models.get(97):barrow;
    const dyeFocus=runner?.visible?runner:models.get(dyeTime<8?98:dyeTime<43?99:dyeTime<78?100:12);
    const ferryFocus=ft<12||ft>=38?ferry:ft<19?models.get(101):ft<28?outbound[0]:inbound;
    [grainFocus,dyeFocus,ferryFocus].forEach((actor,i)=>actor.getWorldPosition(stories[i].root.position));
  }
  return {tick,stories};
}
