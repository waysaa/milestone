import {timetable} from './timetable.js';
import {surveyedRoute} from './surveyed-route.js';
import {originalChannel} from './river-survey.js';
import region from './region.json' with {type:'json'};
import {fairRailAlignment} from './rail-circuits.js';
import {railDirection,railGrade,railLink,railRadius,railSpan} from './rail-links.js';
import stockBounds from './footprints.json' with {type:'json'};
import processBounds from './process-footprints.json' with {type:'json'};
import {overlaps} from './factory-estates.js';

const productionLines = [
  [['coal_screen','分层筛煤车间'],['coal_battery','精煤配仓塔群'],['coal_tipple','斜桥装煤楼']],
  [['textile_card','锯齿顶梳棉厅'],['textile_bleach','木槽漂染场'],['textile_press','棉包装压棚']],
  [['power_intake','三管循环泵站'],['power_turbine','开放式汽机厅'],['power_switch','高架母线配电场']],
  [['glass_batch','玻璃配料筒仓'],['glass_lehr','连续退火窑廊'],['glass_crating','玻璃木箱包装场']],
  [['loco_roundhouse','扇形轮修机库'],['loco_wheel','轮对加工间'],['loco_lift','机车锅炉吊装架']],
  [['coke_quench','木格熄焦塔'],['coke_columns','煤气洗涤塔群'],['coke_tank','焦油转装罐场']],
];

// Coordinates are survey metres. Each station owns one product stage, a rail
// platform and its storage apron. Tracks meet only at the declared junctions.
export const industrialLayouts = [
  {
    name:'沿河串厂', nodes:{a:[-58,-222],b:[-56,-285],c:[-48,-354]},
    edges:[['a','b',[[-70,-246],[-69,-266]]],['b','c',[[-65,-311],[-59,-334]]]],
    trip:['a','b','c','b','a'], sidings:[['b',[[-39,-299],[-23,-321]]]],
    dock:'c', aprons:[[-1,0],[-1,0],[-1,0]], road:[[-21,-168],[-27,-202]]
  },
  {
    name:'跨河双核',nodes:{a:[-104,-249],b:[170,-249],c:[161,-338]},
    edges:[['a','b',[[-65,-249],[5,-255],[89,-255],[137,-249]]],['b','c',[[186,-273],[184,-309]]]],
    trip:['a','b','c','b','a'],sidings:[['a',[[-132,-259],[-158,-274]]],['b',[[151,-264],[126,-277]]]],
    dock:'c',aprons:[[0,-1],[0,1],[1,0]],road:[[94,-139],[106,-165],[116,-213]]
  },
  {
    name:'扇形编组场',nodes:{a:[-214,-284],b:[-51,-237],c:[-50,-334],j:[-137,-282]},
    edges:[['a','j',[]],['j','b',[[-106,-270],[-81,-252]]],['j','c',[[-105,-292],[-76,-319]]]],
    trip:['a','j','b','j','a','j','c','j','a'],sidings:[['j',[[-106,-282],[-77,-282],[-50,-283]]],['j',[[-104,-286],[-76,-292],[-50,-298]]]],
    dock:'c',aprons:[[0,-1],[0,1],[0,-1]],road:[[-94,-155],[-91,-188],[-100,-209]]
  },
  {
    name:'船闸内港',nodes:{a:[-46,-214],b:[-101,-284],c:[-30,-339],j:[-5,-277]},
    edges:[['a','b',[[-75,-225],[-99,-247]]],['b','c',[[-99,-318],[-74,-337]]],
      ['c','j',[[-7,-332],[-5,-307]]],['j','a',[[-6,-249],[-21,-225]]]],
    trip:['a','b','c','j','a'],sidings:[['b',[[-121,-296],[-136,-315]]]],
    dock:'j',aprons:[[-1,0],[-1,0],[0,-1]],road:[[-24,-167],[-43,-183]]
  }
];

export function mixIndustry(n){
  n=Math.imul(n^(n>>>16),0x21f0aaad);
  n=Math.imul(n^(n>>>15),0x735a2d97);
  return (n^(n>>>15))>>>0;
}
export const industrialTopology=seed=>mixIndustry(seed^0xd9ae21c3)%industrialLayouts.length;
const unit=(a,b)=>{const length=Math.hypot(a,b);return [a/length,b/length];};
const clamp=t=>Math.min(1,Math.max(0,t));
const smooth=t=>{const f=clamp(t);return f*f*(3-2*f);};

// The new southern factories are terraced on the river plain. Feather only the
// distant valley slope; the canal cut and the northern hill profiles retain relief.
export function worksClearance(x,y){
  return smooth((-y-186)/36)*smooth((y+439)/45)*smooth((342-Math.abs(x-12))/60);
}
export function surveyedGround(x,y){
  const shoulder=Math.max(0,Math.abs(y)-8*Math.sin(x*.019)-5*Math.sin(x*.041)-230);
  const saddle=smooth((Math.abs(x-originalChannel(y))-12)/62);
  return saddle*(17*(1-Math.exp(-shoulder*.013))+(7+3*Math.cos(x*.018))*Math.sin(shoulder*.032)**2*Math.min(1,shoulder/32));
}

function fillet(points){
  const out=[points[0]];
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],b=points[i],c=points[i+1];
    const first=Math.hypot(b[0]-a[0],b[1]-a[1]),last=Math.hypot(c[0]-b[0],c[1]-b[1]);
    const r=Math.min(14,first*.35,last*.35),p=b.map((v,j)=>v+(a[j]-v)*r/first),q=b.map((v,j)=>v+(c[j]-v)*r/last);
    for(let j=0;j<=8;j++){
      const t=j/8,u=1-t;out.push(p.map((v,k)=>u*u*v+2*u*t*b[k]+t*t*q[k]));
    }
  }
  return [...out,points.at(-1)];
}
function sampleTrack(points,map,height){
  const result=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dist=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.ceil(dist/2);
    for(let j=0;j<steps;j++){
      const x=a[0]+(b[0]-a[0])*j/steps,y=a[1]+(b[1]-a[1])*j/steps;
      result.push([...map(x,y),height(x,y)]);
    }
  }
  const end=points.at(-1);result.push([...map(...end),height(...end)]);return result;
}
function lengthTable(points){
  let last=0;
  return points.map((p,i)=>i?(last+=Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1])):0);
}
function withDeparture(points,direction){
  let distance=0,best,score=-Infinity;
  function consider(i,tangent,reach,arrival,cost){
    const lead=railLink(points[0],points[i],direction,tangent,reach,arrival);
    const sample=i+1<points.length?[...lead,points[i+1]]:lead;
    const radius=Math.min(...sample.slice(1,-1).map((p,j)=>railRadius(sample[j],p,sample[j+2])));
    const fit=radius<14?radius-100:Math.min(radius,32)-cost;
    if(fit>score){best=[...lead,...points.slice(i+1)];score=fit;}
  }
  for(let i=1;i+1<points.length;i++){
    distance+=railSpan(points[i-1],points[i]);
    if(distance<14)continue;
    if(distance>75)break;
    const tangent=railDirection(points[i-1],points[i+1]);
    const span=railSpan(points[0],points[i]);
    for(const handle of [.33,.46,.59])consider(i,tangent,span*handle,span*.38,distance*.06);
  }
  const last=points.length-1,span=railSpan(points[0],points[last]);
  const target=railDirection(points[0],points[last]),angle=Math.atan2(target[1],target[0]);
  for(const turn of [0,.36,-.36,.72,-.72,1.08,-1.08,1.44,-1.44,1.8,-1.8]){
    const tangent=[Math.cos(angle+turn),Math.sin(angle+turn)];
    for(const reach of [.33,.50,.68,.88])for(const arrival of [.33,.54]){
      consider(last,tangent,span*reach,span*arrival,span*.03+4+Math.abs(turn));
    }
  }
  return best??points;
}
function boxAt(x,y,angle,bounds){
  const c=Math.cos(angle),s=Math.sin(angle);
  const [l,b,r,t]=bounds,u=(l+r)/2,v=(b+t)/2;
  return {x:x+c*u-s*v,y:y+s*u+c*v,c,s,w:(r-l)/2,h:(t-b)/2};
}
function corridor(points,width){
  return points.slice(1).map((b,i)=>{
    const a=points[i],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
    return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,c:dx/d,s:dy/d,w:d/2,h:width};
  });
}

export function surveyProcessDistricts(plan,industries,primary,alternate){
  const {map,pose,seed,version}=plan,kind=industrialTopology(seed),base=industrialLayouts[kind];
  const keepV7Plots=version>=7;
  let design=base;
  if(keepV7Plots&&kind===3)design={...base,edges:base.edges.slice(0,3),trip:['a','b','c','b','a']};
  let state=mixIndustry(seed^0x54c7261);
  const random=()=>mixIndustry(state=(state+0x9e3779b9)>>>0)/4294967296;
  const scaleX=.88+random()*.25,scaleY=.90+random()*.18,deltaX=(random()-.5)*12,deltaY=(random()-.5)*9;
  // Stretch the western and eastern plains independently of the surveyed banks.
  const chart=([x,y])=>[48+(x-48)*scaleX+deltaX,-282+(y+282)*scaleY+deltaY];
  const nodes=Object.fromEntries(Object.entries(design.nodes).map(([key,p])=>[key,chart(p)]));
  const bridgeHeight=(x,y)=>kind===1&&!keepV7Plots?.67+3.35*smooth((81-Math.abs(x-originalChannel(y)))/51):.67;
  const surveyedEdges=design.edges.map(([a,b,via])=>{
    const raw=fillet([nodes[a],...via.map(chart),nodes[b]]);
    return {a,b,raw,points:sampleTrack(raw,map,bridgeHeight)};
  });
  const surveyedSidings=design.sidings.map(([start,via])=>sampleTrack(fillet([nodes[start],...via.map(chart)]),map,bridgeHeight));
  const edges=surveyedEdges.map(e=>({...e,points:fairRailAlignment(e.points,keepV7Plots?14:4)}));
  if(keepV7Plots){
    const [first,second,third]=edges;
    const incoming=railDirection(first.points.at(-2),first.points.at(-1));
    if(kind===1){
      second.points=withDeparture(second.points,incoming);
      const [riverX]=map(originalChannel(nodes.a[1]),nodes.a[1]);
      const mid=first.points.reduce((best,p,i)=>Math.abs(p[0]-riverX)<Math.abs(first.points[best][0]-riverX)?i:best,0);
      const metres=lengthTable(first.points),span=17;
      first.points=first.points.map(([x,y],i)=>{
        const side=i<mid?metres[mid]:metres.at(-1)-metres[mid];
        const run=Math.min(84,side-span);
        const approach=1-Math.max(0,Math.abs(metres[i]-metres[mid])-span)/Math.max(1,run);
        return [x,y,.67+3.35*railGrade(clamp(approach))];
      });
    }else if(kind===2){
      const [a,b]=[second,third].map(e=>railDirection(e.points[0],e.points.at(-1)));
      const heading=unit(incoming[0]+(a[0]+b[0])*.58,incoming[1]+(a[1]+b[1])*.58);
      first.points=withDeparture(first.points.slice().reverse(),heading.map(v=>-v)).reverse();
      second.points=withDeparture(second.points,heading);
      third.points=withDeparture(third.points,heading);
    }else{
      const onward=railDirection(second.points[0],second.points[1]);
      const heading=unit(incoming[0]+onward[0],incoming[1]+onward[1]);
      first.points=withDeparture(first.points.slice().reverse(),heading.map(v=>-v)).reverse();
      second.points=withDeparture(second.points,heading);
      if(third){
        const arrive=railDirection(second.points.at(-2),second.points.at(-1));
        third.points=withDeparture(third.points,arrive.map(v=>-v));
      }
    }
  }
  const sidings=surveyedSidings.map((p,i)=>{
    const path=fairRailAlignment(p,keepV7Plots?12:4);
    if(!keepV7Plots)return path;
    const [node]=design.sidings[i],towards=railDirection(path[0],path.at(-1));
    const directions=edges.filter(e=>e.a===node||e.b===node).map(e=>e.a===node?
      railDirection(e.points[0],e.points[1]):railDirection(e.points.at(-1),e.points.at(-2)));
    const heading=directions.flatMap(d=>[d,d.map(v=>-v)]).sort((a,b)=>
      (b[0]-a[0])*towards[0]+(b[1]-a[1])*towards[1])[0];
    return withDeparture(path,heading);
  });
  // Facility placement still uses the v7 survey below. The motor and its
  // freight use the original routes, including the full lock-basin circuit.
  const runningHeight=(x,y)=>kind===1?.67+3.35*smooth((81-Math.abs(x-originalChannel(y)))/51):.67;
  const runningEdges=keepV7Plots?base.edges.map(([a,b,via])=>{
    const raw=fillet([nodes[a],...via.map(chart),nodes[b]]);
    return {a,b,raw,points:fairRailAlignment(sampleTrack(raw,map,runningHeight))};
  }):edges;
  const runningSidings=keepV7Plots?base.sidings.map(([start,via])=>
    fairRailAlignment(sampleTrack(fillet([nodes[start],...via.map(chart)]),map,runningHeight))):sidings;
  const sections=new Map();
  for(const edge of runningEdges){sections.set(edge.a+edge.b,edge.points);sections.set(edge.b+edge.a,edge.points.slice().reverse());}
  const route=[],calls=[0],callNodes=[base.trip[0]];
  const reversal=[base.trip[1]===base.trip.at(-2)];
  let mileage=0;
  for(let i=1;i<base.trip.length;i++){
    const key=base.trip[i],next=sections.get(base.trip[i-1]+key);
    for(const p of (i===1?next:next.slice(1))){
      if(route.length)mileage+=Math.hypot(p[0]-route.at(-1)[0],p[1]-route.at(-1)[1]);
      route.push(p);
    }
    // At a stub the two-cab flat motor stops before its other cab takes over.
    if(key!=='j'){
      calls.push(mileage);callNodes.push(key);
      reversal.push(base.trip[i-1]===(base.trip[i+1]??base.trip[1]));
    }
  }
  const track=surveyedRoute(route),schedule=timetable(calls,4.2,8,2);
  // The same body runs backwards after the driver changes cabs at a stub.
  let facing=1;
  const headings=schedule.sections.map((section,i)=>{
    if(i&&reversal[i])facing*=-1;
    return {facing,low:reversal[i]?section.a:-Infinity,high:reversal[i+1]?section.b:Infinity};
  });
  function service(time){
    const trip=schedule.at(time),d=trip.distance;
    const {facing,low,high}=headings[trip.index];
    const p=track.point(d),front=track.point(Math.min(high,d+2.8),true),back=track.point(Math.max(low,d-2.8),true);
    return {...p,...trip,angle:Math.atan2(facing*(front.y-back.y),facing*(front.x-back.x)),from:callNodes[trip.index],to:callNodes[trip.index+1]};
  }
  const items=new Map(plan.items.map(it=>[it.key,it]));
  let nextId=400;
  function register(key,name,group,constructionKind,extra={}){
    if(!items.has(key)){
      const item={key,id:nextId++,name,group,constructionKind,ward:design.name,places:[],wards:{},detail:name,...extra};
      items.set(key,item);plan.items.push(item);
    }
    return items.get(key);
  }
  const parts=[],works=[],stops={},waterfront=[],aprons=[];
  function place(item,p,angle,zone,z=0){
    const index=item.places.length,id=item.key+'/'+index;
    item.places.push([...p,z,angle*180/Math.PI]);item.wards[index]=zone;
    parts.push(id);return id;
  }
  const loading=register('process_platform','专线转运货台','铁路','building');
  const motor=register('process_motor','双端蓄电货运电车','轨道车辆','vehicle',{service:'processMotor'});
  const cargo=register('process_shipment','专线'+plan.rail.cargoName,'货物','goods',{service:'processShipment'});
  const hoist=register('process_hoist','厂际跨线装卸天车','机械','equipment');
  const lighter=register('process_lighter','厂港短途货驳','水运','vessel',{service:'processBoat',template:'river_lighter'});
  const quay=register('process_quay','工业驳运栈埠','水运','dock');
  const bounds={...stockBounds,...processBounds};
  const reserved=(keepV7Plots?edges:surveyedEdges).map(e=>e.points)
    .concat(keepV7Plots?sidings:surveyedSidings).flatMap(line=>corridor(line,2.45));
  const dockY=nodes[design.dock][1],bank=kind===1?1:-1;
  const dockRows=kind===3?[-21,5,31]:[0];
  const firstDock=[originalChannel(dockY)+bank*14,dockY+dockRows[0]];
  const target=nodes[kind===1?'b':'a'];
  const roadStart=region.edges.flatMap(e=>e.points).reduce((near,p)=>
    Math.hypot(p[0]-design.road[0][0],p[1]-design.road[0][1])<Math.hypot(near[0]-design.road[0][0],near[1]-design.road[0][1])?p:near);
  const lane=sampleTrack(fillet([roadStart,...design.road.slice(1),target]),map,()=>.10);
  const approach=sampleTrack([nodes[design.dock],firstDock],map,()=>.10);
  const haulRoads=[];
  for(const edge of surveyedEdges){
    if(kind===1&&edge.a==='a')continue;
    const line=edge.points.map((p,i,rows)=>{
      const previous=rows[Math.max(0,i-1)],next=rows[Math.min(i+1,rows.length-1)];
      const [dx,dy]=unit(next[0]-previous[0],next[1]-previous[1]);
      return [p[0]-dy*7.6,p[1]+dx*7.6,.11];
    });
    haulRoads.push(line);
  }
  for(const path of [lane,approach,...haulRoads])reserved.push(...corridor(path,2.1));
  const structures=[];
  for(const item of plan.items){
    if(item.service||item.group==='人物'||item.key==='tree')continue;
    for(const [x,y,,angle=0,scale=1] of item.places){
      if(y>-175)continue;
      const p=pose({x,y,angle:angle*Math.PI/180});
      structures.push(boxAt(p.x,p.y,p.angle,bounds[item.key].map(v=>v*scale)));
    }
  }
  function clearSite(key,origin,direction,heading,dist,along=0){
    const normal=[-direction[1],direction[0]],foot=bounds[key];
    for(const shift of [0,4,-4,9,-9,16,-16,23,-23,34,-34,48,-48]){
      for(let ext=0;ext<=48;ext+=3){
        const x=origin[0]+direction[0]*(dist+ext)+normal[0]*(along+shift);
        const y=origin[1]+direction[1]*(dist+ext)+normal[1]*(along+shift);
        if(y>-195||Math.abs(x-originalChannel(y))<23||Math.sign(x-48)!==Math.sign(origin[0]-48))continue;
        const p=pose({x,y,angle:heading}),box=boxAt(p.x,p.y,p.angle,foot);
        if(reserved.some(b=>overlaps(b,box,.4))||structures.some(b=>overlaps(b,box,1.1)))continue;
        const waterSamples=[-box.w,0,box.w].flatMap(u=>[-box.h,0,box.h].map(v=>[p.x+box.c*u-box.s*v,p.y+box.s*u+box.c*v]));
        if(waterSamples.some(([wx,wy])=>{
          const [u,v]=plan.unmap(wx,wy,[x,y]);
          if(Math.abs(u-originalChannel(v))<11)return true;
          const z=(surveyedGround(u,v)+plan.river.relief(u,v))*(1-worksClearance(u,v));
          return z>.22;
        }))continue;
        structures.push(box);aprons.push({box,key,raw:[x,y]});return [x,y];
      }
    }
  }
  function factorySite(key,start,preferred,distance,along=0){
    for(const turn of [0,Math.PI/2,-Math.PI/2,Math.PI,Math.PI/4,-Math.PI/4]){
      const theta=Math.atan2(preferred[1],preferred[0])+turn,dir=[Math.cos(theta),Math.sin(theta)],heading=theta-Math.PI/2;
      const site=clearSite(key,start,dir,heading,distance,along);
      if(site)return {site,heading};
    }
  }
  for(const [i,node] of ['a','b','c'].entries()){
    const start=nodes[node],dir=design.aprons[i],heading=Math.atan2(dir[1],dir[0])-Math.PI/2;
    const zone=design.name+' · '+['原料站','加工站','成品站'][i];
    const branch=edges.find(e=>e.a===node||e.b===node);
    const arrival=branch.a===node?branch.raw[1]:branch.raw.at(-2);
    const tangent=unit(arrival[0]-start[0],arrival[1]-start[1]),railAngle=Math.atan2(tangent[1],tangent[0]);
    const normal=[-tangent[1],tangent[0]],side=normal[0]*dir[0]+normal[1]*dir[1]>=0?1:-1;
    const [sx,sy]=map(...start),next=map(...arrival),[vx,vy]=unit(next[0]-sx,next[1]-sy);
    const wx=sx+9*vx-side*vy*4.9,wy=sy+9*vy+side*vx*4.9;
    const platform=plan.unmap(wx,wy,start),front=plan.unmap(wx+vx*.25,wy+vy*.25,platform);
    const angle=Math.atan2(front[1]-platform[1],front[0]-platform[0]);
    const platformId=place(loading,platform,angle,zone);
    const pp=pose({x:platform[0],y:platform[1],angle});
    structures.push(boxAt(pp.x,pp.y,pp.angle,bounds.process_platform));
    const gantry=node==='b'?null:place(hoist,start,railAngle+(side<0?Math.PI:0),zone);
    const [key,name]=productionLines[primary][i];
    const factory=register(key,name,'工矿','building');
    const selected=factorySite(key,start,dir,22);
    if(!selected)throw Error('缺少生产用地 '+seed+' '+key);
    const {site:at}=selected;
    const factoryId=place(factory,at,selected.heading,zone);works.push(factoryId);
    const companion=productionLines[alternate][(i+1)%3];
    const companionSite=factorySite(companion[0],start,dir,29,35*(i%2?1:-1));
    if(companionSite){
      const other=register(...companion,'工矿','building');
      works.push(place(other,companionSite.site,companionSite.heading,zone));
    }
    const supporting=[industries[primary].partners[0],industries[primary].partners[3],industries[alternate].partners[4],
      industries[primary].partners[5],'freight_canopy','watercrane','signal','handtruck'];
    for(const [j,part] of supporting.entries()){
      const offset=22+Math.floor(j/3)*22,along=(j%3-1)*30;
      const site=clearSite(part,start,dir,heading,offset,along);
      if(site)place(items.get(part),site,heading,zone);
    }
    stops[node]={zone,site:at,node:start,platform:platformId,factory:factoryId,gantry,
      stock:[sx-side*vy*4.9,sy+side*vx*4.9,1.38],anchor:[sx,sy,bridgeHeight(...start)],facing:heading};
  }
  for(const offset of dockRows){
    const raw=[originalChannel(dockY+offset)+bank*9.75,dockY+offset];
    const [ax,ay]=map(...raw),[bx,by]=map(raw[0],raw[1]+.5);
    const worldYaw=Math.atan2(by-ay,bx-ax)+(bank<0?Math.PI:0);
    const berth=place(quay,raw,Math.PI/2+(bank<0?Math.PI:0),design.name+'驳船泊位');
    waterfront.push({id:berth,raw,center:[ax,ay],yaw:worldYaw});
  }
  const barge=planBarge(plan,waterfront[0],bank,kind===3);
  const home=barge.at(0),boatId=place(lighter,plan.unmap(home.x,home.y,waterfront[0].raw),0,design.name,-2.66);
  const motorId=place(motor,nodes.a,0,design.name,.67),cargoId=place(cargo,plan.unmap(...stops.a.stock.slice(0,2),nodes.a),0,design.name,1.38);
  function freight(time,ready){
    const train=service(ready?time:0);
    const pickup=train.index===0;
    const waiting=!ready||train.stopped&&pickup&&train.stopTime<1.6;
    const handoff=train.stopped&&(pickup||train.from==='c');
    let ratio=train.from==='c'?1:0;
    if(handoff)ratio=pickup?smooth((train.stopTime-1.6)/3.3):1-smooth((train.stopTime-.4)/3.3);
    const index=callNodes.indexOf('c');
    const loaded=train.index<index;
    if(waiting||handoff){
      const p=stops[waiting?'a':train.from].stock,k=waiting?0:ratio;
      return {...train,x:p[0]+(train.x-p[0])*k,y:p[1]+(train.y-p[1])*k,
        z:p[2]+(train.z+1.22-p[2])*k+.7*Math.sin(k*Math.PI),visible:true};
    }
    if(loaded)return {...train,z:train.z+1.22,visible:true};
    const p=stops.c.stock;return {...train,x:p[0],y:p[1],z:p[2],visible:true};
  }

  const bridge=kind===1?runningEdges[0].points.filter(p=>p[2]>3.97):[];
  const maxX=Math.max(...route.map(p=>p[0])),minX=Math.min(...route.map(p=>p[0]));
  const maxY=Math.max(...route.map(p=>p[1])),minY=Math.min(...route.map(p=>p[1]));
  const center=[(maxX+minX)/2,(maxY+minY)/2];
  return {kind,name:design.name,nodes,edges:runningEdges,sidings:runningSidings,reservedTracks:keepV7Plots?{edges,sidings}:null,bridge,parts,works,stops,waterfront,lane,approach,haulRoads,aprons,clearances:reserved,barge,boatId,center,
    span:Math.max(118,maxX-minX+82,maxY-minY+74),motorId,cargoId,service,freight,period:schedule.duration,primary,alternate};
}

// Use the actual surveyed channel at every row. A natural bar can divide it
// into two passages; the short-haul lighter keeps to the quay's own side.
function planBarge(plan,berth,bank,hasLock){
  const from=berth.raw[1],to=-168,start=Math.min(from,to);
  const rows=plan.river.islands;
  function waterEdge(y){
    const x=originalChannel(y);
    const near=plan.map(x+bank*9.7,y)[0],far=plan.map(x-bank*9.7,y)[0];
    let reach=Math.abs(near-far);
    for(const island of rows){
      if(y<island[0].y||y>island.at(-1).y)continue;
      const i=island.findIndex(row=>row.y>=y),a=island[Math.max(0,i-1)],b=island[i];
      const f=(y-a.y)/(b.y-a.y||1),edge=(a.x+bank*a.radius)*(1-f)+(b.x+bank*b.radius)*f;
      reach=Math.min(reach,Math.abs(near-plan.map(edge,y)[0]));
    }
    return {near,reach};
  }
  const width=14,lockY=hasLock?from+27:null;
  const waterside=(y,offset)=>{
    const {near}=waterEdge(y);return [near-bank*offset,y];
  };
  const row=(y,lane)=>{
    const {near,reach}=waterEdge(y);
    const offset=hasLock&&Math.abs(y-lockY)<35?7+lane*2:
      Math.min(7,reach*.36)+lane*Math.min(3.3,reach*.11);
    return [near-bank*offset,y,-2.66];
  };
  const points=[];
  const midpoint=(a,b)=>a.map((v,j)=>(v+b[j])/2);
  const bend=(y,sign)=>{
    const a=row(y,-1),b=row(y,1),mid=midpoint(a,b),r=Math.abs(a[0]-b[0])/2;
    for(let i=0;i<=24;i++){
      const theta=Math.PI*i/24,pos=sign>0?theta:Math.PI-theta;
      points.push([mid[0]+(a[0]-mid[0])*Math.cos(pos),y+sign*r*Math.sin(theta),-2.66]);
    }
  };
  for(let y=start;y<to;y++)points.push(row(y,-1));
  bend(to,1);
  for(let y=to-1;y>start;y--)points.push(row(y,1));
  bend(start,-1);
  points.push(points[0]);
  const mileage=lengthTable(points),length=mileage.at(-1);
  const landing=Math.min(10,length*.08),upstream=mileage[Math.floor(to-start)];
  const schedule=timetable([landing,upstream,length+landing],1.75,9,2.4);
  const waterway=surveyedRoute(points);
  function at(time){
    const call=schedule.at(time);
    return {...waterway.sample(call.distance,true),...call};
  }
  let lock;
  if(hasLock){
    const walls=Array.from({length:36},(_,i)=>waterside(lockY+i-17.5,width));
    const gates=[-12,12].map(offset=>[waterside(lockY+offset,.1),waterside(lockY+offset,width)]);
    lock={walls,gates,center:waterside(lockY,width/2)};
  }
  return {points,at,lock,period:schedule.duration};
}
