import {pavingCoverage} from '../creek-hamlet/source/paved-strip.js';
import {onBlock,lanePoints,surveyLine,streetSample,streetTypes} from './borough-streets.js';
import {contains} from './coastal-survey.js';
import {ribbon} from './survey.js';
import {tree} from './planting.js';

// Work from the built northern frontage and the actual beach polygon. A public
// walk only opens where two streets can reach the same stretch of dry shore.
export function planShoreWalk(blocks,shore){
  const northern=blocks.filter(b=>b.field);
  const addresses=new Set(northern.map(b=>b.i+','+b.j));
  const occupied=northern.map(b=>{
    const polygon=[0,4,24,20].map(i=>({x:b.field[i][0],z:b.field[i][1]}));
    const xs=polygon.map(p=>p.x),zs=polygon.map(p=>p.z);
    return {polygon,west:Math.min(...xs),east:Math.max(...xs),north:Math.min(...zs),south:Math.max(...zs)};
  });
  function beach(x){
    let z=Infinity;
    for(let i=0;i<shore.length;i++){
      const a=shore[i],b=shore[(i+1)%shore.length];
      if((a.x>x)===(b.x>x))continue;
      z=Math.min(z,a.z+(b.z-a.z)*(x-a.x)/(b.x-a.x));
    }
    return z+5.4;
  }
  function developed(x,z){
    return occupied.some(b=>x>b.west&&x<b.east&&z>b.north&&z<b.south&&contains(b.polygon,x,z));
  }
  function free(x,z,margin){
    return [-margin,margin].every(a=>[-margin,margin].every(b=>!developed(x+a,z+b)&&contains(shore,x+a,z+b)));
  }
  const candidates=[];
  for(const b of northern){
    if(b.z>-115||addresses.has(b.i+','+(b.j-1)))continue;
    const starts=[];
    for(const side of [2,1,3]){
      const s=b.streetSides[side];if(!s.type)continue;
      const start=side===2?streetSample(s,s.length*.5,-(streetTypes[s.type].width/2+.3)):s.points[0];
      starts.push({start,edge:start,fromLane:false});
    }
    if(b.lane==='z'&&!b.streetSides[2].type){
      starts.push({start:lanePoints(b)[0],edge:onBlock(b,b.x,b.z-b.d/2),fromLane:true});
    }
    for(const {start,edge,fromLane} of starts){
      const [x,z]=edge,depth=z-beach(x);
      if(depth<5||depth>54)continue;
      // Take a short diagonal from the garden gate to the beach. The shore
      // itself determines the end, keeping beach access out of private plots.
      const endX=x+depth*(b.i%2 ? -.38 : .42),endZ=beach(endX);
      const distance=Math.hypot(endX-x,endZ-z);
      if(distance>58||distance<4)continue;
      let accessible=true;
      for(let d=4.5;d<=distance;d+=2){
        if(!free(x+(endX-x)*d/distance,z+(endZ-z)*d/distance,1.45)){accessible=false;break;}
      }
      if(accessible)candidates.push({x:endX,points:fromLane?[start,edge,[endX,endZ]]:[edge,[endX,endZ]],
        step:b.step,block:b.id,fromLane,score:distance*.45+(b.ward==='village'?-6:0)});
    }
  }
  let best=null;
  for(const a of candidates)for(const b of candidates){
    const span=b.x-a.x;
    if(a.block===b.block||span<36||span>165)continue;
    const score=a.score+b.score+Math.abs(span-105)*.085;
    if(best&&score>=best.score)continue;
    const n=Math.ceil(span/3.8),points=[];
    for(let i=0;i<=n;i++){
      const x=a.x+span*i/n,z=beach(x);
      if(!free(x,z,1.65))break;
      points.push([x,z]);
    }
    if(points.length===n+1)best={a,b,score,line:surveyLine(points)};
  }
  if(!best)return null;
  const entries=[best.a,best.b].map(({points,step,block,fromLane})=>({points,step,block,fromLane}));
  return {line:best.line,entries,step:Math.max(...entries.map(e=>e.step))};
}

export function drawShoreWalk(m,walk){
  const {line,entries}=walk;
  const claim=pavingCoverage();
  ribbon(m,line.points,.22,.071,'#ae9f80',-1.39,claim);
  ribbon(m,line.points,2.95,.071,'#d5c8ac',0,claim);
  for(const e of entries)ribbon(m,e.points,e.fromLane?1.52:1.85,.071,'#c7bca1',0,claim);
  for(let d=10,i=0;d<line.length-5;d+=17,i++){
    const [x,z]=streetSample(line,d,1.15),[tx,tz]=streetSample(line,d+.2,1.15),yaw=Math.atan2(tx-x,tz-z);
    m.box(x,.49,z,.45,.16,1.9,'#997b60',yaw);m.box(x,.24,z,.28,.47,1.55,'#797c71',yaw);
    if(i%2===0){
      const [px,pz]=streetSample(line,d+3,1.72);tree(m,px,pz,.95);
    }
  }
}
