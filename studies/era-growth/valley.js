import {confluenceDistance,ridgeHeight,shoreDistance} from './plain.js';
import {random,hash} from '../../src/random.ts';

export function valley(seed) {
  const r=random(hash(seed+':valley'));
  return {bend:2.7+r()*3.7,frequency:.047+r()*.040,phase:r()*6.28,turn:r()*6.28,
    ripple:.48+r()*.95,width:1.27+r()*.64,slope:.025+r()*.06,
    bank:r()>.5?1:-1,landing:-4+r()*8,green:r(),scale:.85+r()*.28,
    reach:hash(seed+':reach')%3,bayCenter:r()*28-14,bayLength:12+r()*9,
    spur:3+r()*5,valleyTurn:r()*6.28,neck:.68+r()*.52};
}
function originalStream(t,x) {
  const meander=t.reach===1?1.55:t.reach===0?.70:1;
  const spur=t.spur?(t.reach===1?t.spur*Math.tanh((x-t.bayCenter)/11):t.spur*.47*Math.sin(x*.045+t.valleyTurn)):0;
  return spur+t.bend*meander*Math.sin(x*t.frequency+t.phase)+t.ripple*Math.sin(x*.117+t.turn)+x*.065*Math.cos(t.phase);
}
function originalWidth(t,x) {
  const at=(x-t.bayCenter)/t.bayLength;
  const extra=t.reach===2?(t.spur?.68*t.spur:1.5)*Math.exp(-at*at):0;
  return t.width*(t.neck??1)*(t.reach===0?.80:1)+.44*Math.cos(x*.077+t.turn)+extra;
}
// Move each bank only where the saved footprint of a dry building reaches the
// old bank. Keep one navigable channel shared by the boats and the ground mesh.
function banksAt(t,x){
  let south=0,north=0;
  for(const bank of t.plain.bankInsets){
    const u=Math.max(0,1-Math.abs(x-bank.x)/2.4);
    const inset=bank.inset*u*u*(3-2*u);
    if(bank.side>0)south=Math.max(south,inset);
    else north=Math.max(north,inset);
  }
  const width=originalWidth(t,x),half=Math.max(Math.min(width,.46),width-(north+south)/2);
  const centre=originalStream(t,x)+(north-south)/2;
  // When a single bank takes most of a narrow bend, carry the opposite bank
  // around it. A dry house and a usable waterway can then keep their locations.
  const extra=half-(width-(north+south)/2);
  return {centre:centre+Math.sign(north-south)*extra,half};
}
export const stream=(t,x)=>t.plain?.bankInsets?.length?banksAt(t,x).centre:originalStream(t,x);
export const bankWidth=(t,x)=>t.plain?.bankInsets?.length?banksAt(t,x).half:originalWidth(t,x);
export function bankDistance(t,x,z){
  const bank=t.plain?.bankInsets?.length?banksAt(t,x):null;
  const river=Math.abs(z-(bank?.centre??originalStream(t,x)))-(bank?.half??originalWidth(t,x));
  return confluenceDistance(river,shoreDistance(t.plain?.shore,x,z),.9);
}
export const plainBankEdge=.22;
export function ground(t,x,z){
  const d=bankDistance(t,x,z);
  if(d<0)return -.58*Math.min(1,-d/1.25);
  if(d<plainBankEdge)return .43*d/plainBankEdge;
  return .43+ridgeHeight(t.plain?.ridge,x,z,d);
}
export function bankPoint(t,x,side,offset) {
  return {x,z:stream(t,x)+side*(bankWidth(t,x)+offset)};
}
export function segmentPoints(t,a,b,followBank=false) {
  const distance=Math.hypot(a.x-b.x,a.z-b.z), steps=Math.max(1,Math.ceil(distance/1.4)),points=[];
  const side=Math.sign(a.z-stream(t,a.x)),da=bankDistance(t,a.x,a.z),db=bankDistance(t,b.x,b.z);
  for(let i=0;i<=steps;i++){
    if(i===steps){points.push({x:b.x,z:b.z});continue;}
    const u=i/steps,x=a.x+(b.x-a.x)*u;
    points.push(followBank?bankPoint(t,x,side,da+(db-da)*u):{x,z:a.z+(b.z-a.z)*u});
  }
  return points;
}
