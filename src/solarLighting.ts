import type {EnvironmentSnapshot} from './environment.ts';
import {planePoint} from './pixelProjection.ts';
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** One world-space sun for both renderers; no camera-dependent light source. */
export function solarLighting(env:EnvironmentSnapshot){
 const phase=(env.hour-6)/12*Math.PI,elevation=Math.sin(phase),height=Math.max(0,elevation),cloud=env.weather==='clear'?0:env.rain?.82:.6;
 const warmth=Math.min(1,Math.exp(-Math.pow((env.hour-6.5)/1.35,2))*.75+Math.exp(-Math.pow((env.hour-17.5)/1.8,2))),night=1-smooth(-.22,.19,elevation),direct=smooth(-.04,.22,elevation)*(1-cloud);
 const world={x:Math.cos(phase),y:elevation,z:-.24},projected=planePoint(world.x,0,world.z);
 return{world,elevation,height,warmth,night,direct,cloud,dx:-projected.x,dy:-projected.y,length:.25+2.15*(1-height)**2,strength:direct*(.18+warmth*.12),sunColor:warmth>.4?'#ffd098':'#fff1d5',ambientColor:night>.5?'#839abf':'#c4d2d3'};
}
