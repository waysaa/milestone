import * as T from 'three';
import {surveyed} from './survey.js';
import {southStreets} from './island-plan.js';

// Pre-sample the same centreline used by paving, markings, vehicles and connected carriages.
export function corridor(points,closed=false){
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),closed);
  curve.arcLengthDivisions=Math.max(400,points.length*70);curve.updateArcLengths();
  const length=curve.getLength(),n=Math.ceil(length/1.5),p=curve.getSpacedPoints(n);
  const tangents=p.map((_,i)=>{
    const prev=i===0&&closed?n-1:Math.max(0,i-1),next=i===n&&closed?1:Math.min(n,i+1);
    return p[next].clone().sub(p[prev]).normalize();
  });
  return {length,points:p.map(v=>[v.x,v.z]),sample(distance,offset=0){
    const d=T.MathUtils.clamp(distance/length*n,0,n),i=Math.min(n-1,Math.floor(d)),t=d-i,a=p[i],b=p[i+1];
    const dx=T.MathUtils.lerp(tangents[i].x,tangents[i+1].x,t);
    const dz=T.MathUtils.lerp(tangents[i].z,tangents[i+1].z,t),normalOffset=offset/Math.hypot(dx,dz);
    return {x:T.MathUtils.lerp(a.x,b.x,t)-dz*normalOffset,z:T.MathUtils.lerp(a.z,b.z,t)+dx*normalOffset,yaw:Math.atan2(dx,dz)};
  },distanceAt(x,z){
    let best=Infinity,k=0;
    for(let i=0;i<=n;i++){const v=p[i],d=(v.x-x)**2+(v.z-z)**2;if(d<best){best=d;k=i;}}
    return k*length/n;
  }};
}
export const railway=corridor([[-2070,525],[-568,411],[-276,386],[-142,390],[-65,390],[-5,390],[58,390],[139,392],[228,403],[360,430],[620,466],[2110,583]]);
export const highway=corridor([[-2070,240],[-580,288],[-339,321],[-246,350],[-181,392],[-115,421],[-35,435],[42,435],[118,423],[176,402],[238,370],[306,360],[395,364],[513,349],[1950,359]]);
export function highwayHeight(x){
  const arch=(center,width)=>8.45*(1+Math.cos(Math.PI*T.MathUtils.clamp((Math.abs(x-center)-16)/width,0,1)))/2;
  return .35+arch(-184,65)+arch(173,60);
}
function highwayJoin(x,z){const p=highway.sample(highway.distanceAt(x,z));return [p.x,p.z];}
export const airportRoad=corridor([surveyed(121,252),[150,262],[164,288],[187,309],[224,326],[266,324],[307,328],[352,332],[393,329],[422,333],[438,342],highwayJoin(444,360)]);
const airportJunction=airportRoad.sample(airportRoad.distanceAt(187,309));
export const gardenRoad=corridor([surveyed(121,southStreets.at(-1)),[139,353],[157,363],[178,365],[196,357],[198,343],[190,327],[airportJunction.x,airportJunction.z]]);
export const stationRoad=corridor([surveyed(53,southStreets.at(-1)),[34,361],[29,367],[19,370],[-7,370],[-43,370],[-80,369],[-95,362],surveyed(-82,southStreets.at(-1))]);
export const westRamp=corridor([surveyed(-116,316),[-132,321],[-146,338],[-142,351],[-152,359],[-183,352],[-195,356],[-197,366],[-190,377],highwayJoin(-181,392)]);
export const eastRamp=corridor([airportRoad.points[Math.round(airportRoad.distanceAt(352,332)/airportRoad.length*(airportRoad.points.length-1))],[366,337],[381,341],[390,350],highwayJoin(395,364)]);
export const stationDistance=railway.distanceAt(-6,390);
const railLimit=1040,runSeconds=71,dwell=13;
export const intercityCycle=runSeconds*2+dwell;
export function intercityDistance(time,reverse){
  const phase=T.MathUtils.euclideanModulo(time,intercityCycle),direction=reverse?-1:1;
  // Only arrivals/departures ease. Speed stays high beyond the urban edge.
  const range=t=>{const u=Math.max(0,t/runSeconds),r=.21;return railLimit*(u<r?u*u/(2*r):u-r/2)/(1-r/2);};
  if(phase<runSeconds)return stationDistance-direction*range(runSeconds-phase);
  if(phase<runSeconds+dwell)return stationDistance;
  return stationDistance+direction*range(phase-runSeconds-dwell);
}
const v=(x,y,z)=>new T.Vector3(x,y,z);
const approach=new T.CatmullRomCurve3([v(-1800,245,130),v(-390,115,224),v(27,44,260),v(190,6.3,260),v(232,.31,260),v(322,.31,260),v(398,.31,260)]);
const taxiIn=new T.CatmullRomCurve3([v(398,.31,260),v(402,.31,260),v(411,.31,261),v(416,.31,269),v(409,.31,279),v(380,.31,282),v(352,.31,288),v(346,.31,296),v(346,.31,301)]);
const pushback=new T.CatmullRomCurve3([v(346,.31,301),v(346,.31,295),v(349,.31,287),v(354,.31,283),v(358,.31,282),v(361,.31,282)]);
const taxiOut=new T.CatmullRomCurve3([v(361,.31,282),v(341,.31,282),v(270,.31,282),v(227,.31,280),v(219,.31,274),v(220,.31,265),v(231,.31,260),v(234,.31,260)]);
const climb=new T.CatmullRomCurve3([v(234,.31,260),v(310,.31,260),v(375,.31,260),v(422,5.8,260),v(523,36,262),v(710,92,274),v(1870,263,380)]);
for(const path of [approach,taxiIn,pushback,taxiOut,climb]){
  path.arcLengthDivisions=3600;path.updateArcLengths();
}
function distanceAtWaypoint(path,index){
  return path.getLengths()[Math.round(path.arcLengthDivisions*index/(path.points.length-1))];
}
export const gateArrival=76,gateDeparture=96,flightCycle=187;
const touchdown=distanceAtWaypoint(approach,4),rotation=distanceAtWaypoint(climb,2);
// Each endpoint specifies elapsed seconds, metres along the path, and metres/second.
// The two adjoining Hermite intervals share a velocity, including across separate splines.
const flightLegs=[
  [approach,[[0,0,67],[40,touchdown,21],[54,approach.getLength(),3.6]]],
  [taxiIn,[[54,0,3.6],[gateArrival,taxiIn.getLength(),0]]],
  [pushback,[[gateDeparture,0,0],[108,pushback.getLength(),0]]],
  [taxiOut,[[108,0,0],[141,taxiOut.getLength(),3.8]]],
  [climb,[[141,0,3.8],[153,rotation,20],[flightCycle,climb.getLength(),62]]]
];
const gate=taxiIn.getPointAt(1);
export function flightPose(time){
  const phase=T.MathUtils.euclideanModulo(time,flightCycle);
  if(phase>=gateArrival && phase<gateDeparture)return {position:gate.clone(),yaw:0,pitch:0};
  const [path,knots]=flightLegs.find(([,k])=>phase<k.at(-1)[0]);
  const i=knots.findIndex(k=>k[0]>phase);
  const [start,d0,v0]=knots[i-1],[end,d1,v1]=knots[i],dt=end-start,u=(phase-start)/dt;
  const metres=d0+(d1-d0)*u*u*(3-2*u)+dt*u*(1-u)*((1-u)*v0-u*v1);
  const fraction=T.MathUtils.clamp(metres/path.getLength(),0,1);
  const p=path.getPointAt(fraction),dir=path.getTangentAt(fraction);
  const pitch=-Math.asin(T.MathUtils.clamp(dir.y,-.3,.3))*T.MathUtils.smoothstep(p.y,.32,1.8);
  p.y=Math.max(.31,p.y);
  return {position:p,yaw:Math.atan2(dir.x,dir.z)+(path===pushback?Math.PI:0),pitch};
}
export const coastDrive=corridor([[121,-34],[128,-34],[133,-30],[135,-22],[132,-5],[133,12],[136,31],[133,47],[130,57],[127,63],[121,64]]);

export const cycleWidth=3.6,cycleSurface=.22;
export const seasideCycle=corridor([[-75,142.0],[-63,143.2],[-48,145.9],[-38,146.5],[-20,144.3],[-4,141.8],[10,143.2],[26,145.9],[33,146.2]]);

// Both lanes use one paved footprint. Semicircular turns stay inside its ends.
export function cyclistPose(distance){
  const radius=.86,inset=2.1,leg=seasideCycle.length-2*inset,turn=Math.PI*radius;
  const lap=2*(leg+turn),phase=T.MathUtils.euclideanModulo(distance,lap);
  const back=phase>=leg+turn,progress=back?phase-leg-turn:phase,sign=back?-1:1;
  const start=back?seasideCycle.length-inset:inset;
  const p=seasideCycle.sample(start+sign*Math.min(leg,progress),-sign*radius);
  if(progress<=leg)return {...p,yaw:p.yaw+(back?Math.PI:0)};
  const a=(progress-leg)/radius,forward=sign*radius*Math.sin(a),across=sign*radius*(1-Math.cos(a));
  return {x:p.x+forward*Math.sin(p.yaw)-across*Math.cos(p.yaw),
    z:p.z+forward*Math.cos(p.yaw)+across*Math.sin(p.yaw),yaw:p.yaw+(back?Math.PI:0)-a};
}

export const quayRoad=corridor([surveyed(-116,218),[-118,217],[-131,223],[-138,236],[-144,252],[-151,268],[-145,279],surveyed(-116,284)]);

// Use the same approach profile for the painted deck and the vehicle tires.
export function roadHeight(path,x,z){
  if(path===highway)return highwayHeight(x);
  if(path===westRamp)return .24+T.MathUtils.smoothstep(z,354,389)*(highwayHeight(x)-.24);
  if(path===eastRamp)return .24+.11*T.MathUtils.smoothstep(z,347,362);
  if(path===airportRoad)return .20+.15*T.MathUtils.smoothstep(x,424,440);
  return path===gardenRoad?.24:.20;
}
