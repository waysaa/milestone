import * as T from 'three';
import {footPlacement} from '../../creek-hamlet/source/worker-motion.js';
import {walkingRoute} from '../streets.js';
import {idFor,byId} from './catalog.js';
import {stream,bankWidth} from './river.js';
import {advanceRowboat,departureCourse} from '../river-motion.js';

// Some of the original occupational portraits have one baked mesh. Bind their lower
// bodies locally so coats, faces and tools retain the original atlas during a walk.
const walkingGeometry=new WeakMap();
function bindBoots(mesh){
  let geometry=walkingGeometry.get(mesh.geometry);
  if(!geometry){
    geometry=mesh.geometry.clone();
    const p=geometry.attributes.position,indices=new Uint16Array(p.count*4),weights=new Float32Array(p.count*4);
    for(let i=0;i<p.count;i++){
      const w=1-T.MathUtils.smoothstep(p.getY(i),.39,.83);
      indices[i*4]=0;indices[i*4+1]=p.getX(i)<0?1:2;weights[i*4]=1-w;weights[i*4+1]=w;
    }
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    const source=mesh.geometry;
    walkingGeometry.set(source,geometry);
    source.addEventListener('dispose',()=>{geometry.dispose();walkingGeometry.delete(source);});
  }
  const spine=new T.Bone(),legs=[-1,1].map(sign=>{
    const leg=new T.Bone();leg.position.set(sign*.10,.78,0);spine.add(leg);return leg;
  });
  const body=new T.SkinnedMesh(geometry,mesh.material);
  body.position.copy(mesh.position);body.quaternion.copy(mesh.quaternion);body.scale.copy(mesh.scale);
  mesh.parent.add(body);mesh.removeFromParent();body.add(spine);body.bind(new T.Skeleton([spine,...legs]));
  return legs;
}
export function townsPerson(root){
  const legs=[],arms=[],joints=new Map();let torso,peel;
  root.traverse(o=>{
    const p=o.userData;
    if(o.name==='peel-and-loaf'){peel=o;peel.visible=false;}
    if(p.porterPart)joints.set(p.porterPart+p.porterSide,o);
    if(p.porterTorso||p.boroughTorso)torso=o;
    if(p.gaitLeg||/^leg[LR]/i.test(o.name))legs.push([o,p.gaitLeg??(/legL/i.test(o.name)?-1:1)]);
    if(p.boroughGrip||/^work/i.test(o.name)&&o.isMesh&&!p.boroughTorso)arms.push(o);
  });
  let skin;
  if(!legs.length&&!joints.size){
    const mesh=root.getObjectByProperty('isMesh',true);
    const boots=bindBoots(mesh);legs.push([boots[0],-1],[boots[1],1]);skin=boots[0].parent.parent.skeleton;
  }
  const visual=new T.Group();
  for(const child of [...root.children])visual.add(child);
  root.add(visual);
  return {root,skin,pose(time,walk,actor){
    const load=actor.loadBlend,stride=1-.21*load,phase=actor.stridePhase;
    const beat=2*Math.PI*phase,swing=Math.sin(beat),breath=Math.sin(time*1.65+actor.index);
    const contact=actor.hold>0?Math.sin(Math.PI*Math.min(1,actor.hold/2.2))**2:0;
    if(peel)peel.visible=actor.hold>0&&!walk&&actor.dest?.asset==='03-bakery'&&actor.workOrder?.motion==='bake'&&!actor.offDuty&&!actor.cargo;
    const handling=actor.workOrder?.action==='pick'||actor.workOrder?.action==='deliver';
    const crouch=handling ? .065*contact : 0;
    const drop=-.022+.011*Math.cos(2*beat)*walk-crouch;
    visual.position.set(.016*swing*walk,drop,0);
    if(torso){torso.rotation.x=.035+.10*load+.12*crouch/.065+.009*breath;
      torso.rotation.y=-.055*swing*walk*(1-load);torso.rotation.z=.021*swing*walk;}
    for(const [leg,sign] of legs)leg.rotation.x=-sign*.30*swing*walk;
    for(const arm of arms)arm.rotation.x=.045*breath*(1-walk)-.12*load+.08*swing*walk*(1-load);
    for(const sign of [-1,1]){
      const thigh=joints.get('thigh'+sign);if(!thigh)continue;
      const foot=footPlacement(phase+(sign<0?.5:0),stride),z=foot.z*walk,y=.713+drop-foot.lift*walk;
      const distance=T.MathUtils.clamp(Math.hypot(z,y),.18,.7129);
      const hip=-Math.atan2(z,y)-Math.acos(T.MathUtils.clamp((.362**2+distance**2-.351**2)/(.724*distance),-1,1));
      const knee=Math.PI-Math.acos(T.MathUtils.clamp((.362**2+.351**2-distance**2)/(2*.362*.351),-1,1));
      thigh.rotation.set(hip,0,0);
      joints.get('shin'+sign).rotation.x=knee;
      joints.get('shoe'+sign).rotation.x=foot.pitch*walk-hip-knee;
      const upper=joints.get('upperArm'+sign),fore=joints.get('forearm'+sign);
      upper.rotation.set(T.MathUtils.lerp(sign*.43*swing*walk-.03,-.19,load),0,-sign*.052*load);
      fore.rotation.x=T.MathUtils.lerp(-.16-.09*walk,-1.23,load);
      if(peel?.visible){upper.rotation.x=-.76+.21*Math.cos(time*1.7);fore.rotation.x=-.41;}
    }
    if(actor.parcel){
      actor.parcel.position.set(0,.93+drop-.045*contact,.39);
      actor.parcel.rotation.x=.04+.04*contact;
    }
  }};
}

export function horseDelivery(plan,cart){
  let here=cart,destination=null,route=[],index=0,halt=0,carrying=false,travel=0;
  const wheels=[],hooves=[],good=byId.get(cart.asset)?.freight??'grain';
  const stations={
    grain:[[79],[28,113]],
    flour:[[28,113],[3]],
    fiber:[[73],[22]],
  }[good].map(numbers=>numbers.map(idFor));
  let load,rigged=false;
  return (o,dt,visible,step,work,height,dispatch=true)=>{
    if(!rigged){
      o.traverse(part=>{
        if(/^wheel[LR]/i.test(part.name))wheels.push(part);
        if(/^hoof\d/i.test(part.name))hooves.push(part);
        if(part.name==='delivery-load'){load=part;load.visible=false;}
      });
      rigged=true;
    }
    if(halt>0||index>=route.length){
      for(const hoof of hooves)hoof.rotation.z=T.MathUtils.damp(hoof.rotation.z,0,7,dt);
    }
    if(halt>0){halt-=dt;return;}
    if(index>=route.length){
      // Finish the current leg, then keep the cart and its load at the gate overnight.
      if(!dispatch){hooves.forEach(hoof=>hoof.rotation.z=0);return;}
      const [source,sink]=stations.map(ids=>visible.find(e=>ids.includes(e.asset)));
      if(!source||!sink){halt=.8;return;}
      if(destination){
        here=destination;
        if(here===source){
          const stock=work.stock(source);
          if(!(stock[good]>0)){halt=.8;return;}
          stock[good]--;carrying=true;
        }else if(carrying){
          const stock=work.stock(sink);stock[good]=(stock[good]??0)+1;carrying=false;
        }
        o.userData.freight=carrying?good:null;
        if(load)load.visible=carrying;
        destination=null;
      }
      const next=carrying?sink:source,roadStop=e=>({...e,front:e.approach});
      route=walkingRoute(plan,roadStop(here),roadStop(next),step);
      if(!route.length){halt=.8;return;}
      destination=next;
      if(here===cart)route.unshift({x:o.position.x,z:o.position.z});
      index=0;halt=1.45;
      return;
    }
    let remaining=dt*1.75,heading=o.rotation.y;
    while(remaining>.00001&&index<route.length){
      const p=route[index],dx=p.x-o.position.x,dz=p.z-o.position.z,d=Math.hypot(dx,dz);
      if(d<.0001){index++;continue;}
      const advance=Math.min(remaining,d);heading=Math.atan2(dz,-dx);
      o.position.x+=dx/d*advance;o.position.z+=dz/d*advance;
      remaining-=advance;travel+=advance;
      if(advance===d)index++;
    }
    o.position.y=height(o.position.x,o.position.z);
    const turn=Math.atan2(Math.sin(heading-o.rotation.y),Math.cos(heading-o.rotation.y));
    o.rotation.y+=T.MathUtils.clamp(turn,-dt*3.1,dt*3.1);
    wheels.forEach(w=>w.rotation.z=travel/(.53*cart.scale));
    hooves.forEach((h,i)=>h.rotation.z=Math.sin(travel*5.32+(i===0||i===3?0:Math.PI))*.27);
  };
}

// Boats approach along the quay before turning into the current. Freight moves between
// the two actual landing inventories; the ferry carries passengers on the same channel.
export function portService(plan,boat,meta){
  const t=plan.terrain,passenger=meta.number===49,fishBoat=meta.number===54;
  let berth,target,cargo,points=[],index=0,rest=0;
  const bridge=plan.elements?.find(e=>e.site==='crossing');
  const bounds=meta.hullBounds??meta.bounds;
  const length=(bounds[3]-bounds[0])*boat.scale;
  const lowFreighter=[10,145].includes(meta.number)||boat.asset==='burgh-haul-1';
  const width=(bounds[5]-bounds[2])*boat.scale*.5;
  const berthAt=d=>{
    const x=d.x;
    return {x,z:stream(t,x)+d.side*Math.max(.15,bankWidth(t,x)-width-.65)};
  };
  function approach(from,to){
    const line=[],n=Math.max(10,Math.ceil(Math.abs(to.x-from.x)/1.3));
    const a=from.z-stream(t,from.x),b=to.z-stream(t,to.x);
    for(let i=1;i<=n;i++){
      const f=i/n,x=from.x+(to.x-from.x)*f;
      const blend=f*f*(3-2*f),lane=a*(1-blend)+b*blend;
      const half=Math.max(.1,bankWidth(t,x)-width-.55);
      let z=stream(t,x)+Math.max(-half,Math.min(half,lane));
      if(bridge&&(from.x-bridge.x)*(to.x-bridge.x)<0){
        const offshore=T.MathUtils.smoothstep(Math.abs(x-bridge.x),length*.55+2,length*.55+9);
        z=bridge.z*(1-offshore)+z*offshore;
      }
      line.push({x,z});
    }
    return line;
  }
  return (o,dt,time,docks,work)=>{
    const slip=docks.find(d=>d.harborRole==='slip');
    let shipyard=false;
    if(slip&&lowFreighter){
      const downstream=!bridge||slip.x>bridge.x+length*.6+3;
      const vault=bridge?1.52*bridge.span/9.6:0;
      const headroom=t.quayRise-.30+.13+1.29*Math.sqrt(Math.max(0,1-((width+.18)/vault)**2));
      shipyard=downstream||slip.x<bridge.x-length*.6-3&&width+.18<vault&&bounds[4]*boat.scale+.15<headroom;
    }
    if(slip&&!shipyard)docks=docks.filter(d=>d!==slip);
    if(!docks.length)return;
    if(rest>0){rest-=dt;return;}
    if(index>=points.length){
      let unloaded;
      if(target){
        if(target.id){
          berth=target;
          if(cargo&&!passenger){
            const stock=work.stock(berth);stock[cargo]=(stock[cargo]??0)+1;unloaded=cargo;
          }
          cargo=null;
        }else if(fishBoat)cargo='fish';
      }
      const peers=docks.filter(d=>d.id!==berth?.id);
      if(!berth)target=docks.reduce((a,b)=>Math.abs(a.x-boat.x)<Math.abs(b.x-boat.x)?a:b);
      else if(target&&!target.id)target=berth;
      else if(fishBoat)target={x:Math.max(t.bridgeX+9,berth.x-7),z:0};
      else if(peers.length){
        target=shipyard&&berth.id!==slip.id?slip:peers[(boat.copy-1)%peers.length];
        if(passenger)cargo='passengers';
        else{
          const stock=work.stock(berth),good=Object.keys(stock).find(k=>stock[k]>0&&k!==unloaded);
          if(good){stock[good]--;cargo=good;}
        }
      }else{rest=1;return;}
      const end=target.id?berthAt(target):{x:target.x,z:stream(t,target.x)};
      points=departureCourse(o,approach(o.position,end),Math.PI/2,1.45,
        (x,z)=>bankWidth(t,x)-width-Math.abs(z-stream(t,x)));index=0;rest=1.65;
      o.userData.freight=cargo??null;
      o.userData.shipyardShipment=shipyard&&(berth?.id===slip.id||target.id===slip.id)?cargo:null;
      return;
    }
    index=advanceRowboat(o,points,index,dt,passenger?1.26:1.02,Math.PI/2);
    o.position.y=-.032+.019*Math.sin(time*1.7);
    o.rotation.z=.012*Math.sin(time*1.37);
  };
}
