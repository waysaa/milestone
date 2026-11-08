/** Stateful sampling changes timing/facing only; authored image content stays intact. */
export type MotionSpec={name:string;frames:number;duration:number;frameDurations?:number[]};
export type MotionInput={time:number;angle:number;speed:number;duration:number;pause:number;group:string;locomotion:boolean;seedOffset:number;frozen:boolean};
export type ActorMotionState={lastTime?:number;duration:number;active:number;pauseLeft:number;group:string;locomotion:boolean;frozen:boolean;direction:number;candidate?:number;candidateAt?:number};
const OCTANT=Math.PI/4;
const positive=(x:number,period:number)=>((x%period)+period)%period;
const angularDistance=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function newActorMotionState():ActorMotionState{return{duration:1,active:0,pauseLeft:0,group:'',locomotion:false,frozen:false,direction:2};}

function initialTime(state:ActorMotionState,input:MotionInput){
 const cycle=input.pause+input.duration/input.speed,at=positive(input.time+input.seedOffset,cycle);
 state.pauseLeft=Math.max(0,input.pause-at);state.active=at<input.pause?0:(at-input.pause)*input.speed;
}
function advance(state:ActorMotionState,seconds:number,input:MotionInput){
 let remaining=seconds;if(state.pauseLeft>0){const held=Math.min(remaining,state.pauseLeft);state.pauseLeft-=held;remaining-=held;}
 if(remaining<=0)return;
 state.active+=remaining*input.speed;if(state.active<input.duration)return;
 const overflow=(state.active-input.duration)/input.speed,cycle=input.pause+input.duration/input.speed,at=positive(overflow,cycle);
 state.pauseLeft=Math.max(0,input.pause-at);state.active=at<input.pause?0:(at-input.pause)*input.speed;
}
/** A Schmitt boundary plus short confirmation rejects one-frame octant noise. */
export function stableActorDirection(state:ActorMotionState,angle:number,time:number,immediate=false){
 const target=Math.round(angle/OCTANT),index=((target%8)+8)%8,current=state.direction*OCTANT,difference=Math.abs(angularDistance(angle,current));
 if(immediate||difference>=Math.PI/2){state.direction=index;state.candidate=undefined;return index;}
 if(index===state.direction||difference<=OCTANT/2+Math.PI/30){state.candidate=undefined;return state.direction;}
 if(state.candidate!==index){state.candidate=index;state.candidateAt=time;return state.direction;}
 if(time-(state.candidateAt??time)>=.075){state.direction=index;state.candidate=undefined;}
 return state.direction;
}
export function sampleActorMotion(state:ActorMotionState,input:MotionInput){
 const first=state.lastTime===undefined||input.time<(state.lastTime??0)-1e-6;
 if(first){state.group=input.group;state.duration=input.duration;state.locomotion=input.locomotion;state.frozen=input.frozen;state.direction=((Math.round(input.angle/OCTANT)%8)+8)%8;state.candidate=undefined;if(input.locomotion&&!input.frozen)initialTime(state,input);else{state.active=0;state.pauseLeft=input.pause;}state.lastTime=input.time;return{cycle:state.active/input.duration,direction:state.direction,frozen:input.frozen};}
 const elapsed=Math.max(0,input.time-state.lastTime!);state.lastTime=input.time;
 if(input.frozen){state.frozen=true;state.candidate=undefined;return{cycle:state.active/state.duration,direction:state.direction,frozen:true};}
 const wasFrozen=state.frozen;state.frozen=false;const changed=input.group!==state.group;
 if(changed){
  const fraction=state.active/state.duration;
  state.active=state.locomotion&&input.locomotion?fraction*input.duration:0;
  state.pauseLeft=input.locomotion?0:input.pause;state.group=input.group;
 }else if(input.duration!==state.duration)state.active=state.active/state.duration*input.duration;
 state.duration=input.duration;state.locomotion=input.locomotion;
 // Resuming never charges the time spent frozen. A new action starts at its
 // authored preparation pose; changing walk/carry keeps the same support leg.
 if(!changed&&!wasFrozen)advance(state,elapsed,input);
 const direction=stableActorDirection(state,input.angle,input.time,changed&&!input.locomotion);
 return{cycle:state.active/input.duration,direction,frozen:false};
}
export function actorPhaseAtCycle(cycle:number,action:MotionSpec){
 const value=positive(cycle,1),weights=action.frameDurations;
 if(weights?.length===action.frames&&weights.every(w=>Number.isFinite(w)&&w>0)){
  const target=value*weights.reduce((n,w)=>n+w,0);let until=0;for(let i=0;i<weights.length;i++){until+=weights[i];if(target<until)return i;}
 }
 return Math.min(action.frames-1,Math.floor(value*action.frames));
}

/** Compose source pixels on this single native grid, then scale the WHOLE plate.
 * Even destination size keeps its centre anchor on one integer screen pixel.
 * The largest half-pixel sampling discrepancy is shared by every pose, instead
 * of changing independently with each trimmed crop's width/height.
 */
export function uniformActorPlateLayout(sprite:{x:number;y:number;w:number;h:number;ax:number;ay:number;baseW:number},width:number,minimum=128){
 const ax=sprite.ax-sprite.x,ay=sprite.ay-sprite.y,extent=Math.max(ax,ay,sprite.w-ax,sprite.h-ay)+2;
 const base=Math.max(2,Math.ceil(minimum/2)*2);let size=base;while(size/2<extent)size*=2;
 const origin=size/2,basePixels=Math.max(2,Math.round(base*width/sprite.baseW/2)*2),pixels=basePixels*(size/base),ratio=basePixels/base;
 return{nativeSize:size,nativeAnchor:{x:origin,y:origin},sourceDestination:{x:origin-ax,y:origin-ay,width:sprite.w,height:sprite.h},destination:{x:-pixels/2,y:-pixels/2,width:pixels,height:pixels},ratio};
}
