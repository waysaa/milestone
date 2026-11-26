const mod=(x,n)=>((x%n)+n)%n;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Integrate a trapezoidal velocity profile between actual stops. Travel distance
// and wheel phase share the same sample during acceleration and while stopped.
export function timetable(stops,speed,dwell,accelerationTime=1.45) {
  let duration=0;
  const sections=stops.slice(0,-1).map((a,i)=>{
    const b=stops[i+1],distance=Math.abs(b-a),accel=Math.min(accelerationTime,distance/speed);
    const run=distance/speed+accel, start=duration;
    duration+=dwell+run;
    return {a,b,accel,run,start,end:duration,index:i};
  });
  return {duration,sections,dwell,at(time){
    const local=mod(time,duration),seg=sections.find(s=>local<s.end)??sections.at(-1);
    const t=clamp(local-seg.start-dwell,0,seg.run);
    let d;
    if(t<seg.accel)d=speed*t*t/(2*seg.accel);
    else if(t>seg.run-seg.accel)d=Math.abs(seg.b-seg.a)-speed*(seg.run-t)**2/(2*seg.accel);
    else d=speed*(t-seg.accel*.5);
    return {distance:seg.a+Math.sign(seg.b-seg.a)*d,stopped:t===0,index:seg.index,eta:Math.ceil(t===0?dwell-local+seg.start:seg.run-t),stopTime:local-seg.start,station:seg.a,direction:Math.sign(seg.b-seg.a)};
  }};
}
