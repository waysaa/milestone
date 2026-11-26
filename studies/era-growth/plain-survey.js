import {hash,random} from '../../src/random.ts';
import {footprint} from './footprint.js';
import {insideIsland,outlineFromSupports} from './streets.js';
import {bankDistance,stream,bankWidth} from './surface.js';
import {shoreDistance} from './plain.js';
import {layouts as medievalNames} from './medieval/survey.js';
import {isBankFixture} from './ancient-catalog.js';

export const shoreNames={river:'河畔平原',lake:'湖畔平原',sea:'滨海平原'};

// Include the full mature footprint, even at the one-resident opening. The
// boundary comes from the actual saved survey, so changing a view cannot
// shift a shoreline or introduce a hill beneath a later building.
function townBoundary(plan,assets){
  const points=[plan.camp];
  for(const lot of plan.elements){
    if(lot.site==='road'||lot.site==='crossing'||lot.site==='water')continue;
    const asset=assets.get(lot.asset);
    points.push(...(asset?.bounds?footprint(asset,lot,lot.scale,lot.yaw):[lot]));
    if(lot.front)points.push(lot.front);
    if(lot.forecourt)points.push(...lot.forecourt);
  }
  for(const street of plan.streets??[]){
    for(const p of street.points)points.push({x:p.x-street.width,z:p.z-street.width},{x:p.x+street.width,z:p.z+street.width},
      {x:p.x-street.width,z:p.z+street.width},{x:p.x+street.width,z:p.z-street.width});
  }
  return (nx,nz)=>points.reduce((limit,p)=>Math.max(limit,p.x*nx+p.z*nz),-Infinity);
}

function coastRoad(path,shore,t){
  if(!path.some(p=>shoreDistance(shore,p.x,p.z)<2))return path;
  const side=Math.sign(path[0].z-stream(t,path[0].x))*Math.sign(shore.nx);
  return path.map(p=>{
    const excess=Math.max(0,p.x*shore.nx+p.z*shore.nz-shore.edge+2);
    return {x:p.x-excess*(shore.nx+1.3*side*shore.nz),z:p.z-excess*(shore.nz-1.3*side*shore.nx)};
  });
}

function surveyBanks(plan,assets){
  const samples=new Map(),t=plan.terrain;
  for(const lot of plan.elements){
    if(!['home','industry','landmark','trade','civic','garden'].includes(lot.group))continue;
    if(lot.site!=='land'&&(lot.site!=='shore'||isBankFixture(lot.asset)))continue;
    if(!assets.get(lot.asset)?.bounds)continue;
    const shape=footprint(assets.get(lot.asset),lot,lot.scale,lot.yaw);
    for(let i=0;i<shape.length;i++){
      const a=shape[i],b=shape[(i+1)%shape.length],steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.28);
      for(let j=0;j<steps;j++){
        const x=a.x+(b.x-a.x)*j/steps,z=a.z+(b.z-a.z)*j/steps;
        const offset=z-stream(t,x),side=Math.sign(lot.z-stream(t,lot.x));
        const inset=.57-(side*offset-bankWidth(t,x));
        if(inset<=0)continue;
        const station=Math.round(x*2)/2,key=side+'/'+station;
        if(inset>(samples.get(key)?.inset??0))samples.set(key,{x:station,side,inset});
      }
    }
  }
  return [...samples.values()];
}

function fringeWoodland(plan,island,terrain){
  const trees=plan.kit.scenery.filter(id=>/^tree-|chestnut|^willow$|^bamboo$/.test(id));
  if(!trees.length)return [];
  const r=random(hash(plan.seed+':outer-groves')),groves=[];
  const xs=island.ring.map(p=>p.x),zs=island.ring.map(p=>p.z);
  const xmin=Math.min(...xs),zmin=Math.min(...zs),width=Math.max(...xs)-xmin,height=Math.max(...zs)-zmin;
  for(let i=0;i<Math.ceil(width*height/82);i++){
    const cx=xmin+r()*width,cz=zmin+r()*height,id=trees[Math.floor(r()*trees.length)];
    for(let k=0;k<6;k++){
      const x=cx+(r()+r()-1)*5,z=cz+(r()+r()-1)*4;
      if(!insideIsland(island,x,z,1.8)||insideIsland(plan.island,x,z,-.6)||bankDistance(terrain,x,z)<1.2)continue;
      if(groves.some(p=>Math.hypot(p.x-x,p.z-z)<1.65))continue;
      groves.push({id,x,z,yaw:r()*Math.PI*2,scale:.75+r()*.49});
    }
  }
  return groves;
}

export function onPlain(plan,assets){
  if(plan.terrain.plain)return plan;
  const city=plan.era==='medieval',t=plan.terrain,extent=townBoundary(plan,assets);
  const hydro=random(hash(plan.seed+':waterfront:'+plan.era)),relief=random(hash(plan.seed+':outer-relief:'+plan.era));
  const water=city?['sea','river','river','lake'][t.reach]:['river','lake','sea'][Math.floor(hydro()*3)];
  const plain={water,shore:null,ridge:null};
  if(!city)plain.bankInsets=surveyBanks(plan,assets);
  if(water!=='river'){
    const angle=(city?0:hydro()<.5?0:Math.PI)+(hydro()-.5)*.65,nx=Math.cos(angle),nz=Math.sin(angle);
    const edge=extent(nx,nz)+(city?2.5:1.6);
    // Centre the lake on the mouth of the existing river, including old saves.
    let x=edge/nx;
    for(let i=0;i<5;i++)x=(edge-nz*stream(t,x))/nx;
    plain.shore={kind:water,nx,nz,edge,center:-x*nz+stream(t,x)*nx,
      wave:city?2.7:1.15,period:8+hydro()*11,phase:hydro()*6.28,
      depth:(city?30:13)*(1+hydro()*.38),length:(city?47:23)*(1+hydro()*.45)};
  }
  if(relief()<.59){
    const angle=-Math.PI/2+(relief()-.5)*1.8;
    let nx=Math.cos(angle),nz=Math.sin(angle);
    if(plain.shore){
      const offshore=nx*plain.shore.nx+nz*plain.shore.nz;
      if(offshore>0){
        nx-=2*offshore*plain.shore.nx;
        nz-=2*offshore*plain.shore.nz;
      }
    }
    plain.ridge={nx,nz,edge:extent(nx,nz)+(city?11:3.5),center:-plan.island.x*nz+plan.island.z*nx,
      depth:(city?30:10)*(1+relief()*.65),width:(city?39:14)*(1+relief()*.8),
      height:(city?13:4)*(1+relief()*.85),phase:relief()*6.28};
  }
  const terrain={...t,plain};
  let island=plan.island;
  if(plain.shore||!city&&plain.ridge){
    const supports=island.supports.map(s=>{
      const toward=feature=>feature?Math.max(0,s.nx*feature.nx+s.nz*feature.nz):0;
      const shoreMargin=water==='lake'?2*plain.shore.depth+(city?9:5):city?22:17;
      const margin=toward(plain.shore)*shoreMargin+(!city?toward(plain.ridge)*16:0);
      return {...s,limit:s.limit+margin};
    });
    island=outlineFromSupports(island.x,island.z,supports);
  }
  const exits=new Map();
  const elements=plan.elements.map(e=>{
    if(!plain.shore||!e.approaches)return e;
    const approaches=e.approaches.map(path=>{
      const route=coastRoad(path,plain.shore,t);
      exits.set(path[0].x+'/'+path[0].z,route);return route;
    });
    return {...e,approaches};
  });
  const result={...plan,terrain,island,elements};
  if(!city&&island!==plan.island)result.scenery=[...plan.scenery,...fringeWoodland(plan,island,terrain)];
  if(plan.exits)result.exits=plan.exits.map(path=>exits.get(path[0].x+'/'+path[0].z)??path);
  if(city)result.layout=medievalNames[t.reach];
  else if(result.layout==='河湾集市与坡地院落')result.layout='河湾集市与村落庭院';
  return result;
}
