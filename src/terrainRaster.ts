import {fromPlane} from './pixelProjection.ts';
import {groundHeight,waterDistance,toTerrain,riverX} from './terrain.ts';
export type GroundCamera={x:number;y:number;scale:number;width:number;height:number};
export type GroundRaster={width:number;height:number;alpha:Uint8ClampedArray;color:Uint8ClampedArray;provisional?:boolean};
/** All views of one zoom share a world-anchored pixel lattice. */
export function paddedGroundCamera(camera:GroundCamera,padding:number):GroundCamera{return{...camera,x:Math.round(camera.x*camera.scale/3)*3/camera.scale,y:Math.round(camera.y*camera.scale/3)*3/camera.scale,width:Math.ceil((camera.width+padding*2)/6)*6,height:Math.ceil((camera.height+padding*2)/6)*6};}
/** Reproject an already sampled wider mask while a new exact view is prepared.
 * Projection is affine in this ground plane; no terrain trigonometry runs here.
 */
export function resampleGround(source:GroundRaster,origin:GroundCamera,camera:GroundCamera):GroundRaster|undefined{
 const ratio=origin.scale/camera.scale,left=origin.width/2+(camera.x-origin.x)*origin.scale-camera.width*ratio/2,top=origin.height/2-(camera.y-origin.y)*origin.scale-camera.height*ratio/2;
 if(left<0||top<0||left+camera.width*ratio>origin.width||top+camera.height*ratio>origin.height)return;
 const width=Math.ceil(camera.width/3),height=Math.ceil(camera.height/3),alpha=new Uint8ClampedArray(width*height*4),color=new Uint8ClampedArray(width*height*4),xScale=source.width/origin.width,yScale=source.height/origin.height;
 const xs=Int32Array.from({length:width},(_,x)=>Math.min(source.width-1,Math.floor((left+(x+.5)*camera.width/width*ratio)*xScale))),sourceAlpha=new Uint32Array(source.alpha.buffer,source.alpha.byteOffset,source.width*source.height),sourceColor=new Uint32Array(source.color.buffer,source.color.byteOffset,source.width*source.height),targetAlpha=new Uint32Array(alpha.buffer),targetColor=new Uint32Array(color.buffer);
 for(let y=0;y<height;y++){const row=Math.min(source.height-1,Math.floor((top+(y+.5)*camera.height/height*ratio)*yScale))*source.width;for(let x=0;x<width;x++){const from=row+xs[x],to=y*width+x;targetAlpha[to]=sourceAlpha[from];targetColor[to]=sourceColor[from];}}
 return{width,height,alpha,color,provisional:true};
}
export function sampleGround(seed:number,profile:string|undefined,camera:GroundCamera,stride=3):GroundRaster{
 const mw=Math.ceil(camera.width/stride),mh=Math.ceil(camera.height/stride),alpha=new Uint8ClampedArray(mw*mh*4),color=new Uint8ClampedArray(mw*mh*4);
  for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){
   const px=camera.x+(x*stride+stride/2-camera.width/2)/camera.scale,py=camera.y-(y*stride+stride/2-camera.height/2)/camera.scale;
   let p=fromPlane(px,py,.1);p=fromPlane(px,py,groundHeight(p.x,p.z,seed)+.1);p=fromPlane(px,py,groundHeight(p.x,p.z,seed)+.1);
   const d=waterDistance(p.x,p.z,seed),at=(y*mw+x)*4;
   if(d<0){if(d>-.85){color[at]=91;color[at+1]=155;color[at+2]=141;color[at+3]=Math.round((1+d/.85)*135);}continue;}
   const n=toTerrain(p.x,p.z,seed),forest=Math.abs(n.x-riverX(n.z,seed))>13||Math.sin(n.x*.17+seed)+Math.cos(n.z*.19)<-.8;
   alpha[at+3]=255;const rgb=d<.22?[146,153,111]:profile==='living'?(forest?[64,121,99]:d<5.5?[84,140,110]:[126,161,102]):[143,174,102];
   color[at]=rgb[0];color[at+1]=rgb[1];color[at+2]=rgb[2];color[at+3]=d<.22?130:92;
  }
 return{width:mw,height:mh,alpha,color};
}
