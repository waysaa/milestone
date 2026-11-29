import {hash,shuffled} from '../../../src/random.ts';
import {polygonsOverlap,polygonDistance} from '../../../src/footprints.ts';
import {footprint} from '../footprint.js';
import {withinOverview} from './framing.js';
import {byId,BRIDGE,recipe} from './catalog.js';
import {bankDistance,bankWidth,ground,stream} from './river.js';
import {bridgeStrip} from './survey.js';

const designs={
  repair:'repair-shed',slip:'slipway',heavy:'treadwheel',spar:'spar-shed',
  rope:'ropewalk',store:'bonded-store',winch:'chain-winch',cart:'repair-cart',
};
const fittings={
  timber:'burgh-shop-timber',steam:'item-193',sail:'item-192',sled:'item-052',skid:'item-140',
  inspect:'item-195',sling:'item-058',
};
const traditions=[
  {name:'船台修造场',roles:['slip','timber','repair','spar','winch','cart','rope','steam','sail','sled']},
  {name:'踏轮重装埠',roles:['slip','heavy','timber','store','repair','winch','cart','skid','inspect','steam']},
  {name:'桅木索具埠',roles:['slip','timber','spar','rope','store','repair','cart','sail','steam','inspect']},
  {name:'河船起卸场',roles:['slip','heavy','timber','repair','spar','store','cart','sail','inspect','sling']},
];
const depth={slip:3.8,heavy:7.7,winch:9,store:16,repair:25,spar:29,rope:32,cart:21,steam:24,sail:21,sled:28,skid:12,timber:30,inspect:17,sling:12};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=(p,x,z,s)=>({x:p.x+x*s,z:p.z+z*s});
export function yardStrip(a,b,width){
  const len=dist(a,b)||1,x=(b.z-a.z)*width/len,z=(a.x-b.x)*width/len;
  return [{x:a.x+x,z:a.z+z},{x:b.x+x,z:b.z+z},{x:b.x-x,z:b.z-z},{x:a.x-x,z:a.z-z}];
}

function coreGround(plan){
  const blocks=[],roads=[];
  for(const e of plan.elements){
    if(e.site==='crossing')blocks.push(bridgeStrip(e,1.7));
    else if(byId.get(e.asset)?.bounds)blocks.push(footprint(byId.get(e.asset),e,e.scale,e.yaw));
    if(e.forecourt)blocks.push(e.forecourt);
    if(e.front&&e.approach&&dist(e.front,e.approach)>.1)blocks.push(yardStrip(e.front,e.approach,.32));
  }
  for(const {points,width} of [...plan.streets,...plan.exits.map(points=>({points,width:1}))])
    for(let i=1;i<points.length;i++)roads.push(yardStrip(points[i-1],points[i],width));
  return {blocks,roads};
}

// A basin on the original river or lake can cut across a nominal river cross-section.
// Find the actual transition to dry ground before measuring a yard from its waterline.
function shoreAt(t,x,side){
  let z=stream(t,x)+side*bankWidth(t,x);
  for(let i=0;i<32;i++){
    const d=bankDistance(t,x,z);
    if(Math.abs(d)<.016)break;
    z-=side*Math.max(-4,Math.min(4,d));
  }
  return {x,z};
}

// Continue both oak rails from the measured GLB joint into the actual basin.
// Use the higher bed beneath the two rails so neither stands inside a dry bank.
export function launchRails(t,origin,fx,fz){
  const join=point(origin,fx,fz,2.74),railTop=.3522,step=.38;
  const points=[{...join,y:t.quayRise+railTop}];
  let submerged=0;
  for(let i=1;i<=25;i++){
    const p=point(join,fx,fz,i*step),left=point(p,fz,-fx,-.84),right=point(p,fz,-fx,.84);
    const floor=Math.max(ground(t,p.x,p.z),ground(t,left.x,left.z),ground(t,right.x,right.z));
    const y=Math.max(-.23,floor+Math.max(.13,railTop-i*step*.135));
    if(y>points.at(-1).y+.015)return;
    points.push({...p,y});
    submerged=y<-.12?submerged+step:0;
    if(submerged>1.5)return points;
  }
}

function workingPlots(plan,frame,base,groundSpace,tradition){
  const {terrain:t,seed}=plan,{side,x}=base,quay=shoreAt(t,x,side);
  const shoreSlope=(shoreAt(t,x+1,side).z-shoreAt(t,x-1,side).z)/2;
  if(Math.abs(shoreSlope)>1.7)return;
  const norm=Math.hypot(1,shoreSlope),ux=1/norm,uz=shoreSlope/norm,nx=-uz*side,nz=ux*side;
  const flat=q=>bankDistance(t,q.x,q.z)>.60&&Math.abs(ground(t,q.x,q.z)-t.quayRise)<1e-7;
  const physical=[],clearances=[],lots=[];
  const handed=hash(seed+':shipwright-handedness')%2?1:-1,mirror=base.reverse?-handed:handed;
  const berths={slip:0,heavy:7,winch:-6,store:6.8,repair:-3.5,spar:4.5,rope:-7.5,cart:3,steam:-5.5,sail:7,sled:3,skid:-4,timber:-7,inspect:7,sling:2.8};
  const offsets=[0,2.2,-2.2,4.5,-4.5,7.2,-7.2,10.5,-10.5,14,-14,18,-18];
  for(const role of tradition.roles){
    const asset=fittings[role]??'burgh-port-'+designs[role],a=byId.get(asset);
    const bearings=role==='slip'?[[ -nx,-nz ]]:role==='heavy'||role==='winch'?[[-nx,-nz],[ux*mirror,uz*mirror],[-ux*mirror,-uz*mirror]]:
      [[ux*mirror,uz*mirror],[-ux*mirror,-uz*mirror],[-nx,-nz],[nx,nz]];
    let lot;
    const preferred=berths[role]*mirror;
    search:for(const spread of offsets)for(const shift of (role==='slip'?[0,.65,-.35]:[0,2.6,-2.6,5,-5]))
      for(const [fx,fz] of bearings){
        const q=point(point(quay,ux,uz,preferred+spread),nx,nz,depth[role]+shift);
        const d=bankDistance(t,q.x,q.z);
        if(!flat(q)||(role==='slip'&&(d<2.8||d>4.25))||(['repair','spar','rope','timber'].includes(role)&&(d<20||d>39)))continue;
        const yaw=Math.atan2(fx,fz),scale=1,poly=footprint(a,q,scale,yaw);
        if(!poly.every(v=>flat(v)&&frame(v,t.quayRise)&&frame(v,t.quayRise+a.bounds[4])))continue;
        const toe=point(q,fx,fz,a.bounds[5]);
        if(role==='slip'&&bankDistance(t,toe.x,toe.z)>1.75)continue;
        if(groundSpace.blocks.some(p=>polygonsOverlap(p,poly,.72))||groundSpace.roads.some(p=>polygonsOverlap(p,poly,.15))||
          clearances.some(p=>polygonsOverlap(p,poly,.72)))continue;
        // The hauling lane approaches the side of the slip, leaving the launch line open.
        const forward=role==='slip'?[ux*mirror,uz*mirror]:[fx,fz];
        const doorReach=role==='slip'?a.bounds[3]+.90:a.bounds[5]+.93;
        const front=point(q,...forward,doorReach),approach=point(q,...forward,doorReach+.82);
        const door=yardStrip(q,approach,.76);
        if(!flat(front)||!flat(approach)||!frame(approach,t.quayRise)||
          groundSpace.blocks.some(p=>polygonsOverlap(p,door,.35))||clearances.some(p=>polygonsOverlap(p,door,.30)))continue;
        let launchWay,launchSpace;
        if(role==='slip'){
          launchWay=launchRails(t,q,fx,fz);
          if(!launchWay)continue;
          launchSpace=yardStrip(launchWay[0],launchWay.at(-1),1.33);
          if(groundSpace.blocks.some(p=>polygonsOverlap(p,launchSpace,.42))||
            groundSpace.roads.some(p=>polygonsOverlap(p,launchSpace,.12)))continue;
        }
        lot={id:'shipyard/'+asset,asset,group:a.group,site:'land',...q,yaw,scale,side,front,approach,node:'shipyard/'+role,
          radius:Math.hypot(a.bounds[3]-a.bounds[0],a.bounds[5]-a.bounds[2])/2,
          district:tradition.name,harborYard:true,harborRole:role};
        if(launchWay){lot.launchWay=launchWay;physical.push(launchSpace);clearances.push(launchSpace);}
        physical.push(poly);clearances.push(poly,door);break search;
      }
    if(!lot)return;
    lots.push(lot);
  }
  return {lots,physical,clearances,quay,side};
}

// Join the doors to the street network using unobstructed cart-width segments.
// A newly surveyed lane can serve the next shop at the same yard.
function access(plan,frame,yard,blocks,allowDetour){
  const {terrain:t}=plan,lanes=[],nodes={},links=[];
  const local=blocks.concat(yard.physical);
  const available=Object.entries(plan.nodes).filter(([,p])=>Math.sign(p.z-stream(t,p.x))===yard.side&&dist(p,yard.quay)<85);
  const navigable=(a,b)=>{
    const corridor=yardStrip(a,b,.65);
    if(local.some(poly=>polygonsOverlap(poly,corridor,.14)))return false;
    const len=dist(a,b),n=Math.ceil(len/.72);
    for(let j=0;j<=n;j++){
      const f=n?j/n:0,p={x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f};
      if(bankDistance(t,p.x,p.z)<.88||Math.abs(ground(t,p.x,p.z)-t.quayRise)>1e-7||!frame(p,t.quayRise))return false;
    }
    return true;
  };
  const destination=p=>available.map(([id,v])=>({id,v,d:dist(p,v)})).sort((a,b)=>a.d-b.d)
    .find(({v,d})=>d<47&&navigable(p,v));
  function detour(start){
    // Search for a passage around existing houses and forecourts if a simple
    // elbow cannot reach the quay. Then survey the straight clear portions.
    const step=1.8,directions=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,1],[-1,1],[1,-1]];
    const search=[{x:start.x,z:start.z,i:0,j:0}],visited=new Set(['0/0']);
    for(let i=0;i<search.length&&i<1750;i++){
      const here=search[i];
      const target=available.find(([,q])=>dist(q,here)<3.4&&navigable(q,here));
      if(target){
        const back=[target[1]];
        for(let station=here;station;station=station.parent)back.push(station);
        const route=[{x:back[0].x,z:back[0].z}];
        for(let j=0;j<back.length-1;){
          let k=back.length-1;
          while(k>j+1&&!navigable(back[j],back[k]))k--;
          route.push({x:back[k].x,z:back[k].z});j=k;
        }
        return {id:target[0],points:route};
      }
      for(const [dx,dz] of directions){
        const ni=here.i+dx,nj=here.j+dz,key=ni+'/'+nj;
        if(visited.has(key)||Math.abs(ni)>35||Math.abs(nj)>35)continue;
        const station={x:start.x+ni*step,z:start.z+nj*step,i:ni,j:nj,parent:here};
        if(!navigable(here,station))continue;
        visited.add(key);search.push(station);
      }
    }
  }
  for(const lot of yard.lots){
    const p=lot.approach;
    let end=destination(p),bend;
    if(!end){
      search:for(const r of [3,6,10,15])for(let j=0;j<16;j++){
        const a=j*Math.PI/8,q=point(p,Math.cos(a),Math.sin(a),r);
        if(!navigable(p,q))continue;
        end=destination(q);if(end){bend=q;break search;}
      }
    }
    let route;
    if(end)route={id:end.id,points:bend?[end.v,bend,p]:[end.v,p]};
    else if(allowDetour)route=detour(p);
    if(!route)return;
    const id='shipyard-lane-'+lot.harborRole,points=route.points;
    const keys=points.map((_,i)=>i===0?route.id:i===points.length-1?lot.node:id+'/'+i);
    for(let i=1;i<points.length;i++){
      nodes[keys[i]]=points[i];available.push([keys[i],points[i]]);
      links.push({a:keys[i-1],b:keys[i],length:dist(points[i-1],points[i])});
    }
    lanes.push({id,width:.64,side:yard.side,keys,points});lot.lane=id;lot.station=points.length-1;
  }
  return {nodes,links,lanes};
}

export function* harborSurveys(plan,overview){
  const {seed,terrain:t}=plan,frame=withinOverview(overview),space=coreGround(plan);
  const style=hash(seed+':shipwright-charter')%traditions.length,tradition=traditions[style];
  // The coastward or upriver end and the working bank vary independently.
  const bases=[];
  for(const side of [-1,1])for(let x=-77;x<=106;x+=2.6){
    const shore=shoreAt(t,x,side);
    if(!frame(shore,t.quayRise)||Math.abs(bankDistance(t,shore.x,shore.z))>.25)continue;
    bases.push({side,x});
  }
  const shoreEnd=hash(seed+':working-bank-end')%2?1:-1;
  const ranked=shuffled(bases,hash(seed+':boatbuilders')).sort((a,b)=>{
    const priority=c=>Math.abs(c.x)>31?0:1;
    return priority(a)-priority(b)||Number(a.x*shoreEnd<0)-Number(b.x*shoreEnd<0);
  });
  // On a constrained bank, survey the gaps between stations from the opposite
  // side of the working lane before turning to the remaining surveyed frontage.
  const alternatives=ranked.flatMap(base=>[
    {...base,reverse:true},{...base,x:base.x+1.3},{...base,x:base.x-1.3,reverse:true},
  ]);
  for(const base of [...ranked,...alternatives]){
    const yard=workingPlots(plan,frame,base,space,tradition);
    if(!yard)continue;
    const roads=access(plan,frame,yard,space.blocks,base.reverse);if(!roads)continue;
    const bridge=plan.elements.find(e=>e.asset===BRIDGE),slip=yard.lots[0];
    const timber=yard.lots.find(e=>e.harborRole==='timber');
    const core=new Map(plan.elements.map(e=>[e.id,e])),sources=new Map();
    for(const id of plan.order){
      const output=recipe(core.get(id).asset)?.output;
      if(output&&!sources.has(output))sources.set(output,id);
    }
    sources.set('timber',timber.id);
    for(const lot of yard.lots){
      const needs=new Set(yard.side===1?[bridge.id]:[]);
      if(lot!==slip)needs.add(slip.id);
      for(const good of Object.keys(recipe(lot.asset)?.needs??{}))needs.add(sources.get(good));
      if(lot.harborRole==='store')needs.add(timber.id);
      lot.requires=[...needs];
    }
    const center=yard.lots.reduce((p,e)=>({x:p.x+e.x/yard.lots.length,z:p.z+e.z/yard.lots.length}),{x:0,z:0});
    const waterline=slip.launchWay.find(p=>p.y<.014);
    const harborWorks={name:tradition.name,style,side:yard.side,quay:{x:waterline.x,z:waterline.z},center,entrance:roads.lanes[0].points[0],lots:yard.lots.map(e=>e.id)};
    const reserved=[...yard.clearances,...roads.lanes.flatMap(l=>l.points.slice(1).map((b,i)=>yardStrip(l.points[i],b,l.width+.18)))];
    yield {harborWorks,lots:yard.lots,reserved,...roads};
  }
}
