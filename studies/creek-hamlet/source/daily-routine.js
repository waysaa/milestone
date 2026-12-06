// Clock hours belong to the displayed town day. The animation clock controls
// stride and work speed, and can be paused or advanced independently.
const hours={
  ancient:[5.4,17.1],medieval:[6,18.1],sailing:[5.7,18.6],
  industrial:[5.8,19.2],modern:[6.6,20.1],
};
export function dailyRoutine(era,id,role='resident'){
  let hash=2166136261;
  for(const c of String(id))hash=Math.imul(hash^c.charCodeAt(0),16777619);
  hash=Math.imul(hash^(hash>>>16),0x85ebca6b);
  hash=Math.imul(hash^(hash>>>13),0xc2b2ae35);
  hash=(hash^(hash>>>16))>>>0;
  const a=(hash&65535)/65536,b=(hash>>>16)/65536;
  let [wake,retire]=hours[era];
  if(role==='student'){wake=7;retire=16.2;}
  if(role==='visitor'){wake=8.2;retire=17.4;}
  if(role==='trader')retire-=.65;
  if(role==='passenger')retire+=.7;
  if(role==='nightWatch'){wake=19.1;retire=4.15;}
  // Occupations open at different hours. Household members also choose their
  // own start and finish independently, including the overnight watch.
  const shift=role==='student'?1.8:role==='nightWatch'?1.6:5.6;
  if(role==='trader'||role==='worker')wake-=.45;
  if(role==='shopper'||role==='visitor')wake+=.8;
  const closing=role==='student'?1.35:role==='nightWatch'?1.8:5.15;
  const earliestClose=Math.min(retire-.34*closing,22.55-closing);
  return {wake:(24+wake+(a-.24)*shift)%24,retire:(24+earliestClose+b*closing)%24,walkHome:.65+.65*a,prepare:1.5+8.5*b,pace:.84+.30*((hash&1023)/1024)};
}

// Zero on duty, positive during closing, negative after the closing window.
export function returnProgress({wake,retire,walkHome},hour){
  const elapsed=(hour-wake+24)%24,work=(retire-wake+24)%24;
  if(elapsed<work)return 0;
  return elapsed<work+walkHome ? (elapsed-work)/walkHome : -1;
}

export function streetCommute(period,direction=1,entrance=0){
  let offset=0,door,indoors=false;
  return (distance,shift,clockJump=false)=>{
    if(clockJump){door=undefined;if(shift>0)indoors=false;}
    if(shift===0&&door===undefined){
      if(indoors)offset=entrance-distance;
      indoors=false;door=undefined;
      return distance+offset;
    }
    const position=distance+offset;
    if(door===undefined&&shift>0&&!indoors){
      const lap=(position-entrance)/period;
      door=entrance+(direction>0?Math.ceil(lap):Math.floor(lap))*period;
    }
    // Keep the daytime pace through closing time. A long circuit may finish
    // after the town clock has already entered the overnight interval.
    if(door===undefined||direction*(door-position)<=0){
      indoors=true;door=undefined;return null;
    }
    return position;
  };
}

// Accumulate actual walking distance. Sampling a new calendar hour cannot
// advance the feet or skip any part of the route.
export function homeWalk(points){
  const lengths=[0];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    lengths.push(lengths[i-1]+Math.hypot(b.x-a.x,b.z-a.z,(b.y??0)-(a.y??0)));
  }
  const length=lengths.at(-1);
  let distance=0,i=1,lastX=points[0].x,lastZ=points[0].z,yaw;
  return step=>{
    distance=Math.min(length,distance+Math.max(0,step));
    while(i<points.length-1&&lengths[i]<=distance)i++;
    const a=points[i-1],b=points[i]??a,t=(distance-lengths[i-1])/(lengths[i]-lengths[i-1]||1);
    const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
    if(x!==lastX||z!==lastZ)yaw=Math.atan2(x-lastX,z-lastZ);
    yaw??=Math.atan2(b.x-a.x,b.z-a.z);lastX=x;lastZ=z;
    return {x,z,y:(a.y??0)+((b.y??0)-(a.y??0))*t,yaw,distance,arrived:distance>=length};
  };
}

// Ease small steering changes. On an about-face the next moving pose must
// already face the new travel direction.
export function walkingYaw(previous,heading,blend){
  const turn=Math.atan2(Math.sin(heading-previous),Math.cos(heading-previous));
  return Math.abs(turn)>=Math.PI/2?heading:previous+turn*blend;
}
