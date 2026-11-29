import * as T from 'three';
import {generator} from './mesh.js';
import {railway,highway,highwayHeight,intercityCycle,intercityDistance,flightPose,flightCycle,gateArrival,gateDeparture} from './regional-routes.js';
import {moveAircraftShadow} from './airfield.js';
import {airlinerModel,landingGear,airlineTitles} from './airliner.js';
import {intercityModel,vehicleModel,personModel} from './mobile-models.js';

function along(out,path,d,offset,y,reverse=false){
  const p=path.sample(d,offset);out.position.set(p.x,y(p.x,p.z),p.z);out.rotation.y=p.yaw+(reverse?Math.PI:0);
}
function travelers(add,walkMat,name,path,period,arrival,duration,count,reverse=false){
  const route=new T.CurvePath();
  for(let i=1;i<path.length;i++)route.add(new T.LineCurve3(new T.Vector3(...path[i-1]),new T.Vector3(...path[i])));
  const length=route.getLength(),samples=route.getSpacedPoints(Math.ceil(length/.24)),n=samples.length-1;
  for(let k=0;k<count;k++){
    const variant=k%3;
    add(name+variant,()=>personModel(k%2?'commuter':'shopper',2*variant),walkMat,(t,out)=>{
      const phase=T.MathUtils.euclideanModulo(t-arrival-k*.73,period);
      if(phase>=duration)return false;
      const u=phase/duration,progress=(reverse?1-u:u)*n,j=Math.min(n-1,Math.floor(progress));
      const a=samples[j],b=samples[j+1],delta=progress-j;
      out.position.copy(a).lerp(b,delta);
      const dx=b.x-a.x,dz=b.z-a.z,spread=((k%3)-1)*.28/(Math.hypot(dx,dz)||1);
      out.position.x-=dz*spread;out.position.z+=dx*spread;
      out.rotation.y=Math.atan2(dx,dz)+(reverse?Math.PI:0);
      out.scale.setScalar(.92+(k%4)*.038);
    });
  }
}
export function regionalLife(register,body,walkMat,stage,households){
  let ready=stage('station');
  const add=(...args)=>register(...args,ready);
  const rand=generator(619);
  for(const [line,reverse,shift] of [[0,false,61],[1,true,100],[2,false,138.5],[3,true,22.5]]){
    ready=stage('express-'+line);
    for(let car=-2;car<=2;car++){
      const end=car===2?1:car===-2?-1:0;
      add('express'+end,()=>intercityModel(end),body,(time,o)=>{
        const d=intercityDistance(time+shift,reverse)+(reverse?-1:1)*car*8.48;
        along(o,railway,d,reverse?-1.36:1.36,()=>.60,reverse);
      });
    }
    const z=390+(reverse?-4.15:4.15),t0=71-shift;
    const path=reverse?[[-14,1.22,z],[-23,1.22,z],[-24,1.22,384.6],[-25,.51,382],[-26,.50,378.4],[-27,.40,374],[-33,.40,374],[-35,.40,376],[-38,.40,376]]:
      [[-1.6,1.22,z],[-.36,1.25,395.55],[10,5.56,395.55],[10,5.56,384.45],[-.36,1.22,384.45],[3.2,.50,382],[2,.50,377.9],[4,.40,374],[17,.40,374.1],[20,.40,376],[24,.40,376]];
    travelers(add,walkMat,'railGuest'+line,path,intercityCycle,t0+.5,routeDuration(path),9);
    travelers(add,walkMat,'boarding'+line,path,intercityCycle,t0+8-routeDuration(path),routeDuration(path),7,true);
  }
  const aircraftPaint=new T.MeshStandardMaterial({vertexColors:true,roughness:.40,metalness:.18});
  for(const [i,shift] of [[0,2],[1,81]]){
    ready=stage('aircraft-'+i);
    let previous,pose;
    function position(t,o){
      if(previous!==t){pose=flightPose(t+shift);previous=t;}
      moveAircraftShadow(i,pose.position,pose.yaw);
      o.position.copy(pose.position);o.rotation.set(pose.pitch,pose.yaw,0,'YXZ');
    }
    const markings=airlineTitles(i);
    add('airliner'+i,()=>airlinerModel(i),aircraftPaint,position);
    add('airMark'+i,()=>markings.geometry,markings.material,position);
    add('landingGear'+i,()=>landingGear(i),aircraftPaint,(t,o)=>{
      position(t,o);
      const retraction=T.MathUtils.smoothstep(pose.position.y,3,19);
      o.position.y+=.95*retraction;
      o.scale.set(1-retraction,1-retraction,1-retraction);
    });
    const path=[[345,2.63,304.8],[349,2.63,305],[349,2.63,311.5],[349,.51,317],[347,.51,322.5],[348,.50,325],[371,.50,325.4],[377,.50,323],[382,.50,323]];
    travelers(add,walkMat,'airportGuest',path,flightCycle,gateArrival-shift,routeDuration(path),6);
    travelers(add,walkMat,'airBoard',path,flightCycle,gateDeparture-4-shift-routeDuration(path),routeDuration(path),5,true);
  }
  ready=stage('aircraft-2');
  const parked=(_,o)=>{o.position.set(313,.31,299.8);o.rotation.y=.15;moveAircraftShadow(2,o.position,.15);};
  add('airliner2',()=>airlinerModel(2),aircraftPaint,parked);
  add('landingGear2',()=>landingGear(2),aircraftPaint,parked);
  const markings=airlineTitles(2);add('airMark2',()=>markings.geometry,markings.material,parked);
  ready=stage('overpass-east');
  for(const reverse of [false,true]){
    const speed=12.7,count=72;
    for(let i=0;i<count;i++){
      ready=Math.max(stage('overpass-east'),households[Math.floor((i+.5)*households.length/count)]);
      const offset=((i*29)%count+.36*rand())*highway.length/count,kind=['sedan','suv','truck','wagon','van','sedan','mpv','pickup'][i%8],variant=i%5;
      add(kind+variant,()=>vehicleModel(kind,variant),body,(t,o)=>{
        const phase=(offset+t*speed)%highway.length;
        along(o,highway,reverse?highway.length-phase:phase,(reverse?-1:1)*1.17,(x)=>highwayHeight(x)+.055,reverse);
      });
    }
  }

}
function routeDuration(path){let length=0;for(let i=1;i<path.length;i++)length+=Math.hypot(...path[i].map((v,j)=>v-path[i-1][j]));return length/1.65;}
