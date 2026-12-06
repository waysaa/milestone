import {courtyardGrowth,occupyExistingCourtyards} from '../courtyard-growth.js';
import {connectEntrances} from '../automatic-roads.js';
import {onPlain} from '../plain-survey.js';
import {hash,random,shuffled} from '../../../src/random.ts';
import {polygonsOverlap,polygonDistance,transformPolygon} from '../../../src/footprints.ts';
import {extendBorough} from './expansion.js';
import {budgets,medievalExtension} from '../budgets.js';
import {insideIsland,distance} from '../streets.js';
import {footprint} from '../footprint.js';
import {selectKit,byId,DOG,HALL,BRIDGE,GATE,DOCK,idFor,recipe,serves} from './catalog.js';
import {riverSurvey,stream,bankWidth,bankDistance} from './river.js';
import {layouts,survey,townOutline} from './survey.js';

export const VERSION=4;
class NoFrontage extends Error {}
const sample=(items,key)=>shuffled(items,hash(key));
function lotsFor(seed,kit){
  const lots=[];
  for(const [group,styles] of Object.entries(kit)){
    const count=(budgets[group][1][2]??0)-(medievalExtension[group]??0);if(!count)continue;
    const repeat=styles.filter(id=>group==='access'?byId.get(id).site==='road':
      ![DOG,HALL,idFor(9),idFor(4),idFor(112),idFor(113)].includes(id)&&!byId.get(id).freight&&byId.get(id).site!=='water');
    const extra=sample(repeat,seed+':repeat:'+group),copies=new Map();
    for(let i=0;i<count;i++){
      const asset=styles[i]??extra[(i-styles.length)%extra.length],copy=(copies.get(asset)??0)+1;
      copies.set(asset,copy);lots.push({asset,id:asset+'~'+copy,copy,group,site:byId.get(asset).site,requires:[]});
    }
  }
  return lots;
}

function streetStrip(a,b,width){
  const len=distance(a,b),dx=width*(b.z-a.z)/len,dz=-width*(b.x-a.x)/len;
  return [{x:a.x+dx,z:a.z+dz},{x:b.x+dx,z:b.z+dz},{x:b.x-dx,z:b.z-dz},{x:a.x-dx,z:a.z-dz}];
}
function parcels(seed,t,s,lots,kit){
  const r=random(hash(seed+':frontages')),occupied=[],courts=[],one=asset=>lots.find(e=>e.asset===asset);
  const spans=s.streets.flatMap(st=>st.points.slice(1).map((b,i)=>streetStrip(st.points[i],b,st.width)));
  const bounds=e=>byId.get(e.asset).bounds;
  function place(e,p,yaw,scale,node,district,approach=s.nodes[node],front=approach){
    const b=bounds(e);
    Object.assign(e,p,{yaw,scale,node,district,approach,front,side:Math.sign(s.nodes[node].z-stream(t,s.nodes[node].x)),
      radius:b?Math.hypot(b[3]-b[0],b[5]-b[2])*scale/2:.7});
  }
  const lotShape=e=>footprint(byId.get(e.asset),e,e.scale,e.yaw);
  function register(e){occupied.push(lotShape(e));}
  const hall=one(HALL),gate=one(GATE),bridge=one(BRIDGE),dog=one(DOG);
  const end=[s.key(-1,0,t.bridgeX),s.key(1,0,t.bridgeX)],near=s.nodes[end[0]],far=s.nodes[end[1]];
  place(bridge,{x:t.bridgeX,z:(near.z+far.z)/2},Math.PI/2,1,end[0],'石桥');
  bridge.ends=end;bridge.span=distance(near,far);bridge.points=[near,far];
  let gatePoint={x:t.bridgeX,z:near.z-2.85},gateYaw=0,gateFront={x:t.bridgeX,z:near.z-2.2};
  if(t.reach===1||t.reach===3){
    // The town gate faces the inland trade road at the edge of the upper ward.
    const lane=s.lanes.get('-1/2'),east=t.ridgeX>0,idx=east?lane.length-4:3;
    s.gateStreetKey=lane[idx];gatePoint=s.nodes[s.gateStreetKey];
    const next=s.nodes[lane[idx+(east?1:-1)]];
    gateYaw=Math.atan2(next.x-gatePoint.x,next.z-gatePoint.z);
    gateFront={x:gatePoint.x+2.5*Math.sin(gateYaw),z:gatePoint.z+2.5*Math.cos(gateYaw)};
  }
  place(gate,gatePoint,gateYaw,.88,s.gateStreetKey,'城门大道',s.nodes[s.gateStreetKey],gateFront);register(gate);
  const walls=lots.filter(e=>e.site==='wall');
  for(const [i,e] of walls.entries()){
    const sign=i%2===0?-1:1,b=bounds(e),len=b[3]-b[0];
    const earlier=walls.slice(0,i).filter((_,j)=>j%2===i%2).reduce((d,v)=>d+bounds(v)[3]-bounds(v)[0],0);
    const along=sign*(5.92*.88+earlier+len/2+.07*(1+Math.floor(i/2)));
    place(e,{x:gate.x+along*Math.cos(gateYaw),z:gate.z-along*Math.sin(gateYaw)},gateYaw,1,s.gateStreetKey,'城墙');register(e);
    e.requires.push(gate.id);
  }
  const plazaFront=s.head(-1,1,s.marketX),plazaBack=s.nodes[s.hallNode];
  const square=[[2,-1],[2,1],[1,1],[1,-1]].map(([row,side])=>{
    const p=s.head(-1,row,s.marketX+side*s.squareWidth);
    return {x:p.x,z:p.z+(row===2?1:-1)};
  });
  const hp={x:s.marketX,z:plazaBack.z-bounds(hall)[5]*1.17-.99};
  place(hall,hp,0,1.17,s.hallNode,'市政广场');hall.forecourt=square;courts.push(square);register(hall);
  // A fountain and trading tables face the two walks at the edge of the square.
  // Their own rewards furnish the square over time, keeping its central axis open.
  const fountain=one('burgh-public-0-1');
  place(fountain,{x:s.marketX,z:plazaFront.z-4.0},0,1,s.key(-1,1,s.marketX),'市政广场');
  fountain.requires.push(hall.id);register(fountain);
  for(const [i,id] of kit.trade.slice(0,3).entries()){
    const e=one(id),right=i===1,x=s.marketX+(right?1:-1)*(s.squareWidth-1.9);
    const row=i===2?2:1,keys=s.lanes.get('-1/'+row);
    const node=keys.reduce((a,b)=>Math.abs(s.nodes[a].x-x)<Math.abs(s.nodes[b].x-x)?a:b);
    const approach=s.nodes[node],dir=row===2?1:-1;
    const p={x:approach.x,z:approach.z+dir*3.3},front={x:p.x,z:p.z-dir*1.3};
    const yaw=dir===1?Math.PI:0,shape=footprint(byId.get(e.asset),p,.84,yaw);
    if(occupied.some(poly=>polygonsOverlap(shape,poly,.28))||spans.some(st=>polygonsOverlap(st,shape,.08)))continue;
    place(e,p,yaw,.84,node,'广场边市',approach,front);
    e.requires.push(hall.id);register(e);
  }
  const arrival=[...s.lanes.get('-1/0')].sort((a,b)=>distance(s.nodes[a],s.camp)-distance(s.nodes[b],s.camp));
  for(const node of arrival){
    const p=s.nodes[node],camp={x:p.x+.66,z:p.z+.25},shape=footprint(byId.get(DOG),camp,1,0);
    if(occupied.some(poly=>polygonsOverlap(poly,shape,.55)||polygonDistance(p,poly)<.65))continue;
    place(dog,camp,0,1,node,'城门大道');register(dog);s.campKey=node;s.camp=p;break;
  }
  if(!dog.node)throw new NoFrontage('城门外没有空余的抵达位置');
  const roads=lots.filter(e=>e.site==='road');
  // Partition the surveyed streets into connected-looking local stretches using geographic centres.
  // The near-gate street section always belongs to the opening road reward.
  const sections=s.streets.map(st=>({...st,mid:st.points[Math.floor(st.points.length/2)]}));
  const first=sections.find(st=>st.keys.includes(s.gateStreetKey)&&st.id.includes('-street-'));
  const centers=[first];
  while(centers.length<roads.length){
    const rest=sections.filter(st=>!centers.includes(st));
    const score=st=>Math.min(...centers.map(c=>distance(c.mid,st.mid)+(c.side===st.side?0:30)));
    centers.push(rest.reduce((a,b)=>score(b)>score(a)?b:a));
  }
  const owner=new Map();
  for(const [i,e] of roads.entries()){
    const st=centers[i];
    place(e,st.mid,0,1,st.keys[Math.floor(st.keys.length/2)],st.side===1?'桥外街区':'城内街道');
    e.sections=[];e.points=st.points;e.width=st.width;
  }
  for(const st of sections){
    const same=centers.filter(c=>c.side===st.side);
    const center=same.reduce((a,b)=>distance(b.mid,st.mid)<distance(a.mid,st.mid)?b:a);
    const road=roads[centers.indexOf(center)];road.sections.push({id:st.id,points:st.points,width:st.width});owner.set(st.id,road.id);
  }
  const main=side=>s.lanes.get(side+'/0');
  const nearest=(keys,p)=>keys.reduce((a,b)=>distance(s.nodes[a],p)<distance(s.nodes[b],p)?a:b);
  const ports=lots.filter(e=>e.site==='dock'||e.site==='shore').sort((a,b)=>Number(b.asset===DOCK)-Number(a.asset===DOCK));
  for(const [i,e] of ports.entries()){
    const millSite=e.asset===idFor(28)||e.asset===idFor(20);
    const side=e.asset==='burgh-access-1-1'?1:millSite||e.asset===idFor(112)?-1:i===1||i%4===3?1:-1;
    const candidates=main(side).filter(k=>s.nodes[k].x>(millSite?-Infinity:t.bridgeX+10)&&Math.abs(s.nodes[k].x-t.bridgeX)>6);
    const x0=millSite?t.bridgeX-9:e.asset===idFor(112)?one(DOCK).x+7:i===0?s.marketX+14:i===1?s.marketX+21:s.marketX+10+(r()-.5)*38;
    candidates.sort((a,b)=>Math.abs(s.nodes[a].x-x0)-Math.abs(s.nodes[b].x-x0));
    let found=false;
    for(const k of candidates){
      const {x}=s.nodes[k],bank=x=>stream(t,x)+side*bankWidth(t,x);
      const p={x,z:bank(x)+side*(millSite?.45:.13)};
      const yaw=-Math.atan2(bank(x+.2)-bank(x-.2),.4)+(millSite?side*Math.PI/2:side===-1?0:Math.PI);
      const scale=e.asset===idFor(112)?1.02:e.site==='dock'?.88:.67;
      const poly=footprint(byId.get(e.asset),p,scale,yaw);
      if(occupied.some(other=>polygonsOverlap(other,poly,.38))||spans.some(st=>polygonsOverlap(st,poly,.04)))continue;
      const walk=s.nodes[k],front={x:walk.x,z:walk.z-side*.85};
      place(e,p,yaw,scale,k,'河港',walk,front);occupied.push(poly);found=true;break;
    }
    if(!found)throw new NoFrontage('没有临水地块 '+e.id);
  }
  const wet=lots.filter(e=>e.site==='water');
  for(const [i,e] of wet.entries()){
    const x=t.bridgeX+10+i*9.0,side=i%2?1:-1,p={x,z:stream(t,x)+side*bankWidth(t,x)*.31};
    const scale=e.asset===idFor(55)?Math.min(.94,(bankWidth(t,x)-.65)/3.55):.83;
    place(e,p,-Math.atan2(stream(t,x+1)-stream(t,x-1),2),scale,nearest(main(side),p),'航道');
    e.requires.push(one(DOCK).id);
  }
  // Pick each doorstep from a measured street frontage, respecting the survey, the square,
  // each previously reserved footprint and the whole approach in front of a landmark.
  const firstHome=one(kit.home[0]),grain=one(idFor(79)),mill=one(idFor(28))??one(idFor(113)),firstFurniture=one(kit.furniture.find(id=>byId.get(id).site==='land'));
  const founders=[firstHome,grain,mill,firstFurniture,one(kit.home[1])],quay=one(idFor(4))??one(idFor(128));
  const preferences=new Map();
  const groupPriorities={landmark:0,home:2,industry:3,trade:4,civic:5,access:6,garden:7,transport:8,animal:9,furniture:10};
  const land=lots.filter(e=>e.node===undefined),builtHomes=[];
  for(const e of land){
    const opening=founders.includes(e)||!one(DOCK)&&['burgh-access-4-0',idFor(94)].includes(e.asset),a=byId.get(e.asset);
    let side=-1,row=1,x=s.marketX,district='市政广场';
    if(opening){x=t.bridgeX-4+r()*8;row=1;district='城门大道';}
    else if(e===quay){x=one(DOCK)?.x??t.bridgeX+8;row=one(DOCK)?0:1;district=one(DOCK)?'河港':'商队货栈';}
    else if(e.group==='landmark'){row=e.asset===kit.landmark[1]?3:1;x=e.asset===kit.landmark[1]?-14:31;district=row===3?'修院街区':'行会街';}
    else if(e.group==='home'){
      const ward=Math.floor(r()*4);side=ward===3?1:-1;row=[2,3,1,1][ward];x=[-26,3,34,4][ward]+(r()-.5)*18;
      district=side===1?'桥外居民街':'城内居民街';
    }else if(e.group==='trade'){row=r()<.68?1:2;x=s.marketX+(r()-.5)*30;district='市集街';}
    else if(e.group==='industry'){side=r()<.24?1:-1;row=r()<.60?1:2;x=(r()<.43?-27:29)+(r()-.5)*14;district='手工业街';}
    else if(e.group==='garden'||e.group==='animal'){side=r()<.50?1:-1;row=side===1?2:4;x=(r()-.53)*79;district='田园';}
    else if(e.group==='transport'){row=0;x=s.marketX+16+(r()-.5)*17;district=one(DOCK)?'河港':'商队驿路';}
    else if(e.group==='furniture'){side=r()<.27?1:-1;row=r()<.45?0:2;x=(r()-.49)*72;district='街巷';}
    else{x=(r()-.53)*76;row=r()<.5?2:1;district='公共街区';}
    const b=a.bounds,large=(b[3]-b[0])*(b[5]-b[2])>66;
    preferences.set(e,{side,row,x,district,opening,rank:opening?-3:e===quay?-2:large&&e.group!=='landmark'?1:groupPriorities[e.group],noise:r(),
      scale:e.group==='landmark'&&a.number===201?.94:e.group==='garden'?1.05:e.group==='home'?.83+r()*.11:.85+r()*.10});
  }
  land.sort((a,b)=>preferences.get(a).rank-preferences.get(b).rank||preferences.get(a).noise-preferences.get(b).noise);
  for(const e of land){
    const pref=preferences.get(e),a=byId.get(e.asset),b=a.bounds,mark=e.group==='landmark',scale=pref.scale;
    const nearbyHomes=e.group==='home'?builtHomes.filter(home=>home.asset===e.asset):[];
    const score=c=>Math.abs(c.p.x-pref.x)*.78+Math.abs(c.row-pref.row)*10+(pref.side===c.side?0:31)+
      (nearbyHomes.some(home=>home.street===c.street&&distance(home.approach,c.p)<12)?15:0);
    const candidates=s.frontages.filter(c=>!(pref.opening&&c.side!==-1)&&!(e===quay&&(c.side!==-1||c.row>1))).map(c=>({c,score:score(c)+r()*1.24})).sort((a,b)=>a.score-b.score);
    let found=false;
    for(const {c} of candidates){
      const q=s.head(c.side,c.row,c.p.x+.1),slope=(q.z-c.p.z)/.1;
      const norm=Math.hypot(1,slope),fx=c.dir*slope/norm,fz=-c.dir/norm;
      const yaw=Math.atan2(fx,fz),setback=c.width+.26+(mark?2.25:0);
      const depth=b[5]*scale+setback,p={x:c.p.x-fx*depth,z:c.p.z-fz*depth};
      const shape=footprint(a,p,scale,yaw);
      if(shape.some(v=>bankDistance(t,v.x,v.z)<.64)||occupied.some(s=>polygonsOverlap(s,shape,.27))||
          spans.some(s=>polygonsOverlap(s,shape,.08))||courts.some(s=>polygonsOverlap(s,shape,.22)))continue;
      const front={x:c.p.x-fx*(setback-.12),z:c.p.z-fz*(setback-.12)};
      let court;
      if(mark){
        const w=Math.min(2.6,(b[3]-b[0])*scale*.42);
        court=transformPolygon([{x:-w,z:0},{x:w,z:0},{x:w,z:setback-.12},{x:-w,z:setback-.12}],front,yaw);
        if(occupied.some(s=>polygonsOverlap(s,court,.12))||courts.some(s=>polygonsOverlap(s,court,.15)))continue;
      }
      place(e,p,yaw,scale,c.node,pref.district,c.p,front);e.street=c.street;
      if(e.group==='home')builtHomes.push(e);
      if(court){courts.push(court);e.forecourt=court;}
      if(!pref.opening)e.requires.push(owner.get(c.street));
      occupied.push(shape);found=true;break;
    }
    if(!found)throw new NoFrontage('没有空余临街地块 '+e.id);
  }
  return {founders,roads,occupied,courts,spans};
}

function dependencies(plan,founders,roads){
  const {elements:lots,kit}=plan,one=id=>lots.find(e=>e.asset===id);
  const bridge=one(BRIDGE),dock=one(DOCK),ship=one(idFor(10)),quay=one(idFor(4))??one(idFor(128));
  const first=[one(DOG),founders[0],roads[0],founders[1],founders[3],founders[2],dock??one('burgh-access-4-0'),quay,ship??one(idFor(94)),one(GATE),one(kit.home[1]),one(HALL),bridge];
  // Founding buildings may need their own surveyed roads. Those easements are usable before paving.
  for(const e of first)if(e.side===-1)e.requires=e.requires.filter(id=>!roads.some(r=>r.id===id));
  const supplies=new Map();
  for(const e of [founders[1],founders[2],...lots]){
    const r=recipe(e.asset);
    if(r&&!supplies.has(r.output))supplies.set(r.output,e);
  }
  for(const e of lots){
    if(e.side===1&&e!==bridge&&e.site!=='water')e.requires.push(bridge.id);
    const r=recipe(e.asset);
    for(const g of Object.keys(r?.needs??{})){
      const source=supplies.get(g);if(!source)throw Error('作坊缺少原料 '+e.asset+' '+g);
      e.requires.push(source.id);
    }
    if(e.group==='trade'){
      const needs=r?Object.keys(r.needs):serves(e.asset);
      const supplier=needs.map(g=>supplies.get(g)).find(Boolean);
      if(!supplier)throw Error('摊位缺少货源 '+e.asset);
      e.requires.push(supplier.id);
    }
    if(e.group==='transport'&&e.site!=='water')e.requires.push(quay.id,founders[2].id);
    e.requires=[...new Set(e.requires)];
  }
  return first.map(e=>e.id);
}
export function scheduleConstruction(plan,seed=plan.seed){
  const {elements:lots,kit}=plan,one=id=>lots.find(e=>e.asset===id);
  const roads=lots.filter(e=>e.site==='road'),cart=one(idFor(9));
  const index=new Map(lots.map(e=>[e.id,e]));
  const order=[],done=new Set(),reserved=new Map(plan.founding.map((id,i)=>[i,index.get(id)]));
  reserved.set(21,cart);reserved.set(74,one(kit.landmark[1]));reserved.set(139,one(kit.landmark[2]));
  // The two later landmarks can follow a road built earlier in the same ward.
  for(const [stage,e] of [...reserved]){
    if(stage<21)continue;
    const road=roads.find(r=>e.requires.includes(r.id));
    if(road&&!Array.from(reserved.values()).includes(road))reserved.set(stage-4,road);
  }
  const held=new Set(reserved.values()),rng=random(hash(seed+':construction'));
  const rank=new Map(lots.map(e=>[e,rng()*35+distance(e,plan.camp)*.15]));
  for(let i=0;i<lots.length;i++){
    const eligible=e=>!done.has(e.id)&&e.requires.every(id=>done.has(id));
    let e=reserved.get(i);
    if(e&&!eligible(e))throw Error('建设依赖未就绪 '+i+' '+e.id+' '+e.requires.filter(id=>!done.has(id)));
    if(!e)e=lots.filter(o=>eligible(o)&&!held.has(o)).sort((a,b)=>rank.get(a)-rank.get(b))[0];
    if(!e)throw Error('河港建设依赖成环 '+i);
    done.add(e.id);order.push(e.id);
  }
  return order;
}

function planting(plan,space){
  const {terrain:t,island,kit}=plan,r=random(hash(plan.seed+':riparian')),plants=[];
  const ring=island.ring,xmin=Math.min(...ring.map(p=>p.x)),xmax=Math.max(...ring.map(p=>p.x));
  const zmin=Math.min(...ring.map(p=>p.z)),zmax=Math.max(...ring.map(p=>p.z));
  for(const id of kit.scenery){
    const a=byId.get(id),tree=a.habitat==='tree',wet=a.habitat==='wet',rad=tree?1.8:.65;
    let remaining=tree?14:wet?8:10;
    for(let n=0;n<1400&&remaining;n++){
      const nearCamp=n<75&&remaining>(tree?11:7);
      const x=nearCamp?plan.camp.x+(r()-.5)*17:xmin+r()*(xmax-xmin);
      const z=wet?stream(t,x)+(r()<.5?-1:1)*(bankWidth(t,x)+(a.number===82?-.62:r()*1.42)):nearCamp?plan.camp.z+(r()-.45)*19:zmin+r()*(zmax-zmin);
      const p={x,z};
      if(!insideIsland(island,x,z,rad+.6)||!wet&&bankDistance(t,x,z)<1.3||
        Math.abs(x-t.bridgeX)<3&&bankDistance(t,x,z)<2||
        space.occupied.some(poly=>polygonDistance(p,poly)<rad)||space.spans.some(poly=>polygonDistance(p,poly)<rad)||
        space.courts.some(poly=>polygonDistance(p,poly)<rad+1)||plan.exits.some(path=>path.slice(0,12).some(q=>distance(p,q)<rad+1.3))||plants.some(q=>distance(p,q)<rad+.4))continue;
      plants.push({...p,id,yaw:r()*Math.PI*2,scale:.82+r()*.32});remaining--;
    }
  }
  return plants;
}
export function surveyBorough(seed,riverTrade=false){
  const terrain=riverSurvey(seed),kit=selectKit(seed,terrain.reach,riverTrade);
  let s,space,elements;
  for(let attempt=0;attempt<8;attempt++){
    const surveySeed=attempt?hash(seed+':borough-survey:'+attempt):seed;
    s=survey(surveySeed,terrain,Math.max(0,attempt-1)*3);elements=lotsFor(seed,kit);
    try{space=parcels(surveySeed,terrain,s,elements,kit);break;}
    catch(error){if(!(error instanceof NoFrontage)||attempt===7)throw error;}
  }
  const plan={era:'medieval',version:VERSION,seed,layout:layouts[terrain.reach],terrain,kit,elements,streets:s.streets,nodes:s.nodes,links:s.links,
    camp:s.camp,campKey:s.campKey,island:townOutline(elements,s.streets,terrain)};
  // Follow the first open street end on each side of the town into the countryside.
  plan.exits=[];
  for(const dir of [-1,1]){
    const ends=space.roads.flatMap(road=>road.sections.flatMap(sec=>[sec.points[0],sec.points.at(-1)].map(p=>({p,road})))).sort((a,b)=>dir*(b.p.x-a.p.x));
    for(const {p,road} of ends){
      const side=Math.sign(p.z-stream(terrain,p.x)),setback=bankDistance(terrain,p.x,p.z);
      const path=Array.from({length:80},(_,i)=>{
        const x=p.x+dir*i*2;
        return {x,z:stream(terrain,x)+side*(bankWidth(terrain,x)+setback+3.8*(1-Math.cos(i*.16)))};
      });
      if(path.slice(1,13).some(q=>space.occupied.some(poly=>polygonDistance(q,poly)<1.3)))continue;
      (road.approaches??=[]).push(path);plan.exits.push(path);break;
    }
  }
  plan.founding=dependencies(plan,space.founders,space.roads);
  plan.order=scheduleConstruction(plan);
  plan.scenery=planting(plan,space);
  return onPlain(plan,byId);
}

export function generateMedieval(seed,version=5){
  const plan=connectEntrances(extendBorough(surveyBorough(seed,version>=3),false,version>=2));
  if(version===4)return courtyardGrowth(plan,byId,90);
  return version>4?occupyExistingCourtyards(plan,byId):plan;
}
