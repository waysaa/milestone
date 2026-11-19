import * as THREE from 'three';

const clamp=THREE.MathUtils.clamp;
const ramp=(a,b,t)=>clamp((t-a)/(b-a),0,1);
const roundAngle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;

function traveller(o,job,index){
  const curve=new THREE.CatmullRomCurve3(job.points.map(([x,y])=>new THREE.Vector3(x,0,-y)),false,'centripetal');
  const length=curve.getLength(),speed=.73+(index%7)*.065,trip=length/speed+.6,visit=job.role==='buyer'?5.3:2.4;
  const home=2.1+(index%4)*.71,cycle=2*trip+visit+home;
  // Integrate a short acceleration/deceleration ramp so feet settle at each counter.
  function leg(elapsed){
    const a=Math.min(.6,trip/3),t=clamp(elapsed,0,trip);
    if(t<a)return t*t/(2*a*(trip-a));
    if(t>trip-a)return 1-(trip-t)**2/(2*a*(trip-a));
    return (t-a*.5)/(trip-a);
  }
  return t=>{
    const at=(t+job.phase)%cycle,returnAt=trip+visit,back=at>=returnAt;
    const elapsed=clamp(back?at-returnAt:at,0,trip),f=back?1-leg(elapsed):leg(elapsed);
    const p=curve.getPointAt(f),d=curve.getTangentAt(f);
    o.position.x=p.x;o.position.z=p.z;
    const forward=Math.atan2(d.x,d.z);
    const wait=at-trip,meet=job.role==='buyer'?Math.PI:forward;
    if(at<trip)o.rotation.y=roundAngle(forward,meet,ramp(trip-.7,trip,at));
    else if(at<returnAt)o.rotation.y=roundAngle(meet,forward+Math.PI,ramp(returnAt-.72,returnAt,at));
    else if(at<returnAt+trip)o.rotation.y=forward+Math.PI;
    else o.rotation.y=roundAngle(forward+Math.PI,forward,ramp(cycle-.72,cycle,at));
    const movement=Math.min(ramp(0,.6,elapsed),1-ramp(trip-.6,trip,elapsed));
    return {stride:Math.sin(length*f*6.1)*(back?-1:1)*movement,speed:movement,
      exchange:at>=trip&&at<returnAt?Math.sin(Math.PI*wait/visit):0,
      handoff:at>=trip&&at<returnAt?ramp(trip+visit*.22,trip+visit*.60,at):0,
      bought:at>trip+visit*.60&&at<returnAt+trip+.4};
  };
}

export function marketLife(world){
  const rounds=[],merchants=[],contacts=new Map(),birds=[];
  let punt,haul;
  const shopper=new THREE.Vector3();
  world.traverse(root=>{
    if(root.userData.quayBoat)punt={root,home:root.position.clone()};
    if(root.userData.haulsNet)haul=root;
    if(root.userData.quayGull)birds.push({root,home:root.position.clone(),i:root.userData.quayGull,wings:root.children.filter(o=>o.userData.wingSide)});
    if(!root.userData.dailyRound)return;
    const data=JSON.parse(root.userData.dailyRound),idx=rounds.length+merchants.length;
    // Convert the authored yaw to a yaw-first Euler frame before leaning or turning.
    root.rotation.set(0,data.heading,0,'YXZ');
    const actor={root,data,arms:[],legs:[],phase:data.phase,ground:root.position.y,
      move:data.points.length>1?traveller(root,data,idx):null};
    for(const part of root.children){
      if(part.userData.boroughTorso){
        actor.torso=part;actor.grip=part.children.find(o=>o.userData.boroughGrip);
      }
      if(part.userData.gaitArm)actor.arms.push(part);
      if(part.userData.gaitLeg)actor.legs.push(part);
      if(part.userData.parcel==='purchase')actor.purchase=part;
      if(part.userData.parcel==='stock'){actor.stock=part;actor.rest=part.position.clone();}
    }
    (data.mode==='stall'?merchants:rounds).push(actor);
  });
  const neighbours=[...rounds,...merchants];
  function leavePassingSpace(){
    for(const actor of rounds){
      if(!actor.mobility)continue;
      const p=actor.root.position,sideX=Math.cos(actor.root.rotation.y),sideZ=-Math.sin(actor.root.rotation.y);
      let offset=0;
      for(const other of neighbours){
        if(other===actor)continue;
        const dx=p.x-other.root.position.x,dz=p.z-other.root.position.z,dist=Math.hypot(dx,dz);
        if(dist>.64)continue;
        const lateral=dx*sideX+dz*sideZ;
        offset+=(.64-dist)*(lateral<-.045?-1:1);
      }
      actor.stepAside=clamp(offset,-.30,.30)*actor.mobility;
    }
    for(const actor of rounds){
      if(!actor.mobility)continue;
      actor.root.position.x+=Math.cos(actor.root.rotation.y)*actor.stepAside;
      actor.root.position.z-=Math.sin(actor.root.rotation.y)*actor.stepAside;
    }
  }
  function pose(a,stride,reach,beat,t){
    for(const leg of a.legs)leg.rotation.x=leg.userData.gaitLeg*.45*stride;
    for(const arm of a.arms){
      const side=arm.userData.gaitArm;
      arm.rotation.x=side*.26*stride-(side===1?.71:.37)*reach+beat*(side===1?.24:.1);
      arm.rotation.z=side*.09*reach;
    }
    if(a.torso){
      const bent=['paperDip','press','pear'].includes(a.data.role);
      const turning=['sailStitch','chart','gild','ringBell'].includes(a.data.role);
      a.torso.rotation.x=(bent?.23:.075)*reach+.035*stride;
      a.torso.rotation.y=(turning?.17:.04)*beat;
      if(a.grip){
        const swing={paperDip:.52,press:.41,gild:.16,ringBell:.83,sailStitch:.30,chart:.18,pear:.49,flowers:.24}[a.data.role]??.10;
        a.grip.rotation.x=-swing*reach+.047*stride;
      }
    }
    a.root.position.y=a.ground+.031*Math.abs(stride)+.008*Math.sin(t*1.67+a.phase);
  }
  return t=>{
    contacts.clear();
    if(punt){
      punt.root.position.y=punt.home.y+.034*Math.sin(t*1.49);
      punt.root.position.x=punt.home.x+.095*Math.sin(t*.55);
      punt.root.rotation.z=.016*Math.sin(t*1.47);
      if(haul)haul.rotation.x=.093*Math.sin(t*1.37)+.029*Math.cos(t*2.74);
    }
    for(const {root,home,i,wings} of birds){
      const f=t*(.24+.016*i)+i*1.93;
      root.position.set(home.x+3.42*Math.cos(f),home.y+.40*Math.sin(f*1.9),home.z+1.10*Math.sin(f));
      root.rotation.y=Math.atan2(-3.42*Math.sin(f),1.10*Math.cos(f));
      root.rotation.z=.12*Math.cos(f);
      for(const wing of wings)wing.rotation.z=wing.userData.wingSide*(.12+.38*Math.max(0,Math.sin(f*.86))*Math.sin(t*7+i));
    }
    for(const a of rounds){
      const pulse=Math.sin(t*2.0+a.phase);
      if(a.move){
        const step=a.move(t);a.mobility=step.speed;
        if(a.purchase)a.purchase.visible=step.bought;
        if(a.data.role==='buyer')contacts.set(a.data.supply,{step,basket:a.purchase});
        pose(a,step.stride,step.exchange,pulse*.13,t);
      }else if(a.data.role==='fiddle'){
        for(const arm of a.arms)arm.rotation.z=arm.userData.gaitArm===1?.24*Math.sin(t*4.1)+.09*Math.sin(t*6.2):.032*pulse;
        a.root.rotation.z=.030*pulse;
      }else{
        const work={reap:1.62,wash:2.28,scribe:.78,potter:1.31,meal:1.15,paperDip:1.64,press:1.24,gild:2.19,ringBell:2.61,sailStitch:2.95,chart:1.18,pear:1.47,flowers:1.34}[a.data.role];
        const lift=work?(.5+.5*Math.sin(t*work+a.phase))**2:0;
        if(a.data.role==='reap'||a.data.role==='wash')a.root.rotation.x=.06+.17*lift;
        pose(a,0,lift,pulse*.19,t);a.root.rotation.z=.018*pulse;
      }
    }
    leavePassingSpace();
    for(const a of merchants){
      const visitor=contacts.get(a.data.supply),greet=visitor?.step.exchange??0;
      if(a.stock&&visitor){
        const pass=visitor.step.handoff;
        a.stock.visible=!visitor.step.bought&&pass<1;
        a.stock.position.copy(a.rest);
        if(pass>0&&pass<1&&visitor.basket){
          visitor.basket.getWorldPosition(shopper);a.root.worldToLocal(shopper);
          a.stock.position.lerp(shopper,pass);a.stock.position.y+=Math.sin(pass*Math.PI)*.25;
        }
      }
      const stirring=a.data.role==='soup'?Math.sin(t*2.25+a.phase):.5*Math.sin(t*1.5+a.phase);
      pose(a,0,greet,stirring,t);
      if(a.data.role==='soup')a.arms[1].rotation.z=.20*Math.cos(t*2.25);
    }
  };
}

// Keep the editable nodes in the GLB. Batch repeated plantings by district at runtime.
export function batchPlantings(world){
  const groups=new Map();
  for(const o of world.children){
    if(!o.isMesh||!o.name.match(/^(Coppice_tree|Planting_)/))continue;
    const key=[o.geometry.id,o.material.id,Math.floor(o.position.x/24),Math.floor(o.position.z/24)].join('/');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(o);
  }
  for(const nodes of groups.values()){
    if(nodes.length<2)continue;
    const prototype=nodes[0],batch=new THREE.InstancedMesh(prototype.geometry,prototype.material,nodes.length);
    batch.castShadow=true;batch.receiveShadow=true;batch.customDepthMaterial=prototype.customDepthMaterial;
    nodes.forEach((node,i)=>{node.updateMatrix();batch.setMatrixAt(i,node.matrix);world.remove(node);});
    batch.computeBoundingSphere();world.add(batch);
  }
}
