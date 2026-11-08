import {clampPlanView} from './worldPlan.ts';
import type {World} from './world.ts';
export type CameraView={x:number;y:number;scale:number;width:number;height:number};
export const MIN_ZOOM=.7,MAX_ZOOM=4;
/** Keep the same world point under the pointer unless a map boundary intervenes. */
export function zoomCamera(world:World,camera:CameraView,factor:number,baseScale:number,pointer={x:camera.width/2,y:camera.height/2}){
 const zoom=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,camera.scale/baseScale*factor)),scale=baseScale*zoom;
 const x=camera.x+(pointer.x-camera.width/2)*(1/camera.scale-1/scale),y=camera.y-(pointer.y-camera.height/2)*(1/camera.scale-1/scale);
 const next={...camera,x,y,scale};return{...next,...clampPlanView(world,x,y,{...next,close:true})};
}
