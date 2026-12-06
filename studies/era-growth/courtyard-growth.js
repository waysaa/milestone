import {hash,random,shuffled} from '../../src/random.ts';
import {polygonDistance,polygonsOverlap} from '../../src/footprints.ts';
import {suitsReach} from './medieval/catalog.js';
import {insideIsland} from './streets.js';
import {footprint} from './footprint.js';
import {ground,bankDistance,stream} from './surface.js';
import {connectEntrances} from './automatic-roads.js';

// Mix all expanded courtyard styles randomly alongside upgraded base designs inside surveyed
// footprints so every town has rich rooftop & silhouette variety without monoculture or shrinkage.
export function occupyExistingCourtyards(plan,assets){
  const lots=new Map(plan.elements.map(lot=>[lot.id,lot]));
  const seen=new Set(),repeatWork=[],allHomes=[];
  plan.order.forEach((id,orderIdx)=>{
    const lot=lots.get(id);
    if(lot.site==='land'&&!lot.harborYard){
      // Keep the opening founder's first house (orderIdx <= 2) on its original surveyed name
      // so early in-progress formal saves upgrade cleanly without breaking step-2 provenance.
      if(orderIdx>2&&lot.group==='home')allHomes.push(lot);
      else if(orderIdx>2&&lot.group==='industry'&&seen.has(lot.asset))repeatWork.push(lot);
    }
    seen.add(lot.asset);
  });
  const allStyles=[...assets.values()].filter(a=>a.courtyard);
  const regions=[...new Set(allStyles.map(a=>a.region).filter(Boolean))];
  if(!regions.length)return plan;
  plan.region='mixed';
  const medieval=plan.era==='medieval';
  const mixedHomes=shuffled(allStyles.filter(a=>a.group==='home'),hash(plan.seed+':'+plan.era+':mix-homes'));
  const mixedWork=shuffled(allStyles.filter(a=>a.group==='industry'),hash(plan.seed+':'+plan.era+':mix-work'));
  const maxParcelScale=(lot,style)=>{
    const bounds=assets.get(lot.asset).bounds;
    return Math.min(...[0,2,3,5].map(i=>(bounds[i]*lot.scale)/style.bounds[i]));
  };
  const applyStyle=(lot,style,minScale)=>{
    const maxScale=maxParcelScale(lot,style);
    if(!Number.isFinite(maxScale)||maxScale<minScale)return false;
    lot.scale=Math.min(maxScale,medieval?1.16:1.22);
    lot.asset=style.id;
    const reach=style.bounds[5]*lot.scale+.14;
    lot.front={x:lot.x+Math.sin(lot.yaw)*reach,z:lot.z+Math.cos(lot.yaw)*reach};
    const approach=lot.doorPath?.slice(0,-1)??[lot.approach];
    lot.doorPath=[...approach,lot.front];
    return true;
  };
  // Mix all regional house styles across the town while keeping ~25% of upgraded base/burgh
  // houses and preventing nearby neighbors from sharing the same region or model.
  if(mixedHomes.length){
    const placed=[],neighborGap=medieval?16:9;
    const minScale=medieval?.72:.68;
    const keepOffset=hash(plan.seed+':keep-base')%4;
    allHomes.forEach((lot,idx)=>{
      if((idx+keepOffset)%4===0){
        placed.push({x:lot.x,z:lot.z,id:lot.asset,region:'base'});
        return;
      }
      const nearby=placed.filter(p=>Math.hypot(p.x-lot.x,p.z-lot.z)<neighborGap);
      const nearRegions=new Set(nearby.map(p=>p.region));
      const nearIds=new Set(nearby.map(p=>p.id));
      let chosen=null;
      // Pass 1: fresh region + fresh model; Pass 2: fresh model; Pass 3: any fitting style
      for(let pass=0;pass<3&&!chosen;pass++){
        for(let attempt=0;attempt<mixedHomes.length;attempt++){
          const style=mixedHomes[(idx*7+attempt)%mixedHomes.length];
          if(pass===0&&(nearRegions.has(style.region)||nearIds.has(style.id)))continue;
          if(pass===1&&nearIds.has(style.id))continue;
          if(maxParcelScale(lot,style)>=minScale){chosen=style;break;}
        }
      }
      if(!chosen){
        let best=null,bestScale=0;
        for(const style of mixedHomes){
          const s=maxParcelScale(lot,style);
          if(s>bestScale){bestScale=s;best=style;}
        }
        if(best&&bestScale>.44)chosen=best;
      }
      if(chosen&&applyStyle(lot,chosen,.44)){
        placed.push({x:lot.x,z:lot.z,id:chosen.id,region:chosen.region});
      }
    });
  }
  // Mix repeated workshops across all regional craft styles as well.
  if(mixedWork.length){
    repeatWork.forEach((lot,idx)=>{
      for(let attempt=0;attempt<mixedWork.length;attempt++){
        const style=mixedWork[(idx*5+attempt)%mixedWork.length];
        if(applyStyle(lot,style,.55))break;
      }
    });
  }
  return plan;
}

// Survey the free land along existing lanes. Homes and workshops are placed
// first; a compact kitchen garden or household fitting can use a narrower gap.
export function courtyardGrowth(plan,assets,extra){
  const medieval=plan.era==='medieval',rng=random(hash(plan.seed+':courtyards'));
  const occupied=[],paths=[],newLots=[],copies=new Map(),edges=[];
  // Some lane surveys extend well beyond the last occupied house. Keep
  // infill within the seed's original built extent, including its narrow ends.
  const xs=plan.elements.map(l=>l.x),zs=plan.elements.map(l=>l.z);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
  const inTown=(x,z,r=0)=>x>=minX+r&&x<=maxX-r&&z>=minZ+r&&z<=maxZ-r;
  function reserve(lot){
    const a=assets.get(lot.asset);
    if(a?.bounds&&lot.site!=='water')occupied.push({x:lot.x,z:lot.z,r:lot.radius??4,poly:footprint(a,lot,lot.scale,lot.yaw)});
    if(lot.forecourt)occupied.push({x:lot.x,z:lot.z,r:12,poly:lot.forecourt});
    copies.set(lot.asset,Math.max(copies.get(lot.asset)??0,lot.copy??0));
  }
  function path(a,b,w){
    const dx=b.x-a.x,dz=b.z-a.z,n=dx*dx+dz*dz;
    if(!n)return;
    const u=-dz*w/Math.sqrt(n),v=dx*w/Math.sqrt(n);
    paths.push([{x:a.x+u,z:a.z+v},{x:b.x+u,z:b.z+v},{x:b.x-u,z:b.z-v},{x:a.x-u,z:a.z-v}]);
  }
  for(const e of plan.elements){reserve(e);for(let i=1;i<(e.doorPath?.length??0);i++)path(e.doorPath[i-1],e.doorPath[i],.18);}
  for(const s of plan.streets){
    for(let i=1;i<s.points.length;i++)path(s.points[i-1],s.points[i],(s.width??.6)*.63);
    for(let i=1;i<(s.keys?.length??0);i++){
      const key=s.keys[i-1],a=plan.nodes[key],b=plan.nodes[s.keys[i]];
      const span=Math.hypot(b.x-a.x,b.z-a.z);
      if(span>.35&&inTown((a.x+b.x)/2,(a.z+b.z)/2,-5))edges.push({s,key,a,b,nx:(b.z-a.z)/span,nz:(a.x-b.x)/span});
    }
  }
  const trees=plan.scenery.map(e=>({x:e.x,z:e.z,r:Math.min(1.0,(assets.get(e.id)?.bounds?.[3]??.5)*e.scale)}));
  const clear=(p,r)=>occupied.every(o=>Math.abs(o.x-p.x)>r+o.r+1||Math.abs(o.z-p.z)>r+o.r+1||polygonDistance(p,o.poly)>r);
  const palette=new Map();
  for(const group of ['home','industry','garden','furniture']){
    const used=new Set(plan.elements.map(l=>l.asset));
    const pool=shuffled([...assets.values()].filter(a=>a.group===group&&a.site==='land'&&a.bounds&&a.model&&!a.harborOnly&&(!medieval||suitsReach(a,plan.terrain.reach))),hash(plan.seed+group));
    palette.set(group,[...pool.filter(a=>a.courtyard),...pool.filter(a=>!a.courtyard&&!used.has(a.id)),...pool.filter(a=>used.has(a.id))].slice(0,14));
  }
  const compact=[...assets.values()].filter(a=>a.group==='furniture'&&a.site==='land'&&a.model&&a.bounds&&!a.harborOnly)
    .sort((a,b)=>Math.hypot(a.bounds[3]-a.bounds[0],a.bounds[5]-a.bounds[2])-Math.hypot(b.bounds[3]-b.bounds[0],b.bounds[5]-b.bounds[2])).slice(0,8);
  for(let i=0;i<extra;i++){
    const group=i%10<3?'home':i%10<6?'industry':i%10<9?'garden':'furniture';
    const missing=palette.get(group).filter(a=>a.courtyard&&!copies.has(a.id));
    const extraTries=missing.length?1200:0;
    let placed=false;
    for(let attempt=0;attempt<12000&&!placed;attempt++){
      const trial=attempt-extraTries;
      const pool=trial<0?missing:trial>=1800?compact:palette.get(trial<360?group:trial<850?'garden':'furniture');
      const asset=pool[(i+Math.floor(attempt/20))%pool.length],bounds=asset.bounds;
      const scale=(medieval?.77:.88)+rng()*.12;
      const r=Math.hypot(Math.max(-bounds[0],bounds[3]),Math.max(-bounds[2],bounds[5]))*scale;
      const {s,key,a,b,nx,nz}=edges[Math.floor(rng()*edges.length)],u=rng(),side=rng()<.5?-1:1;
      const approach={x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u};
      const depth=(s.width??.6)+r+.32+rng()*(attempt>=1800?14:medieval?10.5:7.5);
      const x=approach.x+nx*side*depth,z=approach.z+nz*side*depth,p={x,z};
      if(!inTown(x,z,r)||(!medieval&&!insideIsland(plan.island,x,z,r))||bankDistance(plan.terrain,x,z)<r+.38)continue;
      const yaw=Math.atan2(-nx*side,-nz*side),shape=footprint(asset,p,scale,yaw);
      if(occupied.some(o=>polygonsOverlap(shape,o.poly,.18))||paths.some(road=>polygonsOverlap(shape,road,.12))||
        trees.some(t=>Math.hypot(t.x-x,t.z-z)<t.r+r+.12&&polygonDistance(t,shape)<t.r+.12))continue;
      const floor=ground(plan.terrain,x,z);
      if(Math.abs(ground(plan.terrain,x+r,z)-floor)>.25||Math.abs(ground(plan.terrain,x,z-r)-floor)>.25)continue;
      const reach=bounds[5]*scale+.16;
      const front={x:x-nx*side*reach,z:z-nz*side*reach};
      const n=Math.ceil(depth/.45);
      let reachable=true;
      for(let k=0;k<=n&&reachable;k++){
        const t=k/n,q={x:approach.x+(front.x-approach.x)*t,z:approach.z+(front.z-approach.z)*t};
        reachable=clear(q,.16)&&bankDistance(plan.terrain,q.x,q.z)>.1;
      }
      if(!reachable)continue;
      const copy=(copies.get(asset.id)??0)+1;
      const lot={asset:asset.id,id:asset.id+'~court-'+copy,group:asset.group,site:'land',copy,requires:[],
        x,z,yaw,scale,node:key,district:s.district??s.id,approach,front,radius:r,
        side:Math.sign(z-stream(plan.terrain,x)),street:s.id};
      newLots.push(lot);reserve(lot);path(approach,front,.2);placed=true;
    }
    if(!placed)throw Error('No clear courtyard in '+plan.era+' seed '+plan.seed+' at '+i);
  }
  plan.elements.push(...newLots);plan.order.splice(-1,0,...newLots.map(l=>l.id));
  return connectEntrances(plan);
}
