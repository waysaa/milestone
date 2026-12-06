import {mappedParcel,overlaps} from './factory-estates.js';
import region from './region.json' with {type:'json'};
import heights from './vertical-bounds.json' with {type:'json'};
import {originalChannel} from './river-survey.js';

function strip(a,b,width){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
  return d>.0001?{x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,c:dx/d,s:dy/d,w:d/2,h:width}:null;
}
function grid(){
  const cells=new Map(),pitch=20;
  function visit(box,fn){
    const w=Math.abs(box.c)*box.w+Math.abs(box.s)*box.h+1,h=Math.abs(box.s)*box.w+Math.abs(box.c)*box.h+1;
    for(let x=Math.floor((box.x-w)/pitch);x<=Math.floor((box.x+w)/pitch);x++)
      for(let y=Math.floor((box.y-h)/pitch);y<=Math.floor((box.y+h)/pitch);y++)if(fn(x+','+y))return true;
    return false;
  }
  return {add(box){visit(box,k=>{if(!cells.has(k))cells.set(k,[]);cells.get(k).push(box);});},
    intersects(box,gap=0){return visit(box,k=>cells.get(k)?.some(b=>(box.top??Infinity)>= (b.bottom??-Infinity)
      && (box.bottom??-Infinity)<=(b.top??Infinity)&&overlaps(box,b,gap)));}};
}
export function railwayClearance(plan){
  const lines=[...plan.trains.lines.map(l=>l.points),plan.rail.points,...plan.rail.turns,
    ...(plan.process?.edges??[]).map(e=>e.points),...(plan.process?.sidings??[]),...Object.values(plan.railLinks??{})];
  const rails=grid();
  for(const points of lines){
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],previous=points[Math.max(0,i-2)];
      const segment=strip(a,b,2.05);if(!segment)continue;
      const ux=a[0]-previous[0],uy=a[1]-previous[1],approach=Math.hypot(ux,uy);
      // A rigid carriage cuts inside a bend. Reserve its chord sagitta in
      // addition to the half-body width and the shoulder of the ballast.
      if(approach>.001){
        const turn=Math.abs(Math.atan2(ux*segment.s-uy*segment.c,ux*segment.c+uy*segment.s));
        segment.h+=Math.min(1.4,4.8**2*turn/(approach+segment.w*2));
      }
      segment.bottom=Math.min(a[2],b[2])-.85;segment.top=Math.max(a[2],b[2])+4.8;
      rails.add(segment);
    }
  }
  return rails;
}
export function tracksideBuilding(item){
  return !item.service&&(['住宅','商铺','城镇','工矿'].includes(item.group)||
    ['central_station','freight_canopy','trackhut','greenhouse','sheds','coal_cellar'].includes(item.key));
}
export function buildingVolume(item,place,pose){
  const box=mappedParcel(item.key,place,pose),[low,high]=item.infill?[0,8]:heights[item.key],scale=place[4]??1;
  box.bottom=place[2]+low*scale;box.top=place[2]+high*scale;return box;
}

// Preserve the commissioned lots and their original ordering, including older
// ledgers. Fit their physical footprints against the final track in survey metres.
export function fitTracksideBuildings(plan,extend){
  const rails=railwayClearance(plan),occupied=grid(),buildings=grid(),streets=[],moved=[];
  if(plan.version>=7){
    const trees=plan.items.find(item=>item.key==='tree'),places=[],wards={};
    trees.places.forEach((p,i)=>{
      const box=mappedParcel('tree',p,plan.pose);
      if(rails.intersects({...box,bottom:p[2],top:p[2]+6*(p[4]??1)}))return;
      wards[places.length]=trees.wards[i];places.push(p);
    });
    trees.places=places;trees.wards=wards;
  }
  function street(points,width){
    for(let i=1;i<points.length;i++){
      const band=strip(points[i-1],points[i],width);if(band){band.street=points;streets.push(band);occupied.add(band);}
    }
  }
  // The old roadbed and the rounded, rendered street can diverge on a bend.
  for(const edge of region.edges){
    const path=edge.points.map(p=>plan.map(...p));
    for(let i=1;i<path.length;i++){const b=strip(path[i-1],path[i],3.85);if(b)occupied.add(b);}
  }
  for(const r of plan.roads)street(r.points,r.main?5.6:3.7);
  for(const r of plan.localRoads)street(r.points??r.raw.map(p=>plan.map(...p)),r.width/2);
  for(const r of plan.connections)street(r.points,2.2);
  for(const e of plan.estates)street(e.road.map(p=>plan.map(...p)),2);
  if(plan.process)for(const r of [plan.process.lane,plan.process.approach,...plan.process.haulRoads])street(r,2);
  for(const module of Object.values(plan.modules??{}))street(module.road,2.1);
  for(const q of plan.process?.clearances??[])occupied.add(q);
  for(const item of plan.items){
    if(item.service||item.group==='人物'||item.key==='tree')continue;
    item.places.forEach((p,i)=>{
      if(tracksideBuilding(item)){
        const box=buildingVolume(item,p,plan.pose);
        if(rails.intersects(box)){moved.push({item,i,p,box});return;}
        occupied.add(box);buildings.add(box);
      }else{
        const box=mappedParcel(item.key,p,plan.pose);occupied.add(box);
        if(!['货物','街具'].includes(item.group))buildings.add(box);
      }
    });
  }
  for(const {item,i,p,box} of moved){
    const id=item.key+'/'+i;
    // Prefer the same frontage and bearing. Search in finished metres even
    // where two rows lie in a compressed part of the underlying survey.
    const origin=plan.map(p[0],p[1]);
    const byFrontage=streets.map(s=>{
      const dx=box.x-s.x,dy=box.y-s.y;
      const beyond=Math.max(0,Math.abs(dx*s.c+dy*s.s)-s.w);
      const across=Math.abs(dy*s.c-dx*s.s);
      return {street:s,verge:Math.hypot(Math.max(0,across-s.h),beyond),centerline:Math.hypot(across,beyond)};
    }).sort((a,b)=>a.verge-b.verge);
    const frontage=byFrontage[0]?.street.street,diagonal=Math.hypot(box.w,box.h);
    let best;
    // Choose ground along a real street. Cast a short path from the front
    // door to its verge, validating the path as well as the building.
    for(const {street:s,centerline} of byFrontage){
      // Beyond a building half-diagonal from the verge, this road cannot
      // improve on an already reachable address. Search farther if needed.
      if(best&&centerline-s.h-diagonal-1.25>best.score)continue;
      const along=(box.x-s.x)*s.c+(box.y-s.y)*s.s;
      const radius=box.w*Math.abs(s.s*box.c-s.c*box.s)+box.h*Math.abs(s.c*box.c+s.s*box.s);
      for(const shift of [0,4,-4,9,-9,16,-16]){
        const t=Math.min(s.w,Math.max(-s.w,along+shift)),road=[s.x+t*s.c,s.y+t*s.s];
        for(const side of [-1,1]){
          const gap=radius+s.h+1.25,dx=road[0]-s.s*side*gap-box.x,dy=road[1]+s.c*side*gap-box.y;
          // Prefer this address's original street whenever a nearby frontage fits.
          const displacement=Math.hypot(dx,dy),streetCost=s.street===frontage?0:24;
          if(best&&displacement+streetCost>=best.score)continue;
          const wx=origin[0]+dx,wy=origin[1]+dy,raw=plan.unmap(wx,wy,p),actual=plan.map(...raw);
          if(!Number.isFinite(actual[0]+actual[1])||Math.hypot(actual[0]-wx,actual[1]-wy)>.1)continue;
          const bank=raw[0]-originalChannel(raw[1]);
          if(Math.sign(bank)!==Math.sign(p[0]-originalChannel(p[1]))||Math.abs(bank)<10)continue;
          const lot=[...raw,...p.slice(2)],b=buildingVolume(item,lot,plan.pose);
          if(rails.intersects(b,.28)||occupied.intersects(b,.45))continue;
          // Follow the facade around the corner when the street is behind it.
          const corner=(u,v)=>[b.x+b.c*u-b.s*v,b.y+b.s*u+b.c*v];
          const door=corner(0,-b.h-.12),projection=(road[0]-b.x)*(-b.s)+(road[1]-b.y)*b.c;
          const routes=projection<=-b.h?[[door,road]]:[];
          for(const edge of [-1,1]){
            const x=edge*(b.w+.85);
            routes.push([door,corner(x,-b.h-.75),corner(x,Math.max(-b.h,Math.min(b.h+.8,projection))),road]);
          }
          for(const path of routes){
            const bands=path.slice(1).map((q,j)=>strip(path[j],q,.52)).filter(Boolean);
            if(bands.some(q=>overlaps(q,b,-.48)||rails.intersects({...q,bottom:0,top:2},.15)||buildings.intersects(q,.12)))continue;
            const length=bands.reduce((sum,q)=>sum+2*q.w,0),score=displacement+streetCost+.20*length;
            if(!best||score<best.score)best={lot,b,score,path,bands};
          }
        }
      }
    }
    if(!best)throw Error('铁路旁缺少可用建筑用地 '+plan.seed+'/'+id);
    if(!plan.originalPlots.has(id))plan.originalPlots.set(id,p.slice(0,2));
    item.places[i]=best.lot;occupied.add(best.b);buildings.add(best.b);
    const access={id,width:1.04,points:best.path,raw:best.path.map(q=>plan.unmap(...q,best.lot))};
    plan.localRoads.push(access);
    for(const band of best.bands)occupied.add(band);
    const apron=plan.process?.aprons.find(a=>a.key===item.key&&a.raw[0]===p[0]&&a.raw[1]===p[1]);
    if(apron){apron.raw=best.lot.slice(0,2);apron.box=best.b;}
    for(const stop of Object.values(plan.process?.stops??{}))if(stop.factory===id)stop.site=best.lot.slice(0,2);
  }
  extend?.({occupied,rails,streets});
  return new Set(moved.map(({item,i})=>item.key+'/'+i));
}
