import * as T from 'three';
import {poseWorker,schedule} from './worker-motion.js';
import {wildlife} from './wildlife.js';
import marketJobs from './market-jobs.json';
const {sin,cos,PI,abs}=Math;
const smooth=(v,a,b)=>T.MathUtils.smoothstep(v,a,b);
const mix=T.MathUtils.lerp;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

// Authored coordinates are measured on the rest meshes in metres, facing local +Z.
function skeletonFor(type){
  const joints=[],byName={};
  function joint(name,x,y,z,parent='root'){
    const bone=new T.Bone();bone.name=name;const pivot=V(x,y,z);
    bone.position.copy(pivot);
    if(joints.length){const p=byName[parent];bone.position.sub(p.pivot);p.bone.add(bone);}
    const j={bone,pivot,index:joints.length};byName[name]=j;joints.push(j);
  }
  joint('root',0,0,0);
  if(type==='villager'){
    joint('pelvis',0,.587,0);joint('torso',0,.89,0,'pelvis');joint('head',0,1.28,0,'torso');
    for(const side of [-1,1]){
      joint('arm'+side,side*.158,1.17,0,'torso');joint('elbow'+side,side*.215,.914,0,'arm'+side);
      joint('wrist'+side,side*.228,.718,.018,'elbow'+side);
      joint('leg'+side,side*.093,.587,0,'pelvis');joint('knee'+side,side*.093,.347,0,'leg'+side);joint('ankle'+side,side*.093,.100,0,'knee'+side);
    }
  }else{
    const sheep=type==='43',dog=type==='dog',bird=type==='45';
    const neck=sheep?[0,.53,.234]:dog?[0,.39,.13]:bird?[0,.29,.071]:[0,.256,.102];
    joint('head',...neck);
    if(dog)joint('tail',0,.34,-.167);
    for(const side of [-1,1]){
      if(sheep||dog){
        for(const front of [-1,1])joint('paw'+side+','+front,side*(sheep?.178:.073),sheep?.34:.253,front*(sheep?.28:.12));
      }else{
        joint('leg'+side,side*(bird?.075:.088),bird?.18:.13,0);
        joint('wing'+side,side*(bird?.089:.118),bird?.30:.268,-.02);
      }
    }
  }
  return {joints,byName};
}
function weights(type,x,y,z,region){
  const side=x<0?-1:1;
  if(type==='villager'){
    if(region===5)return ['torso','head',1];
    if(region===1||region===2){
      const side=region===1?-1:1;
      if(y<.77)return ['wrist'+side,'elbow'+side,smooth(y,.685,.765)];
      if(y>1.14)return ['arm'+side,'torso',smooth(y,1.16,1.265)*(1-smooth(abs(x),.14,.20))];
      return ['elbow'+side,'arm'+side,smooth(y,.84,.98)];
    }
    if(region===3||region===4){
      const side=region===3?-1:1;
      if(y<.155)return ['ankle'+side,'knee'+side,smooth(y,.08,.155)];
      if(y>.46)return ['leg'+side,'pelvis',smooth(y,.49,.65)];
      return ['knee'+side,'leg'+side,smooth(y,.285,.394)];
    }
    if(y<.68)return ['pelvis','leg'+side,.16*(1-smooth(y,.52,.68))*smooth(abs(x),.03,.16)];
    return ['pelvis','torso',smooth(y,.79,.997)];
  }
  if(type==='dog'||type==='43'){
    const dog=type==='dog';
    if(dog&&z<-.11&&y>.36)return ['root','tail',smooth(y,.36,.47)*smooth(-z,.11,.18)];
    const head=smooth(z,dog?.065:.14,dog?.19:.37)*smooth(y,dog?.35:.31,dog?.52:.55);
    if(head>.001)return ['root','head',head];
    const leg=1-smooth(y,dog?.19:.27,dog?.32:.43);
    return ['root','paw'+side+','+(z>0?1:-1),leg];
  }
  const hen=type==='45';
  const head=smooth(y,hen?.27:.24,hen?.40:.39)*smooth(z,hen?.038:.045,hen?.104:.13);
  if(head>.001)return ['root','head',head];
  if(y<(hen?.20:.14))return ['leg'+side,'root',smooth(y,hen?.115:.079,hen?.20:.14)];
  return ['root','wing'+side,smooth(abs(x),hen?.075:.095,hen?.12:.155)*smooth(-z,-.10,-.01)];
}
const rigGeometry=new Map();
function bindActor(mesh,type){
  const {joints,byName}=skeletonFor(type);
  let geometry=rigGeometry.get(mesh.geometry);
  if(!geometry){
    geometry=mesh.geometry.clone();const p=geometry.attributes.position,region=geometry.getAttribute('_region');
    if(type==='villager'&&!region)throw Error('Missing authored resident body regions');
    const indices=new Uint16Array(p.count*4),w=new Float32Array(p.count*4);
    for(let i=0;i<p.count;i++){
      const [a,b,t]=weights(type,p.getX(i),p.getY(i),p.getZ(i),region?Math.round(region.getX(i)):-1);
      indices[i*4]=byName[a].index;indices[i*4+1]=byName[b].index;w[i*4]=1-t;w[i*4+1]=t;
    }
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));rigGeometry.set(mesh.geometry,geometry);
  }
  const body=new T.SkinnedMesh(geometry,mesh.material);body.add(joints[0].bone);body.bind(new T.Skeleton(joints.map(j=>j.bone)));body.castShadow=body.receiveShadow=true;body.geometry.computeBoundingSphere();
  body.boundingSphere=body.geometry.boundingSphere.clone();body.boundingSphere.radius+=.85;
  const root=new T.Group();root.position.copy(mesh.position);root.quaternion.copy(mesh.quaternion);root.scale.copy(mesh.scale);root.name=mesh.name;root.userData.sourceGeometry=mesh.geometry;
  mesh.parent.add(root);mesh.removeFromParent();root.add(body);
  return {root,body,b:Object.fromEntries(joints.map(j=>[j.bone.name,j.bone])),start:root.position.clone(),yaw:root.rotation.y,type};
}
// Use the same rig across the village. Dyed tunics share all geometry except the colour buffer.
const tunics=new Map();
const dyes=[[1,1,1],[1.38,.72,.66],[.62,.88,1.64],[.90,.72,1.24],[1.22,1.04,.66]];
function dress(actor,index){
  const tone=index%dyes.length;
  if(!tone)return;
  const original=actor.body.geometry;
  if(!tunics.has(tone)){
    const geometry=new T.BufferGeometry();
    geometry.setIndex(original.index);
    for(const [key,attribute] of Object.entries(original.attributes))geometry.setAttribute(key,attribute);
    const color=original.attributes.color.clone(),region=original.getAttribute('_region'),c=dyes[tone];
    for(let i=0;i<color.count;i++){
      const r=color.getX(i),g=color.getY(i),b=color.getZ(i);
      if(region.getX(i)<=2&&g>r*.72&&b<g*.65){
        color.setXYZ(i,Math.min(1,r*c[0]),Math.min(1,g*c[1]),Math.min(1,b*c[2]));
      }
    }
    geometry.setAttribute('color',color);tunics.set(tone,geometry);
  }
  actor.body.geometry=tunics.get(tone);
}
function tradeGoods(actor,number){
  const pottery=[129,130,133,134,135].includes(number);
  const fiber=[136,137,138,141].includes(number);
  const fish=[126,127,128].includes(number);
  const colors={122:0xcdab61,123:0x8e9c57,124:0xc07d56,125:0xa28353,131:0xe1bc72,132:0xcf9c52,140:0x8b8881};
  const material=new T.MeshStandardMaterial({color:pottery?0xb77651:fiber?0xc8a878:fish?0x869b95:(colors[number]??0xbb9163),flatShading:true});
  const geo=pottery?new T.LatheGeometry([[.045,0],[.076,.025],[.086,.089],[.055,.132],[.048,.148],[.041,.142],[.047,.112]].map(([x,y])=>new T.Vector2(x,y)),10)
    :fiber?new T.TorusGeometry(.065,.024,5,10):new T.IcosahedronGeometry(.088,0);
  const goods=new T.Mesh(geo,material);
  if(fish)goods.scale.set(1.70,.52,.72);
  if(number===140||number===131)goods.scale.set(1.12,.63,.84);
  goods.position.set(.004,-.027,.051);
  goods.castShadow=true;actor.b.wrist1.add(goods);actor.goods=goods;
}
function curve(coords){
  const p=coords.map(([x,z])=>V(x,0,z));return new T.CatmullRomCurve3(p,false,'centripetal');
}
const bridge={x:3.63,z:2.0841,yaw:.11,scale:1.22};
function deck(x,z){
  const dx=x-bridge.x,dz=z-bridge.z;
  const cross=dx*cos(.11)-dz*sin(.11),along=abs(dx*sin(.11)+dz*cos(.11))/bridge.scale;
  if(abs(cross)>.79||along>2.42)return .19;
  if(along>1.875)return .19+.35*(1-smooth(along,1.875,2.42));
  return .115+1.22*(.35+.27*cos(along*PI/3.75));
}
const jobs=[
  {task:'stir',points:[[-3.17,1.06],[-2.47,1.32],[-1.81,.87],[-1.73,.42]],face:[[-3.34,.36],[-.21,.15]],wait:4.9,pace:.50,offset:0},
  {task:'weave',points:[[-7.14,1.73],[-6.33,1.73],[-5.29,1.08],[-4.32,.67],[-4.25,.04]],face:[[-7.59,.70],[-5.09,-2.08]],wait:6.5,pace:.57,offset:1.4},
  {task:'carry',points:[[1.06,-1.51],[1.60,-1.40],[2.67,-1.46],[3.29,-1.20],[3.32,-.69],[3.40,-.12],[3.63,2.084],[3.90,4.53],[3.96,5.37],[4.06,6.75],[4.62,7.54],[5.71,7.78]],face:[[.90,-4.88],[5.38,6.14]],wait:4,pace:.64,offset:10.8},
  {task:'clay',points:[[6.46,-1.18],[6.52,-.57],[6.05,-.30],[5.26,-.39],[4.45,-.21]],face:[[6.53,-2.2],[5.05,-1.58]],wait:5.3,pace:.51,offset:.4},
  {task:'harvest',points:[[-4.02,6.98],[-3.91,6.55],[-3.85,6.11],[-4.41,6.17],[-4.90,6.56]],face:[[-3.10,6.86],[-5.70,7.42]],wait:5.8,pace:.39,offset:1.0},
  {task:'stir',finish:'hang',points:[[12.12,-1.08],[12.95,-.88],[13.78,-.85],[14.44,-1.11],[14.75,-1.72],[14.70,-2.25]],face:[[11.94,-1.78],[14.13,-2.40]],wait:6.2,pace:.48,offset:2},
  {task:'weave',points:[[-12.25,-1.09],[-12.46,-1.38],[-12.93,-1.54],[-13.47,-1.58],[-13.72,-1.79]],face:[[-12.03,-.72],[-13.72,-2.78]],wait:5.8,pace:.52,offset:1}
];
const pos=V(),tan=V();
function faceDirection(actor,angle,dt){
  const diff=Math.atan2(sin(angle-actor.yaw),cos(angle-actor.yaw));actor.lookAhead=T.MathUtils.clamp(diff,-.85,.85);
  actor.yaw+=dt>0?T.MathUtils.clamp(diff*(1-Math.exp(-6.4*dt)),-4.7*dt,4.7*dt):actor.initialized?0:diff;actor.initialized=true;
  actor.root.rotation.y=actor.yaw;
}
function follow(actor,t,dt){
  const {path,job}=actor,v=schedule(path,t+job.offset,job.pace,job.wait);path.getPointAt(v.u,pos);path.getTangentAt(v.u,tan);
  actor.root.position.set(pos.x,deck(pos.x,pos.z),pos.z);
  const angle=v.hold<0?Math.atan2(tan.x*v.sign,tan.z*v.sign):Math.atan2(job.face[v.hold][0]-pos.x,job.face[v.hold][1]-pos.z);
  faceDirection(actor,angle,dt);
  return v;
}
function addBasket(actor){
  const mat=new T.MeshStandardMaterial({color:0xc9944e,flatShading:true});
  const basket=new T.Group();
  for(const [top,base,height,y] of [[.173,.122,.20,.0],[.184,.18,.034,.106],[.159,.157,.026,-.014]]){
    const m=new T.Mesh(new T.CylinderGeometry(top,base,height,10),mat);m.position.y=y;basket.add(m);m.castShadow=true;
  }
  const grain=new T.Mesh(new T.SphereGeometry(.142,8,4),new T.MeshStandardMaterial({color:0xe2b75b,flatShading:true}));
  actor.grain=grain;grain.scale.y=.39;grain.position.y=.101;basket.add(grain);basket.position.set(0,.865,.257);actor.b.torso.add(basket);basket.position.y-=.89;
}
function handTool(a){
  const kind=a.job.task;if(kind==='carry'||kind==='trade')return;
  const tool=new T.Group(),wood=new T.MeshStandardMaterial({color:0xa76d39,flatShading:true});
  const cylinder=(radius,length,material)=>new T.Mesh(new T.CylinderGeometry(radius,radius*.88,length,7),material);
  if(kind==='stir'||kind==='harvest'){
    const shaft=cylinder(.023,kind==='stir'?.56:.37,wood);shaft.rotation.x=-.48;shaft.position.set(0,-.20,.08);tool.add(shaft);
    const end=new T.Mesh(new T.SphereGeometry(1,7,4),kind==='stir'?wood:new T.MeshStandardMaterial({color:0x8f8777,flatShading:true}));
    end.scale.set(kind==='stir'?.046:.077,.055,.029);end.position.set(0,kind==='stir'?-.445:-.34,.18);tool.add(end);
  }else if(kind==='weave'){
    const shuttle=new T.Mesh(new T.SphereGeometry(1,6,4),wood);shuttle.scale.set(.115,.031,.037);tool.add(shuttle);
  }else{
    const clay=new T.MeshStandardMaterial({color:0xc47348,flatShading:true});
    const vessel=new T.Mesh(new T.LatheGeometry([new T.Vector2(.060,0),new T.Vector2(.103,.038),new T.Vector2(.107,.098),new T.Vector2(.077,.143),new T.Vector2(.056,.147),new T.Vector2(.058,.102),new T.Vector2(.049,.054)],10),clay);
    clay.side=T.DoubleSide;vessel.position.y=-.05;tool.add(vessel);
  }
  a.b.wrist1.add(tool);tool.position.set(.001,-.032,.016);tool.traverse(o=>{if(o.isMesh)o.castShadow=true;});a.tool=tool;
}
function river(x){return 3.41-1.06*sin(.34*x+.2)-.075*x-.36/(1+Math.exp(x+1));}
function animal(a,t,dt,wet){
  const g=a.b,i=a.index,phase=t+i*.87;
  if(a.type==='82'){
    const c=phase*.33;let dx=a.index===2?1.23:1.01;
    const x=a.start.x+dx*sin(c),z=river(x)+a.lane+.23*cos(c);
    a.root.position.set(x,a.start.y+.013*sin(3*phase),z);
    const nx=dx*cos(c),nz=(river(x+.015)-river(x-.015))/.03*nx-.23*sin(c);
    faceDirection(a,Math.atan2(nx,nz),dt);g.head.rotation.x=.13+.45*Math.pow(Math.max(0,sin(.83*phase)),6);
    g.root.rotation.z=.043*sin(2.8*phase);
    for(const side of [-1,1]){g['wing'+side].rotation.z=side*.10*(1+sin(2.1*phase));g['leg'+side].rotation.x=side*.67*sin(3.8*phase);}
    return;
  }
  const v=follow(a,t,dt),walk=v.walk,idle=1-walk;const gait=sin(phase*(a.type==='dog'?8.1:a.type==='43'?5.6:9.0))*walk;
  if(a.type==='45'){
    g.head.rotation.x=.12+idle*1.06*Math.pow(.5+.5*sin(3.8*phase),2);
    g.root.rotation.x=idle*.25*Math.pow(.5+.5*sin(3.8*phase),2);
    g.root.position.y=.024*abs(gait);
    for(const side of [-1,1]){g['leg'+side].rotation.x=side*gait*.65;g['wing'+side].rotation.z=side*.18*Math.pow(Math.max(0,sin(phase*.84)),4)*sin(12*phase);}
  }else{
    const dog=a.type==='dog';g.head.rotation.x=idle*(dog?.52:.96)*(.77+.23*sin(3*phase));
    g.head.rotation.y=.17*sin(2.0*phase);g.root.rotation.x=idle*(dog?.06:.063);
    g.root.position.y=.021*abs(gait)-idle*(dog?.022:.043);
    for(const side of [-1,1])for(const front of [-1,1])g['paw'+side+','+front].rotation.x=side*front*gait*(dog?.72:.45);
    if(dog){g.root.rotation.z=wet*.17*idle*Math.pow(Math.max(0,sin(t*.62)),8)*sin(t*24);g.tail.rotation.y=.55*sin(7.6*phase);g.tail.rotation.z=.13*cos(7.6*phase);}
  }
}
const creekJobs=[
  {task:'weave',points:[[-17.12,9.88],[-17.5,9.55],[-18.1,9.25]],face:[[-18.0,9.1],[-18.1,8.4]],pace:.45,wait:6,offset:.4},
  {task:'harvest',points:[[-28,1],[-27.6,1.52],[-27.1,2.04]],face:[[-28,2.32],[-26.3,2.6]],pace:.37,wait:4.6,offset:2.8},
  {task:'trade',points:[[19,-8.04],[19.8,-8.46],[21.06,-9.03]],face:[[18.2,-8.1],[21.88,-9.16]],pace:.49,wait:4.8,offset:1.2},
  {task:'drum',points:[[-6.6,-22],[-6.1,-22.9],[-5.64,-24.20]],face:[[-6.1,-22.9],[-5.64,-24.88]],pace:.47,wait:7,offset:10}
];
export function populate(world){
  const actors=[],counts={};const original=[];world.traverse(o=>{if(o.isMesh)original.push(o);});
  for(const mesh of original){
    const type=(mesh.userData.name||mesh.name).split(/\s|•/)[0];
    if(type==='182'||type==='183'){
      const home=mesh.position.clone(),yaw=mesh.rotation.y,raft=type==='182',phase=raft?1.8:0;
      actors.push({root:mesh,type,index:0,tick(t){
        const u=t*(raft?.18:.27)+phase,dx=(raft?.18:1.1)*sin(u);
        mesh.position.set(home.x+dx,home.y+.019*sin(t*1.41+phase),home.z+river(home.x+dx)-river(home.x));
        mesh.rotation.y=yaw+.073*sin(u);mesh.rotation.z=.021*sin(t*1.32+phase);
      }});continue;
    }
    const creekIndex=Number(type)-185;
    if(creekJobs[creekIndex]){
      const actor=bindActor(mesh,'villager');actor.index=27+creekIndex;
      actor.job=creekJobs[creekIndex];actor.path=curve(actor.job.points);actors.push(actor);continue;
    }
    if(!['villager','dog','43','45','82'].includes(type)){
      const animal=wildlife(mesh,type);if(animal)actors.push(animal);continue;
    }
    const a=bindActor(mesh,type);a.index=counts[type]||0;counts[type]=a.index+1;
    const sx=a.start.x,sz=a.start.z;
    if(type==='villager'){
      a.index=mesh.userData.residentId??a.index;dress(a,a.index);a.job=jobs[a.index]??marketJobs[a.index-jobs.length];if(a.job.task==='carry')addBasket(a);else if(a.job.task==='trade')tradeGoods(a,122+a.index-jobs.length);else handTool(a);
    }else if(type==='dog'){
      a.job={points:[[-2.52,1.19],[-2.04,1.17],[-1.78,.13],[-1.79,-.88],[-1.36,-1.43],[.07,-1.58]],face:[[-2.86,.68],[1.1,-1.7]],pace:.72,wait:2.7,offset:2.8};
    }else if(type==='82')a.lane=sz-river(sx);
    else{
      const length=type==='43'?.64:.51;
      a.job={points:[[sx,sz],[sx+length*.43,sz+.14],[sx+length,sz+.11]],face:[[sx+.27,sz+.47],[sx+.8,sz+.43]],pace:type==='43'?.19:.28,wait:type==='43'?4.2:2.3,offset:a.index*2.3};
    }
    if(a.job)a.path=curve(a.job.points);actors.push(a);
  }
  return {actors,tick(time,dt,wet=0){for(const a of actors)if(a.tick)a.tick(time);else if(a.type==='villager')poseWorker(a,time,follow(a,time,dt),deck);else animal(a,time,dt,wet);}};
}
