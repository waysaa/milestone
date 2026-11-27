import {streetTypes,streetSample,surveyLine,lanePoints} from './borough-streets.js';
import * as T from 'three';
import {avenues,streets,southStreets,portAvenues,portStreets,boulevard,railZ,lakeBlock,causeways} from './island-plan.js';
import {deck,stops,trainCycle,metroPose} from './transit.js';
import {signalFrame,bridgeHeight} from './south-bay.js';
import {cyclistPose,cycleSurface} from './regional-routes.js';
import {hideAircraftShadow} from './airfield.js';
import {regionalLife} from './regional-life.js';
import {alignToStreet} from './survey.js';
import {eastWestGreen,regionalDeck} from './road-network.js';
import {vehicleModel,personModel,bikeModel,trainModel,ferryModel,feederModel} from './mobile-models.js';
import {generator} from './mesh.js';
import {homeStyles} from './residential-plan.js';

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
      float thigh=.51*swing*amp, knee=.72*lift*lift*amp;
      if(joint>0. && joint<3.5){
        if(joint>2.5)transformed.yz=hinge(transformed.yz,vec2(.12,-.01),-(thigh+knee)*.72);
        if(joint>1.5)transformed.yz=hinge(transformed.yz,vec2(.385,-.02),knee);
        transformed.yz=hinge(transformed.yz,vec2(.685,0.),thigh);
      }else if(joint>3.5){
        if(joint>4.5)transformed.yz=hinge(transformed.yz,vec2(.88,0.),-.11-.21*lift*amp);
        transformed.yz=hinge(transformed.yz,vec2(1.13,0.),-swing*.41*amp);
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
  return (out,distance,reverse,y)=>{
    const phase=(((distance%length)+length)%length/length*n),k=Math.floor(phase),f=phase-k;
    const a=samples[k],b=samples[k+1],dx=b.x-a.x,dz=b.y-a.y;
    const offset=(reverse?-.23:.23)/(Math.hypot(dx,dz)||1);
    out.position.set(a.x+dx*f-dz*offset,y,a.y+dz*f+dx*offset);
    out.rotation.y=Math.atan2(dx,dz)+(reverse?Math.PI:0);
  };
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
  return (out,distance,reverse,y)=>{
    const t=T.MathUtils.euclideanModulo(distance,2*span),back=t>=span,d=back?end-(t-span):5+t;
    const [x,z]=streetSample(route,d,offset),[tx,tz]=streetSample(route,d+.1,offset);
    out.position.set(x,y,z);out.rotation.y=Math.atan2(tx-x,tz-z)+(reverse!==back?Math.PI:0);
  };
}
function pedestrians(register,walkMaterial,busStops,plan,households){
  const stage=id=>plan.stage.get(id);
  let ready=0;
  const add=(...args)=>register(...args,ready);
  const rand=generator(5321);
  function walkers(path,count,role,y=.30,period=60){
    for(let i=0;i<count;i++){
      const id=role??roles[Math.floor(rand()*4)],variant=Math.floor(rand()*4),reverse=rand()>.5;
      const phase=rand()*period,speed=(id==='jogger'?1.56:.82)*(.76+rand()*.47),size=.82+rand()*.23;
      const opening=Math.max(ready,households[Math.min(i*2+1,households.length-1)]);
      register(id+variant,()=>personModel(id,variant*3+roles.indexOf(id)),walkMaterial,(t,out)=>{
        const duration=28+i%13,rest=id==='jogger'?0:2.6+i%4,clock=t+phase;
        const walkingTime=Math.floor(clock/(duration+rest))*duration+Math.min(clock%(duration+rest),duration);
        path(out,(reverse?-1:1)*(phase+speed*walkingTime),reverse,y);alignToStreet(out);out.scale.set(size*(.94+.055*variant),size*(id==='student'?.91:1),size);
      },opening);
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
      walkers(path,busy?14:zs===portStreets?6:5,zs===portStreets?'worker':null,.30,2*(w+d));
    }
  }
  for(const b of plan.blocks.filter(b=>b.region==='borough')){
    ready=b.step;
    walkers(neighborhoodWalk(b),1+(b.i+b.j)%2,null,.177);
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
    const period=84+k%5,phase=k*5.89;
    add('museumGuest'+k%3,()=>personModel('shopper',k%3+1),walkMaterial,(time,out)=>{
      const t=(time+phase)%period,back=t>=period*.49;
      const moving=T.MathUtils.clamp((t-(back?period*.49:0))/33,0,1);
      const j=(back?1-moving:moving)*120,idx=Math.min(119,Math.floor(j)),a=visitPoints[idx],b=visitPoints[idx+1];
      const dx=b.x-a.x,dz=b.y-a.y,side=(k%3-1)*.24/(Math.hypot(dx,dz)||1);
      out.position.set(a.x+dx*(j-idx)-side*dz,.52,a.y+dz*(j-idx)+side*dx);
      out.rotation.y=moving<1?Math.atan2(dx,dz)+(back?Math.PI:0):back?Math.PI:-2.3;
      alignToStreet(out);
    });
  }
  function waiting(x,y,z,role,angle,index){
    add('waiting-'+role,()=>personModel(role,roles.indexOf(role)),body,(t,out)=>{
      out.position.set(x,y,z);out.rotation.y=angle+.14*Math.sin(t*.46+index);alignToStreet(out);
    });
  }
  busStops.forEach(({x,z,side},i)=>{
    ready=stage("bus-"+i);
    for(let n=0;n<=i%3;n++)waiting(x-1.35+n*1.02,.43,z+side*3.49,'commuter',side>0?Math.PI:0,i+n);
  });
  ready=stage("market");
  for(let i=-2;i<=2;i++)waiting(2+i*4.2,.51,274.95,'worker',0,i);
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
    new T.CatmullRomCurve3([[36,126.8],[43,125.1],[38,120.2],[8,119],[-23,123.3],[-36,122],[-37,119.6],[-30,118.9]].map(([x,z])=>new T.Vector3(x,z,0)))];
  return (time,out)=>{
    const phase=time%88,leg=phase<40?0:1;
    const duration=leg?41:33,u=T.MathUtils.clamp((phase-(leg?47:7))/duration,0,1);
    const ease=u*u*(3-2*u),p=trip[leg].getPointAt(ease),dir=trip[leg].getTangentAt(ease);
    out.position.set(p.x,-1.24+.035*Math.sin(time*1.3),p.y);out.rotation.y=Math.atan2(dir.x,dir.y);
  };
}
export function cityLife(scene,roads,plan,construction){
  const stage=id=>plan.stage.get(id);
  const housing=new Set(Object.values(homeStyles).flat());
  const households=plan.lots.flatMap((l,i)=>housing.has(l.kind)?[i]:[]);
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
  function add(key,geometry,mat,pose,ready){
    if(!groups.has(key))groups.set(key,{geometry:geometry(),mat,poses:[]});
    groups.get(key).poses.push({pose,ready});
  }
  function tireHeight(car,x,z){
    let y=.20+regionalDeck(car,x,z);
    if(Math.abs(z-boulevard)<3.3)y+=deck(x);
    if(z>88&&z<152&&causeways.some(cx=>Math.abs(cx-x)<2.7))y+=bridgeHeight(z);
    return y;
  }
  for(const car of roads.cars){
    const r=rand(),kind=car.bus?'bus':r<.09?'scooter':r<.20?'taxi':r<.29?'van':r<.34?'truck':r<.48?'hatch':r<.61?'suv':r<.70?'wagon':r<.76?'mpv':r<.81?'pickup':'sedan';
    const variant=['taxi','bus','truck'].includes(kind)?0:Math.floor(rand()*4);
    const demand=households[1+Math.floor(rand()*Math.min(45,households.length-1))];
    const service={bus:busReady,truck:firstWorks,van:firstShop,taxi:stage('pier-north')};
    serviceSteps.set(car,Math.max(demand,service[kind]??0));
    add(kind+variant,()=>vehicleModel(kind,variant),body,(_,o)=>{
      const {x,z,yaw}=car;
      const dx=Math.sin(yaw),dz=Math.cos(yaw),halfAxle=car.bus?1.70:1.28;
      const front=tireHeight(car,x+dx*halfAxle,z+dz*halfAxle),back=tireHeight(car,x-dx*halfAxle,z-dz*halfAxle);
      o.position.set(x,(front+back)/2,z);o.rotation.y=yaw;
      o.rotation.x=-Math.atan2(front-back,2*halfAxle);
      o.rotation.z=Math.atan2(tireHeight(car,x+dz*.68,z-dx*.68)-tireHeight(car,x-dz*.68,z+dx*.68),1.36);
    },()=>car.active?edgeStep(car.edge):Infinity);
  }
  pedestrians(add,walkMaterial,roads.busStops,plan,households);
  for(let line=0;line<2;line++)for(let k=-1;k<=1;k++){
    add('train'+line+'_'+k,()=>trainModel(line,k),body,(t,o)=>{
      const train=metroPose(t+line*trainCycle*.51+16);
      o.position.set(train.x+train.direction*k*6.98,tramY,railZ+(line?1.18:-1.18));o.rotation.y=train.direction*Math.PI/2;
    },stage("harbor-train-"+line));
  }
  const ferry=ferryRoute();
  for(const [i,offset] of [0,44].entries())add('ferry'+i,()=>ferryModel(plan.ferries[i]),body,(t,o)=>ferry(t+offset,o),stage('ferry-'+i));
  if(plan.passages.length){
    const services=plan.passages.map(({points})=>{
      const path=new T.CurvePath();
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];path.add(new T.LineCurve(new T.Vector2(...a),new T.Vector2(...b)));
      }
      return {path,duration:path.getLength()/4.1};
    });
    const period=services.reduce((sum,s)=>sum+2*(s.duration+8),0);
    add('isletFerry',()=>ferryModel(plan.ferries[2]),body,(time,o)=>{
      let t=time%period;
      for(const {path,duration} of services){
        const leg=duration+8;
        if(t>=leg*2){t-=leg*2;continue;}
        const inward=t>=leg,progress=Math.min(1,Math.max(0,((t%leg)-4)/duration));
        const u=inward?1-progress:progress,p=path.getPoint(u),dir=path.getTangent(u);
        o.position.set(p.x,-1.24,p.y);o.rotation.y=Math.atan2(dir.x,dir.y)+(inward?Math.PI:0);break;
      }
    },stage('islet-ferry'));
  }
  const reach=8*Math.cos(plan.geography.phase);
  const shippingLane=new T.CatmullRomCurve3([[295,-81],[296,-55],[313,-30],[351,-29],[375+reach,-60],[372+reach,-105],[350,-142-reach],[319,-152],[301,-130],[295,-99]].map(([x,z])=>new T.Vector3(x,0,z)),true);
  add('feeder',feederModel,body,(t,o)=>{
    const u=Math.max(0,(t+8)%110-19)/91;
    const f=u<.1?u*u/.18:u>.9?1-(1-u)*(1-u)/.18:(u-.05)/.9;
    const pos=shippingLane.getPointAt(f),dir=shippingLane.getTangentAt(f);
    o.position.set(pos.x,-1.24,pos.z);o.rotation.y=Math.atan2(dir.x,dir.z);
  },stage("feeder"));
  regionalLife(add,body,walkMaterial,stage);
  for(const [name,g] of groups){
    g.poses.sort((a,b)=>(Number(a.ready)||0)-(Number(b.ready)||0));
    g.mesh=new T.InstancedMesh(g.geometry,g.mat,g.poses.length);g.mesh.name=name;g.mesh.frustumCulled=false;
    if(/^(?:train\d|ferry\d|express-?\d|isletFerry|feeder|airliner\d|airMark\d|landingGear\d)/.test(name)){
      g.mesh.userData.workSteps=new Int32Array(g.poses.length);
      g.mesh.userData.stepAtHit=hit=>g.mesh.userData.workSteps[hit.instanceId];
    }
    g.mesh.receiveShadow=true;g.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(g.mesh);
    if(g.mat===walkMaterial){
      const n=g.poses.length;
      g.previous=new Float32Array(n*3).fill(NaN);g.gait=new T.InstancedBufferAttribute(new Float32Array(n*2),2);
      g.gait.setUsage(T.DynamicDrawUsage);g.geometry.setAttribute('gait',g.gait);
      for(let i=0;i<n;i++)g.gait.setXY(i,i*2.399,0);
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
  const signalSteps=roads.signals.map(construction.signalStep);
  return (time,step)=>{
    if(time===previous&&step===previousStep)return;
    if(step!==previousStep){
      roads.setOpen(edge=>edgeStep(edge)<=step,car=>serviceSteps.get(car)<=step);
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
      g.poses.forEach(({pose,ready},i)=>{
        if(step<(typeof ready==='function'?ready():ready))return;
        out.scale.setScalar(1);out.rotation.set(0,0,0,'YXZ');pose(time,out);
        if(out.position.z>250&&Math.abs(out.position.x)>plan.routeLimit&&out.position.y<9) return;
        if(g.gait){
          const k=i*3,px=out.position.x,pz=out.position.z,old=g.previous;
          const step=Number.isFinite(old[k])?Math.hypot(px-old[k],pz-old[k+1]):0;
          const distance=step<1.5?step:0,speed=dt>0?distance/dt:0;
          const amp=T.MathUtils.lerp(g.gait.getY(i),Math.min(1.28,speed/.9),1-Math.exp(-dt*9));
          const phase=(g.gait.getX(i)+distance*5.9/(.94+.12*Math.sin(i*3.14+.75*i)))%(Math.PI*2);
          g.gait.setXY(i,phase,amp);
          if(Number.isFinite(old[k+2])&&step<1.5){
            const turn=out.rotation.y-old[k+2];
            out.rotation.y=old[k+2]+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*9));
          }
          old[k]=px;old[k+1]=pz;old[k+2]=out.rotation.y;
        }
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
