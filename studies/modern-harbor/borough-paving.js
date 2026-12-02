import {pavingCoverage} from '../creek-hamlet/source/paved-strip.js';
import {junctionPaving,ribbon} from './survey.js';
import {tree} from './planting.js';
import {onBlock,lanePoints,streetSample,streetTypes,nearestOnStreet} from './borough-streets.js';

const stone='#c8c4b4',gravel='#c3b497',brick='#ab9781',lawn='#9fae83';
const doors=new WeakMap(),marketFronts=new WeakMap();

// Entrances are laid out before public paving. Keep avenue trees and seats
// out of both front-door paths and the passages shared by several households.
function reserveEntry(street,at){
  if(!street?.type)return;
  let entries=doors.get(street);
  if(!entries){entries=[];doors.set(street,entries);}
  if(!entries.some(p=>Math.hypot(at[0]-p[0],at[1]-p[1])<.1))entries.push(at);
}
function clearEntry(street,point,clearance){
  return !doors.get(street)?.some(p=>Math.hypot(point[0]-p[0],point[1]-p[1])<clearance);
}
function section(street,start,end,offset=0){
  const points=[streetSample(street,start,offset)];
  for(const d of street.measure)if(d>start+.01&&d<end-.01)points.push(streetSample(street,d,offset));
  points.push(streetSample(street,end,offset));return points;
}
export function boroughGround(m,b){
  if(b.squareSide!==undefined&&(b.gathering||b.civic==='market')){
    const street=b.streetSides[b.squareSide];
    marketFronts.set(street,Math.max(b.step,marketFronts.get(street)??0));
  }
  for(const side of b.plantedSides){
    const s=b.streetSides[side],village=b.ward==='village',villas=b.ward==='villas';
    const variation=(b.i*3+b.j+side)%5,mid=s.length*(.36+.065*variation);
    const half=Math.min(s.length*.26,village?9:6);
    ribbon(m,section(s,mid-half,mid+half),village?3.25:2.15,.017,village?lawn:'#a4b08a');
    if(villas){
      // A low garden wall and a specimen tree frame the opening between villas.
      const a=streetSample(s,mid-half),z=streetSample(s,mid+half*.30);
      const yaw=Math.atan2(z[0]-a[0],z[1]-a[1]);
      m.box((a[0]+z[0])/2,.27,(a[1]+z[1])/2,.44,.54,Math.hypot(z[0]-a[0],z[1]-a[1]),'#b7ae97',yaw);
    }
    const count=village?3+variation%2:villas?1:2;
    for(let i=0;i<count;i++){
      const t=count===1?.64:(i+.5)/count;
      const [x,z]=streetSample(s,mid-half+2*half*t,(i%2-.5)*(village?1.65:.7));
      tree(m,x,z,.80+(variation+i*2)%5*.085);
    }
  }
  if(!b.lane)return;
  const points=lanePoints(b),alongX=b.lane==='x';
  for(const [i,side] of (alongX?[3,1]:[2,0]).entries()){
    const s=b.streetSides[side],edge=points[i?points.length-1:0];
    const inner=points[i?points.length-2:1],profile=streetTypes[s.type];
    if(!profile)continue;
    const d=Math.hypot(edge[0]-inner[0],edge[1]-inner[1]),verge=Math.min(d,profile.width/2+profile.walk);
    reserveEntry(s,[edge[0]+(inner[0]-edge[0])*verge/d,edge[1]+(inner[1]-edge[1])*verge/d]);
  }
}
export function gateAccess(m,b,lot,gate){
  if(!gate)return;
  const onLane=lot.onLane??Boolean(b.lane);
  const street=onLane?{points:lanePoints(b)}:b.streetSides[lot.front];
  const p=nearestOnStreet(street,...gate),profile=streetTypes[street.type];
  const stop=profile?profile.width/2+profile.walk*.55:.52;
  const t=Math.min(1,stop/(p.dist||1));
  const landing=[p.x+(gate[0]-p.x)*t,p.z+(gate[1]-p.z)*t];
  reserveEntry(street,landing);
  if(p.dist>stop)ribbon(m,[gate,landing],1.04,.050,b.ward==='town'?stone:gravel);
}
function bench(m,x,z,yaw,y){
  m.box(x,y+.47,z,.56,.14,1.90,'#a58466',yaw);
  for(const s of [-.68,.68])m.box(x+s*Math.sin(yaw),y+.22,z+s*Math.cos(yaw),.42,.43,.15,'#75817a',yaw);
}
function pathTerrace(m,s,streetAtEnd,atStart,claim){
  const profile=streetTypes[streetAtEnd.type];
  const clearance=profile.width/2+profile.walk+1.0,sign=atStart?1:-1;
  if(s.length<2*clearance+8)return;
  const d=atStart?clearance:s.length-clearance;
  const side=(Math.abs(Math.round(s.ax+s.bz))%2?1:-1);
  const [x,z]=streetSample(s,d+sign*1.9,side*1.75);
  if(!clearEntry(s,[x,z],2.5))return;
  // A small stone landing on the pedestrian side of the junction leaves the
  // through path clear. Its short seat faces the shared walking route.
  const first=Math.min(d,d+4.1*sign),last=Math.max(d,d+4.1*sign);
  ribbon(m,section(s,first,last,side*1.04),2.40,.065,stone,0,claim);
  const [tx,tz]=streetSample(s,d+sign*2.2,side*1.75);
  bench(m,x,z,Math.atan2(tx-x,tz-z),.072);
}
function turningCourt(m,s,atStart){
  const end=s.points[atStart?0:s.points.length-1],inner=streetSample(s,atStart?4:s.length-4);
  const dx=end[0]-inner[0],dz=end[1]-inner[1],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
  const yaw=Math.atan2(ux,uz),x=end[0]-.40*ux,z=end[1]-.40*uz;
  // Keep the terminal as a small paved forecourt. The parallel edges provide
  // a readable end to a short street and room for the actual turning vehicle.
  m.box(x,.096,z,5.65,.156,6.0,'#c4b9a2',yaw);
  m.box(x,.134,z,4.90,.145,5.55,brick,yaw);
}
export function drawBoroughStreets(roads,at,lanes,surfaces){
  const borders=pavingCoverage(),paths=pavingCoverage(),terraces=pavingCoverage();
  const walks=roads.sharedLanes.map(b=>[b.step,()=>ribbon(at(b.step),lanePoints(b),1.52,.041,b.ward==='town'?stone:gravel,0,paths)]);
  const platforms=[];
  for(const [s,step] of roads.footways){
    const m=at(step),p=streetTypes.path;
    walks.push([step,()=>ribbon(m,s.points,p.width,.041,p.color,0,paths)]);
    const approaches=[[s.ax,s.az],[s.bx,s.bz]].map(([x,z])=>{
      const n=roads.nodes.get(x+','+z);
      return n?.links.find(e=>e.street?.type==='close')??n?.links.find(e=>e.street?.type==='avenue');
    });
    const end=approaches.findIndex(Boolean);
    if(end>=0&&Number.isFinite(approaches[end].step)){
      const opens=Math.max(step,approaches[end].step);
      platforms.push([opens,()=>pathTerrace(at(opens),s,approaches[end].street,end===0,terraces)]);
    }
  }
  for(const [,draw] of walks.sort((a,b)=>a[0]-b[0]))draw();
  for(const [,draw] of platforms.sort((a,b)=>a[0]-b[0]))draw();
  for(const e of [...roads.links.values()].sort((a,b)=>a.step-b.step)){
    const s=e.street;if(!s||!Number.isFinite(e.step))continue;
    const m=at(e.step),p=streetTypes[s.type],major=s.type==='avenue';
    const border=major?stone:s.type==='close'?'#c4b9a2':'#b8bba8';
    surfaces.push([e.step,()=>ribbon(m,s.points,p.width+2*p.walk,.138,border,0,borders)],
      [e.step,()=>ribbon(m,s.points,p.width,.192,p.color,0,lanes)]);
    const square=marketFronts.get(s),cross=s.length*.5;
    if(square!==undefined){
      // The market and village green face across one street. Carry their
      // paving across the carriageway at this single busy mid-block crossing.
      const platform=at(Math.max(square,e.step)),outer=p.width+2*p.walk;
      const crossing=pavingCoverage();
      for(const sign of [-1,1]){
        const d=cross+2.53*sign;
        ribbon(platform,section(s,d-.11,d+.11),p.width,.225,'#a99a84',0,crossing);
      }
      ribbon(platform,section(s,cross-2.75,cross+2.75),outer,.225,'#cec0a7',0,crossing);
      ribbon(platform,section(s,cross-3.10,cross+3.10),outer,.225,'#bcaa93',0,crossing);
    }
    if(major){
      for(let d=6;d<s.length-4;d+=7.2){
        if(square!==undefined&&d+2.8>cross-4&&d<cross+4)continue;
        ribbon(m,[streetSample(s,d),streetSample(s,d+2.8)],.13,.216,'#ddd4af');
      }
      // The planted edge belongs to the public sidewalk; the residential side
      // stays open at entrances and at crossings.
      const side=s.ax===s.bx?1:-1,offset=side*(p.width/2+p.walk*.82);
      for(let d=8.2;d<s.length-5;d+=10.8){
        if(square!==undefined&&Math.abs(d-cross)<4.0)continue;
        const point=streetSample(s,d,offset);
        if(!clearEntry(s,point,2.15))continue;
        ribbon(m,section(s,d-.78,d+.78,offset),.45,.174,'#959775');
        tree(m,point[0],point[1],.89,.17);
      }
    }
  }
  for(const n of roads.nodes.values()){
    const edges=n.links.filter(e=>e.street&&Number.isFinite(e.step)).sort((a,b)=>a.step-b.step);
    if(!edges.length)continue;
    const through=edges.filter(e=>e.street.type==='avenue'),branches=edges.filter(e=>e.street.type!=='avenue');
    if(through.length&&branches.length&&edges.length>=3){
      const edge=through[0],s=edge.street,m=at(Math.max(edge.step,branches[0].step));
      const d=edge.a===n?5.2:s.length-5.2;
      for(let offset=-2.7;offset<3;offset+=.77){
        ribbon(m,[streetSample(s,d-.72,offset),streetSample(s,d+.72,offset)],.37,.221,'#dfddc9');
      }
    }
    let width=0;
    for(const e of edges){
      const s=e.street,p=streetTypes[s.type];
      if(p.width<=width)continue;
      const atStart=s.ax===n.x&&s.az===n.z,[x,z]=atStart?s.points[0]:s.points.at(-1);
      const major=s.type==='avenue',m=at(e.step);
      if(edges.length===1&&n.links.length===1&&s.type==='close'){
        turningCourt(m,s,atStart);
      }else{
        surfaces.push([e.step,()=>junctionPaving(m,x,z,p.width/2+p.walk,.138,major?stone:'#b8bba8',borders)],
          [e.step,()=>junctionPaving(m,x,z,p.width/2+.04,.192,p.color,lanes)]);
      }
      width=p.width;
    }
  }
}
