import {sunFanCenter,sunFanWidth} from './weatherVisuals.ts';
/** The angular light profile is shared by every row. Sample it once, instead
 * of evaluating seven Gaussian rays for every screen pixel. */
export function sunFanAlpha(width:number,height:number,phase:number,breath:number,intensity:number){
 const step=512,profile=new Float64Array(6*step+1),out=new Uint8ClampedArray(width*height),source=sunFanCenter(phase,0);
 for(let j=0;j<profile.length;j++){
  const angle=j/step-3;let rays=0;
  for(const [i,slope]of[-.88,-.58,-.29,.03,.37,.72,.95].entries()){const center=slope+breath*Math.sin(i*2),sigma=.065+i%3*.018;rays+=Math.exp(-.5*((angle-center)/sigma)**2)*(.12+i%2*.035);}
  profile[j]=Math.exp(-Math.pow(angle/1.02,8))*.045+rays;
 }
 const coreX=Float64Array.from({length:width},(_,x)=>Math.exp(-.5*((x/width-source)/.045)**2)),haloX=Float64Array.from({length:width},(_,x)=>Math.exp(-.5*((x/width-source)/.13)**2));
 for(let y=0;y<height;y++){
  const v=y/height,center=sunFanCenter(phase,v),fan=sunFanWidth(v),fade=Math.exp(-Math.pow(v/1.05,2))/(1+v*.55),coreY=Math.exp(-.5*(v/.085)**2)*.4,haloY=Math.exp(-.5*(v/.18)**2)*.18;
  for(let x=0;x<width;x++){
   const position=((x/width-center)/fan+3)*step,index=Math.floor(position),u=position-index,ray=index<0||index>=profile.length-1?0:profile[index]*(1-u)+profile[index+1]*u;
   out[y*width+x]=Math.round(Math.min(.72,coreX[x]*coreY+haloX[x]*haloY+ray*fade)*intensity*255);
  }
 }
 return out;
}
