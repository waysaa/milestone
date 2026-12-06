import {courtyardGrowth,occupyExistingCourtyards} from './courtyard-growth.js';
import {connectEntrances} from './automatic-roads.js';
import {onPlain} from './plain-survey.js';
import {hash,random,shuffled} from '../../src/random.ts';
import {polygonsOverlap,polygonDistance,transformPolygon} from '../../src/footprints.ts';
import {byId,footprint,isBankFixture,selectKit,VERSION} from './ancient-catalog.js';
import {budgets} from './budgets.js';
import {bankDistance,stream,bankWidth,valley} from './valley.js';
import {distance,insideIsland,islandOutline,surveyStreets,walkingRoute} from './streets.js';
import {recipe,serves,supportedGoods,supportsMarket} from './work.js';
export {catalog,byId,footprint,VERSION} from './ancient-catalog.js';
export {walkingRoute};

class SiteUnavailable extends Error {}
const sample=(values,seed)=>shuffled(values,hash(seed));
export {constructionLots} from './construction.js';
function inventory(seed,kit){
  const instances=[];
  for(const [group,styles] of Object.entries(kit)){
    const released=budgets.access[0][2]-kit.access.filter(id=>byId.get(id).site!=='road').length;
    const count=budgets[group][0][2]+(group==='garden'?Math.floor(released/3):group==='furniture'?released-Math.floor(released/3):0);
    if(!count)continue;
    const picked=[...styles],repeat=sample(styles.filter(id=>!['crossing','water'].includes(byId.get(id).site)&&!['dog','waterSteps','canoeLanding'].includes(id)),seed+group);
    for(let k=styles.length;k<count;k++){
      const choices=group==='home'?styles.filter(id=>byId.get(id).site==='land'):group==='access'?styles.filter(id=>byId.get(id).site==='road'):repeat.length?repeat:styles;
      picked.push(choices[(k-styles.length)%choices.length]);
    }
    const counts=new Map();
    for(const asset of picked){
      const copy=(counts.get(asset)??0)+1;counts.set(asset,copy);
      instances.push({id:asset+'~'+copy,asset,group,site:byId.get(asset).site,copy,requires:[]});
    }
  }
  return instances;
}
function foundingSites(items,seed){
  const one=id=>items.find(e=>e.asset===id);
  const homes=items.filter(e=>e.group==='home'&&e.site==='land'&&e.copy===1);
  return [one('dog'),homes[0],one('fire'),one('vegetables'),one('waterSteps'),
    one('mortar'),one('fishingShelter'),homes[1],one('earth-trail'),
    one('communalGranary'),items.find(e=>e.group==='animal'&&e.site==='land'&&e.asset!=='dog'),
    items.find(e=>e.group==='garden'&&e.site==='land'&&e.asset!=='vegetables'),one('logBridge')];
}
function streetStrips(streets){
  const shapes=[];
  for(const s of streets){
    for(let i=1;i<s.points.length;i++){
      const a=s.points[i-1],b=s.points[i],len=distance(a,b);
      if(len<.001)continue;
      const x=(b.z-a.z)/len*s.width*.83,z=-(b.x-a.x)/len*s.width*.83;
      shapes.push([{x:a.x+x,z:a.z+z},{x:b.x+x,z:b.z+z},{x:b.x-x,z:b.z-z},{x:a.x-x,z:a.z-z}]);
    }
  }
  return shapes;
}
function designTown(seed,t,s,kit,items,founders){
  const rand=random(hash(seed+':composition')),marks=kit.landmark;
  const fixed=founders.slice(0,12),frontages=[],occupied=[],water=[];
  const roads=streetStrips(s.streets),crossings=items.filter(e=>e.site==='crossing').sort((a,b)=>(a.asset!=='logBridge')-(b.asset!=='logBridge'));
  const lane=(side,row)=>s.lanes[side][row];
  const districtPriority={landmark:0,trade:1,home:2,industry:3,civic:4,garden:5,access:6,transport:7,animal:8,furniture:9};
  const nearestKey=(keys,p)=>keys.reduce((a,b)=>distance(s.nodes[a],p)<distance(s.nodes[b],p)?a:b);
  function attach(e,p,side,node,district,yaw,scale,approach,front=approach){
    const b=byId.get(e.asset).bounds;
    Object.assign(e,p,{side,node,district,yaw,scale,approach,front,radius:b?.length?scale*Math.hypot(b[3]-b[0],b[5]-b[2])/2:.5});
  }
  for(const [i,e] of crossings.entries()){
    const u=[0,-22,22][i],key=side=>lane(side,0).keys.find(k=>Number(k.split('/')[1])===u);
    const a=key(t.bank),b=key(-t.bank),x=s.nodes[a].x;
    e.ends=[a,b];e.points=[s.nodes[a],s.nodes[b]];e.span=2*(bankWidth(t,x)+.75);
    attach(e,{x,z:stream(t,x)},t.bank,a,'quay',0,1,s.nodes[a]);water.push(x);
  }
  // A road reward owns a surveyed stretch. Divide the approaches at their junctions
  // so the first path can be built at the camp without revealing the opposite bank.
  const roadLots=items.filter(e=>e.site==='road'),segments=s.streets.map(st=>({...st,keys:[...st.keys]}));
  const first=segments.splice(segments.findIndex(st=>st.id===t.bank+'-approach-0'),1)[0];
  const sections=[{...first,keys:first.keys.slice(0,2)},{...first,keys:first.keys.slice(1)},...segments];
  while(sections.length<roadLots.length){
    const longest=sections.reduce((a,b)=>a.keys.length>b.keys.length?a:b),mid=Math.floor(longest.keys.length/2);
    const second=longest.keys.slice(mid);longest.keys=longest.keys.slice(0,mid+1);sections.push({...longest,keys:second});
  }
  if(sections.length!==roadLots.length)throw Error('道路配额不足');
  for(const [i,e] of roadLots.entries()){
    const section=sections[i],keys=section.keys;
    const start=section.points.findIndex(p=>distance(p,s.nodes[keys[0]])<.0001);
    const end=section.points.findLastIndex(p=>distance(p,s.nodes[keys.at(-1)])<.0001);
    e.points=section.points.slice(start,end+1);e.width=section.width;e.street=section.id;
    const p=e.points[Math.floor(e.points.length/2)];
    attach(e,p,section.side,keys[0],section.district,0,1,s.nodes[keys[0]]);
  }
  const dog=founders[0];attach(dog,{x:s.camp.x+.35,z:s.camp.z},t.bank,s.campKey,'hall',0,1,s.camp);
  const boats=items.filter(e=>e.site==='water');
  for(const e of boats){
    const choices=sample(Array.from({length:33},(_,i)=>i*2-32),seed+e.id);
    const u=choices.find(u=>water.every(x=>Math.abs(s.origin+s.heading*u-x)>3.2));
    if(u===undefined)throw new SiteUnavailable('缺少水上位置');
    const x=s.origin+s.heading*u,p={x,z:stream(t,x)},k=nearestKey(lane(t.bank,0).keys,p);
    attach(e,p,t.bank,k,'quay',Math.atan2(1,(stream(t,x+1)-stream(t,x-1))/2),1,s.nodes[k]);water.push(x);
  }
  const wares=sample(items.filter(e=>e.group==='trade'),seed+':market-front');
  const hearths=sample(items.filter(e=>e.group==='home'&&!fixed.includes(e)),seed+':households');
  const groupOf=e=>{
    if(e.group==='landmark')return ['hall','granary','terrace'][marks.indexOf(e.asset)];
    if(fixed.includes(e))return e.site==='shore'?'quay':'hall';
    if(e.group==='trade')return 'market';
    if(e.site==='shore')return 'quay';
    if(e.group==='home')return Math.floor(hearths.indexOf(e)/4)%2?'villas':'homes';
    if(e.group==='industry')return /grain|granary|dough|nut|milk|cheese|oil/i.test(e.asset)?'granary':'kilns';
    if(e.group==='garden'||e.group==='animal')return 'fields';
    if(e.group==='civic')return e.copy>1?'terrace':'hall';
    return 'kilns';
  };
  const supportFamilies=[
    [/grain|hay|thresh|mortar|grinding/i,/granary|grainMill|grain|millet|wheat|rice|buckwheat|broomcorn/i],
    [/net|fish|paddle/i,/fishingShelter|netMakingHut|canoeLanding/],
    [/clay|pot|oven|stone-lamp|hearth-tong/i,/kilnHut|brickDryingHut|pottery/],
    [/weft|loom|cord|reed|needle/i,/loomHut|reedWorkshop|basket/],
    [/feeder|trough|corral|garden|bedding/i,/vegetables|millet|orchard|hay/]
  ];
  const potteryYard=['kilnHut','clayPit','brickDryingHut'];
  const priority=e=>e.group==='landmark'?0:e.group==='trade'?1:fixed.includes(e)?2:isBankFixture(e.asset)?3:potteryYard.includes(e.asset)?4+potteryYard.indexOf(e.asset)/10:5+districtPriority[e.group];
  const land=items.filter(e=>e.node===undefined).sort((a,b)=>priority(a)-priority(b));
  for(const e of land){
    const a=byId.get(e.asset),b=a.bounds,founder=fixed.includes(e),isMark=e.group==='landmark',isStall=e.group==='trade',isProp=e.group==='furniture';
    let district=groupOf(e),ward=s.wards[district],preferred=ward.u,side=ward.side,row=ward.row;
    let owner,hosts;
    if(isProp){
      const family=supportFamilies.find(([pattern])=>pattern.test(e.asset));
      const owners=items.filter(o=>o.node!==undefined&&o.site==='land'&&['industry','home','civic','garden','trade'].includes(o.group));
      const suitable=family?owners.filter(o=>family[1].test(o.asset)):owners.filter(o=>o.group==='home'||o.group==='industry');
      hosts=founder?[fixed[1]]:sample(suitable.length?suitable:owners,seed+e.id).slice(0,8);
      if(!founder&&suitable.length){
        const districts=new Set(suitable.map(o=>o.district));
        hosts.push(...sample(owners.filter(o=>districts.has(o.district)&&!suitable.includes(o)),seed+e.id+':nearby-yard').slice(0,6));
      }
      owner=hosts[0];district=owner.district;side=owner.side;
      preferred=(owner.x-s.origin)*s.heading;row=Number.isInteger(owner.streetRow)?owner.streetRow:1;
    }else if(potteryYard.includes(e.asset)&&e.asset!=='kilnHut'){
      const kilns=frontages.filter(o=>o.asset==='kilnHut');
      owner=kilns[(e.copy-1)%kilns.length];hosts=[owner];preferred=(owner.x-s.origin)*s.heading;
      side=owner.side;row=owner.streetRow;
    }else if(founder){preferred=0;side=t.bank;row=e.site==='shore'?0:1;}
    else if(isStall){const idx=wares.indexOf(e);preferred+=(Math.floor(idx/2)-(wares.length/4-.5))*3.05;}
    else if(e.group==='home'){
      const block=Math.floor(hearths.indexOf(e)/4),place=hearths.indexOf(e)%4;
      e.courtyard=district+'-'+block;
      preferred+=((Math.floor(block/2)%3)-1)*9+(place%2-.5)*3.2;
    }else if(!isMark)preferred+=(rand()-.5)*(district==='quay'?42:17);
    if(e.site==='shore')row=0;
    const scale=isMark?(district==='hall'?1.46:1.27):e.group==='home'&&a.collection==='new'?.78+rand()*.07:
      e.asset==='communalGranary'||e.asset==='kilnHut'?1.22:.92+rand()*.15;
    const candidates=[];
    const allowSides=founder||isStall||isMark?[side]:[side,-side];
    const rows=e.site==='shore'?[0]:isStall||isMark?[row]:[row,...[0,1,2].filter(v=>v!==row)];
    for(const bank of (hosts?[]:allowSides))for(const line of rows){
      const st=lane(bank,line);
      // Small equipment lives in a producer's yard. The other lots use street frontage.
      for(let u=-35;u<=35;u+=isProp?1.25:1.0){
        if(line===0&&Math.abs(u)>27||line===2&&Math.abs(u)>29)continue;
        for(const sign of [-1,1]){
          if((line===0&&sign<0)&&!isBankFixture(e.asset))continue;
          if(e.site==='shore'&&sign<0)continue;
          const laneDepth=s.depth(bank,line,u),target=s.bank(u,bank,laneDepth);
          const next=s.bank(u+.1,bank,s.depth(bank,line,u+.1));
          const tangent=Math.atan2(next.z-target.z,next.x-target.x);
          const inX=-Math.sin(tangent)*bank*s.heading,inZ=Math.cos(tangent)*bank*s.heading;
          const aim=Math.atan2(-sign*inX,-sign*inZ);
          const setback=b[5]*scale+st.width+(isMark?2.6:isProp?.30:.40);
          for(const back of (isProp||!isStall&&!isMark&&e.site==='land'?[0,1.5]:[0])){
            let pos={x:target.x+sign*inX*(setback+back),z:target.z+sign*inZ*(setback+back)},yaw=aim;
            if(isBankFixture(e.asset)){pos=s.bank(u,bank,.16);yaw=bank===1?Math.PI:0;}
            if(bankDistance(t,pos.x,pos.z)<(isBankFixture(e.asset)?.10:.45))continue;
            const dx=u-preferred;
            const score=Math.abs(dx)+(bank!==side?33:0)+(line!==row?12:0)+back*.75+
              (isStall&&sign!==(wares.indexOf(e)%2?1:-1)?3:0)+
              (isMark&&sign<0?7:0)+(owner?distance(owner,pos)*4:0)+
              (e.group==='home'&&frontages.some(o=>o.asset===e.asset&&distance(o,pos)<8)?9:0)+rand()*.84;
            candidates.push({pos,yaw,score,bank,line,st,target,sign});
          }
        }
      }
    }
    if(hosts){
      // Equipment also fits along the sides of a workshop, outside the formal street parcels.
      // Try producer yards in order of affinity and keep the actual host in the plan.
      for(const [hostIndex,host] of hosts.entries()){
        const st=s.streets.find(st=>st.id===host.street),line=host.streetRow;
        const reach=host.radius+Math.hypot(b[3]-b[0],b[5]-b[2])*scale*.5;
        for(const gap of [-.55,.15,.95,1.85,2.85,4.15])for(let n=0;n<20;n++){
          const azimuth=(n/20)*Math.PI*2+rand()*.12,radius=reach+gap;
          const pos={x:host.x+radius*Math.cos(azimuth),z:host.z+radius*Math.sin(azimuth)};
          if(bankDistance(t,pos.x,pos.z)<.65||Math.sign(pos.z-stream(t,pos.x))!==host.side)continue;
          const u=(pos.x-s.origin)*s.heading,firstU=Number(st.keys[0].split('/')[1]);
          const nodeIndex=Math.min(st.keys.length-1,Math.max(0,Math.round((u-firstU)/2)));
          const target=s.nodes[st.keys[nodeIndex]];
          const yaw=Math.atan2(target.x-pos.x,target.z-pos.z),score=gap+hostIndex*.65+distance(target,pos)*.27+rand()*.7;
          candidates.push({pos,yaw,score,bank:host.side,line,st,target,host});
        }
      }
    }
    candidates.sort((a,b)=>a.score-b.score);
    let placed=false;
    for(const c of candidates){
      const shape=footprint(a,c.pos,scale,c.yaw);
      if(occupied.some(poly=>polygonsOverlap(shape,poly,.19)))continue;
      if(!isBankFixture(e.asset)&&roads.some(poly=>polygonsOverlap(shape,poly,.08)))continue;
      if(isBankFixture(e.asset)&&crossings.some(bridge=>Math.abs(bridge.x-c.pos.x)<2.3))continue;
      const front={x:c.pos.x+Math.sin(c.yaw)*(b[5]*scale+.13),z:c.pos.z+Math.cos(c.yaw)*(b[5]*scale+.13)};
      let court;
      if(isMark){
        const width=Math.min(2.35,(b[3]-b[0])*scale*.45),depth=distance(front,c.target);
        court=transformPolygon([{x:-width,z:.04},{x:width,z:.04},{x:width,z:depth},{x:-width,z:depth}],front,c.yaw);
        if(occupied.some(poly=>polygonsOverlap(court,poly,.12)))continue;
      }
      occupied.push(shape);
      if(court){occupied.push(court);e.forecourt=court;e.viewFrom=c.target;}
      attach(e,c.pos,c.bank,nearestKey(c.st.keys,c.target),district,c.yaw,scale,c.target,front);
      e.street=c.st.id;e.streetRow=c.line;
      if(c.host){e.host=c.host.id;e.district=c.host.district;e.requires.push(c.host.id);}
      frontages.push(e);placed=true;break;
    }
    if(!placed)throw new SiteUnavailable('无法放置 '+e.id+' '+district);
  }
}

function dependencies(plan){
  const lots=plan.elements,bridge=lots.find(e=>e.asset==='logBridge'),dock=lots.find(e=>e.asset==='canoeLanding');
  // Choose a concrete production chain. Each ingredient must already have a producer
  // before an output enters the table, so the saved dependencies cannot form cycles.
  const suppliers=new Map();
  for(let pass=0;pass<lots.length;pass++){
    const before=suppliers.size;
    for(const e of lots){
      if(e.group==='animal'||e.site==='water'&&e.group!=='garden')continue;
      const spec=recipe(e.asset);if(!spec||suppliers.has(spec.output))continue;
      const inputs=Object.keys(spec.needs);
      if(inputs.every(g=>suppliers.has(g)))suppliers.set(spec.output,[...new Set(inputs.flatMap(g=>suppliers.get(g)).concat(e.id))]);
    }
    if(suppliers.size===before)break;
  }
  for(const e of lots){
    if(e.side!==plan.terrain.bank)e.requires.push(bridge.id);
    if(e.site==='water'&&e.group==='transport')e.requires.push(dock.id);
    if(e.group==='trade'){
      const chain=serves(e.asset).map(g=>suppliers.get(g)).filter(Boolean).sort((a,b)=>a.length-b.length)[0];
      if(!chain)throw Error('集市缺少物产 '+e.asset);
      e.requires.push(...chain);
    }
    e.requires=[...new Set(e.requires)];
  }
}

export function scheduleConstruction(plan,paceSeed=plan.seed){
  const founding=plan.founding,items=plan.elements,done=new Set(),order=[];
  const priorities=new Map(sample(items,paceSeed+':pace').map((e,i)=>[e.id,i/items.length]));
  const bridge=items.find(e=>e.asset==='logBridge'),dock=items.find(e=>e.asset==='canoeLanding');
  const boat=items.find(e=>e.asset==='cargoCanoe'),marks=plan.kit.landmark.map(id=>items.find(e=>e.asset===id));
  const reserved=new Map([...founding.map((id,i)=>[i,id]),[20,dock.id],[24,boat.id],[36,marks[0].id],[91,marks[1].id],[items.length-1,marks[2].id]]);
  const keep=new Set(reserved.values());
  const marketIds=new Set(items.filter(e=>e.group==='trade').map(e=>e.id));
  const near=new Map(items.map(e=>[e.id,distance(e,plan.camp)]));
  for(let i=0;i<items.length;i++){
    const eligible=e=>!done.has(e.id)&&e.requires.every(id=>done.has(id));
    let chosen;
    if(reserved.has(i)){
      chosen=items.find(e=>e.id===reserved.get(i));
      if(!eligible(chosen))throw Error('建设前提尚未达成 '+chosen.id+' '+chosen.requires);
    }else{
      const candidates=items.filter(e=>eligible(e)&&!keep.has(e.id));
      const firstMarket=i>=15&&!order.some(id=>marketIds.has(id));
      const score=e=>(firstMarket&&marketIds.has(e.id)?-1000:0)+near.get(e.id)*.85+distance(e,bridge)*.22+priorities.get(e.id)*14;
      chosen=candidates.reduce((a,b)=>!a||score(b)<score(a)?b:a,null);
      if(!chosen)throw Error('建设清单存在循环依赖');
    }
    done.add(chosen.id);order.push(chosen.id);
    for(const e of items)near.set(e.id,Math.min(near.get(e.id),distance(e,chosen)));
  }
  return order;
}

function woodland(plan){
  const {seed,terrain:t,kit,island,elements:lots}=plan,r=random(hash(seed+':woods')),plants=[];
  const tall=id=>/^tree-|chestnut|^willow$|^bamboo$/.test(id);
  const wet=id=>/reeds|bulrush|iris|horsetail|sedge|gravel-bar/.test(id);
  const trees=kit.scenery.filter(tall),low=kit.scenery.filter(id=>!tall(id));
  const hard=lots.filter(e=>e.site!=='road'&&e.asset!=='dog'&&e.site!=='water').map(e=>({e,shape:e.site==='crossing'?null:footprint(byId.get(e.asset),e,e.scale,e.yaw)}));
  const strips=streetStrips(plan.streets),courts=lots.filter(e=>e.forecourt).map(e=>e.forecourt);
  function plant(id,x,z){
    const p={x,z},height=tall(id),radius=height?1.08:.36;
    if(!insideIsland(island,x,z,.9+radius)||bankDistance(t,x,z)<(wet(id)?-.16:.8)||wet(id)&&bankDistance(t,x,z)>2.5)return false;
    if(plants.some(o=>distance(o,p)<radius+(tall(o.id)?.85:.24))||strips.some(s=>polygonDistance(p,s)<radius*.65))return false;
    if(courts.some(s=>polygonDistance(p,s)<(height?2:.7)))return false;
    if(hard.some(({e,shape})=>shape?polygonDistance(p,shape)<radius+.38:Math.abs(x-e.x)<1.35&&Math.abs(z-e.z)<e.span*.55))return false;
    plants.push({x,z,id,yaw:r()*6.28,scale:(height?.88:.67)+r()*.37});return true;
  }
  const ring=island.ring,minX=Math.min(...ring.map(p=>p.x)),maxX=Math.max(...ring.map(p=>p.x)),minZ=Math.min(...ring.map(p=>p.z)),maxZ=Math.max(...ring.map(p=>p.z));
  // Give every local species a habitat, including species confined to the narrow wet margin.
  for(const id of kit.scenery){
    for(let i=0;i<1500;i++){
      const x=minX+r()*(maxX-minX),z=wet(id)?stream(t,x)+(r()>.5?1:-1)*(bankWidth(t,x)+r()*2):minZ+r()*(maxZ-minZ);
      if(plant(id,x,z))break;
    }
  }
  for(let i=0;i<90;i++){
    const cx=minX+r()*(maxX-minX),cz=minZ+r()*(maxZ-minZ);
    const pool=i%3===0?trees:low;if(!pool.length)continue;
    const id=pool[Math.floor(r()*pool.length)];
    for(let j=0;j<6;j++)plant(id,cx+(r()-.5)*6,cz+(r()-.5)*5);
  }
  // Shade individual yards and the outside bends, leaving a clear approach to each landmark.
  const target=52+Math.floor(r()*12);
  let treeCount=plants.filter(p=>tall(p.id)).length;
  for(let i=0;i<3200&&treeCount<target;i++){
    const anchor=lots[Math.floor(r()*lots.length)],angle=r()*Math.PI*2,offset=anchor.radius+1.3+r()*3.6;
    const id=trees[Math.floor(r()*trees.length)];
    if(plant(id,anchor.x+Math.cos(angle)*offset,anchor.z+Math.sin(angle)*offset))treeCount++;
  }
  return plants;
}
export function validateTown(plan){
  const {elements:lots,order,campKey,nodes}=plan,index=new Map(lots.map(e=>[e.id,e]));
  if(lots.length!==200||index.size!==200||new Set(order).size!==200||order.length!==200)throw Error('远古容量不匹配');
  const connected=new Set([campKey]),edges=[...plan.links,...lots.filter(e=>e.ends).map(e=>({a:e.ends[0],b:e.ends[1]}))];
  for(let before=-1;before!==connected.size;){
    before=connected.size;
    for(const {a,b} of edges){if(connected.has(a))connected.add(b);if(connected.has(b))connected.add(a);}
  }
  const occupied=[],courts=[];
  for(const e of lots){
    if(!nodes[e.node]||!connected.has(e.node)||!Number.isFinite(e.x+e.z+e.yaw+e.scale))throw Error('不可达地块 '+e.id);
    if(e.forecourt){
      courts.push(e.forecourt);
      if(!e.viewFrom||polygonDistance(e.viewFrom,e.forecourt)>.04)throw Error('地标缺少临街视点 '+e.id);
    }
    if(!['road','crossing','water'].includes(e.site)&&e.asset!=='dog'){
      const shape=footprint(byId.get(e.asset),e,e.scale,e.yaw);
      if(occupied.some(s=>polygonsOverlap(shape,s,.13)))throw Error('建筑占地冲突 '+e.id);
      occupied.push(shape);
    }
  }
  if(courts.length!==3||courts.some(s=>occupied.some(p=>polygonsOverlap(s,p,.02))))throw Error('地标前场被占用');
  if(plan.scenery.some(tree=>courts.some(court=>polygonDistance(tree,court)<.62)))throw Error('地标前场有遮挡');
  const seen=new Set(),builtAssets=new Set();
  for(const id of order){
    const e=index.get(id);
    if(!e||!e.requires.every(other=>seen.has(other)))throw Error('建设顺序无效 '+id);
    if(e.group==='trade'&&!supportsMarket(e.asset,supportedGoods([...builtAssets])))throw Error('尚无货源 '+id);
    builtAssets.add(e.asset);seen.add(id);
  }
}
export function generateAncient(seed,version=3){
  const t=valley(seed),kit=selectKit(seed,t);
  // An exceptionally tight yard may need a different street survey. Try it here, before
  // saving anything, with the same river, town type, house styles and original seed.
  for(let attempt=0;attempt<8;attempt++){
    const surveySeed=attempt?hash(seed+':survey-adjustment:'+attempt):seed;
    const s=surveyStreets(surveySeed,t),elements=inventory(seed,kit),founders=foundingSites(elements,seed);
    try{designTown(surveySeed,t,s,kit,elements,founders);}
    catch(error){if(!(error instanceof SiteUnavailable)||attempt===7)throw error;continue;}
    const plan={version:VERSION,era:'ancient',seed,layout:s.title,terrain:t,kit,streets:s.streets,nodes:s.nodes,links:s.links,
      camp:s.camp,campKey:s.campKey,elements,founding:founders.map(e=>e.id),island:islandOutline(elements,t)};
    dependencies(plan);
    plan.scenery=woodland(plan);
    plan.order=scheduleConstruction(plan);
    connectEntrances(plan);
    validateTown(plan);
    const fitted=onPlain(plan,byId);
    if(version===2)return courtyardGrowth(fitted,byId,100);
    return version>2?occupyExistingCourtyards(fitted,byId):fitted;
  }
}
