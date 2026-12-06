import {dailyRoutine,returnProgress,streetCommute,walkingYaw} from '../creek-hamlet/source/daily-routine.js';
import {streetTypes,streetSample,surveyLine,lanePoints} from './borough-streets.js';
import * as T from 'three';
import {avenues,streets,southStreets,portAvenues,portStreets,boulevard,railZ,lakeBlock,causeways} from './island-plan.js';
import {deck,stops,trainCycle,metroPose} from './transit.js';
import {signalFrame,bridgeHeight} from './south-bay.js';
import {cyclistPose,cycleSurface} from './regional-routes.js';
import {hideAircraftShadow} from './airfield.js';
import {regionalLife} from './regional-life.js';
import {marketCounters,marketCounterDepth} from './civic.js';
import {alignToStreet,surveyed,surveyFrame} from './survey.js';
import {eastWestGreen,regionalDeck} from './road-network.js';
import {vehicleModel,personModel,bikeModel,trainModel,ferryModel,feederModel} from './mobile-models.js';
import {generator} from './mesh.js';
import {housingKinds} from './residential-plan.js';

const roles=['commuter','shopper','student','jogger','worker'];
const tramY=5.26;
const body=new T.MeshStandardMaterial({vertexColors:true,roughness:.68});
function animatedMaterial(){
  const mat=body.clone();
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=`attribute float stride;
      attribute vec2 gait;
      mat2 gaitRotation(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      vec2 hinge(vec2 p,vec2 joint,float a){return joint+gaitRotation(a)*(p-joint);}
    `+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float side=sign(stride),joint=abs(stride),phase=gait.x+(side<0.?3.14159:0.);
      float amp=gait.y, swing=sin(phase), lift=max(0.,cos(phase));
      float thigh=-.51*swing*amp, knee=.72*lift*lift*amp;
      if(joint>0. && joint<3.5){
        if(joint>2.5)transformed.yz=hinge(transformed.yz,vec2(.12,-.01),-(thigh+knee)*.72);
        if(joint>1.5)transformed.yz=hinge(transformed.yz,vec2(.385,-.02),knee);
        transformed.yz=hinge(transformed.yz,vec2(.685,0.),thigh);
      }else if(joint>3.5){
        if(joint>4.5)transformed.yz=hinge(transformed.yz,vec2(.88,0.),-.11-.21*lift*amp);
        transformed.yz=hinge(transformed.yz,vec2(1.13,0.),swing*.41*amp);
      }
      float upper=smoothstep(.67,1.18,position.y);
      transformed.xz=gaitRotation(.085*sin(gait.x)*amp*upper)*transformed.xz;
      transformed.x+=.021*cos(gait.x)*amp*smoothstep(.20,.85,position.y);
      transformed.y+=.022*(1.-cos(2.*gait.x))*amp*smoothstep(.05,.60,position.y);
    `);
  };
  return mat;
}
// Equal-distance samples keep the cost of following a sidewalk independent of its length.
function footpath(x,z,w,d){
  const p=new T.Path(),r=Math.min(.94,d*.45,w*.45);
  p.moveTo(x+r,z);p.lineTo(x+w-r,z);p.quadraticCurveTo(x+w,z,x+w,z+r);
  p.lineTo(x+w,z+d-r);p.quadraticCurveTo(x+w,z+d,x+w-r,z+d);
  p.lineTo(x+r,z+d);p.quadraticCurveTo(x,z+d,x,z+d-r);
  p.lineTo(x,z+r);p.quadraticCurveTo(x,z,x+r,z);
  const length=p.getLength(),samples=p.getSpacedPoints(Math.ceil(length/.46)),n=samples.length-1;
  const walk=(out,distance,reverse,y)=>{
    const phase=(((distance%length)+length)%length/length*n),k=Math.floor(phase),f=phase-k;
    const a=samples[k],b=samples[k+1],dx=b.x-a.x,dz=b.y-a.y;
    const offset=(reverse?-.23:.23)/(Math.hypot(dx,dz)||1);
    out.position.set(a.x+dx*f-dz*offset,y,a.y+dz*f+dx*offset);
    out.rotation.y=Math.atan2(dx,dz)+(reverse?Math.PI:0);
  };
  walk.period=length;return walk;
}
function neighborhoodWalk(b){
  const sides=b.streetSides.map((street,i)=>({street,i})).filter(({street})=>street.type);
  const {street,i}=sides[(b.i+b.j)%sides.length],profile=streetTypes[street.type];
  const useLane=b.lane&&(b.i+b.j)%3===0;
  const offset=useLane||street.type==='path'?0:[-1,1,1,-1][i]*(profile.width/2+profile.walk*.55);
  return walkAlong(useLane?surveyLine(lanePoints(b)):street,offset);
}
function walkAlong(route,offset){
  const end=route.length-5,span=end-5;
  const walk=(out,distance,reverse,y)=>{
    const t=T.MathUtils.euclideanModulo(distance,2*span),back=t>=span,d=back?end-(t-span):5+t;
    const [x,z]=streetSample(route,d,offset),[tx,tz]=streetSample(route,d+.1,offset);
    out.position.set(x,y,z);out.rotation.y=Math.atan2(tx-x,tz-z)+(reverse!==back?Math.PI:0);
  };
  walk.period=2*span;return walk;
}
function pedestrians(register,walkMaterial,roads,plan,households,homeGates){
  const {busStops}=roads;
  const stage=id=>plan.stage.get(id);
  let ready=0;
  const add=(...args)=>register(...args,ready);
  const rand=generator(5321);
  function walkers(path,count,role,y=.30,period=60,block){
    // Find the point on this sidewalk reached by each real residential gate.
    // Use the same surveyed frame as the rendered walk, including curved streets.
    const doors=homeGates.get(block)?.map(({step,gate:[x,z]})=>{
      const probe=new T.Object3D();
      let nearest=Infinity,entrance=0;
      for(let d=0;d<path.period;d+=.75){
        path(probe,d,false,y);alignToStreet(probe);
        const distance=Math.hypot(probe.position.x-x,probe.position.z-z);
        if(distance<nearest){nearest=distance;entrance=d;}
      }
      return {step,entrance};
    });
    for(let i=0;i<count;i++){
      const id=role??roles[Math.floor(rand()*4)],variant=Math.floor(rand()*4),reverse=rand()>.5;
      const phase=rand()*period,speed=(id==='jogger'?1.56:.82)*(.76+rand()*.47),size=.82+rand()*.23;
      const door=doors?.[i%doors.length];
      const opening=Math.max(ready,door?.step??households[Math.min(i*2+1,households.length-1)]);
      const entrance=door?.entrance??(phase/period)*path.period;
      const commute=streetCommute(path.period,reverse?-1:1,entrance);
      register(id+variant,()=>personModel(id,variant*3+roles.indexOf(id)),walkMaterial,(t,out,progress,clockJump)=>{
        const duration=28+i%13,rest=id==='jogger'?0:2.6+i%4,clock=t+phase;
        const walkingTime=Math.floor(clock/(duration+rest))*duration+Math.min(clock%(duration+rest),duration);
        const distance=(reverse?-1:1)*(phase+speed*walkingTime);
        const next=commute(distance,progress,clockJump);
        if(next===null)return false;
        path(out,next,reverse,y);alignToStreet(out);out.scale.set(size*(.94+.055*variant),size*(id==='student'?.91:1),size);
      },opening,true);
    }
  }
  for(const [xs,zs] of [[avenues,streets],[avenues,southStreets],[portAvenues,portStreets]]){
    for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
      if(zs===streets&&lakeBlock((xs[i]+xs[i+1])/2,(zs[j]+zs[j+1])/2))continue;
      const inset=2.55,z0=zs[j]+(zs[j]===boulevard?3.84:inset),z1=zs[j+1]-(zs[j+1]===boulevard?3.84:inset);
      const w=xs[i+1]-xs[i]-2*inset,d=z1-z0,path=footpath(xs[i]+inset,z0,w,d);
      const busy=zs===southStreets&&i>0&&i<6&&j<4;
      const region=zs===southStreets?'south':zs===streets?'island':'port';
      const block=plan.blocks.find(b=>b.region===region&&b.i===i&&b.j===j);
      if(!block)continue;
      ready=block.step;
      walkers(path,busy?14:zs===portStreets?6:5,zs===portStreets?'worker':null,.30,2*(w+d),block);
    }
  }
  if(plan.stage.has('wheel')){
    ready=stage('wheel');walkers(footpath(91.9,75.15,23.1,8.46),9,'shopper',.60,58);
  }
  for(const b of plan.blocks.filter(b=>b.region==='borough')){
    ready=b.step;
    walkers(neighborhoodWalk(b),1+(b.i+b.j)%2,null,.177,60,b);
  }
  if(plan.shoreWalk){
    ready=plan.shoreWalk.step;
    walkers(walkAlong(plan.shoreWalk.line,.22),8,null,.075,plan.shoreWalk.line.length);
  }
  for(const stop of stops){
    ready=stage("metro-"+stops.indexOf(stop));
    for(const side of [-1,1])walkers(footpath(stop.x-7,railZ+side*3.12-.55,14,1.15),4,'commuter',5.69,27);
  }
  ready=stage("gallery");
  walkers(footpath(-41,212.65,20,1.65),8,'student',.52,66);
  ready=stage("market");
  walkers(footpath(-10,278.1,24,2.1),12,'shopper',.52,50);
  // Visitors use the pedestrian avenue between the gallery entrance and the sculpture court.
  ready=Math.max(stage("gallery"),stage("plaza"));
  const itinerary=[[-31,210.9],[-31,213.6],[-18.1,213.6],[-15,212.3],[-15,203.3],[-10.4,203.3],[-8.3,208.6],[-4.7,211.5]];
  const visit=new T.CurvePath();
  for(let i=1;i<itinerary.length;i++)visit.add(new T.LineCurve(new T.Vector2(...itinerary[i-1]),new T.Vector2(...itinerary[i])));
  const visitPoints=visit.getSpacedPoints(120);
  for(let k=0;k<14;k++){
    const period=84+k%5,phase=k*5.89,commute=streetCommute(period);
    register('museumGuest'+k%3,()=>personModel('shopper',k%3+1),walkMaterial,(time,out,progress,clockJump)=>{
      const routeTime=commute(time+phase,progress,clockJump);
      if(routeTime===null)return false;
      const t=T.MathUtils.euclideanModulo(routeTime,period),back=t>=period*.49;
      const moving=T.MathUtils.clamp((t-(back?period*.49:0))/33,0,1);
      const points=visitPoints;
      const j=(back?1-moving:moving)*120,idx=Math.min(119,Math.floor(j)),a=points[idx],b=points[idx+1];
      const dx=b.x-a.x,dz=b.y-a.y,side=(k%3-1)*.24/(Math.hypot(dx,dz)||1);
      out.position.set(a.x+dx*(j-idx)-side*dz,.52,a.y+dz*(j-idx)+side*dx);
      out.rotation.y=moving<1?Math.atan2(dx,dz)+(back?Math.PI:0):back?Math.PI:-2.3;
      alignToStreet(out);
    },ready,true);
  }
  function waiting(x,y,z,role,angle,index,stop){
    add('waiting-'+role,()=>personModel(role,roles.indexOf(role)),body,(t,out)=>{
      out.position.set(x+(stop?.x??0),y,z);out.rotation.y=angle+.14*Math.sin(t*.46+index);alignToStreet(out);
    });
  }
  busStops.forEach((stop,i)=>{
    const {z,side}=stop;
    ready=stage("bus-"+i);
    for(let n=0;n<=i%3;n++)waiting(-1.35+n*1.02,.43,z+side*3.49,'commuter',side>0?Math.PI:0,i+n,stop);
  });
  for(const lot of plan.lots.filter(l=>(l.design??l.kind)==='market')){
    ready=stage(lot.id);
    const b=lot.block,plot=lot.plot;
    const scale=plot?Math.min(1,plot.width/26,plot.depth/26):1;
    const frame=plot?new T.Matrix4().makeRotationY(plot.angle).setPosition(plot.x,.024,plot.z):
      surveyFrame(b.x,b.z).multiply(new T.Matrix4().makeTranslation(b.x,0,b.z));
    const yaw=new T.Vector3(0,0,1).transformDirection(frame);
    for(const [i,x] of marketCounters.entries()){
      const stand=new T.Vector3((x+.15*Math.sin(i*2.4))*scale,.51*scale,(marketCounterDepth-1.22)*scale).applyMatrix4(frame);
      add('merchant',()=>personModel('worker',2),body,(t,out)=>{
        out.position.copy(stand);out.rotation.y=Math.atan2(yaw.x,yaw.z)+.09*Math.sin(t*.45+i*2.4);
      });
    }
  }
  for(const [x,z] of [[36,130],[-30,115.8]]){
    ready=stage(x===36?"pier-south":"pier-north");
    for(let k=0;k<4;k++)waiting(x-3.4+k*.8,.32,z,'shopper',z===130?Math.PI:0,k);
  }
  ready=stage("pier-south");
  for(const phase of [0,47,109,168]){
    add('bicycle',bikeModel,body,(t,out)=>{
      const p=cyclistPose(phase+t*3.1);
      out.position.set(p.x,cycleSurface,p.z);out.rotation.y=p.yaw;
    });
  }
}
function ferryRoute(){
  const v=(x,z)=>new T.Vector2(x,z);
  const trip=[new T.CubicBezierCurve(v(-30,118.9),v(-8,118.9),v(13,126.8),v(36,126.8)),
    new T.CatmullRomCurve3([[36,126.8],[39,126.8],[43,125.1],[38,120.2],[8,119],[-23,123.3],[-36,122],[-37,119.6],[-33,118.9],[-30,118.9]].map(([x,z])=>new T.Vector3(x,z,0)))];
  return (time,out)=>{
    const phase=time%88,leg=phase<40?0:1;
    const duration=leg?41:33,u=T.MathUtils.clamp((phase-(leg?47:7))/duration,0,1);
    const ease=u*u*(3-2*u),p=trip[leg].getPointAt(ease),dir=trip[leg].getTangentAt(ease);
    out.position.set(p.x,-1.24+.035*Math.sin(time*1.3),p.y);
    out.rotation.y=Math.atan2(dir.x,dir.y);
  };
}
// Approach and leave each island berth with the same tangent. The two curves
// bow out into the surveyed channel, including when the next island is different.
export function islandFerryLeg(points){
  const pts=points.map(([x,z])=>new T.Vector2(x,z));
  const path=new T.CurvePath(),start=pts[0],end=pts.at(-1);
  const outward=pts[1].clone().sub(start).normalize(),inward=end.clone().sub(pts.at(-2)).normalize();
  const berthTangent=d=>new T.Vector2(-d.y,d.x).multiplyScalar(Math.sign(d.x||d.y));
  const a=start.clone().addScaledVector(outward,7),b=end.clone().addScaledVector(inward,-7);
  path.add(new T.CubicBezierCurve(start,start.clone().addScaledVector(berthTangent(outward),4),a.clone().addScaledVector(outward,-3),a));
  let from=a;
  for(let i=1;i<pts.length-1;i++){
    const corner=pts[i],prev=pts[i-1],next=pts[i+1];
    const trim=Math.min(4,corner.distanceTo(prev)*.24,corner.distanceTo(next)*.24);
    const before=corner.clone().addScaledVector(prev.clone().sub(corner).normalize(),trim);
    const after=corner.clone().addScaledVector(next.clone().sub(corner).normalize(),trim);
    path.add(new T.LineCurve(from,before));path.add(new T.QuadraticBezierCurve(before,corner,after));from=after;
  }
  path.add(new T.LineCurve(from,b));
  path.add(new T.CubicBezierCurve(b,b.clone().addScaledVector(inward,3),end.clone().addScaledVector(berthTangent(inward),-4),end));
  return {path,duration:path.getLength()/4.1};
}
export function cityLife(scene,roads,plan,construction){
  const stage=id=>plan.stage.get(id);
  const households=plan.lots.flatMap((l,i)=>housingKinds.has(l.kind)?[i]:[]);
  const firstShop=plan.lots.findIndex(l=>l.kind==='retail');
  const firstWorks=plan.lots.findIndex(l=>l.kind==='dockWorks'||l.kind==='warehouseWedge');
  const busReady=Math.max(...roads.busStops.map((_,i)=>stage('bus-'+i)),stage('bridge-south-east'));
  const edgeSteps=new WeakMap();
  function edgeStep(edge){
    if(!edgeSteps.has(edge))edgeSteps.set(edge,construction.streets.edgeStep(edge));
    return edgeSteps.get(edge);
  }
  const groups=new Map(),walkMaterial=animatedMaterial(),out=new T.Object3D();
  const rand=generator(plan.seed^3803);
  const serviceSteps=new Map();
  function add(key,geometry,mat,pose,ready,walksHome=false){
    if(!groups.has(key))groups.set(key,{geometry:geometry(),mat,poses:[]});
    groups.get(key).poses.push({pose,ready,walksHome});
  }
  function tireHeight(car,x,z){
    let y=.20+regionalDeck(car,x,z);
    if(Math.abs(z-boulevard)<3.3)y+=deck(x);
    if(z>88&&z<152&&causeways.some(cx=>Math.abs(cx-x)<2.7))y+=bridgeHeight(z);
    return y;
  }
  const carRoutines=new Map();
  for(const [i,car] of roads.cars.entries()){
    const r=rand(),kind=car.bus?'bus':r<.09?'scooter':r<.20?'taxi':r<.29?'van':r<.34?'truck':r<.48?'hatch':r<.61?'suv':r<.70?'wagon':r<.76?'mpv':r<.81?'pickup':'sedan';
    const variant=['taxi','bus','truck'].includes(kind)?0:Math.floor(rand()*4);
    // Each trip needs an occupied home and a destination, including in the outer boroughs.
    const demand=households[Math.min(households.length-1,1+Math.floor(Math.sqrt(rand())*(households.length-1)))];
    const destination=kind==='truck'||kind==='van'?firstWorks:firstShop;
    if(!['bus','taxi','truck'].includes(kind)&&i%11!==0)carRoutines.set(car,dailyRoutine('modern',plan.seed+'/driver/'+i));
    const service={bus:busReady,truck:firstWorks,van:firstShop,taxi:stage('pier-north')};
    serviceSteps.set(car,Math.max(demand,destination,service[kind]??0));
    add(kind+variant,()=>vehicleModel(kind,variant),body,(_,o)=>{
      const {x,z,yaw}=car;
      const dx=Math.sin(yaw),dz=Math.cos(yaw),halfAxle=car.bus?1.70:1.28;
      const front=tireHeight(car,x+dx*halfAxle,z+dz*halfAxle),back=tireHeight(car,x-dx*halfAxle,z-dz*halfAxle);
      o.position.set(x,(front+back)/2,z);o.rotation.y=yaw;
      o.rotation.x=-Math.atan2(front-back,2*halfAxle);
      o.rotation.z=Math.atan2(tireHeight(car,x+dz*.68,z-dx*.68)-tireHeight(car,x-dz*.68,z+dx*.68),1.36);
    },()=>car.active?edgeStep(car.edge):Infinity);
  }
  pedestrians(add,walkMaterial,roads,plan,households,construction.homeGates);
  for(let line=0;line<2;line++)for(let k=-1;k<=1;k++){
    add('train'+line+'_'+k,()=>trainModel(line,k),body,(t,o)=>{
      const train=metroPose(t+line*trainCycle*.51+16);
      o.position.set(train.x+train.direction*k*6.98,tramY,railZ+(line?1.18:-1.18));o.rotation.y=train.direction*Math.PI/2;
    },stage("harbor-train-"+line));
  }
  const ferry=ferryRoute();
  for(const [i,offset] of [0,44].entries())add('ferry'+i,()=>ferryModel(plan.ferries[i]),body,(t,o)=>ferry(t+offset,o),stage('ferry-'+i));
  if(plan.passages.length){
    const services=plan.passages.flatMap(({points})=>[islandFerryLeg(points),islandFerryLeg([...points].reverse())]);
    const period=services.reduce((sum,s)=>sum+s.duration+8,0);
    add('isletFerry',()=>ferryModel(plan.ferries[2]),body,(time,o)=>{
      let t=time%period;
      for(const {path,duration} of services){
        if(t>=duration+8){t-=duration+8;continue;}
        const u=T.MathUtils.clamp((t-4)/duration,0,1),p=path.getPoint(u),dir=path.getTangent(u);
        o.position.set(p.x,-1.24,p.y);o.rotation.y=Math.atan2(dir.x,dir.y);break;
      }
    },stage('islet-ferry'));
  }
  add('feeder',feederModel,body,(t,o)=>{
    const pose=construction.feederAt(t);o.position.set(pose.x,-1.24,pose.z);o.rotation.y=pose.yaw;
  },stage("feeder"));
  regionalLife(add,body,walkMaterial,stage,households);
  const peopleNames={merchant:'市场摊主',commuter:'通勤者',shopper:'购物居民',student:'学生',jogger:'慢跑者',worker:'工人',
    museumGuest:'博物馆访客',railGuest:'到站旅客',boarding:'乘车旅客',airportGuest:'抵达旅客',airBoard:'登机旅客'};
  const vehicles={bus:'公共汽车',scooter:'踏板车',taxi:'出租车',van:'厢式货车',truck:'载货卡车',hatch:'两厢轿车',
    suv:'运动型多用途车',wagon:'旅行车',mpv:'多用途客车',pickup:'皮卡',sedan:'小轿车',bicycle:'自行车'};
  for(const [name,g] of groups){
    g.poses.sort((a,b)=>(Number(a.ready)||0)-(Number(b.ready)||0));
    g.mesh=new T.InstancedMesh(g.geometry,g.mat,g.poses.length);g.mesh.name=name;g.mesh.frustumCulled=false;
    const role=name.replace(/^waiting-/,'').replace(/\d+$/,'');
    if(peopleNames[role])g.mesh.userData.personTitle=(name.startsWith('waiting-')?'候车的':'')+peopleNames[role];
    if(vehicles[role])g.mesh.userData.vehicleTitle=vehicles[role];
    if(peopleNames[role]||role==='bicycle'){
      const duty=role==='museumGuest'?'visitor':role==='merchant'?'trader':/Guest|boarding|airBoard/.test(role)?'passenger':role;
      for(const [i,p] of g.poses.entries()){
        p.routine=dailyRoutine('modern',plan.seed+'/'+name+'/'+i,duty);
      }
    }
    if(peopleNames[role])g.mesh.userData.activity=(id,hour)=>{
      const progress=returnProgress(g.poses[id].routine,hour);
      if(g.poses[id].indoors)return '在住处休息';
      if(progress!==0)return '准备返家';
      return name.startsWith('waiting-')?'在街边等候':({merchant:'在柜台后照看货品',student:'外出上学',shopper:'外出采买',jogger:'沿街慢跑',museumGuest:'参观博物馆',worker:'当班中'})[role]??'外出途中';
    };
    if(vehicles[role]||peopleNames[role])g.mesh.userData.actorIds=new Int32Array(g.poses.length);
    if(/^(?:train\d|ferry\d|express-?\d|isletFerry|feeder|airliner\d|airMark\d|landingGear\d)/.test(name)){
      const parts=new Map();
      g.poses.forEach(({ready},id)=>{
        if(!parts.has(ready))parts.set(ready,[]);
        parts.get(ready).push(id);
      });
      g.mesh.userData.partsForStep=parts;
      g.mesh.userData.actorIds=new Int32Array(g.poses.length);
      g.mesh.userData.workSteps=new Int32Array(g.poses.length);
      g.mesh.userData.stepAtHit=hit=>g.mesh.userData.workSteps[hit.instanceId];
    }
    g.mesh.receiveShadow=true;g.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(g.mesh);
    if(g.mat===walkMaterial){
      const n=g.poses.length;
      g.previous=new Float32Array(n*3).fill(NaN);g.stride=new Float32Array(n*2);g.gait=new T.InstancedBufferAttribute(new Float32Array(n*2),2);
      g.gait.setUsage(T.DynamicDrawUsage);g.geometry.setAttribute('gait',g.gait);
      for(let i=0;i<n;i++)g.stride[i*2]=i*2.399;
    }
  }
  const lightGeometry=new T.BoxGeometry(.21,.20,.21);
  const lamps=new T.InstancedMesh(lightGeometry,new T.MeshBasicMaterial(),roads.signals.length*4);
  const green=new T.Color('#83e4a4'),red=new T.Color('#f66d4e');
  roads.signals.forEach((n,i)=>{
    for(const [k,side] of [-1,1].entries()){
      for(let axis=0;axis<2;axis++){
        out.position.set(side*(axis===0?.19:0),2.67,side*(axis===1?.19:0)).applyMatrix4(signalFrame(n.x,n.z,side));
        out.updateMatrix();lamps.setMatrixAt(i*4+k*2+axis,out.matrix);
      }
    }
  });
  scene.add(lamps);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
  const ctx=canvas.getContext('2d'),shade=ctx.createRadialGradient(16,16,2,16,16,16);
  shade.addColorStop(0,'rgba(39,48,42,.44)');shade.addColorStop(.55,'rgba(39,48,42,.25)');shade.addColorStop(1,'rgba(39,48,42,0)');
  ctx.fillStyle=shade;ctx.fillRect(0,0,32,32);
  const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false});
  const shadowMeshes=[...groups.entries()].filter(([key])=>!key.startsWith('airliner')&&!key.startsWith('airMark')&&!key.startsWith('landingGear')&&!key.startsWith('train')&&!key.startsWith('express')&&!key.startsWith('ferry')&&key!=='isletFerry'&&key!=='feeder');
  const shadowCount=shadowMeshes.reduce((sum,[,g])=>sum+g.poses.length,0);
  const shadeMesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),shadowMat,shadowCount);
  shadeMesh.frustumCulled=false;shadeMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(shadeMesh);
  for(const [name,g] of shadowMeshes){
    const bounds=g.geometry;bounds.computeBoundingBox();
    const size=bounds.boundingBox.getSize(new T.Vector3());
    g.shadow=[size.x*(roles.some(r=>name.startsWith(r))?1.75:1.28),size.z*1.18+.24];
  }
  const shadePose=new T.Object3D();
  let previous=-1,lampTick=-1,previousStep=-1;
  let previousHour,previousTrafficMinute;
  const signalSteps=roads.signals.map(construction.signalStep);
  let previousOffset;
  return (time,step,hour=12,clockOffset=0)=>{
    const clockJump=previousOffset!==clockOffset;previousOffset=clockOffset;
    if(time===previous&&step===previousStep&&hour===previousHour&&!clockJump)return;
    previousHour=hour;
    const minute=Math.floor(hour*60);
    if(step!==previousStep||minute!==previousTrafficMinute){
      previousTrafficMinute=minute;
      roads.setOpen(edge=>edgeStep(edge)<=step,car=>{
        const routine=carRoutines.get(car);
        return serviceSteps.get(car)<=step&&(!routine||returnProgress(routine,hour)>=0);
      });
    }
    if(step!==previousStep){
      lamps.count=4*signalSteps.filter(s=>s<=step).length;
      for(let i=0;i<3;i++)if(step<stage('aircraft-'+i))hideAircraftShadow(i);
    }
    previousStep=step;
    const dt=previous<0?0:time-previous;
    roads.step(dt,time);previous=time;
    if(Math.floor(time*2)!==lampTick){
      lampTick=Math.floor(time*2);
      roads.signals.forEach((node,i)=>{
        const east=eastWestGreen(node,time);
        for(let k=0;k<4;k++)lamps.setColorAt(i*4+k,(k%2===0)===east?green:red);
      });
      lamps.instanceColor.needsUpdate=true;
    }
    let shadowIndex=0;
    for(const g of groups.values()){
      let count=0;
      g.poses.forEach((actor,i)=>{
        const {pose,ready,routine,walksHome}=actor;
        if(step<(typeof ready==='function'?ready():ready))return;
        const progress=routine?returnProgress(routine,hour):0;
        out.scale.setScalar(1);out.rotation.set(0,0,0,'YXZ');
        const onRoute=(walksHome||progress>=0)&&pose(time,out,progress,clockJump)!==false;
        actor.indoors=!onRoute&&progress!==0;
        if(!onRoute){
          if(g.gait)g.previous[i*3]=g.previous[i*3+2]=NaN;
          return;
        }
        if(out.position.z>250&&Math.abs(out.position.x)>plan.routeLimit&&out.position.y<9) return;
        if(g.gait){
          const k=i*3,px=out.position.x,pz=out.position.z,old=g.previous;
          const step=Number.isFinite(old[k])?Math.hypot(px-old[k],pz-old[k+1]):0;
          const distance=step<1.5?step:0,speed=dt>0?distance/dt:0;
          const amp=T.MathUtils.lerp(g.stride[i*2+1],Math.min(1.28,speed/.9),1-Math.exp(-dt*9));
          const phase=(g.stride[i*2]+distance*5.9/(.94+.12*Math.sin(i*3.14+.75*i)))%(Math.PI*2);
          g.stride[i*2]=phase;g.stride[i*2+1]=amp;g.gait.setXY(count,phase,amp);
          if(Number.isFinite(old[k+2])&&step<1.5){
            const heading=distance>.00001?Math.atan2(px-old[k],pz-old[k+1]):out.rotation.y;
            out.rotation.y=walkingYaw(old[k+2],heading,1-Math.exp(-dt*9));
          }
          old[k]=px;old[k+1]=pz;old[k+2]=out.rotation.y;
        }
        if(g.mesh.userData.actorIds)g.mesh.userData.actorIds[count]=i;
        if(g.mesh.userData.workSteps)g.mesh.userData.workSteps[count]=ready;
        out.updateMatrix();g.mesh.setMatrixAt(count++,out.matrix);
        if(g.shadow){
          shadePose.position.copy(out.position);shadePose.position.y+=.038;
          const size=out.scale.x;
          shadePose.rotation.copy(out.rotation);shadePose.scale.set(g.shadow[0]*size,1,g.shadow[1]*size);
          shadePose.updateMatrix();shadeMesh.setMatrixAt(shadowIndex++,shadePose.matrix);
        }
      });
      g.mesh.count=count;g.mesh.visible=count>0;
      if(g.gait)g.gait.needsUpdate=true;
      g.mesh.instanceMatrix.needsUpdate=true;
    }
    shadeMesh.count=shadowIndex;shadeMesh.instanceMatrix.needsUpdate=true;
  };
}
