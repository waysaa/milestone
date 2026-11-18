import * as T from 'three';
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
    joint('torso',0,.89,0);joint('head',0,1.28,0,'torso');
    for(const side of [-1,1]){
      joint('arm'+side,side*.158,1.17,0,'torso');joint('elbow'+side,side*.215,.914,0,'arm'+side);
      joint('leg'+side,side*.093,.587,0);joint('knee'+side,side*.093,.347,0,'leg'+side);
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
function weights(type,x,y,z,r,g,b){
  const side=x<0?-1:1;
  if(type==='villager'){
    const cloth=y>=.49 && y<1.29 && (g>r*.65 || (r<.55&&g<.135));
    const sleeve=cloth&&x<-.157&&y>1.035&&y<1.265;
    if(cloth&&!sleeve)return ['root','torso',smooth(y,.83,1.04)];
    if(y>.57 && y<1.268 && (sleeve || abs(x)>.138)){
      const upper=smooth(y,.84,.97);
      return ['elbow'+side,'arm'+side,upper];
    }
    if(y<.56){return ['knee'+side,'leg'+side,smooth(y,.29,.39)];}
    if(y<.89)return ['root','leg'+side,(1-smooth(y,.56,.78))*.45];
    return ['torso','head',smooth(y,1.25,1.34)];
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
    geometry=mesh.geometry.clone();const p=geometry.attributes.position,c=geometry.attributes.color;
    const indices=new Uint16Array(p.count*4),w=new Float32Array(p.count*4);
    for(let i=0;i<p.count;i++){
      const [a,b,t]=weights(type,p.getX(i),p.getY(i),p.getZ(i),c.getX(i),c.getY(i),c.getZ(i));
      indices[i*4]=byName[a].index;indices[i*4+1]=byName[b].index;w[i*4]=1-t;w[i*4+1]=t;
    }
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));rigGeometry.set(mesh.geometry,geometry);
  }
  const body=new T.SkinnedMesh(geometry,mesh.material);body.add(joints[0].bone);body.bind(new T.Skeleton(joints.map(j=>j.bone)));body.castShadow=body.receiveShadow=true;body.frustumCulled=false;
  const root=new T.Group();root.position.copy(mesh.position);root.quaternion.copy(mesh.quaternion);root.scale.copy(mesh.scale);root.name=mesh.name;root.userData.sourceGeometry=mesh.geometry;
  mesh.parent.add(root);mesh.removeFromParent();root.add(body);
  return {root,body,b:Object.fromEntries(joints.map(j=>[j.bone.name,j.bone])),start:root.position.clone(),yaw:root.rotation.y,type};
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
function schedule(c,t,speed,rest){
  const travel=c.getLength()/speed,loop=2*(rest+travel),p=((t%loop)+loop)%loop;
  if(p<rest)return {u:0,sign:1,walk:0,hold:0};
  if(p<rest+travel)return {u:(p-rest)/travel,sign:1,walk:Math.min(1,(p-rest)*5,(rest+travel-p)*5),hold:-1};
  if(p<2*rest+travel)return {u:1,sign:-1,walk:0,hold:1};
  return {u:1-(p-2*rest-travel)/travel,sign:-1,walk:Math.min(1,(p-2*rest-travel)*5,(loop-p)*5),hold:-1};
}
const pos=V(),tan=V();
function faceDirection(actor,angle,dt){
  const diff=Math.atan2(sin(angle-actor.yaw),cos(angle-actor.yaw));actor.yaw+=diff*Math.min(1,dt*7);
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
  grain.scale.y=.39;grain.position.y=.101;basket.add(grain);basket.position.set(0,.865,.257);actor.b.torso.add(basket);basket.position.y-=.89;
}
function handTool(a){
  const kind=a.job.task;if(kind==='carry')return;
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
  a.b.elbow1.add(tool);tool.position.set(.012,-.228,.034);tool.traverse(o=>{if(o.isMesh)o.castShadow=true;});a.tool=tool;
}
function poseWorker(a,t,dt){
  const v=follow(a,t,dt),g=a.b,phase=t*(a.job.pace/.64)*5.55+a.index;
  const walk=v.walk,still=1-walk,swing=sin(phase)*walk,work=(.5+.5*sin(2.15*t+a.index))*still;
  const task=a.job.task;
  if(a.tool)a.tool.visible=task==='clay'||task==='harvest'||(v.hold===0);
  g.root.position.y=.019*abs(sin(phase))*walk+.006*sin(t*2+a.index);
  g.torso.rotation.x=.035+.045*walk+(task==='harvest'?.55:task==='clay'?.20:.1)*work;
  g.torso.rotation.y=.07*swing+(task==='stir'?.14*sin(t*2)*still:0);
  g.head.rotation.x=-g.torso.rotation.x*.47+.08*work;g.head.rotation.y=sin(t*1.15+a.index)*(.07+.20*still);
  for(const side of [-1,1]){
    const leg=g['leg'+side],knee=g['knee'+side],arm=g['arm'+side],elbow=g['elbow'+side];
    leg.rotation.x=-side*swing*.60;knee.rotation.x=.54*Math.max(0,-side*cos(phase))*walk;
    const carrying=task==='carry';arm.rotation.x=carrying?-.64:side*swing*.48;arm.rotation.z=side*.052;
    elbow.rotation.x=carrying?-.82:-.12-.18*Math.max(0,-side*swing);
    if(carrying){arm.rotation.z=-side*.12;continue;}
    if(a.job.finish==='hang'&&v.hold===1){
      arm.rotation.x=-1.85-.19*sin(2.6*t+side*.25);elbow.rotation.x=-.45+.10*sin(2.6*t);
    }else if(task==='weave'||task==='clay'){
      arm.rotation.x-=still*(.70+.22*sin(3*t+side*.9));elbow.rotation.x-=still*(.53-.22*sin(3*t+side*.9));
    }else if(task==='harvest'||side===1){
      arm.rotation.x-=still*(.40+.47*work);elbow.rotation.x-=still*(.46-.18*work);
      if(task==='stir')arm.rotation.z+=.20*still*sin(2*t);
    }
  }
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
export function populate(world){
  const actors=[],counts={};const original=[];world.traverse(o=>{if(o.isMesh)original.push(o);});
  for(const mesh of original){
    const type=(mesh.userData.name||mesh.name).split(/\s|•/)[0];
    if(!['villager','dog','43','45','82'].includes(type))continue;
    const a=bindActor(mesh,type);a.index=counts[type]||0;counts[type]=a.index+1;
    const sx=a.start.x,sz=a.start.z;
    if(type==='villager'){
      a.job=jobs[a.index];if(a.job.task==='carry')addBasket(a);else handTool(a);
    }else if(type==='dog'){
      a.job={points:[[-2.52,1.19],[-2.04,1.17],[-1.78,.13],[-1.79,-.88],[-1.36,-1.43],[.07,-1.58]],face:[[-2.86,.68],[1.1,-1.7]],pace:.72,wait:2.7,offset:2.8};
    }else if(type==='82')a.lane=sz-river(sx);
    else{
      const length=type==='43'?.64:.51;
      a.job={points:[[sx,sz],[sx+length*.43,sz+.14],[sx+length,sz+.11]],face:[[sx+.27,sz+.47],[sx+.8,sz+.43]],pace:type==='43'?.19:.28,wait:type==='43'?4.2:2.3,offset:a.index*2.3};
    }
    if(a.job)a.path=curve(a.job.points);actors.push(a);
  }
  return {actors,tick(time,dt,wet=0){for(const a of actors)if(a.type==='villager')poseWorker(a,time,dt);else animal(a,time,dt,wet);}};
}
