import {confluenceDistance,ridgeHeight,shoreDistance} from '../plain.js';
import {hash,random} from '../../../src/random.ts';

export function riverSurvey(seed){
  const r=random(hash(seed+':burgh-river')),reach=Math.floor(4*random(hash(seed+':watershed2'))());
  return {kind:'medieval',geography:2,reach,bank:-1,phase:r()*6.283,turn:r()*6.283,
    bend:[3.4,2.6,7.1,3.5][reach]+r()*1.5,mouth:10+r()*17,width:[3.8,1.1,2.7,3.2][reach]+r()*.55,
    green:r(),bridgeX:[-21,-29,-10,-24][reach]+(r()-.5)*9,quayRise:.74+r()*.08,
    ridgeX:(r()-.5)*72,ridgeZ:48+r()*20,ridgeHeight:[12,28,21,10][reach]+r()*9,
    estuary:14+r()*12};
}
export function stream(t,x){
  if(!t.geography)return 15+t.bend*Math.sin(x*.040+t.phase)+1.15*Math.sin(x*.077+t.turn)+.025*x;
  return 13+t.bend*Math.sin(x*[.043,.048,.051,.032][t.reach]+t.phase)+1.3*Math.sin(x*.078+t.turn)+[.04,-.13,.16,-.06][t.reach]*x;
}
export function bankWidth(t,x){
  if(!t.geography)return t.width+(.55+1.75*Number(t.reach===1)+.94*Number(t.reach===2))*(1+Math.tanh((x-t.mouth)/14))+.20*Math.sin(x*.13+t.phase);
  let opening=(1+Math.tanh((x-t.mouth)/t.estuary))/2;
  const shore=t.plain?.shore;
  if(shore?.kind==='lake'){
    const along=x*shore.nx+stream(t,x)*shore.nz-shore.edge;
    const u=Math.min(1,Math.max(0,(along/shore.depth-.48)/1.24));
    opening*=1-u*u*(3-2*u);
  }
  return t.width+[3.8,.35,.9,27][t.reach]*opening+.18*Math.sin(x*.11+t.turn);
}
export const bankDistance=(t,x,z)=>confluenceDistance(Math.abs(z-stream(t,x))-bankWidth(t,x),shoreDistance(t.plain?.shore,x,z),1.6);
export function ground(t,x,z){
  const d=bankDistance(t,x,z);
  if(d<.55)return -.68+(t.quayRise+.68)*Math.max(0,(d+1.15)/1.70);
  return t.quayRise+ridgeHeight(t.plain?.ridge,x,z,d);
}
