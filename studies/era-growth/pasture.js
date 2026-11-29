import {footprint} from './footprint.js';
import {polygonDistance} from '../../src/footprints.ts';
import {bankDistance,ground} from './surface.js';
import {hash,random} from '../../src/random.ts';

// Survey a short grazing run before taking a step. If the banks or buildings
// leave no room, the animal stays at rest and tries another heading later.
export function pasture(plan,lot,assets){
  const rng=random(hash(plan.seed+'/graze/'+lot.id));
  const radius=Math.min(1.5,Math.max(.32,(lot.radius??.65)*.81));
  const pace=.32+.23*rng();
  let wait=1+rng()*5,goal=null,phase=0,parcels,near=[];
  function clearance(x,z){
    const island=plan.island;
    let free=bankDistance(plan.terrain,x,z)-.18;
    for(const side of island.supports)free=Math.min(free,side.limit-side.nx*(x-island.x)-side.nz*(z-island.z));
    for(const polygon of near)free=Math.min(free,polygonDistance({x,z},polygon));
    return free-radius;
  }
  return (root,dt,lots)=>{
    if(parcels!==lots){
      parcels=lots;goal=null;
      near=lots.filter(e=>e!==lot&&e.group!=='animal'&&e.site!=='road'&&
        assets.get(e.asset)?.bounds&&Math.hypot(e.x-lot.x,e.z-lot.z)<8+(e.radius??2))
        .map(e=>footprint(assets.get(e.asset),e,e.scale,e.yaw));
    }
    const p=root.position;
    if(wait>0){wait-=dt;return {phase,weight:0};}
    if(!goal){
      const azimuth=rng()*Math.PI*2,startClearance=clearance(p.x,p.z);
      for(let i=0;i<16;i++){
        const angle=azimuth+i*2.39996,length=.95+rng()*2.8;
        const x=lot.x+length*Math.sin(angle),z=lot.z+length*Math.cos(angle);
        const distance=Math.hypot(x-p.x,z-p.z);
        if(distance<.8)continue;
        const steps=Math.ceil(distance/.28);
        let clear=true,previous=startClearance;
        for(let j=1;j<=steps&&clear;j++){
          const u=j/steps,qx=p.x+(x-p.x)*u,qz=p.z+(z-p.z)*u;
          const next=clearance(qx,qz);
          // A new farm can close around an animal between construction steps.
          // Let it walk out along increasing clearance before resuming its round.
          clear=next>=0||previous<0&&next>=previous-.00001;
          previous=next;
        }
        if(clear&&previous>=0){goal={x,z};break;}
      }
      if(!goal){wait=2+rng()*5;return {phase,weight:0};}
    }
    const dx=goal.x-p.x,dz=goal.z-p.z,d=Math.hypot(dx,dz);
    const heading=Math.atan2(dx,dz),turn=Math.atan2(Math.sin(heading-root.rotation.y),Math.cos(heading-root.rotation.y));
    root.rotation.y+=Math.sign(turn)*Math.min(Math.abs(turn),dt*2.3);
    const travel=Math.min(d,dt*pace*Math.max(0,1-Math.abs(turn)/.42));
    p.x+=dx/d*travel;p.z+=dz/d*travel;p.y=ground(plan.terrain,p.x,p.z);
    phase+=travel*6.8;
    if(travel>=d){goal=null;wait=3+rng()*6;}
    return {phase,weight:dt>0?travel/(dt*pace):0};
  };
}
