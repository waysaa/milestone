/** Rendering policy only. Never advances simulation or changes earned progress. */
export class PixelFrameSchedule {
 private next=0;private lastInterval=0;private average=4;private slow=false;private recoveredAt=0;
 reset(){this.next=0;}
 sample(cost:number,now:number){
  if(!Number.isFinite(cost)||cost<0)return;
  this.average=this.average*.9+cost*.1;
  if(this.average>8){this.slow=true;this.recoveredAt=0;}
  else if(this.slow){if(this.average<5.5){if(!this.recoveredAt)this.recoveredAt=now;if(now-this.recoveredAt>2000)this.slow=false;}else this.recoveredAt=0;}
 }
 interval({input=false,frozen=false,reducedMotion=false}:{input?:boolean;frozen?:boolean;reducedMotion?:boolean}){
  return input?1000/60:frozen?250:reducedMotion?1000/15:this.slow?1000/30:1000/60;
 }
 due(now:number,interval:number){
  // Preserve the fractional deadline: a 16.6ms display tick must not turn a
  // nominal 60fps target into 30fps. Never catch up by drawing duplicate frames.
  if(this.lastInterval&&interval<this.lastInterval)this.next=0;this.lastInterval=interval;
  if(now+1<this.next)return false;
  this.next=this.next&&now-this.next<interval?this.next+interval:now+interval;
  return true;
 }
}
