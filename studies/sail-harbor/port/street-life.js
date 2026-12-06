import * as T from 'three';
import {dailyRoutine,returnProgress,homeWalk,streetCommute,walkingYaw} from '../../creek-hamlet/source/daily-routine.js';

const terraces=[.68,1.27,2.37,1.11,1.62,2.12];
const trades=[
  ['龙骨船台','木工虎钳台','半成品船肋','木料量尺所'],
  ['公平秤架','海关秤房','葡萄酒栈','瓷器货行'],
  ['航海学馆','读图石桌','旅券登记厅','报时钟楼'],
  ['客船票亭','海员登岸石阶','三帆客栈','信札驿站'],
  ['染布横架','织布机','张帆框','黄铜灯匠铺'],
  ['港口旗杆','瞭望灯塔','海员救济院','海关检查门']
];
const duties=[
 ['敲合船肋','丈量榫口','压入填缝麻','交接木料'],
 ['称量货样','核对账册','转运酒桶','验看瓷货'],
 ['观测方位','摊图校线','签发文书','巡视钟楼'],
 ['检票迎客','整装候船','端杯招呼','递送邮袋'],
 ['翻检染布','投梭织布','抻整帆布','检看铜器'],
 ['举旗示意','检查航灯','分发药物','交接港令']
];
const pitch=.50,nx=65,nz=53;
export function floorAt(w,u,v){
  const rise=terraces[w];
  if(v>=12.24)return 1.493+rise;
  if(v>=9.64&&[-15.6,0,15.6].some(x=>Math.abs(x-u)<.77))
    return 1.493+rise*Math.min(1,Math.max(0,Math.ceil((v-9.64)/.33))/8);
  return 1.493;
}
// The graph is rebuilt from the actual transformed meshes. Empty space between frontages and
// the three stairways is traversable; walls, stockpiles and the terrace edge are solid.
export function streetGrid(ward,rows,model){
  const obstacles=rows.filter(r=>!r.clothes&&!r.hull).map(r=>{
    const o=model.getObjectByName('port_'+String(r.id).padStart(3,'0'));
    const b=o.geometry.boundingBox,aa=o.rotation.y;
    return [o.position.x,o.position.z,Math.cos(aa),Math.sin(aa),b.min.x-.19,b.max.x+.19,b.min.z-.19,b.max.z+.19];
  });
  return portFootways(ward,obstacles);
}
const footwayTemplates=new WeakMap();
function footwayTemplate(ward){
  const [,,ox,oy,deg]=ward.data,a=T.MathUtils.degToRad(deg),cs=Math.cos(a),sn=Math.sin(a);
  const toWorld=(u,v)=>new T.Vector3(ox+u*cs-v*sn,floorAt(ward.i,u,v),-oy-u*sn-v*cs);
  const toLocal=(x,z)=>[(x-ox)*cs+(-z-oy)*sn,-(x-ox)*sn+(-z-oy)*cs];
  const nodes=Array(nx*nz);
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
    const u=-16+ix*pitch,v=.59+iz*pitch;
    if(![[-10,8.6],[10,12.8],[-2.6,17.7],[5,9.35],[-7,9.35],[9,9.35]].some(([x,y])=>Math.abs(u-x)<.88&&Math.abs(v-y)<.56))
      nodes[iz*nx+ix]=toWorld(u,v);
  }
  const adjacent=nodes.map((p,i)=>[i%nx>0?i-1:-1,i%nx<nx-1?i+1:-1,i+nx,i-nx]
    .filter(j=>nodes[j]&&Math.abs(nodes[j].y-p.y)<.47));
  return {toLocal,nodes,adjacent};
}
export function portFootways(ward,obstacles){
  if(!footwayTemplates.has(ward.data))footwayTemplates.set(ward.data,footwayTemplate(ward));
  const {toLocal,nodes:base,adjacent}=footwayTemplates.get(ward.data),nodes=base.slice();
  for(const [x,z,c,s,x0,x1,z0,z1] of obstacles){
    const corners=[];
    for(const xx of [x0,x1])for(const zz of [z0,z1])corners.push(toLocal(x+xx*c+zz*s,z-xx*s+zz*c));
    const us=corners.map(p=>p[0]),vs=corners.map(p=>p[1]);
    const left=Math.max(0,Math.floor((Math.min(...us)+16)/pitch)),right=Math.min(nx-1,Math.ceil((Math.max(...us)+16)/pitch));
    const top=Math.max(0,Math.floor((Math.min(...vs)-.59)/pitch)),bottom=Math.min(nz-1,Math.ceil((Math.max(...vs)-.59)/pitch));
    for(let iz=top;iz<=bottom;iz++)for(let ix=left;ix<=right;ix++){
      const i=iz*nx+ix,p=nodes[i];if(!p)continue;
      const dx=p.x-x,dz=p.z-z,xx=dx*c-dz*s,zz=dx*s+dz*c;
      if(xx>x0&&xx<x1&&zz>z0&&zz<z1)nodes[i]=undefined;
    }
  }
  function nearest(uv,available){
    let best=-1,dd=Infinity;
    for(const i of available){const du=i%nx*pitch-16-uv[0],dv=Math.floor(i/nx)*pitch+.59-uv[1],d=du*du+dv*dv;
      if(d<dd){dd=d;best=i;}}
    return best;
  }
  const all=Array.from(nodes.keys()).filter(i=>nodes[i]);
  const connected=all.length?[nearest([0,2.9],all)]:[],seen=new Uint8Array(nodes.length);
  if(connected.length)seen[connected[0]]=1;
  for(let k=0;k<connected.length;k++)for(const j of adjacent[connected[k]])if(nodes[j]&&!seen[j]){
    seen[j]=1;connected.push(j);
  }
  function path(from,to){
    if(!connected.length)return [];
    const start=nearest(from,connected),end=nearest(to,connected),parent=new Int32Array(nodes.length).fill(-1);
    const queue=[start];parent[start]=start;
    for(let k=0;k<queue.length&&parent[end]<0;k++){
      const i=queue[k];
      const next=adjacent[i].filter(j=>nodes[j]).sort((m,n)=>nodes[m].distanceToSquared(nodes[end])-nodes[n].distanceToSquared(nodes[end]));
      for(const j of next)if(parent[j]<0){parent[j]=i;queue.push(j);}
    }
    const result=[nodes[end]];
    for(let i=end;i!==start;){i=parent[i];result.push(nodes[i]);}
    result.reverse();
    function canCross(a,b){
      const n=Math.ceil(a.distanceTo(b)/.17);
      for(let k=1;k<n;k++){
        const t=k/n,x=T.MathUtils.lerp(a.x,b.x,t),z=T.MathUtils.lerp(a.z,b.z,t);
        const [u,v]=toLocal(x,z),ix=Math.round((u+16)/pitch),iz=Math.round((v-.59)/pitch);
        const node=nodes[iz*nx+ix];
        if(!node||Math.abs(node.y-T.MathUtils.lerp(a.y,b.y,t))>.24)return false;
      }
      return true;
    }
    const corners=[result[0]];
    for(let i=0;i<result.length-1;){
      let j=i+1;
      while(j+1<result.length&&canCross(result[i],result[j+1]))j++;
      corners.push(result[j]);i=j;
    }
    const smooth=[corners[0]];
    for(let k=1;k<corners.length-1;k++){
      const v=corners[k],a=corners[k-1],b=corners[k+1];
      const left=v.clone().lerp(a,Math.min(.35,.24/v.distanceTo(a)));
      const right=v.clone().lerp(b,Math.min(.35,.24/v.distanceTo(b)));
      if(canCross(left,right))smooth.push(left,left.clone().lerp(right,.5).lerp(v,.5),right);
      else smooth.push(v);
    }
    if(corners.length>1)smooth.push(corners.at(-1));
    return smooth;
  }
  function reaches(uv,clearance){
    const [u,v]=uv;
    const left=Math.max(0,Math.floor((u-clearance+16)/pitch)),right=Math.min(nx-1,Math.ceil((u+clearance+16)/pitch));
    const top=Math.max(0,Math.floor((v-clearance-.59)/pitch)),bottom=Math.min(nz-1,Math.ceil((v+clearance-.59)/pitch));
    for(let z=top;z<=bottom;z++)for(let x=left;x<=right;x++)
      if(seen[z*nx+x]&&Math.hypot(x*pitch-16-u,z*pitch+.59-v)<=clearance)return true;
    return false;
  }
  return {path,toLocal,reaches};
}
const poseSource=`
attribute float _pose;
uniform vec4 action; // stride phase, walking weight, work phase, work type
float jointId;
vec3 pitchJoint(vec3 p,vec3 pivot,float ang){
  vec3 q=p-pivot;float c=cos(ang),s=sin(ang);
  return pivot+vec3(q.x,c*q.y-s*q.z,s*q.y+c*q.z);
}
vec3 posed(vec3 p){
  float id=floor(_pose+.5),walk=action.y,step=sin(action.x),beat=sin(action.z);
  float busy=1.-walk,impact=pow(.5+.5*beat,2.);
  float nod=busy*(.045+impact*(action.w<.5?.20:.08));
  if(id==1.||id==2.){
    float side=id==1.?-1.:1.,s=side*step*walk;
    if(p.y<.43)p=pitchJoint(p,vec3(side*.11,.42,.0),max(0.,side*cos(action.x))*.55*walk);
    p=pitchJoint(p,vec3(side*.105,.75,0.),-.52*s);
  }else{
    if(id==3.||id==4.){
      float side=id==3.?-1.:1.;
      float gesture=action.w<.5?(.16+.98*impact):(action.w<1.5?(.30+.32*beat):(.45+.20*sin(action.z*.77+side)));
      p=pitchJoint(p,vec3(side*.24,1.2,0.),side*.43*step*walk-busy*gesture*(side>0.?1.:.64));
    }
    if(id==5.){p=pitchJoint(p,vec3(0.,1.29,0.),nod);p.x+=.023*sin(action.z*.61)*busy;}
    p=pitchJoint(p,vec3(0.,.77,.0),nod+.05*walk);
    p.y+=walk*.037*(1.-cos(2.*action.x))+busy*.009*sin(action.z);
    p.x+=walk*.025*cos(action.x);
  }
  return p;
}`;
export function articulate(actor,style){
  const action={value:new T.Vector4(0,0,0,style)};
  const original=actor.material;
  const bind=(material,depth)=>{
    material.customProgramCacheKey=()=>depth?'port-figure-depth':'port-figure';
    material.onBeforeCompile=s=>{
      s.uniforms.action=action;
      s.vertexShader=poseSource+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=posed(transformed);');
    };
    return material;
  };
  actor.material=bind(original.clone(),false);
  actor.customDepthMaterial=bind(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),true);
  return action.value;
}
function itinerary(points,outbound,receiving,speed,offset){
  const lengths=[0];
  for(let k=1;k<points.length;k++)lengths.push(lengths[k-1]+points[k].distanceTo(points[k-1]));
  const length=lengths.at(-1),ramp=Math.min(.65,length/speed*.30),trip=length/speed+ramp,period=trip*2+outbound+receiving;
  function travel(t){
    t=T.MathUtils.clamp(t,0,trip);
    if(t<ramp)return speed*t*t/(2*ramp);
    if(t>trip-ramp)return length-speed*(trip-t)**2/(2*ramp);
    return speed*(t-ramp/2);
  }
  const pos=new T.Vector3(),dir=new T.Vector3();
  const sample=t=>{
    const local=T.MathUtils.euclideanModulo(t+offset,period),returning=local>=trip+receiving;
    const distance=returning?length-travel(local-trip-receiving):travel(local);
    const walking=returning?local<trip*2+receiving:local<trip;
    let k=1;while(k<points.length-1&&lengths[k]<distance)k++;
    pos.lerpVectors(points[k-1],points[k],(distance-lengths[k-1])/(lengths[k]-lengths[k-1]));
    dir.subVectors(points[k],points[k-1]).multiplyScalar(returning?-1:1);
    const lap=Math.floor((t+offset)/period),walked=2*length*lap+(returning?2*length-distance:distance);
    return {pos,dir,walking,walked,returning};
  };
  sample.period=period;return sample;
}
export function portWalk(grids,from,start,to,door){
  if(from===to)return grids[from].path(start,door);
  const direction=Math.sign(to-from),path=[];let entrance=start;
  for(let w=from;;w+=direction){
    path.push(...grids[w].path(entrance,w===to?door:[16*direction,2.75]));
    if(w===to)return path;
    entrance=[-16*direction,2.75];
  }
}
export function portResidents(model,world,data){
  const bodies=[],grids=[],figures=new Map(),source=r=>model.getObjectByName('port_'+String(r.id).padStart(3,'0'));
  const quarters=data.items.filter(r=>[48,49,56,62,63,71,74,88,94,95,96].includes(r.id));
  function fromStreet(point){
    let best,distance=Infinity;
    for(const [ward,grid] of grids.entries()){
      const uv=grid.toLocal(point.x,point.z);
      const d=Math.hypot(Math.max(0,Math.abs(uv[0])-16),Math.max(0,.59-uv[1],uv[1]-26.59));
      if(d<distance){distance=d;best={ward,uv};}
    }
    return best;
  }
  function goTo(point,ward,door){
    const start=fromStreet(point);
    return homeWalk([point.clone(),...portWalk(grids,start.ward,start.uv,ward,door)]);
  }
  const actionType=[0,1,0,2,1,2,1,2,2,1,1,2,1,2,2,1,0,0,1,0,2,1,1,2];
  const body=(r,extra)=>{
    const o=extra?source(r).clone(false):source(r);
    if(extra){o.material=figures.get(r.id);world.add(o);o.scale.setScalar(.90+.028*(extra%6));}
    else figures.set(r.id,o.material);
    o.userData.id=r.id;
    return o;
  };
  for(let w=0;w<data.wards.length;w++){
    const shops=data.upperStreet.filter(r=>r.ward===w);
    const rows=[...data.items.filter(r=>r.ward===w),...shops];
    const people=rows.filter(r=>r.clothes);
    const grid=streetGrid({i:w,data:data.wards[w]},rows,model);
    grids[w]=grid;
    for(let n=0;n<12;n++){
      const r=people[n%4],extra=Math.floor(n/4),o=body(r,extra),i=r.slot;
      const pose=articulate(o,actionType[r.id-101]);
      const prop=(extra===2?shops[i]:null)??rows.find(p=>p.name===trades[w][i])??rows.find(p=>p.plan&&p.slot===i);
      o.userData.workplace=prop.id;
      const place=grid.toLocal(prop.position[0],prop.position[2]);
      const dest=extra===1?[[-13,1.0],[-2,2.0],[7,2.8],[13,2.4]][i]:[place[0]+(extra?1.1:-.7),place[1]-(prop.sourceId?prop.size[2]/2+.6:prop.plan?2.62:.88)];
      if(!extra&&prop.name==='公平秤架'){
        dest[0]=place[0];dest[1]=place[1]+prop.size[2]/2+.52;
      }
      const start=[-14+(i*8+extra*4+w*2)%29,extra===2?10.55:2.75];
      let path=grid.path(start,dest);
      if(path.length<2)path=grid.path([start[0]>0?-12:12,2.75],dest);
      const phase=n*4.37+w*2.13,job=duties[w][i];

      const nightWatch=w===5&&i===1&&extra===0;
      const routine=dailyRoutine('sailing',r.id+'/'+extra,nightWatch?'nightWatch':extra?'resident':'trader');
      const pace=.90*routine.pace;
      const sample=itinerary(path,1.3+(n%4),extra===1?2.4:4.7+(i%3),pace,phase);
      let yaw,homeward,morning,asleep=false,dayOffset=0;
      function lodging(built){
        const local=quarters.filter(row=>row.ward===w&&(!built||built.has(row.id)));
        const row=local[n%local.length]??prop,grid=grids[row.ward];
        const uv=grid.toLocal(row.position[0],row.position[2]);
        uv[0]+=.68*Math.sin(n*2.4);uv[1]-=row.size[2]/2+.55;
        return {ward:row.ward,door:uv};
      }
      bodies.push((t,dt,built,hour=12,clockJump=false)=>{
        if(built){
          o.visible=built.has(prop.id)&&(extra===0||built.size>45+extra*35);
          if(!o.visible)return;
        }
        const progress=returnProgress(routine,hour);
        if(clockJump&&progress<0)homeward=null;
        if((progress<0&&!homeward)||(asleep&&progress!==0&&!clockJump)){
          o.userData.activity=nightWatch?'交班休息':'在住处休息';
          o.visible=false;asleep=true;morning=null;return;
        }
        o.visible=true;
        if(progress>0||homeward&&!clockJump){
          if(!homeward){
            const {ward,door}=lodging(built);
            if(asleep)o.position.copy(sample(t-dayOffset).pos);
            homeward=goTo(o.position,ward,door);morning=null;
          }
          const p=homeward(dt*pace);o.position.set(p.x,p.y,p.z);yaw=o.rotation.y=p.yaw;
          pose.set(p.distance*5.6,1,t*2,pose.w);
          asleep=p.arrived;if(asleep){homeward=null;o.visible=false;}
          o.userData.activity=asleep?'在住处休息':nightWatch?'交班回住处':'收工回住处';return;
        }
        if(asleep||homeward){
          const {ward,door}=lodging(built),target=sample(t).pos.clone(),end=fromStreet(target);
          const path=portWalk(grids,ward,door,end.ward,end.uv);
          morning={walk:homeWalk([...path,target]),start:t};asleep=false;homeward=null;
        }
        if(morning){
          const p=morning.walk(dt*pace);
          o.position.set(p.x,p.y,p.z);yaw=o.rotation.y=p.yaw;pose.set(p.distance*5.6,1,t*2,pose.w);
          o.userData.activity=nightWatch?'前往灯塔值更':'从住处出门';
          if(p.arrived){dayOffset=t-morning.start;morning=null;}
          return;
        }
        const p=sample(t-dayOffset),dx=p.pos.x-o.position.x,dz=p.pos.z-o.position.z;
        const moved=Math.abs(dx)+Math.abs(dz)>.000001;
        o.position.copy(p.pos);
        const go=moved&&yaw!==undefined?Math.atan2(dx,dz):p.walking?Math.atan2(p.dir.x,p.dir.z):!p.returning&&extra!==1?Math.atan2(prop.position[0]-p.pos.x,prop.position[2]-p.pos.z):o.rotation.y;
        const turn=Math.atan2(Math.sin(go-(yaw??go)),Math.cos(go-(yaw??go)));
        const blend=1-Math.exp(-dt*11);
        if(yaw===undefined)yaw=go;
        else if(moved||p.walking)yaw=walkingYaw(yaw,go,blend);
        else yaw+=turn*blend;
        o.rotation.y=yaw;
        pose.x=p.walked*5.6;
        pose.y=T.MathUtils.lerp(pose.y,p.walking?1:0,1-Math.exp(-dt*10));
        pose.z=t*(2.3+.22*i)+phase;
        o.userData.activity=nightWatch?'灯塔值更 · 检查航灯':p.walking?(p.returning?'沿街返回':'前往'+(extra===1?'码头':prop.name)):p.returning?'整理随身物品':extra===1?'交接货件':job;
      });
    }
  }
  for(const dock of data.terminals.docks){
    const jobs=dock.naval?['向舰上递送给养','检查系缆','整备桅索']:['转运到港货物','清点货箱','接收货单'];
    for(let k=0;k<6;k++){
      const arm=k%2,u=arm?8.9:-8.9;
      // Keep a clear strip along one edge of the pier past the cranes and stores.
      const lane=u+(arm?1.55:-1.55),origin=dock.at(lane,4.9);
      const dest=dock.at(lane,8+dock.armLength*(.52+.18*Math.floor(k/2)));
      const station=([x,z])=>new T.Vector3(x,dock.quayHeight,z);
      const route=itinerary([station(origin),station(dest)],2.5+k,3.7+k,.84+k*.042,k*5.3);
      const r=data.items[(dock.naval?120:104)+k%4],o=body(r,1),act=articulate(o,k%3);
      o.userData.workplace=dock.arms[arm].id;
      const routine=dailyRoutine('sailing',dock.arms[arm].id+'/'+k);
      const commute=streetCommute(route.period),offset=k*5.3;
      bodies.push((time,dt,built,hour=12,clockJump=false)=>{
        const progress=returnProgress(routine,hour),routeTime=commute(time+offset,progress,clockJump);
        o.visible=(!built||built.has(o.userData.workplace))&&routeTime!==null;
        if(!o.visible){o.userData.activity='在住处休息';return;}
        const p=route(routeTime-offset),dx=p.pos.x-o.position.x,dz=p.pos.z-o.position.z;
        o.position.copy(p.pos);
        o.rotation.y=!clockJump&&(Math.abs(dx)+Math.abs(dz)>.000001)?Math.atan2(dx,dz):p.walking?Math.atan2(p.dir.x,p.dir.z):dock.heading*Math.PI/180;
        act.set(p.walked*5.6,p.walking?1:0,time*2.2+k,act.w);
        o.userData.activity=progress!==0?'收工离开栈桥':p.walking?'沿栈桥往返':jobs[Math.floor(k/2)];
      });
    }
  }
  return {bodies,grids};
}
