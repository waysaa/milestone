import {regionPose,districtTransfer} from './region-traffic.js';
const mod=(x,n)=>((x%n)+n)%n;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ramp=t=>t*t*(3-2*t);

// Integrate a trapezoidal velocity profile between actual stops. Travel distance
// and wheel phase share the same sample during acceleration and while stopped.
function timetable(stops,speed,dwell) {
  let duration=0;
  const sections=stops.slice(0,-1).map((a,i)=>{
    const b=stops[i+1],distance=Math.abs(b-a),accel=Math.min(1.45,distance/speed);
    const run=distance/speed+accel, start=duration;
    duration+=dwell+run;
    return {a,b,accel,run,start,end:duration};
  });
  return {duration,sections,dwell,at(time){
    const local=mod(time,duration),seg=sections.find(s=>local<s.end)??sections.at(-1);
    const t=clamp(local-seg.start-dwell,0,seg.run);
    let d;
    if(t<seg.accel)d=speed*t*t/(2*seg.accel);
    else if(t>seg.run-seg.accel)d=Math.abs(seg.b-seg.a)-speed*(seg.run-t)**2/(2*seg.accel);
    else d=speed*(t-seg.accel*.5);
    return {distance:seg.a+Math.sign(seg.b-seg.a)*d,stopped:t===0,stopTime:local-seg.start,station:seg.a,direction:Math.sign(seg.b-seg.a)};
  }};
}

const half=129,r=2.9,straight=2*half,turn=Math.PI*r,loop=2*(straight+turn);
const road=timetable([0,half-72,half-43,half-19,half+89,straight+turn,straight+turn+half-15,straight+turn+half+65,loop],4.3,3.2);
export const motorKeys=['bus','tourer','taxi','steel_lorry','mail_van','beer_lorry','oil_lorry','delivery','coupe','coal_lorry','baker_van'];
export function motorAt(key,t){
  const index=motorKeys.indexOf(key);
  const s=road.at(t+32+road.duration*index/motorKeys.length),d=s.distance;
  let x,y,angle;
  if(d<straight){x=-half+d;y=-48+r;angle=0;}
  else if(d<straight+turn){const a=(d-straight)/r;x=half+r*Math.sin(a);y=-48+r*Math.cos(a);angle=-a;}
  else if(d<2*straight+turn){x=half-(d-straight-turn);y=-48-r;angle=-Math.PI;}
  else{const a=(d-2*straight-turn)/r;x=-half-r*Math.sin(a);y=-48-r*Math.cos(a);angle=-Math.PI-a;}
  const handlesMail=key==='mail_van'&&s.stopped&&(s.station===half-43||s.station===half+89);
  const door=handlesMail?ramp(clamp(s.stopTime/.58,0,1))*ramp(clamp((road.dwell-s.stopTime)/.55,0,1)):0;
  return {...s,x,y,z:.15,angle,door,wheel:-d/(key==='bus'||key.endsWith('lorry')?.52:.41)};
}

const tram=timetable([-116,-72,-20,12,89,118,89,12,-20,-72,-116],4.35,4.4);
const rail=timetable([-113,-12,113,-12,-113],5.65,6.8);
export const tramAt=t=>tram.at(t+30);
export const railAt=t=>rail.at(t+23);
export const commuterX=t=>railAt(t).distance;
function postalService(t,index,clerk){
  const phase=32+road.duration*motorKeys.indexOf('mail_van')/motorKeys.length;
  const elapsed=mod(t+phase,road.duration*3),stopA=road.sections[2].start,stopB=road.sections[4].start;
  const visits=[[stopA,0,true],[stopB,1,false],[stopB+road.duration,1,true],[stopA+2*road.duration,0,false]];
  let atDepot=0,loaded=false,event;
  for(const [start,depot,pickup] of visits){
    if(elapsed<start)break;
    if(elapsed<start+road.dwell){event={depot,pickup,age:elapsed-start};break;}
    atDepot=depot;loaded=pickup;
  }
  const depot=clerk?index:(event?.depot??atDepot);
  const x=(depot?89:-43)-1.95;
  if(clerk){
    const reach=event?.depot===depot?Math.sin(Math.PI*clamp((event.age-.2)/2.8,0,1)):0;
    return {x:x-.46,y:-42.45-2.54*reach,z:.19,angle:-Math.PI/2,stride:Math.sin(reach*11)*.74};
  }
  if(event){
    let f=ramp(clamp((event.age-.35)/1.1,0,1));
    if(!event.pickup)f=1-ramp(clamp((event.age-1.43)/1.08,0,1));
    return {x:x+.20*f,y:-42.47-2.63*f,z:.22+.56*f,angle:0,visible:f<.99};
  }
  if(loaded){const car=motorAt('mail_van',t);return {...car,visible:false};}
  return {x,y:-42.47,z:.22,angle:0,visible:true};
}
function rider(key,t){
  const bus=key==='marketwife',electric=key==='commuter';
  const schedule=bus?road:electric?tram:rail;
  const offset=bus?32:electric?30:23;
  const a=bus?3:1,b=bus?4:electric?4:2;
  const cycle=schedule.duration;
  const first=schedule.sections[a].start,second=schedule.sections[b].start;
  const boarding=schedule.dwell*.75;
  // A rider spends the intervening circuit in the destination town. The next
  // circuit returns that person to the original stop, including the wraparound.
  const calls=[
    [first,true,a],[second,false,b],[second+cycle,true,b],[first+2*cycle,false,a],
  ];
  // The return reaches A on the circuit following the second departure from B.
  // At A, allow alighting and boarding on different visits to avoid a jump.
  const period=3*cycle,elapsed=mod(t+offset,period);
  let platform=a,aboard=false,event=null;
  for(const [at,enters,stop] of calls){
    if(elapsed<at)break;
    if(elapsed<at+boarding){event={f:ramp((elapsed-at)/boarding),enters,stop};break;}
    platform=stop;aboard=enters;
  }
  const stop=event?.stop??platform;
  const stationDistance=schedule.sections[stop].a;
  const px=bus?stationDistance-half:electric?stationDistance+3.25:stationDistance-8.45;
  const street=bus?-42.22:electric?-46.37:-25.5;
  const door=bus?-44.18:electric?-46.99:-24.20;
  const height=bus?.20:electric?.26:1.025;
  if(event){
    const k=event.enters?event.f:1-event.f;
    return {x:px,y:street+(door-street)*k,z:height+.17*k,angle:event.enters?-Math.PI/2:Math.PI/2,
      stride:Math.sin(k*11)*Math.sin(k*Math.PI),visible:true};
  }
  if(aboard){
    const car=bus?motorAt('bus',t):null;
    return {x:car?.x??(electric?tramAt(t).distance:commuterX(t)-8.45),y:car?.y??(electric?-48:-23),
      z:1.5,angle:0,stride:0,visible:false};
  }
  return {x:px,y:street,z:height,angle:-Math.PI/2,stride:0,visible:true};
}
const bargeLeg=81,bargeRadius=3.7,bargeTurn=bargeRadius*Math.PI,bargeHalf=bargeLeg+bargeTurn;
const navigation=timetable([0,39,bargeLeg,bargeHalf,bargeHalf+39,bargeHalf+bargeLeg,2*bargeHalf],1.75,6.6);
function lighterAt(t,index){
  const d=navigation.at(t+index*navigation.duration*.5+25).distance;
  let x,y,angle;
  if(d<bargeLeg){x=48+bargeRadius;y=-177+d;angle=Math.PI/2;}
  else if(d<bargeHalf){const a=(d-bargeLeg)/bargeRadius;x=48+bargeRadius*Math.cos(a);y=-96+bargeRadius*Math.sin(a);angle=Math.PI/2+a;}
  else if(d<bargeHalf+bargeLeg){x=48-bargeRadius;y=-96-(d-bargeHalf);angle=-Math.PI/2;}
  else{const a=(d-bargeHalf-bargeLeg)/bargeRadius;x=48-bargeRadius*Math.cos(a);y=-177-bargeRadius*Math.sin(a);angle=-Math.PI/2+a;}
  return {x,y,z:-2.69+.021*Math.sin(t*.93+index),angle};
}

export function transportPose(item,t,index){
  if(item.service==='districtRide'||item.service==='districtFreight')return districtTransfer(item.service==='districtFreight',t,index);
  if(item.service==='lighter')return lighterAt(t,index);
  if(item.service==='regional')return regionPose(item.key,t,index);
  if(item.service==='postload'||item.service==='postclerk')return postalService(t,index,item.service==='postclerk');
  if(item.service==='motor')return motorAt(item.key,t);
  if(item.service==='tram'){
    const v=tramAt(t);return {x:v.distance,y:-48,z:.21,angle:0,wheel:-v.distance/.41};
  }
  if(item.service==='passenger'){
    const x=commuterX(t)-8.45-index*9.25;
    return {x,y:-23,z:.76,angle:0,wheel:-x/.46};
  }
  if(item.service==='ride')return rider(item.key,t);
  if(item.service==='walk'){
    const [a,b]=item.route,dx=b[0]-a[0],dy=b[1]-a[1];
    const length=Math.hypot(dx,dy),run=length/.94,hold=1.6;
    const at=mod(t+item.id*.71,2*(hold+run));
    const reverse=at>=hold+run;
    const leg=reverse?at-hold-run:at;
    const f=clamp((leg-hold)/run,0,1),u=reverse?1-f:f;
    const stride=leg<hold?0:Math.sin(f*length*8.2);
    return {x:a[0]+dx*u,y:a[1]+dy*u,z:(a[2]??.15)+Math.abs(stride)*.026,
      angle:Math.atan2(dy,dx)+(reverse?Math.PI:0),stride};
  }
  if(item.service==='tug'){
    const a=t*.048;const y=-31+50*Math.sin(a);
    const near=Math.min(Math.abs(y+48),Math.abs(y+21));
    return {x:48+2.1*Math.cos(a),y,z:-2.50+.033*Math.sin(t*.95),angle:Math.atan2(50*Math.cos(a),-2.1*Math.sin(a)),
      fold:ramp(clamp((12-near)/6,0,1))};
  }
  return null;
}

