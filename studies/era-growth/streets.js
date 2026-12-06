import {hash,random} from '../../src/random.ts';
import {bankPoint,segmentPoints} from './valley.js';

export const layouts=['沿河作坊长街','桥头广场与对岸市街','河湾集市与村落庭院'];
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// The street survey lives in river coordinates. The survey lines double as the walking
// network: residents, doors, road surfaces and bridge landings use the same geometry.
export function surveyStreets(seed,t){
  const r=random(hash(seed+':streets')),kind=t.reach,home=t.bank,other=-home;
  const bendSide=Math.sign((bankPoint(t,t.bayCenter+3,1,0).z+bankPoint(t,t.bayCenter-3,1,0).z)/2-bankPoint(t,t.bayCenter,1,0).z)||1;
  const marketSide=kind===2?bendSide:other,heading=r()>.5?1:-1;
  const origin=(kind===2?t.bayCenter:t.landing)+(r()-.5)*12;
  const phase=r()*6.28,bank=(u,side,d)=>bankPoint(t,origin+u*heading,side,d);
  const nodes={},streets=[],links=[];
  function path(id,side,coordinates,width,district){
    const keys=[],points=[];
    for(const [u,d] of coordinates){
      const p=bank(u,side,d),key=side+'/'+u.toFixed(2)+'/'+d.toFixed(2);
      nodes[key]??=p;
      if(keys.length){
        const prev=keys.at(-1),part=segmentPoints(t,nodes[prev],p,true);
        links.push({a:prev,b:key,length:part.slice(1).reduce((sum,q,i)=>sum+distance(part[i],q),0)});
        points.push(...part.slice(1));
      }else points.push(p);
      keys.push(key);
    }
    const street={id,side,width,district,keys,points};streets.push(street);return street;
  }
  const length=34+2*Math.floor(r()*5);
  const bounds=[-length,length],us=Array.from({length:length+1},(_,i)=>bounds[0]+i*2);
  const depth=(side,row,u)=>{
    if(row===0)return 1.15;
    const wave=Math.sin(u*.10+phase+side)*1.2+Math.cos(u*.17+side)*.45;
    const curve=kind===2?3.0*Math.exp(-(((u-4)/12)**2)):kind===0?u*.055:0;
    if(row===1)return (kind===0?7.4:kind===2&&side===marketSide?6.5:9.3)+wave+curve;
    const civicGreen=side===home?7.8*Math.exp(-(((u-5)/13)**2)):4.0*Math.exp(-(((Math.abs(u)-15)/8)**2));
    return (kind===0?16.7:kind===2&&side===home?20.5:18.1)+wave*1.5+curve+civicGreen;
  };
  const streetsByBank={};
  for(const side of [home,other]){
    const lanes=[];
    for(let row=0;row<3;row++){
      const ids=row===0?us.filter(u=>Math.abs(u)<=28):row===2?us.filter(u=>Math.abs(u)<=30):us;
      const zone=side===marketSide&&row===1?'market':row===0?'quay':row===2?'upland':'village';
      lanes.push(path(side+'-lane-'+row,side,ids.map(u=>[u,depth(side,row,u)]),zone==='market'?.74:row===1?.62:.40,zone));
    }
    streetsByBank[side]=lanes;
    const fork=2*Math.floor(r()*3);
    const turns=kind===0?[-18-fork,0,22+fork]:kind===2?[-22-fork,0,16+fork]:[-22+fork,0,20+fork];
    for(const u of turns){
      const bend=kind===1||u===0?0:kind===2?4:-4;
      const rows=u!==0&&u<0&&kind===0?[1,2]:[0,1,2];
      path(side+'-approach-'+u,side,rows.map(row=>[u+row*bend,depth(side,row,u+row*bend)]),u===0?.75:.43,'approach');
    }
  }
  const head=side=>streetsByBank[side][0].keys.find(key=>key.split('/')[1]==='0.00');
  const campKey=head(home);
  const markets=(kind===0?-5:kind===2?5:0)+(r()-.5)*12;
  const wards={
    hall:{side:home,u:6,row:1}, granary:{side:other,u:kind===0?15:-17,row:1},
    terrace:{side:home,u:kind===2?-17:kind===0?-13:10,row:2},
    market:{side:marketSide,u:markets,row:1},quay:{side:home,u:1,row:0},
    kilns:{side:home,u:kind===0?18:kind===2?-20:18,row:1},
    fields:{side:other,u:kind===2?18:-14,row:2},
    homes:{side:home,u:kind===0?-15:kind===2?14:-14,row:2},villas:{side:other,u:kind===0?-19:17,row:2}
  };
  return {kind,title:layouts[kind],nodes,links,streets,lanes:streetsByBank,wards,heading,origin,campKey,camp:nodes[campKey],bank,depth,head};
}

// Round within the width of the two adjoining corridors.
export function roundPath(points,radius){
  const path=points.filter((p,i)=>!i||distance(p,points[i-1])>.001);
  if(path.length<3)return path;
  const result=[path[0]];
  for(let i=1;i<path.length-1;i++){
    const a=path[i-1],b=path[i],c=path[i+1],ab=distance(a,b),bc=distance(b,c);
    const ux=(b.x-a.x)/ab,uz=(b.z-a.z)/ab,vx=(c.x-b.x)/bc,vz=(c.z-b.z)/bc;
    const dot=ux*vx+uz*vz;
    if(dot>.995||dot<-.94){result.push(b);continue;}
    const r=Math.min(radius,ab*.46,bc*.46);
    const start={x:b.x-ux*r,z:b.z-uz*r},end={x:b.x+vx*r,z:b.z+vz*r};
    result.push(start);
    for(let n=1;n<=5;n++){
      const u=n/5,v=1-u;
      result.push({x:v*v*start.x+2*u*v*b.x+u*u*end.x,z:v*v*start.z+2*u*v*b.z+u*u*end.z});
    }
  }
  result.push(path.at(-1));return result;
}

const graphs=new WeakMap();
export function invalidateRoutes(plan){graphs.delete(plan);}
function graphFor(plan){
  if(graphs.has(plan))return graphs.get(plan);
  const graph=new Map();
  function edge(a,b,length,opens){if(!graph.has(a))graph.set(a,[]);graph.get(a).push({key:b,length,opens});}
  for(const {a,b,length,opens} of plan.links){edge(a,b,length,opens);edge(b,a,length,opens);}
  graphs.set(plan,graph);return graph;
}

export function walkingRoute(plan,from,to,step,traffic){
  const start=from.node,end=to.node;
  const bridges=plan.elements.filter(e=>e.site==='crossing'&&plan.order.indexOf(e.id)<=step);
  const graph=graphFor(plan),pending=new Set([start]),dist=new Map([[start,0]]),prev=new Map();
  while(pending.size){
    let here;for(const key of pending)if(here===undefined||dist.get(key)<dist.get(here))here=key;
    if(here===end)break;
    pending.delete(here);
    const edges=(graph.get(here)??[]).filter(e=>!plan.pavement||e.opens<=step);
    const extra=bridges.filter(b=>b.ends.includes(here)).map(b=>({key:b.ends.find(k=>k!==here),length:b.span}));
    for(const next of edges.concat(extra)){
      const crowd=traffic?.get(next.key)??0;
      const length=dist.get(here)+next.length*(1+Math.min(.95,crowd*.18));
      if(length>=(dist.get(next.key)??Infinity))continue;
      dist.set(next.key,length);prev.set(next.key,here);pending.add(next.key);
    }
  }
  if(!dist.has(end))return [];
  const keys=[end];while(keys[0]!==start)keys.unshift(prev.get(keys[0]));
  const points=[from.front??plan.nodes[start],from.approach??plan.nodes[start],plan.nodes[start]];
  for(let i=1;i<keys.length;i++){
    const a=plan.nodes[keys[i-1]],b=plan.nodes[keys[i]];
    if(plan.era==='medieval')points.push(b);
    else points.push(...segmentPoints(plan.terrain,a,b,keys[i-1].split('/')[0]===keys[i].split('/')[0]).slice(1));
  }
  points.push(to.approach??plan.nodes[end],to.front??plan.nodes[end]);
  const route=roundPath(points,plan.era==='medieval'?.72:.30);
  if(traffic)route.streetNodes=keys;
  return route;
}

function nearest(p,a,b){
  const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
  return {x:a.x+t*dx,z:a.z+t*dz};
}

// Rejoin the current open street at the actor's position before taking the new entrance.
export function reroute(plan,position,dest,step,traffic){
  const here={x:position.x,z:position.z};
  const lanes=plan.links.filter(link=>!plan.pavement||link.opens<=step).map(({a,b})=>{
    const point=nearest(here,plan.nodes[a],plan.nodes[b]);
    const key=distance(point,plan.nodes[a])<distance(point,plan.nodes[b])?a:b;
    return {point,key,d:distance(here,point)};
  }).sort((a,b)=>a.d-b.d);
  for(const {point,key} of lanes){
    const path=walkingRoute(plan,{front:here,approach:point,node:key},dest,step,traffic);
    if(path.length)return path;
  }
  return [];
}

// Outline the surveyed settlement with a rounded, seed-specific meadow margin.
export function islandOutline(elements,t){
  const n=48,x=elements.reduce((s,e)=>s+e.x,0)/elements.length,z=elements.reduce((s,e)=>s+e.z,0)/elements.length;
  const supports=Array.from({length:n},(_,i)=>{
    const a=i*2*Math.PI/n,nx=Math.cos(a),nz=Math.sin(a);
    const limit=Math.max(...elements.flatMap(e=>(e.points??[e]).map(p=>nx*(p.x-x)+nz*(p.z-z)+e.radius)));
    return {nx,nz,limit:limit+4.9+1.3*Math.sin(3*a+t.phase)+.85*Math.cos(5*a+t.turn)};
  });
  return outlineFromSupports(x,z,supports);
}
export function outlineFromSupports(x,z,supports){
  const ring=supports.map(({nx,nz})=>{
    const radius=Math.min(...supports.map(s=>{const dot=s.nx*nx+s.nz*nz;return dot>.01?s.limit/dot:Infinity;}));
    return {x:x+nx*radius,z:z+nz*radius};
  });
  return {x,z,supports,ring};
}
export function insideIsland(island,x,z,margin=0){
  return island.supports.every(s=>s.nx*(x-island.x)+s.nz*(z-island.z)<=s.limit-margin);
}

// Keep exact door and dock endpoints. Opposing walkers pass on their own right.
export function streetLane(points,index){
  // Walkers take a personal line within the street. A gentle, continuous
  // change in clearance avoids four parallel rows on long shared approaches.
  const phase=index*2.39996;
  const middle=.13+.15*Math.sin(phase);
  return points.map((p,i)=>{
    if(i===0||i===points.length-1)return p;
    const before=points[i-1],after=points[i+1];
    const dx=after.x-before.x,dz=after.z-before.z,len=Math.hypot(dx,dz);
    const offset=middle+.09*Math.sin(phase+p.x*.23+p.z*.13);
    return len<.01?p:{...p,x:p.x+offset*dz/len,z:p.z-offset*dx/len};
  });
}
