import {motorAt,motorKeys,motorPhase} from './services.js';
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
  // Rank both front bumpers even when both have entered the junction.
  // An equal approach still needs one consistent right-of-way decision.
  if(ours<car.half*.40||ours>car.half+7||theirs< -peer.half||theirs>peer.half+6)return 1;
  const order=(ours-car.half)-(theirs-peer.half);
  if(order<-.65||Math.abs(order)<=.65&&car.id<peer.id)return 1;
  return clamp((ours-car.half-1.15)/3.1);
}

export function trafficClock(active=()=>true,lines){
  const cars=[],keys=new Map();
  function add(key,index,half,sample){
    const car={key,index,id:cars.length,elapsed:0,previous:0,sample,half,pace:1,previousPace:1};
    cars.push(car);keys.set(key+index,car);
  }
  for(const key of motorKeys)add(key,0,key==='bus'?3.1:key.endsWith('lorry')?2.66:1.97,t=>motorAt(key,t,lines));
  for(const [key,list] of Object.entries(regionalFleet))list.forEach((_,i)=>add(key,i,key==='district_bus'?3.1:2.66,t=>regionPose(key,t,i,lines)));
  const finalLorry=keys.get('district_lorry3');
  function dispatchFinal(ready){
    if(finalLorry.parked===!ready)return;
    finalLorry.parked=!ready;
    finalLorry.previous=finalLorry.elapsed=millDispatchTime(3,lines);finalLorry.previousPace=finalLorry.pace=1;
  }
  function openPortRoad(open){
    for(const key of ['bus','mail_van']){
      const car=keys.get(key+'0');
      if(!open&&!car.parked){
        const route=lines.motors.get(key);
        car.elapsed=car.previous=-motorPhase(key)*route.period;
        car.previousPace=car.pace=1;
      }
      car.parked=!open;
    }
  }
  let ticks=0;
  function advance(time){
    while((ticks+1)*step<=time){
      for(const car of cars){
        car.p=car.sample(car.elapsed);car.c=Math.cos(car.p.angle);car.s=Math.sin(car.p.angle);
        car.active=active(car.key,car.index);
      }
      for(const car of cars){
        if(car.parked)continue;
        let pace=1;
        if(!car.p.stopped)for(const peer of cars)if(peer!==car&&peer.active&&!peer.parked)pace=Math.min(pace,safePace(car,peer));
        car.previousPace=car.pace;
        car.pace+=Math.max(-step*1.15,Math.min(step*.55,pace-car.pace));
        car.previous=car.elapsed;
        car.elapsed+=step*(car.previousPace+car.pace)/2;
      }
      ticks++;
    }
  }
  function vehicle(key,index,time){
    const c=keys.get(key+index);
    const f=clamp((time-ticks*step)/step);
    const elapsed=c.elapsed===c.previous?c.elapsed:c.previous+step*f*(c.previousPace+(c.pace-c.previousPace)*f/2);
    return {time:elapsed,yielding:c.pace<.12};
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
  return {advance,clockFor,vehicle,dispatchFinal,openPortRoad};
}

