import type {EnvironmentSnapshot} from './environment.ts';
import {planePoint} from './pixelProjection.ts';
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** One world-space sun for both renderers; no camera-dependent light source. */
export function solarLighting(env:EnvironmentSnapshot){
 const phase=(env.hour-6)/12*Math.PI,elevation=Math.sin(phase),height=Math.max(0,elevation),cloud=env.weather==='clear'?0:env.rain?.82:.6;
 const warmth=Math.min(1,Math.exp(-Math.pow((env.hour-6.5)/1.7,2))+Math.exp(-Math.pow((env.hour-17.5)/1.9,2)));
 // At the actual 06:00/18:00 horizon the old elevation-only light was almost
 // gone and a blue night wash was already dominant. Retain a low golden sun,
 // then let its warm sky fill fade smoothly into the later blue hour.
 const golden=warmth*smooth(-.24,.045,elevation)*(1-cloud),night=(1-smooth(-.28,.12,elevation))*(1-golden*.65);
 const direct=Math.max(smooth(-.04,.22,elevation),warmth*.52*smooth(-.1,.025,elevation))*(1-cloud);
 const rgb=[255,Math.round(241-warmth*45),Math.round(196-warmth*117)] as const;
 const world={x:Math.cos(phase),y:elevation,z:-.24},projected=planePoint(world.x,0,world.z);
 return{world,elevation,height,warmth,golden,rgb,night,direct,cloud,dx:-projected.x,dy:-projected.y,length:.25+2.15*(1-height)**2,strength:direct*(.18+warmth*.12),sunColor:`rgb(${rgb.join(',')})`,ambientColor:night>.5?'#839abf':golden>.4?'#e8c686':'#c4d2d3'};
}
