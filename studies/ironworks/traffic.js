import {motorAt,motorKeys} from './services.js';
import {regionPose,regionalFleet,millDispatchTime} from './region-traffic.js';

const step=.12;
const clamp=x=>Math.max(0,Math.min(1,x));
const cross=(ax,ay,bx,by)=>ax*by-ay*bx;

function safePace(car,peer){
  const dx=peer.p.x-car.p.x,dy=peer.p.y-car.p.y;
  if(Math.abs(dx)>18||Math.abs(dy)>18)return 1;
  const ahead=dx*car.c+dy*car.s,side=Math.abs(dx*car.s-dy*car.c);
  const heading=car.c*peer.c+car.s*peer.s,clearance=car.half+peer.half+.70;
  if(heading>.68&&ahead>0&&side<1.93)return clamp((ahead-clearance)/3.2);
  const den=cross(car.c,car.s,peer.c,peer.s);
  if(Math.abs(den)<.48)return 1;
  const ours=cross(dx,dy,peer.c,peer.s)/den,theirs=cross(dx,dy,car.c,car.s)/den;
  // A vehicle already in the junction clears first. Equal approaches have
  // a stable order so both drivers never wait for the other to move.
  if(ours<car.half*.40||ours>car.half+7||theirs< -peer.half||theirs>peer.half+6)return 1;
  if(theirs>peer.half&&theirs>ours+.65)return 1;
  if(theirs>peer.half&&Math.abs(ours-theirs)<=.65&&car.id<peer.id)return 1;
  return clamp((ours-car.half-1.15)/3.1);
}

export function trafficClock(){
  const cars=[],keys=new Map();
  function add(key,index,half,sample){
    const car={id:cars.length,elapsed:0,previous:0,sample,half,pace:1};
    cars.push(car);keys.set(key+index,car);
  }
  for(const key of motorKeys)add(key,0,key==='bus'?3.1:key.endsWith('lorry')?2.66:1.97,t=>motorAt(key,t));
  for(const [key,list] of Object.entries(regionalFleet))list.forEach((_,i)=>add(key,i,key==='district_bus'?3.1:2.66,t=>regionPose(key,t,i)));
  const finalLorry=keys.get('district_lorry3');
  function dispatchFinal(ready){
    if(finalLorry.parked===!ready)return;
    finalLorry.parked=!ready;
    finalLorry.previous=finalLorry.elapsed=millDispatchTime(3);finalLorry.pace=1;
  }
  let ticks=0;
  function advance(time){
    while((ticks+1)*step<=time){
      for(const car of cars){
        car.p=car.sample(car.elapsed);car.c=Math.cos(car.p.angle);car.s=Math.sin(car.p.angle);
      }
      for(const car of cars){
        if(car.parked)continue;
        let pace=1;
        if(!car.p.stopped)for(const peer of cars)if(peer!==car&&!peer.parked)pace=Math.min(pace,safePace(car,peer));
        car.pace=pace;car.previous=car.elapsed;car.elapsed+=step*pace;
      }
      ticks++;
    }
  }
  function vehicle(key,index,time){
    const c=keys.get(key+index);
    return {time:c.previous+(c.elapsed-c.previous)*clamp((time-ticks*step)/step),yielding:c.pace<.12};
  }
  function clockFor(item,index,time){
    switch(item.service){
      case 'regional':return vehicle(item.key,index,time);
      case 'motor':return vehicle(item.key,0,time);
      case 'districtFreight':return vehicle('district_lorry',index,time);
      case 'districtRide':return vehicle('district_bus',index,time);
      case 'postload':case 'postclerk':return vehicle('mail_van',0,time);
      case 'ride':if(item.key==='marketwife')return vehicle('bus',0,time);
    }
    return {time,yielding:false};
  }
  return {advance,clockFor,vehicle,dispatchFinal};
}

