import {originalChannel as channel} from './river-survey.js';
import {infillWorks} from './works-infill.js';
import originalBounds from './footprints.json' with {type:'json'};
import processBounds from './process-footprints.json' with {type:'json'};
const footprints={...Object.fromEntries(infillWorks.map(([key,,,w,d])=>[key,[-w/2,-d/2,w/2,d/2]])),...originalBounds,...processBounds,process_lighter:originalBounds.river_lighter,process_shipment:[-1.38,-.825,1.38,.825]};
import region from './region.json' with {type:'json'};

export function parcel(key,[x,y,,degrees=0,scale=1]){
  const [x0,y0,x1,y1]=footprints[key],a=degrees*Math.PI/180;
  const c=Math.cos(a),s=Math.sin(a),u=(x0+x1)*scale/2,v=(y0+y1)*scale/2;
  return {x:x+c*u-s*v,y:y+s*u+c*v,c,s,w:(x1-x0)*scale/2,h:(y1-y0)*scale/2};
}
export function overlaps(a,b,gap=0){
  const dx=b.x-a.x,dy=b.y-a.y;
  if(Math.abs(dx)>a.w*Math.abs(a.c)+a.h*Math.abs(a.s)+b.w*Math.abs(b.c)+b.h*Math.abs(b.s)+gap*2||
     Math.abs(dy)>a.w*Math.abs(a.s)+a.h*Math.abs(a.c)+b.w*Math.abs(b.s)+b.h*Math.abs(b.c)+gap*2)return false;
  for(const [x,y] of [[a.c,a.s],[-a.s,a.c],[b.c,b.s],[-b.s,b.c]]){
    const reach=p=>p.w*Math.abs(p.c*x+p.s*y)+p.h*Math.abs(p.c*y-p.s*x);
    if(Math.abs(dx*x+dy*y)>reach(a)+reach(b)+gap)return false;
  }
  return true;
}
function samples(path,spacing){
  const out=[];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
    const n=Math.max(1,Math.ceil(d/spacing));for(let j=0;j<n;j++)out.push({x:a[0]+dx*j/n,y:a[1]+dy*j/n,angle:Math.atan2(dy,dx)});
  }
  return out;
}
const streets=region.edges.flatMap(e=>samples(e.points,4));
const rail=samples(region.rail.points,4);
const core={x:-3,y:0,w:155,h:92,c:1,s:0};
// Enclose each four-metre reach between the projected banks, including
// asymmetric mouths. A centreline buffer cannot reserve a lake or a split reach.
function riverParcels(map){
  const parcels=[];
  const banks=y=>[-9.7,9.7].map(offset=>map(channel(y)+offset,y)[0]);
  let previous=banks(-268);
  for(let y=-264;y<=268;y+=4){
    const next=banks(y),lo=Math.min(previous[0],next[0]),hi=Math.max(previous[1],next[1]);
    parcels.push({x:(lo+hi)/2,y:y-2,w:(hi-lo)/2+1,h:2,c:1,s:0});previous=next;
  }
  return parcels;
}
function boxAtPoint(p,r){return {x:p.x,y:p.y,w:r,h:r,c:1,s:0};}
function bands(paths,width){
  const result=[];
  for(const path of paths)for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
    if(d>.001)result.push({x:(b[0]+a[0])/2,y:(b[1]+a[1])/2,c:dx/d,s:dy/d,w:d/2,h:width});
  }
  return result;
}
export function mappedParcel(key,[x,y,z,angle,scale],projectPose){
  const p=projectPose({x,y,angle:angle*Math.PI/180});
  return parcel(key,[p.x,p.y,z,p.angle*180/Math.PI,scale]);
}
function accessAroundYard(gate,goals,obstacles){
  const grid=8,queue=[{ix:0,iy:0,p:gate}],seen=new Set(['0,0']),targets=new Map();
  const hash=(x,y)=>x+','+y;
  for(const g of goals){
    const ix=Math.round((g[0]-gate[0])/grid),iy=Math.round((g[1]-gate[1])/grid);
    const key=hash(ix,iy);if(!targets.has(key))targets.set(key,[]);targets.get(key).push(g);
  }
  const clear=(a,b)=>bands([[a,b]],1.85).every(p=>!obstacles.some(q=>overlaps(p,q,.4)));
  for(let i=0;i<queue.length;i++){
    const node=queue[i],target=targets.get(hash(node.ix,node.iy))?.find(g=>clear(node.p,g));
    if(target){
      const path=[target];
      for(let n=node;n;n=n.previous)path.unshift(n.p);
      // Remove grid corners whenever a full-width stretch of road fits.
      const result=[gate];
      for(let j=0;j<path.length-1;){
        let k=path.length-1;while(k>j+1&&!clear(path[j],path[k]))k--;
        result.push(path[k]);j=k;
      }
      return result;
    }
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const ix=node.ix+dx,iy=node.iy+dy,key=hash(ix,iy);
      if(Math.abs(ix)>34||Math.abs(iy)>34||seen.has(key))continue;
      const p=[gate[0]+ix*grid,gate[1]+iy*grid];if(!clear(node.p,p))continue;
      seen.add(key);queue.push({ix,iy,p,previous:node});
    }
  }
}
// Survey the actual model envelopes after the river and rail alignments have been
// projected. Small shifts at neighbouring plant boundaries leave loading aisles clear.
export function fitTerminals(items,yards,map,pose,routes){
  const byKey=new Map(items.map(i=>[i.key,i])),newIds=new Set(yards.flatMap(y=>y.parts));
  const water=riverParcels(map);
  const occupied=[...water,...bands(routes,2.6),...bands(region.edges.map(e=>e.points.map(q=>map(...q))),4.15)];
  for(const item of items){
    if(item.key==='tree'||item.service)continue;
    item.places.forEach((p,i)=>{if(!newIds.has(item.key+'/'+i))occupied.push(mappedParcel(item.key,p,pose));});
  }
  const railBands=bands(routes,2.55);
  const original=items.flatMap(item=>item.key==='tree'||item.service?[]:item.places.flatMap((p,i)=>
    newIds.has(item.key+'/'+i)?[]:[mappedParcel(item.key,p,pose)]));
  const obstacles=[...railBands,...original,...water];
  const connections=[];
  for(const side of [-1,1]){
    const pair=yards.filter(y=>y.side===side),[outer,inner]=pair;
    const spineY=inner.y+inner.bank*24;
    const start=outer.x+side*(outer.width/2),end=inner.x-side*(inner.width/2);
    const line=[];
    for(let i=0;i<=36;i++)line.push(map(start+(end-start)*i/36,spineY));
    const goals=streets.map(p=>map(p.x,p.y)).filter(p=>side*p[0]>130);
    const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
    let chosen,best=Infinity;
    for(const gate of [line.at(-1),line[18],line[0]]){
      const nearby=goals.filter(p=>dist(gate,p)<250).sort((a,b)=>dist(gate,a)-dist(gate,b));
      for(const to of nearby){
        if(dist(gate,to)>=best)break;
        const past=[gate[0]-side*28,gate[1]];
        for(const path of [[gate,to],[gate,past,to],[gate,[to[0],gate[1]],to],[gate,[gate[0],to[1]],to],
          [gate,past,[past[0],to[1]],to]]){
          const length=path.slice(1).reduce((n,p,i)=>n+dist(path[i],p),0);
          if(length>=best||bands([path],1.85).some(b=>obstacles.some(o=>overlaps(b,o,.4))))continue;
          chosen=path;best=length;
        }
      }
    }
    for(const gate of [line.at(-1),line[18],line[0],line[9],line[27]]){
      if(chosen)break;
      chosen=accessAroundYard(gate,goals,obstacles);
    }
    if(chosen)connections.push({points:chosen,side});
    connections.push({points:line,side});
    occupied.push(...bands(chosen?[line,chosen]:[line],2.15));
  }
  const moves=[[0,0]];
  for(let r=1;r<=34;r++)for(let j=0;j<12;j++)moves.push([r*Math.cos(j*Math.PI/6),r*Math.sin(j*Math.PI/6)]);
  const omitted=new Set();
  const tasks=yards.flatMap(yard=>yard.parts.map((id,index)=>({yard,id,index}))).sort((a,b)=>a.index-b.index);
  for(const {id,yard} of tasks){
    const [key,i]=id.split('/'),item=byKey.get(key),[x,y,z,heading]=item.places[i];
    let fit;
    for(const [dx,dy] of moves){
      if(Math.abs(x+dx-yard.x)>yard.width/2+4||(y+dy-yard.y)*yard.bank<4||(y+dy-yard.y)*yard.bank>75)continue;
      const p=[x+dx,y+dy,z,heading],box=mappedParcel(key,p,pose);
      if(occupied.some(q=>overlaps(box,q,1.15)))continue;
      fit=p;occupied.push(box);break;
    }
    if(fit)item.places[i]=fit;else omitted.add(id);
  }
  if(omitted.size){
    const renamed=new Map();
    for(const item of items){
      const places=[],wards={};
      item.places.forEach((p,i)=>{
        const id=item.key+'/'+i;if(omitted.has(id))return;
        renamed.set(id,item.key+'/'+places.length);wards[places.length]=item.wards[i]??item.ward;places.push(p);
      });
      item.places=places;item.wards=wards;
    }
    for(const yard of yards)yard.parts=yard.parts.filter(id=>!omitted.has(id)).map(id=>renamed.get(id));
  }
  return connections;
}
export function roadsideWorks(items,industries,primary,secondary,random,register,place,map,pose,railPaths,connections){
  const railBands=bands(railPaths,3.1);
  const water=riverParcels(map);
  const occupied=[],corridors=[...railBands,...bands(connections.map(r=>r.points),2.2),
    ...bands(region.edges.map(e=>e.points.map(p=>map(...p))),4.5),
    ...water];
  for(const item of items){
    if(item.service||item.key==='tree')continue;
    occupied.push(...item.places.map(p=>mappedParcel(item.key,p,pose)));
  }
  const buildingsClear=plots=>plots.every((p,i)=>!plots.slice(0,i).some(q=>overlaps(p,q,1))&&
    !occupied.some(q=>overlaps(p,q,1.3))&&!corridors.some(q=>overlaps(p,q,.5)));
  const candidates=streets.flatMap(({x,y,angle})=>[angle,angle+Math.PI].map(a=>({x,y,a,rank:random()})));
  candidates.sort((a,b)=>a.rank-b.rank);
  const yards=[];
  for(const type of [primary,secondary,primary,(primary+3)%6,secondary]){
    const industry=industries[type],partners=industry.partners;
    const compact=type===2||type===3;
    const pieces=compact?[[industry.key,-12,17],[industry.key,12,17],[partners[0],-4,41],[partners[4],22,41]]:
      [[industry.key,-8,18],[partners[0],-10,43],[partners[4],22,41],[partners[3],23,17]];
    let found=false;
    for(const setback of [0,12,25]){
      for(const {x,y,a} of candidates){
        const c=Math.cos(a),s=Math.sin(a),at=(u,v)=>[x+c*u-s*(v+setback),y+s*u+c*(v+setback)];
        const center=at(0,28),projected=map(...center);
        if(Math.abs(center[0])>323||Math.abs(center[1])>195)continue;
        if(yards.some(q=>Math.hypot(q.center[0]-center[0],q.center[1]-center[1])<79))continue;
        const poses=pieces.map(([key,u,v])=>[key,[...at(u,v),0,a*180/Math.PI]]);
        // Protect the GLB's combined, non-catalogued inner works and treeline.
        if(poses.some(([key,p])=>overlaps(parcel(key,p),core,3)))continue;
        if(poses.some(([,p])=>p[1]>58&&p[1]<113&&Math.abs(p[0])<165))continue;
        const plots=poses.map(([key,p])=>mappedParcel(key,p,pose));
        if(!buildingsClear(plots))continue;
        const road=[[x,y],at(0,5.8),at(29,5.8),at(29,45)];
        const drive=bands([road.map(q=>map(...q))],1.8);
        if(drive.some(p=>[...plots,...occupied].some(q=>overlaps(p,q,.5))))continue;
        if(drive.some(p=>railBands.some(q=>overlaps(p,q))||water.some(q=>overlaps(p,q))))continue;
        const name=(projected[0]<0?'西':'东')+(center[1]>0?'北':'南')+industry.town+'分厂';
        register(type,name);
        const parts=poses.map(([key,[px,py,,angle]])=>place(key,px,py,angle,name));
        occupied.push(...plots,...drive);yards.push({name,parts,center,at,road,type,plots});
        found=true;break;
      }
      if(found)break;
    }
  }
  return yards;
}

// A fixed-width residential street can meet a previously surveyed industrial lot.
// Retain the commissioned machines and their sequence, and fit each affected
// footprint to the nearest free ground beside its own yard.
export function fitStreetFrontages(plan,railPaths){
  const {map,pose,items,yards,estates}=plan;
  const fittedIds=new Set([...yards,...estates].flatMap(yard=>yard.parts));
  const corridors=[...bands(railPaths,2.6),...bands(plan.version>=3?plan.roads.map(edge=>edge.points):region.edges.map(e=>e.points.map(p=>map(...p))),4),
    ...bands(plan.connections.map(road=>road.points),1.85),...bands(estates.map(yard=>yard.road.map(p=>map(...p))),1.65),
    ...riverParcels(map),...(plan.process?.clearances??[])];
  const fixed=[],works=[],original=new Map();
  for(const item of items){
    if(item.key==='tree'||item.service)continue;
    item.places.forEach((place,index)=>{
      const id=item.key+'/'+index,box=mappedParcel(item.key,place,pose);
      if(fittedIds.has(id))works.push({id,item,index,place,box});
      else fixed.push(box);
    });
  }
  const occupied=[...fixed,...corridors],blocked=box=>occupied.some(other=>overlaps(box,other,.25));
  const affected=[];
  for(const work of works){
    if(blocked(work.box))affected.push(work);
    else occupied.push(work.box);
  }
  for(const {id,item,index,place} of affected){
    let fit;
    for(let radius=1;radius<=96&&!fit;radius+=1){
      const directions=Math.max(12,Math.ceil(radius*1.6));
      for(let j=0;j<directions;j++){
        const angle=2*Math.PI*j/directions;
        const p=[place[0]+radius*Math.cos(angle),place[1]+radius*Math.sin(angle),...place.slice(2)];
        const box=mappedParcel(item.key,p,pose);
        if(blocked(box))continue;
        occupied.push(box);fit=p;break;
      }
    }
    if(fit){original.set(id,place.slice(0,2));item.places[index]=fit;}
    else occupied.push(mappedParcel(item.key,place,pose));
  }
  if(plan.version>=3){
    const catalog=new Map(items.map(item=>[item.key,item]));
    const homes=['rail_cottages','coal_terraces','company_flats','weaver_lofts','stair_flats'];
    const shops=['cooperative','grocer','bakehouse','chemist','ironmonger','reading','tearoom'];
    const terraces=[];
    // Extend actual road frontages towards the pit, mill and southern housing.
    // Leave both turning loops, the river, working yards and their access clear.
    for(const [ward,edge] of plan.roads.filter(e=>['homes','pit','south','mill','eastfork'].includes(e.a)||e.b==='homes').entries()){
      let placed=0,station=0;const street=[];
      for(let k=1;k<edge.points.length;k++){
        const [u,v]=edge.points[k-1],[x,y]=edge.points[k];station+=Math.hypot(x-u,y-v);
        if(station<10)continue;station=0;const raw=edge.raw[k],last=edge.raw[k-1];
        street.push({x:raw[0],y:raw[1],angle:Math.atan2(raw[1]-last[1],raw[0]-last[0]),world:{x,y,angle:Math.atan2(y-v,x-u)}});
      }
      for(let i=1;i<street.length-1&&placed<15;i++){
        const p=street[i];if(Math.abs(p.x)<145&&Math.abs(p.y)<94)continue;
        const tangent=p.world,side=(i+ward)%2?1:-1;
        const key=placed%5===3?shops[(ward+Math.floor(placed/5))%shops.length]:homes[(ward+Math.floor(placed/4))%homes.length];
        const item=catalog.get(key),bounds=footprints[key],angle=p.angle+(side<0?Math.PI:0);
        const setback=6+Math.max(Math.abs(bounds[1]),Math.abs(bounds[3]));
        const wx=tangent.x-side*Math.sin(tangent.angle)*setback,wy=tangent.y+side*Math.cos(tangent.angle)*setback;
        const [x,y]=plan.unmap(wx,wy,[p.x-side*Math.sin(p.angle)*setback,p.y+side*Math.cos(p.angle)*setback]);
        if(!Number.isFinite(x+y)||Math.hypot(...map(x,y).map((v,j)=>v-[wx,wy][j]))>.2)continue;
        const lot=[x,y,0,angle*180/Math.PI,1],box=mappedParcel(key,lot,pose);
        if(blocked(box))continue;
        item.wards[item.places.length]=['矿工生活街','厂前合作街','河岸工人街'][ward%3];
        item.places.push(lot);occupied.push(box);terraces.push(box);placed++;
      }
    }
    const tree=catalog.get('tree'),kept=[],wards={};
    tree.places.forEach((p,i)=>{
      if(terraces.some(b=>overlaps(b,mappedParcel('tree',p,pose),.7)))return;
      wards[kept.length]=tree.wards[i];kept.push(p);
    });tree.places=kept;tree.wards=wards;
  }
  return original;
}

// Keep the wooded verges outside the clearance envelope of roads, freight and buildings.
export function plantValley(items,map,pose,railPaths,connections,estates,rnd,hillside=null){
  const trees=items.find(i=>i.key==='tree');
  const occupied=items.flatMap(item=>item.key==='tree'||item.service?[]:item.places.map(p=>mappedParcel(item.key,p,pose)));
  const transport=[...bands(railPaths,4.7),...bands(region.edges.map(e=>e.points.map(p=>map(...p))),5.4),
    ...bands(connections.map(r=>r.points),3),...bands(estates.map(e=>e.road.map(p=>map(...p))),3)];
  const groves=[];
  const groveCount=hillside?148:52;
  for(let i=0;i<groveCount;i++){
    if(hillside&&i>=52){
      // Lush outer hillside woodlands, canal verges & valley rim groves
      const mode=i%4;
      let x,y,spread;
      if(mode===0){
        y=-330+rnd()*660;
        x=channel(y)+(i%2?-1:1)*(15+rnd()*18);
        spread=6+rnd()*10;
      }else if(mode===1){
        y=(i%2?1:-1)*(195+rnd()*150);
        x=-420+rnd()*840;
        spread=10+rnd()*14;
      }else{
        y=-265+rnd()*530;
        x=-440+rnd()*880;
        spread=8+rnd()*13;
      }
      if(Math.abs(x)<148&&Math.abs(y)<98)continue;
      groves.push([x,y,spread]);
      continue;
    }
    const y=-219+rnd()*438;
    const x=i%3===0?channel(y)+(i%2?-1:1)*(14+rnd()*8):-378+rnd()*730;
    if(Math.abs(x)<155&&Math.abs(y)<107)continue;
    groves.push([x,y,4+rnd()*9]);
  }
  const space=[];
  const maxY=hillside?345:216;
  const maxX=hillside?460:400;
  for(const [cx,cy,spread] of groves){
    const perGrove=hillside?11:15;
    for(let j=0;j<perGrove;j++){
      const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*spread;
      const x=cx+Math.cos(a)*r*1.6,y=cy+Math.sin(a)*r;
      if(Math.abs(y)>maxY||Math.abs(x)>maxX||Math.abs(x-channel(y))<12.4||Math.abs(x)<150&&Math.abs(y)<96)continue;
      let z=0;
      if(hillside){
        const cl=hillside.clearance(x,y);
        z=Math.max(0,(hillside.baseGround(x,y)+hillside.river.relief(x,y))*(1-cl)-.06);
      }
      const p=[x,y,z,rnd()*360,.74+rnd()*.72],b=mappedParcel('tree',p,pose);
      if(occupied.some(q=>overlaps(b,q,2))||transport.some(q=>overlaps(b,q,.85))||space.some(q=>overlaps(b,q,-.15)))continue;
      trees.wards[trees.places.length]='河谷林地';trees.places.push(p);space.push(b);
    }
  }
}

// Move complete works, including the non-catalogued furnace stoves/casting
// floor, onto frontage surveyed against the live seed's roads and railways.
export function planCentralWorks(plan,topology){
  const {items,map,pose,centralRoles}=plan,byKey=new Map(items.map(it=>[it.key,it]));
  const zones=[
    [[-118,-112],[150,92]],
    [[210,44],[-174,68]],
    [[-254,65],[-111,143]],
    [[122,-122],[-113,-123]]
  ][topology];
  const roadPoints=region.edges.map(edge=>edge.points.map(p=>map(...p)));
  const water=riverParcels(map),riverParcelsCount=water.length,plantBoxes=[];
  const occupied=[...water,...bands(roadPoints,4.3),
    ...bands([plan.rail.points,...plan.rail.turns],3.3),...bands(plan.connections.map(r=>r.points),2.5),
    ...bands(plan.estates.map(e=>e.road.map(p=>map(...p))),2.5)];
  const modules=[{key:'furnace',bounds:[-4,-6,28,32],roles:['blast_furnace','skip_lift']},
    {key:'hall',bounds:[-76,-8,4,35],roles:['works_hall','boiler_island','boiler_stack']}];
  for(const m of modules)m.ids=new Set(centralRoles.filter(r=>m.roles.includes(r.site)).map(r=>r.id));
  const stack=byKey.get('boiler_stack');stack.places.forEach(([x,y],i)=>{if(Math.abs(x+41)<2&&Math.abs(y-25.5)<2)modules[1].ids.add('boiler_stack/'+i);});
  for(const item of items){
    if(item.service||item.group==='人物'||item.key==='tree')continue;
    item.places.forEach((p,i)=>{
      if(modules.some(m=>m.ids.has(item.key+'/'+i)))return;
      const box=mappedParcel(item.key,p,pose);occupied.push(box);plantBoxes.push(box);
    });
  }
  const inverse=plan.unmap;
  const result={};
  for(const [i,m] of modules.entries()){
    const [l,b,r,t]=m.bounds,ox=(l+r)/2,oy=(b+t)/2,w=(r-l)/2,h=(t-b)/2;
    const [gx,gy]=map(...zones[i]),candidates=[];
    for(const road of region.edges){
      for(const point of samples(road.points,8)){
        if(Math.abs(point.x)<147&&Math.abs(point.y)<88)continue;
        for(const sign of [-1,1]){
          const heading=point.angle+(sign>0?0:Math.PI),p=pose({...point,angle:heading});
          const c=Math.cos(p.angle),s=Math.sin(p.angle);
          for(const setback of [0,11,25,43,67]){
            const d=h+8+setback,box={x:p.x-d*s,y:p.y+d*c,c,s,w,h};
            const survey=inverse(box.x,box.y,[point.x-Math.sin(heading)*d,point.y+Math.cos(heading)*d]);
            if(Math.abs(survey[0])<149&&Math.abs(survey[1])<94||Math.abs(survey[1])>205||Math.abs(survey[0])>342)continue;
            candidates.push({box,door:[p.x,p.y],survey,score:Math.hypot(box.x-gx,box.y-gy)+setback*.65});
          }
        }
      }
    }
    candidates.sort((a,b)=>a.score-b.score);
    const choice=candidates.find(({box,door})=>{
      if(occupied.some(o=>overlaps(box,o,1.8)))return false;
      // The factory gate must reach the same surveyed public road.
      const gate=[box.x+box.s*box.h,box.y-box.c*box.h],drive=bands([[gate,door]],1.65)[0];
      return drive&&!occupied.slice(0,riverParcelsCount).some(o=>overlaps(drive,o,.32))&&
        !plantBoxes.some(o=>overlaps(drive,o,.38));
    });
    if(!choice)throw Error('无连续工场用地 '+plan.seed+' '+m.key);
    const {box,survey,door}=choice,{c,s}=box;
    const world=(x,y)=>[box.x+(x-ox)*c-(y-oy)*s,box.y+(x-ox)*s+(y-oy)*c];
    function remap(x,y,angle=0){
      const dest=world(x,y),raw=inverse(...dest,survey);
      const next=inverse(dest[0]+.2*Math.cos(angle+Math.atan2(s,c)),dest[1]+.2*Math.sin(angle+Math.atan2(s,c)),raw);
      return [...raw,Math.atan2(next[1]-raw[1],next[0]-raw[0])];
    }
    for(const id of m.ids){
      const [key,index]=id.split('/'),item=byKey.get(key),p=item.places[index];
      const [x,y,angle]=remap(p[0],p[1],p[3]*Math.PI/180);
      item.places[index]=[x,y,p[2],angle*180/Math.PI,...p.slice(4)];
      const role=centralRoles.find(v=>v.id===id);if(role)Object.assign(role,{x,y});
    }
    for(const item of items.filter(it=>it.service==='walk')){
      for(const [index,path] of Object.entries(item.workRoutes??{})){
        if(!path.every(([x,y])=>x>=l&&x<=r&&y>=b&&y<=t))continue;
        const moved=path.map(([x,y,z])=>[...remap(x,y).slice(0,2),z]);
        (item.workplaces??={})[index]=m.ids.values().next().value;
        item.workRoutes[index]=moved;item.places[index]=[...moved[0],0];
      }
    }
    const gate=[box.x+s*h,box.y-c*h],drive=bands([[gate,door]],1.8);
    occupied.push(box,...drive);plantBoxes.push(box);
    result[m.key]={world,remap,box,road:[gate,door],ids:[...m.ids],id:[...m.ids][0]};
  }
  return result;
}
