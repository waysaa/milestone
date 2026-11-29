import {Group} from 'three';

// Each upper street has two counters and room to turn at either end. Use
// distance along the two straights and two semicircles for gait and wheel spin.
const halfStreet=12.1, radius=1.05;
const straight=2*halfStreet, bend=Math.PI*radius, leg=straight+bend;
const travel=24, dwell=4, schedule=travel+dwell;
export function coachAt(seconds){
  const half=Math.floor(seconds/schedule),elapsed=seconds-half*schedule;
  const t=Math.min(1,elapsed/travel);
  // Ease into and out of both loading stops.
  const progress=t-Math.sin(2*Math.PI*t)/(2*Math.PI);
  const distance=(half+progress)*leg;
  let segment=(half%2)*leg+progress*leg+straight+bend/2;
  segment%=2*leg;
  let u,v,du,dv;
  if(segment<straight){
    u=-halfStreet+segment;v=-radius;du=1;dv=0;
  }else if(segment<leg){
    const a=(segment-straight)/radius-Math.PI/2;
    u=halfStreet+radius*Math.cos(a);v=radius*Math.sin(a);du=-Math.sin(a);dv=Math.cos(a);
  }else if(segment<leg+straight){
    u=halfStreet-(segment-leg);v=radius;du=-1;dv=0;
  }else{
    const a=(segment-leg-straight)/radius+Math.PI/2;
    u=-halfStreet+radius*Math.cos(a);v=radius*Math.sin(a);du=-Math.sin(a);dv=Math.cos(a);
  }
  return {u,v:21+v,du,dv,distance,moving:Math.min(1,(1-Math.cos(2*Math.PI*t))*2),stopped:elapsed>=travel};
}
export function carriageService(rig,fittings,ward,base,offset,wardPoint){
  const coach=new Group();
  coach.add(rig,fittings);
  const legs=[0,1,2,3].map(i=>rig.getObjectByName('hoof'+i));
  const wheels=['wheelL','wheelR'].map(name=>rig.getObjectByName(name));
  const origin=wardPoint(ward,0,0,base),x=wardPoint(ward,1,0,base).sub(origin),y=wardPoint(ward,0,1,base).sub(origin);
  function move(time){
    const p=coachAt(time+offset);
    coach.position.copy(origin).addScaledVector(x,p.u).addScaledVector(y,p.v);
    coach.rotation.y=Math.atan2(x.z*p.du+y.z*p.dv,-(x.x*p.du+y.x*p.dv));
    for(const wheel of wheels)wheel.rotation.z=p.distance/.535;
    legs.forEach((leg,i)=>{leg.rotation.z=.29*p.moving*Math.sin(p.distance*4.48+(i===0||i===3?0:Math.PI));});
  }
  return {coach,move};
}
