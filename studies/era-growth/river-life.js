import {byId} from './ancient-catalog.js';
import {stream,bankWidth} from './surface.js';
export const dockIds=new Set(['canoeLanding','stake-jetty','reed-pontoon','haul-ramp','mooring-piles']);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function voyage(plan,boat){
  const t=plan.terrain,b=boat.bounds,longX=b[3]-b[0]>b[5]-b[2];
  const halfBeam=Math.min(b[3]-b[0],b[5]-b[2])*.5;
  const hullRadius=Math.hypot(b[3]-b[0],b[5]-b[2])*.5;
  const fishingHull=['skinboat','net-coracle'].includes(boat.asset);
  const raft=['reedfloat','log-raft','reed-freighter'].includes(boat.asset);
  const pace=raft?.52:fishingHull?.64:.84;
  let target,berth,points=[],index=0,rest=0,cargo=null,calls=boat.copy??1;
  function mooring(dock){
    const dockBounds=byId.get(dock.asset).bounds,edge=Math.max(Math.abs(dockBounds[0]),Math.abs(dockBounds[3]))*dock.scale;
    const offset=edge+hullRadius+.32;
    const openings=[dock.x-offset,dock.x+offset];
    const bridgeDistance=x=>Math.min(...plan.elements.filter(e=>e.site==='crossing').map(e=>Math.abs(x-e.x)));
    const x=bridgeDistance(openings[0])>bridgeDistance(openings[1])?openings[0]:openings[1];
    const margin=Math.min(hullRadius+.30,bankWidth(t,x)*.84);
    return {x,z:stream(t,x)+dock.side*(bankWidth(t,x)-margin)};
  }
  function route(start,end){
    const p=[start],n=Math.max(5,Math.ceil(Math.abs(end.x-start.x)/1.1));
    for(let i=1;i<n;i++){
      const u=i/n,x=start.x+(end.x-start.x)*u,smooth=Math.sin(Math.PI*u);
      const lateral=(start.z-stream(t,start.x))*(1-u)+(end.z-stream(t,end.x))*u;
      const limit=Math.max(.12,bankWidth(t,x)-halfBeam-.32);
      const lane=lateral*(1-smooth)+smooth*(Math.sign(end.x-start.x)*Math.min(.58,limit*.44)+.08*Math.sin(x*.34));
      p.push({x,z:stream(t,x)+Math.max(-limit,Math.min(limit,lane))});
    }
    p.push(end);return p;
  }
  return (o,dt,time,docks,work)=>{
    if(!docks.length)return;
    if(rest>0){rest-=dt;return;}
    if(index>=points.length){
      if(!target){
        target=docks.reduce((a,b)=>distance(a,boat)<distance(b,boat)?a:b);
      }else if(!target.id){
        cargo='fish';target=berth;
      }else{
        berth=target;
        const inventory=work.stock(berth),unloaded=cargo;
        if(cargo){inventory[cargo]=(inventory[cargo]??0)+1;cargo=null;}
        const peers=docks.filter(d=>d.id!==berth.id);
        const goods=Object.keys(inventory).filter(g=>inventory[g]>0);
        const good=goods.find(g=>g!==unloaded);
        if(!fishingHull&&peers.length&&good){
          inventory[good]--;cargo=good;target=peers[calls++%peers.length];
        }else if(fishingHull||boat.asset==='cargoCanoe'){
          const x=berth.x+(calls++%2?1:-1)*(fishingHull?5.4:8.5);
          target={x,z:stream(t,x)};
        }else if(peers.length){
          target=peers[calls++%peers.length];
        }else{rest=2;return;}
      }
      if(o.userData)o.userData.freight=cargo;
      const hold=o.userData?.freightHold;
      if(hold){
        hold.visible=Boolean(cargo);
        const shape=cargo==='wood'?'timber':cargo==='fish'?'catch':['pottery','salt'].includes(cargo)?'jar':'bundle';
        for(const part of hold.children)part.visible=part.name===shape;
      }
      points=route(o.position,target.id?mooring(target):target);
      index=1;rest=target.id?1.3:2.4;
    }
    const q=points[index],dx=q.x-o.position.x,dz=q.z-o.position.z,d=Math.hypot(dx,dz);
    const u=d?Math.min(1,dt*pace/d):1;
    o.position.x+=dx*u;o.position.z+=dz*u;o.position.y=-.023+.018*Math.sin(time*1.4);
    if(d>.0001){
      const heading=Math.atan2(dx,dz)+(longX?Math.PI/2:0),yaw=o.rotation.y??heading;
      const turn=Math.atan2(Math.sin(heading-yaw),Math.cos(heading-yaw));
      o.rotation.y=yaw+Math.max(-dt*1.7,Math.min(dt*1.7,turn));
    }
    o.rotation.z=(raft?.009:.024)*Math.sin(time*(raft?1.02:1.42));if(u===1)index++;
  };
}
