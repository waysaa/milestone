import {timetable} from './timetable.js';
import {passengerTrack,passengerSchedule,passengerPose} from './rail-circuits.js';
import {regionPose,districtTransfer,transitLines} from './region-traffic.js';
import {surveyedRoute} from './surveyed-route.js';
const mod=(x,n)=>((x%n)+n)%n;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ramp=t=>t*t*(3-2*t);

export const motorKeys=['bus','tourer','taxi','steel_lorry','mail_van','beer_lorry','oil_lorry','delivery','coupe','coal_lorry','baker_van'];
export const motorPhase=key=>(motorKeys.indexOf(key)*.271+.14)%1;
export function motorAt(key,t,lines=transitLines){
  const route=lines.motors.get(key),s=route.sample(t,motorPhase(key));
  const handling=key==='mail_van'&&s.stopped;
  const door=handling?ramp(clamp(s.stopTime/.58,0,1))*ramp(clamp((route.line.dwell-s.stopTime)/.55,0,1)):0;
  return {...s,door,wheel:-s.distance/(key==='bus'||key.endsWith('lorry')?.52:.41)};
}

const tramCalls=[-116,-72,-20,12,89,118,89,12,-20,-72,-116];
function postalService(t,index,clerk,lines=transitLines){
  const route=lines.motors.get('mail_van'),cycle=route.period,dwell=route.line.dwell;
  const elapsed=mod(t+cycle*motorPhase('mail_van'),cycle*3);
  const [first,second]=['post','bridge'].map(k=>route.segments.find(s=>s.stop.node===k));
  const visits=[[first.start,0,true],[second.start,1,false],[second.start+cycle,1,true],[first.start+2*cycle,0,false]];
  let atDepot=0,loaded=false,event;
  for(const [start,depot,pickup] of visits){
    if(elapsed<start)break;
    if(elapsed<start+dwell){event={depot,pickup,age:elapsed-start};break;}
    atDepot=depot;loaded=pickup;
  }
  const depot=clerk?index:(event?.depot??atDepot);
  const stop=(depot?second:first).stop.pose;
  function approach(along,side,height,heading){
    const c=Math.cos(stop.angle),s=Math.sin(stop.angle);
    return {x:stop.x+c*along-s*side,y:stop.y+s*along+c*side,z:height,angle:stop.angle+heading};
  }
  if(clerk){
    const reach=event?.depot===depot?Math.sin(Math.PI*clamp((event.age-.2)/2.8,0,1)):0;
    const returning=event?.depot===depot&&event.age>1.6;
    return {...approach(-2.41,2.65-2.54*reach,.19,returning?Math.PI/2:-Math.PI/2),stride:(returning?-1:1)*Math.sin(reach*11)*.74};
  }
  if(event){
    let f=ramp(clamp((event.age-.35)/1.1,0,1));
    if(!event.pickup)f=1-ramp(clamp((event.age-1.43)/1.08,0,1));
    return {...approach(-1.95+.20*f,2.63-2.63*f,.22+.56*f,0),visible:f<.99};
  }
  if(loaded){const car=motorAt('mail_van',t,lines);return {...car,visible:false};}
  return {...approach(-1.95,2.63,.22,0),visible:true};
}
function rider(key,t,lines,services,trains){
  const bus=key==='marketwife',electric=key==='commuter';
  const route=bus?lines.motors.get('bus'):null;
  const schedule=bus?{duration:route.period,dwell:route.line.dwell,sections:route.segments}:electric?services.tramSchedule:trains.schedule;
  const offset=bus?route.period*motorPhase('bus'):electric?30:23;
  const a=bus?route.segments.findIndex(s=>s.stop.node==='station'):1,b=bus?route.segments.findIndex(s=>s.stop.node==='bridge'):electric?4:2;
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
  const px=bus?0:electric?tramCalls[stop]+3.25:passengerTrack.sample(passengerSchedule.sections[stop].a).x;
  const street=bus?2.88:electric?-46.37:-25.5;
  const door=bus?.92:electric?-46.99:-24.20;
  const height=bus?.20:electric?.26:1.025;
  function platformPose(side,heading){
    if(!bus){
      const [x,y]=services.project(px,side),[tx,ty]=services.project(px+.1*Math.cos(heading),side+.1*Math.sin(heading));
      return {x,y,angle:Math.atan2(ty-y,tx-x)};
    }
    const p=route.segments[stop].stop.pose;
    return {x:p.x-Math.sin(p.angle)*side,y:p.y+Math.cos(p.angle)*side,angle:p.angle+heading};
  }
  if(event){
    const k=event.enters?event.f:1-event.f;
    return {...platformPose(street+(door-street)*k,Math.sign((door-street)*(event.enters?1:-1))*Math.PI/2),z:height+.17*k,
      stride:Math.sin((event.enters?k:1-k)*11)*Math.sin(k*Math.PI),visible:true};
  }
  if(aboard){
    const car=bus?motorAt('bus',t,lines):electric?services.tram(t):trains.passenger(t,8.45);
    return {x:car.x,y:car.y,z:1.5,angle:car.angle,stride:0,visible:false};
  }
  return {...platformPose(street,-Math.PI/2),z:height,stride:0,visible:true};
}
const identity=(x,y)=>[x,y];

function canalCircuit(south,north,radius){
  const east=48+radius,west=48-radius,points=[];
  for(let y=south;y<north;y++)points.push([east,y]);
  for(let i=0;i<24;i++){
    const a=Math.PI*i/24;points.push([48+radius*Math.cos(a),north+radius*Math.sin(a)]);
  }
  for(let y=north;y>south;y--)points.push([west,y]);
  for(let i=0;i<24;i++){
    const a=Math.PI*i/24;points.push([48-radius*Math.cos(a),south-radius*Math.sin(a)]);
  }
  points.push(points[0]);return points;
}

export function surveyWaterAndTram(project=identity){
  const survey=points=>surveyedRoute(points,points.map(([x,y])=>project(x,y)));
  const tramTrack=survey(Array.from({length:235},(_,i)=>[i-116,-48]));
  const tramSchedule=timetable(tramCalls.map(x=>tramTrack.distanceAt(x+116)),4.35,4.4,2.65);
  const tram=t=>{
    const call=tramSchedule.at(t+30);
    return {...tramTrack.sample(call.distance,false,1.6),z:.21,wheel:-call.distance/.41,stopped:call.stopped};
  };
  const bargeLeg=81,bargeRadius=3.7,bargeHalf=bargeLeg+48*bargeRadius*Math.sin(Math.PI/48);
  const lighterTrack=survey(canalCircuit(-177,-96,bargeRadius));
  const lighterSchedule=timetable([0,39,bargeLeg,bargeHalf,bargeHalf+39,bargeHalf+bargeLeg].map(lighterTrack.distanceAt).concat(lighterTrack.length),1.75,6.6,2.4);
  const lighter=(t,index)=>{
    const call=lighterSchedule.at(t+index*lighterSchedule.duration*.5+25);
    return {...lighterTrack.sample(call.distance,true),stopped:call.stopped,z:-2.69+.021*Math.sin(t*.93+index)};
  };
  const tugTrack=survey(canalCircuit(-79,17,2.1)),crossings=[-48,-21].map(y=>project(48,y));
  const tug=t=>{
    const p=tugTrack.sample(48+t*1.65,true);
    const near=Math.min(...crossings.map(([x,y])=>Math.hypot(p.x-x,p.y-y)));
    return {...p,z:-2.50+.033*Math.sin(t*.95),fold:ramp(clamp((12-near)/6,0,1))};
  };
  return {project,tram,tramSchedule,lighter,lighterSchedule,tug,tugPeriod:tugTrack.length/1.65};
}
const originalServices=surveyWaterAndTram(),originalTrains={passenger:passengerPose,schedule:passengerSchedule};

export function walkingService(item,index){
  const [a,b]=item.workRoutes?.[index]??item.route;
  const pace=.94*(.95+.14*Math.sin(item.id*1.73+index*2.4));
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]),run=length/pace,hold=1.6;
  return {a,b,length,run,pace,hold,period:2*(hold+run),offset:item.id*.71+index*3.19};
}

export function transportPose(item,t,index,lines=transitLines,services=originalServices,trains=originalTrains){
  if(item.service==='districtRide'||item.service==='districtFreight')return districtTransfer(item.service==='districtFreight',t,index,lines);
  if(item.service==='lighter')return services.lighter(t,index);
  if(item.service==='regional')return regionPose(item.key,t,index,lines);
  if(item.service==='postload'||item.service==='postclerk')return postalService(t,index,item.service==='postclerk',lines);
  if(item.service==='motor')return motorAt(item.key,t,lines);
  if(item.service==='tram')return services.tram(t);
  if(item.service==='passenger'){
    const p=trains.passenger(t,8.45+index*9.25);
    return {...p,wheel:-p.distance/.46};
  }
  if(item.service==='ride')return rider(item.key,t,lines,services,trains);
  if(item.service==='walk'){
    const {a,b,length,run,pace,hold,period,offset}=walkingService(item,index),dx=b[0]-a[0],dy=b[1]-a[1];
    const at=mod(t+offset,period),reverse=at>=hold+run;
    const leg=reverse?at-hold-run:at,travel=clamp(leg-hold,0,run)*pace;
    const u=reverse?1-travel/length:travel/length,phase=travel*5.8;
    const weight=ramp(clamp(travel/.25,0,1))*ramp(clamp((length-travel)/.25,0,1));
    const turning=leg<hold?1-ramp(clamp((leg-.27)/.92,0,1)):0;
    const stride=weight*Math.sin(phase);
    return {x:a[0]+dx*u,y:a[1]+dy*u,z:(a[2]??.15)+weight*.033*Math.sin(phase)**2,
      angle:Math.atan2(dy,dx)+Math.PI*((reverse?1:0)+(reverse?-1:1)*turning),stride,phase,weight};
  }
  if(item.service==='tug')return services.tug(t);
  return null;
}

