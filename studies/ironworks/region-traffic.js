import region from './region.json' with {type:'json'};

const wrap=(x,n)=>((x%n)+n)%n;
const mix=(a,b,t)=>a+(b-a)*t;
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const edges=new Map();
for(const edge of region.edges){
  for(const forward of [true,false]){
    edges.set(forward?edge.a+'/'+edge.b:edge.b+'/'+edge.a,{
      points:forward?edge.points:edge.points.slice().reverse(),main:edge.main
    });
  }
}
function unit(dx,dy){const d=Math.hypot(dx,dy)||1;return [dx/d,dy/d];}

function pathFor(line,backwards) {
  const via=backwards?line.via.slice().reverse():line.via;
  const raw=[];
  for(let i=0;i+1<via.length;i++){
    const edge=edges.get(via[i]+'/'+via[i+1]);
    if(!edge)throw Error('线路断开 '+via[i]+' / '+via[i+1]);
    for(const [j,[x,y]] of edge.points.slice(0,-1).entries())
      raw.push({x,y,node:j===0?via[i]:null,lane:edge.main?2.9:1.60});
  }
  // Fillet multi-road junctions before offsetting into the actual left lane.
  const centre=[];
  for(let i=0;i<raw.length;i++){
    const q=raw[i];if(!q.node){centre.push(q);continue;}
    const a=raw[wrap(i-1,raw.length)],b=raw[(i+1)%raw.length],da=distance(a,q),db=distance(q,b);
    const r=Math.min(3.5,da*.40,db*.40);
    const near=(v,d)=>({x:mix(q.x,v.x,r/d),y:mix(q.y,v.y,r/d)});
    const p=near(a,da),s=near(b,db);
    for(let j=0;j<=6;j++){
      const t=j/6,u=1-t;
      centre.push({x:u*u*p.x+2*u*t*q.x+t*t*s.x,y:u*u*p.y+2*u*t*q.y+t*t*s.y,
        lane:mix(a.lane,q.lane,t),node:j===3?q.node:null});
    }
  }
  const pts=centre.map((p,i)=>{
    const a=centre[wrap(i-1,centre.length)],b=centre[(i+1)%centre.length];
    const [dx,dy]=unit(b.x-a.x,b.y-a.y);
    return {x:p.x-dy*p.lane,y:p.y+dx*p.lane,node:p.node};
  });
  const origin=pts.findIndex(p=>p.node===via[0]);
  const points=[...pts.slice(origin),...pts.slice(0,origin)];
  let length=0;const stops=[];
  for(let i=0;i<points.length;i++){
    const p=points[i];p.distance=length;
    if(line.stops.includes(p.node))stops.push({node:p.node,distance:length});
    length+=distance(p,points[(i+1)%points.length]);
  }
  function at(d){
    d=wrap(d,length);let lo=0,hi=points.length;
    while(lo+1<hi){const mid=(lo+hi)>>1;if(points[mid].distance<=d)lo=mid;else hi=mid;}
    const a=points[lo],b=points[(lo+1)%points.length],f=(d-a.distance)/(distance(a,b)||1);
    return {x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),angle:Math.atan2(b.y-a.y,b.x-a.x)};
  }
  for(const s of stops){s.distance=wrap(s.distance+9,length);s.pose=at(s.distance);}
  return {length,at,stops,points};
}

function makeService(line,reverse){
  const path=pathFor(line,reverse);
  let period=0;
  const segments=path.stops.map((stop,i)=>{
    const next=path.stops[(i+1)%path.stops.length];
    const length=wrap(next.distance-stop.distance,path.length),accel=Math.min(2.4,length/line.speed);
    const move=length/line.speed+accel,start=period;period+=line.dwell+move;
    return {stop,next,length,start,accel,move,end:period};
  });
  return {line,path,reverse,period,segments,sample(time,phase){
    const t=wrap(time+phase*period,period),s=segments.find(s=>t<s.end);
    const dt=Math.max(0,t-s.start-line.dwell);
    const remaining=s.move-dt;
    let travel;
    if(dt<s.accel)travel=line.speed*dt*dt/(2*s.accel);
    else if(remaining<s.accel)travel=s.length-line.speed*remaining*remaining/(2*s.accel);
    else travel=line.speed*(dt-.5*s.accel);
    const d=s.stop.distance+travel;
    return {...path.at(d),z:.154,wheel:-d/.52,stopped:dt===0,
      from:s.stop.node,to:s.next.node,line:line.key,reverse,distance:d,
      eta:dt===0?Math.ceil(line.dwell-(t-s.start)):Math.ceil(remaining)};
  }};
}
export const transitLines=new Map(region.lines.map(line=>[line.key,[makeService(line,false),makeService(line,true)]]));
export const regionalFleet={
  district_bus:[['commute',0,.012],['commute',1,.58],['cross',0,.36],['cross',1,.76],['harbor',0,.08],['harbor',1,.65]],
  district_lorry:[['steel',0,.02],['steel',1,.54],['steel',0,.43],['steel',1,.92]]
};
export function regionPose(key,time,index){
  const [line,reverse,phase]=regionalFleet[key][index];
  return transitLines.get(line)[reverse].sample(time,phase);
}
export {region};


export {mineralPose,mineralPeriod} from './rail-circuits.js';

function offset(p,along,side,z){
  const c=Math.cos(p.angle),s=Math.sin(p.angle);
  return {x:p.x+along*c-side*s,y:p.y+along*s+side*c,z,angle:p.angle};
}

// Use the mill's loading position and the same clock as this particular vehicle.
export function millDispatchTime(index){
  const [line,reverse,phase]=regionalFleet.district_lorry[index];
  const service=transitLines.get(line)[reverse];
  return service.segments.find(s=>s.stop.node==='mill').start-phase*service.period;
}

// One passenger or steel bundle travels on one specific vehicle throughout a
// round trip. Layovers last through a circuit so arrivals can leave the platform.
export function districtTransfer(freight,time,index){
  const asset=freight?'district_lorry':'district_bus';
  const [line,reverse,phase]=regionalFleet[asset][index];
  const service=transitLines.get(line)[reverse],period=service.period;
  const from=service.segments.find(s=>s.stop.node===(freight?'mill':'homes'));
  const to=service.segments.find(s=>s.stop.node===(freight?'dock':'works'));
  const leg=wrap(to.start-from.start,period),elapsed=wrap(time+phase*period-from.start,3*period);
  const calls=[[0,from,true],[leg,to,false],[leg+period,to,true],[2*period,from,false]];
  let stop=from,aboard=false,progress=0;
  for(const [start,where,boards] of calls){
    if(elapsed<start)break;
    stop=where;
    const f=Math.min(1,(elapsed-start)/(service.line.dwell*.83)),smooth=f*f*(3-2*f);
    if(f<1){progress=boards?smooth:1-smooth;aboard=false;break;}
    progress=0;aboard=boards;
  }
  const along=freight?-1.26:-2.78;
  if(aboard){
    const vehicle=service.sample(time,phase);
    return {...offset(vehicle,along,0,freight?1.185:1.26),visible:freight,stride:0};
  }
  const outside=freight?3.90:2.93,inside=freight?0:.75;
  const shift=freight?(index-1.5)*2.4:0;
  const p=offset(stop.stop.pose,along+shift*(1-progress),mix(outside,inside,progress),mix(.18,freight?1.185:.96,progress));
  return {...p,angle:p.angle+(freight?0:-Math.PI/2),visible:true,stride:Math.sin(progress*12)*Math.sin(progress*Math.PI)};
}
