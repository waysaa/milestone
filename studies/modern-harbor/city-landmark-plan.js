import {contains} from './coastal-survey.js';
import {streetSample} from './borough-streets.js';

const families = {
  tower: {twinLantern:'海门双柱连廊塔', latticeSpire:'海风格构塔', skyRing:'云环观光塔'},
  bridge: {tiedArch:'潮门系杆拱桥', suspension:'双塔悬索海桥', harpBridge:'白帆竖琴斜拉桥'},
  sports: {footballBowl:'海岬环冠足球场', velodrome:'木浪自行车馆', aquaticArena:'海帆水上运动中心'},
  culture: {maritimeMuseum:'船坞海事博物馆', fanTheater:'潮扇大剧院', oceanarium:'蓝鲸海洋馆'},
};
export const landmarkDesigns = Object.fromEntries(Object.entries(families).flatMap(([family, designs]) =>
  Object.entries(designs).map(([id, name]) => [id, {name, family}])));

function corners({x,z,angle,width,depth},margin=0) {
  const c=Math.cos(angle),s=Math.sin(angle);
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[
    x+u*(width/2+margin)*c+v*(depth/2+margin)*s,
    z-u*(width/2+margin)*s+v*(depth/2+margin)*c,
  ]);
}
function overlaps(a,b) {
  for(const polygon of [a,b])for(let i=0;i<polygon.length;i++) {
    const p=polygon[i],q=polygon[(i+1)%polygon.length];
    const projection=([x,z])=>x*(q[1]-p[1])-z*(q[0]-p[0]);
    const u=a.map(projection),v=b.map(projection);
    if(Math.max(...u)<=Math.min(...v)||Math.max(...v)<=Math.min(...u))return false;
  }
  return true;
}

// The stadium has its own city-sized parcel at a public street. Survey the
// complete entrance plaza and stands against surrounding blocks and the beach.
function waterDistance(shore,x,z) {
  let best=Infinity;
  for(let i=0;i<shore.length;i++){
    const a=shore[i],b=shore[(i+1)%shore.length],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
    best=Math.min(best,Math.hypot(x-a.x-t*dx,z-a.z-t*dz));
  }
  return best;
}
function sportsCampus(blocks,shore,walk,random,waterside) {
  const boroughs=blocks.filter(b=>b.field);
  const fields=boroughs.map(b=>[0,4,24,20].map(i=>b.field[i]));
  const addresses=new Set(boroughs.map(b=>b.i+','+b.j));
  const motor=s=>s.type&&s.type!=='path';
  const candidates=[];
  for(const b of boroughs) {
    const [cx,cz]=b.field[12];
    if(cz> -155)continue;
    for(const [i,[di,dj]] of [[0,1],[1,0],[0,-1],[-1,0]].entries()){
      if(addresses.has((b.i+di)+','+(b.j+dj)))continue;
      const side=b.streetSides[i],a=side.points[0],e=side.points.at(-1);
      const mid=[(a[0]+e[0])/2,(a[1]+e[1])/2];
      const tangent=[(e[0]-a[0])/side.length,(e[1]-a[1])/side.length];
      let [nx,nz]=[-tangent[1],tangent[0]];
      if(nx*(mid[0]-cx)+nz*(mid[1]-cz)<0){nx=-nx;nz=-nz;}
      const angle=Math.atan2(-nx,-nz);
      const curb=motor(side)?streetSample(side,side.length/2):[a,e].find(end=>
        b.streetSides.some(other=>motor(other)&&other.points.some(p=>Math.hypot(end[0]-p[0],end[1]-p[1])<1)));
      if(!curb)continue;
      const site={x:curb[0]+nx*25,z:curb[1]+nz*25,angle,width:57,depth:40};
      const footprint=corners(site,2.5);
      if(footprint.some(([x,z])=>z> -116||!contains(shore,x,z))||fields.some(field=>overlaps(footprint,field)))continue;
      const polygon=footprint.map(([x,z])=>({x,z}));
      if(shore.some(p=>contains(polygon,p.x,p.z)))continue;
      if(walk){
        const poly=corners(site,5).map(([x,z])=>({x,z}));
        if([walk.line.points,...walk.entries.map(e=>e.points)].some(line=>line.some(([x,z])=>contains(poly,x,z))))continue;
      }
      const shoreGap=waterside?Math.min(...corners(site).map(([x,z])=>waterDistance(shore,x,z))):null;
      candidates.push({site,shoreGap,access:['borough',b.i,b.j],curb,score:random()});
    }
  }
  if(!candidates.length)throw new Error('Missing surveyed stadium grounds');
  const waterfront=waterside?candidates.filter(c=>c.shoreGap<=24):[];
  return (waterfront.length?waterfront:candidates).sort((a,b)=>b.score-a.score)[0];
}

export function addCityLandmarks(lots,blocks,geography,walk,random) {
  const choose=a=>a[Math.floor(random()*a.length)];
  const oldIcons=new Set(['tidal','concert','broadcast','wheel']);
  const selected=lots.filter(l=>oldIcons.has(l.id));
  for(const lot of selected){
    lot.milestone=true;lot.constructionKind='landmark';
    const [x,z,angle]={tidal:[-66,44,0],concert:[-65,77,0],broadcast:[104.5,16,0],wheel:[103,76,0]}[lot.id];
    lot.worldSite={x,z,angle};
  }
  const used=new Set(selected.map(l=>l.block));
  const usedModels=new Set();
  function mark(lot,family,site,model=choose(Object.keys(families[family]).filter(id=>!usedModels.has(id)))) {
    usedModels.add(model);
    Object.assign(lot,{design:model,name:landmarkDesigns[model].name,worldSite:site,
      milestone:true,constructionKind:family==='bridge'?'bridge':'landmark'});
    selected.push(lot);return lot;
  }
  const bridge=choose(lots.filter(l=>['bridge-south','bridge-south-east'].includes(l.id)));
  mark(bridge,'bridge',{x:bridge.id==='bridge-south'?-82:88,z:120,angle:Math.PI/2,width:12,depth:62});
  let sportsModel=choose(Object.keys(families.sports));
  const campus=sportsCampus(blocks,geography.shores[0],walk,random,sportsModel==='aquaticArena');
  if(sportsModel==='aquaticArena'&&campus.shoreGap>24)sportsModel=choose(['footballBowl','velodrome']);
  const stadium=mark({id:'metro-stadium',rank:90+random()*26,access:campus.access,curb:campus.curb,shoreGap:campus.shoreGap},'sports',campus.site,sportsModel);
  lots.push(stadium);
  const founder=lots.find(l=>l.rank===0).block;
  const available=blocks.filter(b=>b.region==='island'&&b!==founder&&
    (b.j===5||(b.i===0||b.i===6)&&b.j>=2)&&!used.has(b));
  function waterfrontSite(family) {
    const eligible=available.filter(b=>!used.has(b));
    // The active waterfront faces the southern promenade or the headlands.
    // Select the theater's door toward the water; keep space around each icon.
    const spaced=eligible.filter(b=>selected.every(l=>!l.block||Math.hypot(b.x-l.block.x,b.z-l.block.z)>40));
    const b=choose(spaced.length?spaced:eligible);
    used.add(b);
    const angle=b.j===5?0:b.i===0?-Math.PI/2:Math.PI/2;
    const site={x:b.x,z:b.z,angle,width:angle===0?b.w-7:b.d-7,depth:angle===0?b.d-7:b.w-7};
    for(let i=lots.length-1;i>=0;i--)if(lots[i].block===b)lots.splice(i,1);
    const lot=mark({id:'cape-'+family+'-'+b.id,kind:'publicLandmark',rank:family==='tower'?92+random()*28:119+random()*37,
      block:b,dx:0,dz:0},family,site);
    lots.push(lot);
  }
  waterfrontSite('culture');waterfrontSite('tower');
  if(random()<.56)waterfrontSite(choose(['tower','culture']));
  return selected;
}
