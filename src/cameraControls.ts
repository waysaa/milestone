import {clampPlanView} from './worldPlan.ts';
import type {World} from './world.ts';
export type CameraView={x:number;y:number;scale:number;width:number;height:number};
export const MIN_ZOOM=1,MAX_ZOOM=4;
export const ZOOM_STEPS=[1,1.25,1.5,2,2.5,3,4] as const;
/** User zoom visits only a small, reusable set of terrain and sprite scales. */
export function stepZoomCamera(world:World,camera:CameraView,steps:number,baseScale:number){
 let zoom=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,camera.scale/baseScale));
 for(let i=0;i<Math.min(ZOOM_STEPS.length,Math.abs(Math.trunc(steps)));i++)zoom=steps>0?(ZOOM_STEPS.find(n=>n>zoom+1e-6)??MAX_ZOOM):([...ZOOM_STEPS].reverse().find(n=>n<zoom-1e-6)??MIN_ZOOM);
 return zoomCamera(world,camera,zoom/(camera.scale/baseScale),baseScale);
}
/** Reveal a deliberate selection without changing a usable existing framing. */
export function revealCameraPoint(world:World,camera:CameraView,point:{x:number;y:number},closeScale:number,maxScale:number){
 const visible=(view:CameraView)=>{const x=view.width/2+(point.x-view.x)*view.scale,y=view.height/2-(point.y-view.y)*view.scale;return x>380&&x<view.width-410&&y>130&&y<view.height-150;};
 if(visible(camera))return camera;
 let scale=Math.min(maxScale,Math.max(camera.scale,closeScale)),next=camera;
 for(let i=0;i<10;i++){
  next={...camera,x:point.x,y:point.y,scale};Object.assign(next,clampPlanView(world,next.x,next.y,{...next,close:true}));
  if(visible(next)||scale>=maxScale)break;
  scale=Math.min(maxScale,scale*1.2);
 }
 return next;
}
/** Keep the same world point under the pointer unless a map boundary intervenes. */
export function zoomCamera(world:World,camera:CameraView,factor:number,baseScale:number,pointer={x:camera.width/2,y:camera.height/2}){
 const zoom=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,camera.scale/baseScale*factor)),scale=baseScale*zoom;
 const x=camera.x+(pointer.x-camera.width/2)*(1/camera.scale-1/scale),y=camera.y-(pointer.y-camera.height/2)*(1/camera.scale-1/scale);
 const next={...camera,x,y,scale};return{...next,...clampPlanView(world,x,y,{...next,close:true})};
}
