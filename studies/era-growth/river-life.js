import {byId} from './ancient-catalog.js';
import {stream,bankWidth} from './surface.js';
import {advanceRowboat,departureCourse,ancientSeats} from './river-motion.js';
export const dockIds=new Set(['canoeLanding','stake-jetty','reed-pontoon','haul-ramp','mooring-piles']);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function dockDepth(terrain,dock){
  const b=byId.get(dock.asset).bounds;
  // Shorten the ramp in shallow reaches while keeping its shore anchor.
  const room=dock.side*(dock.z-stream(terrain,dock.x))-.88*bankWidth(terrain,dock.x);
  return Math.min(dock.scale,Math.max(.14,room/b[5]));
}

// A bank can shift locally around a building after the boat site was surveyed.
export function launchZ(terrain,boat){
  const center=stream(terrain,boat.x),half=bankWidth(terrain,boat.x);
  const lane=boat.z-center;
  return Math.abs(lane)<half?boat.z:center+Math.sign(lane)*half*.45;
}

export function voyage(plan,boat){
  const t=plan.terrain,b=boat.bounds,bow=ancientSeats[boat.asset].yaw??0;
  const halfBeam=Math.min(b[3]-b[0],b[5]-b[2])*.5;
  const hullRadius=Math.hypot(b[3]-b[0],b[5]-b[2])*.5;
  const fishingHull=['skinboat','net-coracle'].includes(boat.asset);
  const raft=['reedfloat','log-raft','reed-freighter'].includes(boat.asset);
  const pace=raft?.52:fishingHull?.64:.84;
  let target,berth,points=[],index=0,rest=0,cargo=null,calls=boat.copy??1;
  function mooring(dock){
    const dockBounds=byId.get(dock.asset).bounds,edge=Math.max(Math.abs(dockBounds[0]),Math.abs(dockBounds[3]))*dock.scale;
    const offset=edge+hullRadius+.68;
    const bridgeDistance=x=>Math.min(...plan.elements.filter(e=>e.site==='crossing').map(e=>Math.abs(x-e.x)));
    const side=boat.x>=dock.x?1:-1,preferred=dock.x+side*offset;
    const x=bridgeDistance(preferred)>hullRadius+1?preferred:dock.x-side*offset;
    const margin=Math.min(hullRadius+.30,bankWidth(t,x)*.84);
    return {x,z:stream(t,x)+dock.side*(bankWidth(t,x)-margin)};
  }
  function route(hull,end,docks){
    const start=hull.position,p=[],n=Math.max(5,Math.ceil(Math.abs(end.x-start.x)/.60));
    const banks=docks.map(dock=>{
      const b=byId.get(dock.asset).bounds;
      const extent=Math.max(Math.abs(b[0]),Math.abs(b[3]))*dock.scale;
      const tip=dock.side*(dock.z-stream(t,dock.x))-b[5]*dockDepth(t,dock);
      const slope=(stream(t,dock.x+.55)-stream(t,dock.x-.55))/1.1;
      return {dock,reach:extent+hullRadius+.34,clearance:tip-halfBeam*Math.hypot(1,slope)-.20};
    });
    for(let i=1;i<n;i++){
      const u=i/n,x=start.x+(end.x-start.x)*u,smooth=Math.sin(Math.PI*u);
      const center=stream(t,x),half=bankWidth(t,x);
      const lateral=(start.z-stream(t,start.x))*(1-u)+(end.z-stream(t,end.x))*u;
      const limit=Math.max(.10,half-halfBeam-.12);
      let lane=lateral*(1-smooth)+smooth*(Math.sign(end.x-start.x)*Math.min(.58,limit*.44)+.08*Math.sin(x*.34));
      for(const {dock,reach,clearance} of banks){
        const blend=1-Math.max(0,Math.min(1,(Math.abs(x-dock.x)-reach)/2.3));
        lane-=dock.side*blend*blend*Math.max(0,dock.side*lane-clearance);
      }
      p.push({x,z:center+Math.max(-limit,Math.min(limit,lane))});
    }
    p.push(end);
    return departureCourse(hull,p,bow,.90,(x,z)=>{
      const lane=z-stream(t,x);
      const toBank=bankWidth(t,x)-Math.abs(lane);
      if(toBank<.08)return -4+toBank;
      let room=toBank-halfBeam;
      for(const {dock,reach,clearance} of banks){
        if(Math.abs(x-dock.x)<reach)room=Math.min(room,clearance-dock.side*lane);
      }
      return room;
    });
  }
  return (o,dt,time,docks,work,retiring=false)=>{
    if(!docks.length)return;
    if(retiring){
      const dock=target?.id?target:berth??docks[0],end=mooring(dock);
      if(distance(o.position,end)<.10){
        if(cargo){const stock=work.stock(dock);stock[cargo]=(stock[cargo]??0)+1;cargo=null;}
        if(o.userData.freightHold)o.userData.freightHold.visible=false;
        o.userData.freight=null;berth=target=dock;points=[];index=0;rest=0;
        return dock;
      }
      if(target!==dock||index>=points.length){target=dock;points=route(o,end,docks);index=0;rest=0;}
    }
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
          const x=mooring(berth).x+(calls++%2?1:-1)*(fishingHull?5.4:8.5);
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
      points=route(o,target.id?mooring(target):target,docks);
      index=0;rest=target.id?1.3:2.4;return;
    }
    index=advanceRowboat(o,points,index,dt,pace,bow);
    o.position.y=-.023+.018*Math.sin(time*1.4);
    o.rotation.z=(raft?.009:.024)*Math.sin(time*(raft?1.02:1.42));
  };
}
