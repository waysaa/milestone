import type {Sprite} from './pixelAssets.ts';

/** Measured axle on the authored clean tower, normalized by its 192px plate.
 * The base is drawn instead of (not over) the static four-sail sprite. */
export const WINDMILL_AXLE={x:86.89974937343358/192-.5,y:94.91979949874687/192-177/192};
export const WINDMILL_PERIOD=40;
export function windmillAngle(simulationTime:number,reduced=false){
 if(reduced||!Number.isFinite(simulationTime))return 0;
 return ((Math.max(0,simulationTime)%WINDMILL_PERIOD)/WINDMILL_PERIOD)*Math.PI*2;
}
/** One cached whole rotor, one canvas transform. No redraw atlas, timer or
 * wall-clock dependency. Frozen simulation clocks freeze the sails as well. */
export function paintWindmillRotor(ctx:CanvasRenderingContext2D,rotor:Sprite,ground:{x:number;y:number},width:number,simulationTime:number,reduced=false){
 const ratio=width/rotor.baseW;
 ctx.save();ctx.imageSmoothingEnabled=false;
 ctx.translate(ground.x+WINDMILL_AXLE.x*width,ground.y+WINDMILL_AXLE.y*width);
 ctx.rotate(windmillAngle(simulationTime,reduced));
 ctx.drawImage(rotor.image,rotor.x,rotor.y,rotor.w,rotor.h,(rotor.x-rotor.ax)*ratio,(rotor.y-rotor.ay)*ratio,rotor.w*ratio,rotor.h*ratio);
 ctx.restore();
}
