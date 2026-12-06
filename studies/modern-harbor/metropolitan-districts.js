import {coastalSurvey,surveyBlock,planBoroughStreets,surveyFrontage} from './borough-streets.js';
import {contains} from './coastal-survey.js';
import {mainFront,streetFrontages,neighborhoodUse,planWards} from './residential-plan.js';
import {avenues} from './island-plan.js';

export const towerNames={skyGate:'空中连廊双塔',gardenTower:'退台花园塔',exchangeTower:'钟冠交易大厦',
  chevron:'斜撑金融塔',lens:'弧面晶冠塔',drum:'圆筒海景塔',setback:'阶梯写字楼',helix:'扭转办公塔',
  sail:'风帆大厦',needle:'尖顶电讯塔',bundle:'束筒商务楼',lantern:'悬挑灯笼塔',terraces:'叠院公寓塔'};

export function metroDistricts(plan,random,target,version=6){
  const {blocks,lots,geography,home,family}=plan;
  function draw(a,count){const pool=[...a];return Array.from({length:count},()=>pool.splice(Math.floor(random()*pool.length),1)[0]);}
  const towers=draw(Object.keys(towerNames),4+Math.floor(random()*3));
  // Share the southern edge with the existing boulevard junctions.
  const {phase}=geography;
  const xs=[...avenues,155],zs=[-91];
  for(let i=0;i<13;i++){
    xs.unshift(xs[0]-Math.round(35+4*Math.cos(i*.84+phase)));
    zs.unshift(zs[0]-Math.round(35+4*Math.sin(i*.65-phase)));
  }
  const shoreward=zs[4],inland=zs[8];
  if(version>=6){
    for(let k=0;k<9;k++)zs.push(zs.at(-1)+Math.round(36+3*Math.sin(k*.72+phase)));
  }
  const project=coastalSurvey(geography,shoreward,inland,xs);
  const grid=[xs,zs],candidates=new Map();
  const key=(i,j)=>i+','+j;

  const centers=family===0?[[-290+random()*100,-210],[-70,-345]]:family===1?[[42,-248],[-290,-310]]:[[-180+random()*120,-325]];
  const spine=family===0?[-335,-210]:family===1?[-52,-350]:[-160,-285];
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
    const x=(xs[i]+xs[i+1])/2,z=(zs[j]+zs[j+1])/2;
    const w=xs[i+1]-xs[i],d=zs[j+1]-zs[j];
    if(j>=13){
      // Expand onto the open western peninsula around westBay, staying clear
      // of the island channel, bridge-west landing houses, farms and highway.
      if(xs[i+1]>-212)continue;
      if(xs[i+1]>-272&&zs[j]<-52)continue;
      if(zs[j+1]>(x<-380?228:240))continue;
    }
    if(![-1,1].every(s=>[-1,1].every(t=>contains(geography.shores[0],x+s*(w/2+2),z+t*(d/2+2)))))continue;
    if(geography.shores[0].some(p=>Math.abs(p.x-x)<=w/2+2&&Math.abs(p.z-z)<=d/2+2))continue;
    // The greenway follows low land between the northern wards. Leave
    // crossings at the two collector streets and the harbor approach.
    const ravine=-260+68*Math.sin(x/118+phase);
    if(Math.abs(z-ravine)<18&&i%7!==2&&i%7!==3)continue;
    const variation=random()*39;
    const field=surveyBlock({x,z,w,d},project);
    if(field.some(([px,pz],k)=>(k<5||k>=20||k%5===0||k%5===4)&&
      ![-5,5].every(a=>[-5,5].every(b=>contains(geography.shores[0],px+a,pz+b)))))continue;
    const near=version>=6&&j>=13
      ?Math.hypot((x+390)*.78,(z-55)*.88)*.80+28
      :Math.hypot((x-spine[0])*.83,(z-spine[1])*1.1);
    candidates.set(key(i,j),{id:'borough-'+i+'-'+j,region:'borough',i,j,x,z,w,d,field,score:near+variation});
  }
  const root=[...candidates.values()].find(b=>b.i===14&&b.j===12);
  const queue=[root],seen=new Set([root.id]),districts=[];
  const desired=version>=6?248+Math.floor(random()*14):165+Math.floor(random()*11);
  while(queue.length&&districts.length<desired){
    queue.sort((a,b)=>b.score-a.score);
    const b=queue.pop();districts.push(b);
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const n=candidates.get(key(b.i+di,b.j+dj));
      if(n&&!seen.has(n.id)){seen.add(n.id);queue.push(n);}
    }
  }

  const northernOnly=districts.filter(b=>b.j<=12);
  const corePool=version>=6&&northernOnly.length>=20?northernOnly:districts;
  const coreCenters=centers.map(c=>corePool.reduce((a,b)=>Math.hypot(b.x-c[0],b.z-c[1])<Math.hypot(a.x-c[0],a.z-c[1])?b:a));
  const distance=b=>Math.min(...coreCenters.map(c=>{
    const dx=c.x-b.x,dz=c.z-b.z;
    if(family===0)return Math.hypot(dx*.70,dz+.28*dx);
    if(family===1)return Math.hypot(dx*.83,dz-.20*dx);
    return Math.hypot(dx,1.15*dz);
  }));
  const highrise=new Set([...corePool].sort((a,b)=>distance(a)-distance(b)).slice(0,12+family*3));
  const {assignments,centers:neighborhoodCenters}=planWards(districts,highrise,[],coreCenters,phase);
  const {village,villas,homes}=neighborhoodCenters;
  village.gathering=true;
  for(const b of highrise)b.highrise=true;
  const reserved=new Set([...highrise,village,villas,homes]);
  function publicSite(kind,anchor,di,dj){
    let sites=districts.filter(b=>!reserved.has(b)&&(version<6||!b.towerSides));
    if(!sites.length)sites=districts.filter(b=>!reserved.has(b));
    if(kind==='market'){
      const adjacent=sites.filter(b=>Math.abs(b.i-anchor.i)+Math.abs(b.j-anchor.j)===1);
      if(adjacent.length)sites=adjacent;
    }
    const cost=b=>Math.hypot(b.i-anchor.i-di,b.j-anchor.j-dj);
    const site=sites.reduce((a,b)=>cost(b)<cost(a)?b:a);
    site.civic=kind;reserved.add(site);assignments.delete(site);
    if(kind==='market'&&Math.abs(site.i-anchor.i)+Math.abs(site.j-anchor.j)===1){
      anchor.squareSide=site.i>anchor.i?1:site.i<anchor.i?3:site.j>anchor.j?0:2;
      site.squareSide=(anchor.squareSide+2)%4;
    }
  }
  // Market and village green share a neighborhood. Libraries, schools and
  // playing fields serve separate catchments instead of repeating a civic kit.
  publicSite('market',village,1,0);
  publicSite('school',village,-2,1);
  publicSite('greenhouse',village,2,-2);
  publicSite('park',villas,1,0);
  publicSite('court',villas,-1,2);
  publicSite('library',homes,0,1);
  publicSite('postHall',homes,-2,0);
  publicSite('school',homes,3,0);
  publicSite('park',homes,-2,2);
  publicSite('aquaticCenter',villas,2,-1);
  publicSite('gallery',coreCenters[0],0,2);
  publicSite('science',coreCenters.at(-1),-2,0);
  publicSite('park',coreCenters.at(-1),2,2);
  let westHub=null;
  if(version>=6){
    // Add contemporary university, R&D, cultural and clean-energy facilities
    // across both the northern borough and the expanded western peninsula.
    publicSite('researchHub',coreCenters[0],2,-2);
    publicSite('campusHall',homes,-1,-3);
    publicSite('amphitheater',villas,-2,-1);
    publicSite('ecoLogistics',village,-3,-1);
    const westBlocks=districts.filter(b=>b.j>=13&&!reserved.has(b)&&!b.towerSides);
    const uniqueIcons=new Set();
    const once=new Set(['science','plaza','gallery','aquaticCenter','athletics','hospital']);
    const campusKit=['campusHall','researchHub','boulevardArcade','library','workshopLofts','terraceHotel','science','plaza','school','park'];
    const shoreKit=['amphitheater','greenhouse','park','pavilionHotel','aquaticCenter','athletics','gallery','boulevardArcade','court','hospital'];
    const energyKit=['solarPark','windFarm','ecoLogistics','warehouseWedge','workshopLofts','solarPark','park','ecoLogistics'];
    const phaseTag=Math.floor(phase*13);
    const nextKind=(kit,ref)=>{
      for(let tries=0;tries<kit.length;tries++){
        const k=kit[ref.i++%kit.length];
        if(once.has(k)){if(uniqueIcons.has(k))continue;uniqueIcons.add(k);}
        return k;
      }
      return 'park';
    };
    const cRef={i:0},sRef={i:0},eRef={i:0};
    for(const b of westBlocks){
      // Preserve ~30% of western peninsula blocks as mixed waterfront housing;
      // devote ~70% to university, research, cultural parks and clean-energy zones.
      if(((b.i*3+b.j*5+phaseTag)%10+10)%10<3)continue;
      let kind;
      if(b.x<=-455||(b.z>=105&&b.x<=-370))kind=nextKind(energyKit,eRef);
      else if(b.z<42)kind=nextKind(campusKit,cRef);
      else kind=nextKind(shoreKit,sRef);
      b.civic=kind;reserved.add(b);assignments.delete(b);
    }
    const westCandidates=districts.filter(b=>b.j>=13);
    if(westCandidates.length){
      westHub=westCandidates.reduce((a,b)=>Math.hypot(b.x+360,b.z-35)<Math.hypot(a.x+360,a.z-35)?b:a);
    }
  }
  for(const [b,ward] of assignments)b.ward=ward;
  const streets=planBoroughStreets(districts,grid,phase,coreCenters,neighborhoodCenters,westHub?[westHub]:[]);
  const counts=new Map(districts.map(b=>[b,b.ward?2:1]));
  counts.set(village,3);
  // Add a second row of addresses near town before dividing villa gardens.
  // Each potential slot has a stable priority within its street neighborhood.
  const priority={town:[0,1.05],village:[.80,3.55],villas:[2.95,5.15]};
  const slots=[...assignments.keys()].flatMap(b=>priority[b.ward].map((base,i)=>({b,size:i+3,score:base+random()*.98})))
    .filter(slot=>slot.size>counts.get(slot.b));
  slots.sort((a,b)=>a.score-b.score);
  const baseCount=lots.length+[...counts.values()].reduce((a,b)=>a+b,0);
  const extra=version>=6
    ?Math.max(0,Math.min(Math.floor(slots.length*.82),target-baseCount))
    :target-baseCount;
  if(extra<0||extra>slots.length)throw Error('Metropolitan lots exceed surveyed frontages');
  for(const {b} of slots.slice(0,extra))counts.set(b,counts.get(b)+1);
  let tower=0;
  districts.forEach(b=>{
    blocks.push(b);
    const count=counts.get(b),pattern=b.i*71+b.j*29+Math.floor(phase*43);
    const plots=b.ward?streetFrontages(b,count):[];
    for(let n=0;n<count;n++){
      const variant=Math.floor(random()*32);
      let kind,lot;
      if(!b.ward){
        kind=b.highrise?towers[tower++%towers.length]:b.civic;
        lot={dx:0,dz:0,w:b.w-7,d:b.d-7,front:mainFront(b),onLane:false,fit:true};
      }else{
        const variation=Math.floor(random()*5);
        lot=plots[n];kind=neighborhoodUse(b,plots,n,pattern,variation,random());
      }
      lot.plot=surveyFrontage(b,lot);
      const rank=27+Math.hypot(b.x-home[0],b.z-home[1])*.26+random()*39+(highrise.has(b)?24:0);
      lots.push({id:b.id+'/'+n,kind,name:towerNames[kind]??plan.label(kind,variant),block:b,...lot,variant,rank});
    }
  });
  return {grid,streets,towers,neighborhoodCenters,centers:coreCenters,westHub};
}
