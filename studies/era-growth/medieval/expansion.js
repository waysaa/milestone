import {hash,shuffled} from '../../../src/random.ts';
import {polygonsOverlap,polygonDistance} from '../../../src/footprints.ts';
import {budgets,medievalExtension} from '../budgets.js';
import {footprint} from '../footprint.js';
import {harborSurveys,yardStrip as strip} from './harbor-works.js';
import {bridgeStrip} from './survey.js';
import {surveyOverview,withinOverview} from './framing.js';
import {byId,catalog,recipe,serves,BRIDGE,suitsReach} from './catalog.js';
import {bankDistance,ground} from './river.js';

const shuffledFor=(list,key)=>shuffled(list,hash(key));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function extensionKit(plan){
  const kit=Object.fromEntries(Object.entries(plan.kit).map(([g,ids])=>[g,[...ids]]));
  const supplied=new Set(plan.elements.map(e=>recipe(e.asset)?.output).filter(Boolean));
  for(const group of Object.keys(medievalExtension)){
    const pool=catalog.filter(a=>!a.harborOnly&&a.group===group&&a.site==='land'&&suitsReach(a,plan.terrain.reach)&&!kit[group].includes(a.id)&&(
      ['home','trade','industry'].includes(group)?(group==='trade'?serves(a.id).some(g=>supplied.has(g)):
        Object.keys(recipe(a.id)?.needs??{}).every(g=>supplied.has(g))):a.ornamental));
    const count=budgets[group][1][1]-kit[group].length;
    const selection=shuffledFor(pool,plan.seed+':additional:'+group);
    selection.sort((a,b)=>Number(!!b.extensionOnly)-Number(!!a.extensionOnly));
    kit[group].push(...selection.slice(0,count).map(a=>a.id));
  }
  return kit;
}

// Fit the outer gardens and workshops inside the overview established by the core survey.
class NoGardenFrontage extends Error {}
export function extendBorough(plan,append=true,withHarbor=false){
  if(plan.elements.length!==200)return plan;
  const yards=withHarbor?harborSurveys(plan,surveyOverview(plan)):[null];
  let lastError;
  for(const harbor of yards){
    // Exhaust the published v1 survey before considering a clearing at the
    // edge of a grove. Existing successful blueprints retain every address.
    for(let attempt=0;attempt<(harbor?10:13);attempt++){
      try{return placeExpansion(plan,append,attempt,harbor);}
      catch(error){if(!(error instanceof NoGardenFrontage))throw error;lastError=error;}
    }
  }
  throw lastError??new Error('无法在原河岸与街网之间勘定港场 '+plan.seed);
}
function placeExpansion(plan,append,attempt,harbor){
  const {seed,terrain}=plan,kit=extensionKit(plan),occupied=[],frontages=[],stretches=[];
  const overview=surveyOverview(plan),fits=withinOverview(overview),lanes=[];
  // On a tight charter a new garden street may cut a gap at the edge of a grove.
  // Only the exact parcels and lane sections which get built are cleared.
  const clearGrove=harbor?attempt>=1:attempt>=10,clearings=[];
  const flat=q=>bankDistance(terrain,q.x,q.z)>.85&&Math.abs(ground(terrain,q.x,q.z)-terrain.quayRise)<1e-8;
  const originals=plan.elements,roadIds=new Map(),counts=new Map(),newLots=[];
  const index=p=>p.x.toFixed(4)+'/'+p.z.toFixed(4);
  for(const e of originals){
    counts.set(e.asset,Math.max(counts.get(e.asset)??0,e.copy));
    if(e.site==='road'){
      for(const sec of e.sections??[])roadIds.set(index(sec.points[0])+'|'+index(sec.points.at(-1)),e.id);
    }else if(e.site==='crossing'){
      occupied.push(bridgeStrip(e,1.75));
    }else if(byId.get(e.asset)?.bounds){
      occupied.push(footprint(byId.get(e.asset),e,e.scale,e.yaw));
      if(e.front&&e.approach&&dist(e.front,e.approach)>.2)occupied.push(strip(e.front,e.approach,.23));
    }
    if(e.forecourt)occupied.push(e.forecourt);
  }
  if(harbor)occupied.push(...harbor.reserved);
  for(const path of plan.exits??[])for(let i=1;i<path.length;i++)stretches.push(strip(path[i-1],path[i],1.0));
  for(const st of plan.streets){
    const owner=roadIds.get(index(st.points[0])+'|'+index(st.points.at(-1)));
    for(let i=1;i<st.points.length;i++){
      const a=st.points[i-1],b=st.points[i];stretches.push(strip(a,b,st.width+.08));
      if(!owner)continue;
      const len=dist(a,b);if(len<.01)continue;
      for(const sign of [-1,1]){
        const nx=sign*(b.z-a.z)/len,nz=sign*(a.x-b.x)/len;
        frontages.push({p:b,node:st.keys[i],side:st.side,nx,nz,width:st.width,owner});
      }
    }
  }
  const nodes={...plan.nodes},links=[...plan.links];
  const junctions=new Map(Object.entries(nodes).map(([id,p])=>[index(p),id]));
  // The existing approaches already lead into the countryside. Survey usable
  // frontages along their first blocks and link them to the original street graph.
  for(const road of originals.filter(e=>e.approaches))for(const [n,path] of road.approaches.entries()){
    let last=junctions.get(index(path[0]));
    if(!last)continue;
    for(let i=1;i<Math.min(54,path.length);i++){
      const a=path[i-1],b=path[i],len=dist(a,b);
      if(len<.15)continue;
      const node=road.id+'/outer/'+n+'/'+i;
      nodes[node]=b;links.push({a:last,b:node,length:dist(nodes[last],b)});last=node;
      for(const sign of [-1,1]){
        const nx=sign*(b.z-a.z)/len,nz=sign*(a.x-b.x)/len;
        frontages.push({p:b,node,side:road.side,nx,nz,width:1.08,owner:road.id});
      }
    }
  }
  // Survey small residential and garden streets into the open parts of the
  // existing view. A branch attaches at a built street and ends on level land.
  const starts=frontages.filter((c,i)=>(attempt>=5||i%4===attempt%4)&&flat(c.p)&&fits(c.p,terrain.quayRise));
  const edges=new Map();
  for(const c of starts){
    const key=c.side+'/'+Math.round(c.p.x/7);
    edges.set(key,Math.max(edges.get(key)??-Infinity,c.side*c.p.z));
  }
  const treeBlocks=p=>!clearGrove&&plan.scenery.some(tree=>dist(tree,p)<(byId.get(tree.id)?.habitat==='tree'?1.6:.72));
  function gardenLane(start,dir,along){
    const path=[start.p],side=start.side;
    for(let n=1;n<=18;n++){
      const turn=Math.min(1,n/7),last=path.at(-1);
      const drift=dir*(along?.96-.22*turn:.16+.80*turn),out=side*Math.sqrt(1-drift*drift);
      const p={x:last.x+drift*1.7,z:last.z+out*1.7};
      if(!flat(p)||!fits(p,terrain.quayRise)||treeBlocks(p)||
        occupied.some(poly=>polygonDistance(p,poly)<1.0)||
        (n>2&&stretches.some(poly=>polygonDistance(p,poly)<.83)))break;
      path.push(p);
    }
    return path;
  }
  const candidates=[];
  for(const c of starts){
    const outer=c.side*c.p.z>=edges.get(c.side+'/'+Math.round(c.p.x/7))-2.9;
    if(!outer&&attempt<5&&hash(c.node)%5!==attempt)continue;
    for(const [dir,along] of [[-1,false],[1,false],[-1,true],[1,true]]){
      const points=gardenLane(c,dir,along);
      if(points.length>=7)candidates.push({c,points});
    }
  }
  candidates.sort((a,b)=>b.points.length-a.points.length||(attempt?hash(seed+':lane:'+attempt+a.c.node)-hash(seed+':lane:'+attempt+b.c.node):0));
  for(const {c,points} of candidates){
    if(lanes.length>=12)break;
    if(lanes.some(l=>l.points.some(a=>points.some(b=>dist(a,b)<(attempt>=5?5.5:7.2)))))continue;
    let id='garden-lane-'+lanes.length;
    while(lanes.some(lane=>lane.id===id))id+='-new';
    const keys=[c.node],width=.78;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],p=points[i],node=id+'/'+i,length=dist(a,p);
      nodes[node]=p;links.push({a:keys.at(-1),b:node,length});keys.push(node);stretches.push(strip(a,p,width));
      for(const sign of [-1,1])frontages.push({p,node,side:c.side,width,owner:c.owner,
        nx:sign*(p.z-a.z)/length,nz:sign*(a.x-p.x)/length,lane:id,station:i});
    }
    lanes.push({id,keys,points,width,side:c.side});
  }
  const bridge=originals.find(e=>e.asset===BRIDGE);
  const firstFor=g=>originals.find(e=>e.group===g);
  const sources=new Map();
  for(const id of plan.order){
    const e=originals.find(l=>l.id===id),good=recipe(e.asset)?.output;
    if(good&&!sources.has(good))sources.set(good,e);
  }
  const roles={home:'居民街',trade:'市集',industry:'作坊',garden:'居民街',furniture:'市集',access:'居民街',civic:'市集'};
  const anchorGroup={'居民街':'home','修院':'landmark','河岸':'access','市集':'trade','作坊':'industry'};
  const groups=['home','industry','trade','civic','garden','access','furniture'];
  const queue=[];
  for(const group of groups){
    const newStyles=kit[group].filter(id=>!plan.kit[group].includes(id));
    const eligible=kit[group].filter(id=>byId.get(id).site==='land'&&(group!=='access'||byId.get(id).ornamental));
    const repeats=shuffledFor(group==='garden'||group==='furniture'?[...newStyles,...newStyles,...eligible]:eligible,seed+group+':repeat');
    const replaced=originals.filter(e=>e.site==='road').length;
    // Reserve a mature town's decorative repeat slots for the chartered waterfront.
    const harborSlots=harbor&&(group==='furniture'||group==='garden')?harbor.lots.length/2:0;
    const count=medievalExtension[group]-harborSlots+(group==='garden'?Math.floor(replaced/2):group==='furniture'?Math.ceil(replaced/2):0);
    for(let n=0;n<count;n++){
      const asset=newStyles[n]??repeats[(n-newStyles.length)%repeats.length],a=byId.get(asset);
      const scale=group==='home'?.88:a.ornamental?1:.85;
      queue.push({asset,a,scale,group,n,area:(a.bounds[3]-a.bounds[0])*(a.bounds[5]-a.bounds[2])*scale**2});
    }
  }
  // Reserve broad workshop yards and deep houses before planting small beds.
  queue.sort((a,b)=>b.area-a.area);
  for(const {a,asset,scale,group,n} of queue){
    const ward=a.ward??roles[group],anchors=originals.filter(e=>ward==='河岸'?e.district==='河港'||e.site==='crossing':
      ward==='修院'?e.district==='修院街区'||e.asset==='item-201':e.group===anchorGroup[ward]);
    const anchor=anchors[hash(seed+asset+n)%anchors.length]??firstFor('home');
    const depth=a.bounds[5]*scale;
    const residential=group==='home'||group==='industry'||group==='garden'&&ward==='居民街';
    const ranked=frontages.map(c=>({c,score:dist(c.p,anchor)+(c.side===anchor.side?0:16)-
      (c.lane?(residential?32:13):0)})).sort((a,b)=>a.score-b.score);
    let placed;
    search: for(const offset of [0,1.15,2.6,4.1,6.2,9.0,13,18]){
      const directions=offset<4?[0]:[0,.52,-.52,.95,-.95];
      for(const {c:frontage} of ranked)for(const angle of directions){
        const cs=Math.cos(angle),sn=Math.sin(angle),c=angle===0?frontage:{...frontage,
          nx:cs*frontage.nx-sn*frontage.nz,nz:sn*frontage.nx+cs*frontage.nz};
        const setback=c.width+offset+(group==='home'?1.42:group==='industry'?.98:.75),x=c.p.x+c.nx*(setback+depth),z=c.p.z+c.nz*(setback+depth);
        const yaw=Math.atan2(-c.nx,-c.nz),p={x,z},poly=footprint(a,p,scale,yaw);
        if(!poly.every(q=>fits(q,terrain.quayRise)&&fits(q,terrain.quayRise+a.bounds[4]*scale)))continue;
        if(!flat(p)||!poly.every(flat)||poly.some((q,i)=>{
          const b=poly[(i+1)%poly.length];
          return [.2,.4,.6,.8].some(t=>!flat({x:q.x+(b.x-q.x)*t,z:q.z+(b.z-q.z)*t}));
        }))continue;
        const clearance=group==='home'||group==='industry'?1.30:group==='trade'?.95:.58;
        if(occupied.some(other=>polygonsOverlap(other,poly,clearance))||stretches.some(s=>polygonsOverlap(poly,s,.10)))continue;
        if(!clearGrove&&plan.scenery.some(tree=>polygonDistance(tree,poly)<(byId.get(tree.id)?.habitat==='tree'?1.1:.36)))continue;
        const front={x:c.p.x+c.nx*(setback-.12),z:c.p.z+c.nz*(setback-.12)};
        const walk=strip(c.p,front,offset>=4?.49:.20);
        if(occupied.some(o=>polygonsOverlap(walk,o,.05)))continue;
        if(offset>=4){
          const length=dist(c.p,front);
          let clear=true;
          for(let d=1;d<length;d+=.65){
            const q={x:c.p.x+d*c.nx,z:c.p.z+d*c.nz};
            if(!flat(q)||treeBlocks(q)||d>c.width+1&&stretches.some(s=>polygonDistance(q,s)<.42)){clear=false;break;}
          }
          if(!clear)continue;
        }
        const copy=(counts.get(asset)??0)+1;counts.set(asset,copy);
        const needs=new Set([anchor.id,c.owner]);if(c.side===1)needs.add(bridge.id);
        const materials=Object.keys(recipe(asset)?.needs??{});
        if(group==='trade'&&!materials.length)materials.push(serves(asset).find(g=>sources.has(g)));
        for(const good of materials)if(sources.has(good))needs.add(sources.get(good).id);
        placed={id:asset+'~'+copy,asset,copy,group,site:'land',...p,yaw,scale,node:c.node,side:c.side,front,approach:c.p,
          radius:Math.hypot(a.bounds[3]-a.bounds[0],a.bounds[5]-a.bounds[2])*scale/2,district:ward,requires:[...needs]};
        if(offset>=4)placed.doorPath=[c.p,front];
        if(c.lane){placed.lane=c.lane;placed.station=c.station;}
        occupied.push(poly,walk);if(clearGrove)clearings.push(poly,walk);break search;
      }
    }
    if(!placed)throw new NoGardenFrontage('扩建缺少临街用地 '+seed+' '+asset+' after '+newLots.length+' ('+lanes.length+' garden lanes)');
    newLots.push(placed);
  }
  const additions=shuffledFor(newLots,seed+':garden-order'),order=[];
  if(append)order.push(...plan.order,...additions.map(e=>e.id));
  else{
    const guild=originals.find(e=>e.asset===kit.landmark[2]);
    const built=new Set(),waiting=[...additions];
    for(const [i,id] of plan.order.entries()){
      if(id===guild.id)continue;
      order.push(id);built.add(id);
      if(i<13||i%2)continue;
      const n=waiting.findIndex(e=>e.requires.every(id=>built.has(id)));
      if(n>=0)order.push(waiting.splice(n,1)[0].id);
    }
    order.push(...waiting.map(e=>e.id));
    // This landmark has its own guild forecourt. The garden wards depend on
    // the abbey, not the guild, so its dedication can finish a new charter.
    order.push(guild.id);
  }
  let scenery=plan.scenery;
  if(clearGrove)for(const lane of lanes){
    const last=Math.max(0,...newLots.filter(e=>e.lane===lane.id).map(e=>e.station));
    for(let i=1;i<=last;i++)clearings.push(strip(lane.points[i-1],lane.points[i],lane.width));
  }
  if(harbor){
    Object.assign(nodes,harbor.nodes);links.push(...harbor.links);lanes.push(...harbor.lanes);
    for(const [i,lot] of harbor.lots.entries()){
      lot.copy=(counts.get(lot.asset)??0)+1;counts.set(lot.asset,lot.copy);
      if(!kit[lot.group].includes(lot.asset))kit[lot.group].push(lot.asset);
      const earliest=Math.max(0,...lot.requires.map(id=>order.indexOf(id)+1));
      const stage=Math.max(earliest,Math.round((i+1)*order.length/(harbor.lots.length+2)));
      order.splice(Math.min(order.length-1,stage),0,lot.id);
    }
    newLots.push(...harbor.lots);
    clearings.push(...harbor.reserved);
  }
  if(clearings.length)scenery=scenery.filter(tree=>!clearings.some(poly=>polygonDistance(tree,poly)<(byId.get(tree.id).habitat==='tree'?1.38:.55)));
  return {...plan,kit,nodes,links,overview,scenery,districtRevision:1,...(harbor?{harborWorks:harbor.harborWorks,planVersion:2}:{}),
    streets:[...plan.streets,...lanes],elements:[...originals,...newLots],order};
}
