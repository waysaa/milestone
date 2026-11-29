import {MathUtils} from 'three';
import {onBlock} from './borough-streets.js';
import {towerNames} from './metropolitan-districts.js';

// Walk around the built waterfront: western landing, downtown, port, airport,
// station and the highway junctions. Off-map transport keeps its full route.
const frontage=[
  [-264,-113],[-231,-113],[-230,-69],[-135,-69],[-117,-97],[121,-97],
  [138,-67],[194,-67],[196,-118],[291,-118],[295,-69],[262,-29],
  [201,-29],[193,-52],[140,-52],[141,59],[126,93],[98,103],[98,141],
  [125,143],[140,181],[139,248],[171,275],[195,295],[210,252],[436,252],
  [430,318],[400,342],[350,340],[279,340],[205,370],[181,409],[133,414],[58,399],
  [-49,399],[-91,369],[-152,365],[-190,388],[-202,371],[-148,316],[-154,257],
  [-137,214],[-119,148],[-89,140],[-89,103],[-127,93],[-139,63],
  [-139,-53],[-228,-53],[-264,-58],
];
export const overviewTarget=[27,1,119];

// A fixed compass direction can put the lens inside the next block's tower.
// Favor the view toward the skyline, then check the street between it and the lens.
export function residentialCamera(plan,block,market=null,frontAngle=null){
  const [bx,bz]=onBlock(block,block.x,block.z);
  const [mx,mz]=market?onBlock(market,market.x,market.z):[bx,bz];
  const x=(bx+mx)/2,z=(bz+mz)/2;
  const towers=plan.lots.filter(l=>l.plot&&Object.hasOwn(towerNames,l.kind));
  const near=towers.reduce((a,b)=>Math.hypot(a.plot.x-x,a.plot.z-z)<Math.hypot(b.plot.x-x,b.plot.z-z)?a:b).plot;
  const preferred=frontAngle??Math.atan2(z-near.z,x-near.x),length=market?64:52,height=market?43:39;
  const scenery=plan.lots.filter(l=>l.plot&&l.block!==block&&l.block!==market&&Math.hypot(l.plot.x-x,l.plot.z-z)<length*2.2);
  let best;
  for(let i=0;i<24;i++){
    const angle=preferred+i*Math.PI/12,c=Math.cos(angle),s=Math.sin(angle);
    let cost=1-Math.cos(angle-preferred);
    for(const lot of scenery){
      const dx=lot.plot.x-x,dz=lot.plot.z-z,along=dx*c+dz*s;
      if(along<8||along>length*2.15)continue;
      const tall=Object.hasOwn(towerNames,lot.kind),radius=tall?15:Math.min(12,lot.plot.width*.46);
      const clearance=Math.abs(dx*s-dz*c)-radius;
      const top=tall?80:lot.block.ward==='town'?24:14;
      if(clearance<4&&5+height*along/length<top+3)cost+=(4-clearance)*(tall?10:3);
    }
    if(!best||cost<best.cost)best={cost,offset:[c*length,height,s*length]};
  }
  return {at:[x,5,z],offset:best.offset};
}

export function constrainCityTarget(target,distance,maxDistance,boundary=frontage,center=overviewTarget){
  const [cx,cy,cz]=center;
  const scale=1-MathUtils.smoothstep(distance/maxDistance,.36,1);
  // Clamp to a height interval: constraining an idle camera twice must leave
  // it exactly where the first frame put it.
  target.y=MathUtils.clamp(target.y,cy*(1-scale),cy+(65-cy)*scale);
  if(scale<.0001){target.x=cx;target.z=cz;return;}
  const x=cx+(target.x-cx)/scale,z=cz+(target.z-cz)/scale;
  let inside=false,best=Infinity,px=x,pz=z;
  for(let i=0,j=boundary.length-1;i<boundary.length;j=i++){
    const [ax,az]=boundary[j],[bx,bz]=boundary[i],dx=bx-ax,dz=bz-az;
    if((az>z)!==(bz>z)&&x<ax+(z-az)*dx/dz)inside=!inside;
    const t=MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
    const qx=ax+dx*t,qz=az+dz*t,d=(qx-x)**2+(qz-z)**2;
    if(d<best){best=d;px=qx;pz=qz;}
  }
  if(!inside){target.x=cx+(px-cx)*scale;target.z=cz+(pz-cz)*scale;}
}
