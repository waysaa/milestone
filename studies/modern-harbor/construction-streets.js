import {drawShoreWalk} from './shore-walk.js';
import {pavingCoverage} from '../creek-hamlet/source/paved-strip.js';
import {streetKey} from './borough-streets.js';
import {drawBoroughStreets} from './borough-paving.js';
import {grids} from './modern-plan.js';
import {tree} from './planting.js';
import {surveyPad,promenade,surveyed} from './survey.js';
import {boulevard} from './island-plan.js';
import {airportRoad,gardenRoad,stationRoad,quayRoad,coastDrive,highway,eastRamp,westRamp} from './regional-routes.js';

const pointKey=(x,z)=>x+','+z;
const linkKey=(a,b)=>a<b?a+'/'+b:b+'/'+a;

// Connect a new frontage to the nearest opened junction, then pave its sides.
// A link and its junction have one reveal step shared by both adjacent parcels.
export function constructionStreets(plan){
  const links=new Map(),nodes=new Map(),gridsByRegion=new Map();
  const districtLinks=new Map(plan.metro.streets.map(s=>[s.key,s]));
  for(const [region,[xs,zs]] of Object.entries({...grids,borough:plan.metro.grid})){
    const grid=new Map();
    for(const [i,x] of xs.entries())for(const [j,z] of zs.entries()){
      const key=pointKey(x,z),node=nodes.get(key)??{x,z,key,step:Infinity,links:[]};grid.set(key,node);nodes.set(key,node);
      for(const neighbor of [grid.get(pointKey(xs[i-1],z)),grid.get(pointKey(x,zs[j-1]))]){
        if(!neighbor||region==='island'&&neighbor.x===x&&[-15,19].includes(x)&&neighbor.z===-34)continue;
        let street;
        if(region==='borough'){
          street=districtLinks.get(streetKey(neighbor.x,neighbor.z,node.x,node.z));
          if(!street||street.type==='path'||street.seam)continue;
        }
        const edge={a:neighbor,b:node,street,step:Infinity};
        links.set(linkKey(node.key,neighbor.key),edge);node.links.push(edge);neighbor.links.push(edge);
      }
    }
    gridsByRegion.set(region,grid);
  }
  function pave(edge,step){
    edge.step=Math.min(edge.step,step);
    for(const node of [edge.a,edge.b])node.step=Math.min(node.step,step);
  }
  function connect(start,step){
    if(start.step<=step)return;
    const queue=[start],parent=new Map([[start,null]]);
    for(let k=0;k<queue.length;k++){
      let node=queue[k];
      if(node.step<=step){
        while(node!==start){
          const [previous,edge]=parent.get(node);pave(edge,step);node=previous;
        }
        return;
      }
      for(const edge of node.links){
        const next=edge.a===node?edge.b:edge.a;
        if(!parent.has(next)){parent.set(next,[node,edge]);queue.push(next);}
      }
    }
  }
  for(const [step,lot] of plan.lots.entries()){
    if(lot.id==='bridge-south')nodes.get(pointKey(-82,152)).step=step;
    if(lot.id==='bridge-east')nodes.get(pointKey(202,-62)).step=step;
    if(lot.id==='bridge-south-east')connect(nodes.get(pointKey(88,152)),step);
    const address=lot.block?[lot.block.region,lot.block.i,lot.block.j]:lot.access;
    if(!address)continue;
    const [region,i,j]=address,[xs,zs]=region==='borough'?plan.metro.grid:grids[region],grid=gridsByRegion.get(region);
    const corners=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([a,b])=>grid.get(pointKey(xs[a],zs[b])));
    if(region!=='borough')connect(corners[0],step);
    // The first home has its own west gate. The rest of its block gains
    // streets when the adjoining addresses open.
    const sides=step===1?[3]:[0,1,2,3];
    for(const k of sides){
      const edge=links.get(linkKey(corners[k].key,corners[(k+1)%4].key));
      if(edge){if(region==='borough')connect(edge.a,step);pave(edge,step);}
    }
  }
  const stage=id=>plan.stage.get(id);
  const regional=new Map([[coastDrive,Math.min(...plan.blocks.filter(b=>b.region==='island'&&b.i===6).map(b=>b.step))],
    [stationRoad,stage('station')],[highway,stage('overpass-east')],[westRamp,stage('overpass-west')],[eastRamp,stage('runway')]]);
  for(const [key,path] of [['garden',gardenRoad],['airport',airportRoad],['quay',quayRoad]]){
    regional.set(path,Math.min(...plan.lots.filter(l=>l.site?.road===key).map(l=>stage(l.id))));
  }
  function edgeStep(edge){
    if(edge.path)return regional.get(edge.path);
    const a=edge.from,b=edge.to,result=links.get(linkKey(pointKey(a.x,a.z),pointKey(b.x,b.z)));
    if(result)return result.step;
    if(a.x===b.x&&Math.min(a.z,b.z)===88)return stage(a.x===-82?'bridge-south':'bridge-south-east');
    return stage(Math.min(a.x,b.x)< -116?'bridge-west':'bridge-east');
  }
  const footways=new Map();
  for(const b of plan.blocks.filter(b=>b.streetSides)){
    for(const s of b.streetSides.filter(s=>s.type==='path'))footways.set(s,Math.min(footways.get(s)??Infinity,b.step));
  }
  const firstLink=[...links.values()].find(e=>e.step===1);
  const paveFirstStreet=Math.min(...[...firstLink.a.links,...firstLink.b.links].filter(e=>e!==firstLink).map(e=>e.step));
  return {links,nodes,regional,edgeStep,footways,paveFirstStreet,shoreWalk:plan.shoreWalk,
    sharedLanes:plan.blocks.filter(b=>b.field&&b.lane)};
}

export function paveStreets(roads,at,founderGate){
  const asphalt='#546267',curb='#d8cdb7',carriageways=pavingCoverage(),sidewalks=pavingCoverage(),surfaces=[];
  drawBoroughStreets(roads,at,carriageways,surfaces);
  if(roads.shoreWalk)drawShoreWalk(at(roads.shoreWalk.step),roads.shoreWalk);
  for(const node of [...roads.nodes.values()].sort((a,b)=>a.step-b.step)){
    if(!Number.isFinite(node.step)||node.links.every(e=>e.street))continue;
    const width=node.z===boulevard?6.08:4.4;
    const step=node.step===1?roads.paveFirstStreet:node.step;
    surfaces.push([step,()=>surveyPad(at(step),node.x,node.z,4.4,width,.17,asphalt,.3,.13,carriageways)]);
  }
  for(const {a,b,step,street} of [...roads.links.values()].sort((a,b)=>a.step-b.step)){
    if(!Number.isFinite(step)||street)continue;
    const m=at(step===1?roads.paveFirstStreet:step),horizontal=a.z===b.z,pedestrian=promenade(a.x,a.z,b.x,b.z);
    if(step===1){
      const gateZ=founderGate[1],nextEnd=a.links.some(e=>e.step===roads.paveFirstStreet)?a.z:b.z;
      const farEnd=gateZ+Math.sign(gateZ-nextEnd)*1.42,reach=Math.abs(farEnd-nextEnd),center=(nextEnd+farEnd)/2;
      const lane=at(step);
      const grooves=pavingCoverage();
      for(const side of [-1,1])surveyPad(lane,a.x+side*.57,center,.42,reach-1.15,.11,'#c9bfa1',.19,0,grooves);
      surveyPad(lane,a.x,center,2.38,reach,.11,'#b8b18f',1.12,.07,grooves);
    }
    const width=horizontal&&a.z===boulevard?6.08:3.92;
    const trimA=!horizontal&&a.z===boulevard?3.04:2.2,trimB=!horizontal&&b.z===boulevard?3.04:2.2;
    const length=Math.hypot(b.x-a.x,b.z-a.z)-trimA-trimB;
    const x=(a.x+b.x+(horizontal?trimA-trimB:0))/2,z=(a.z+b.z+(horizontal?0:trimA-trimB))/2;
    const strip=(offset,width,y,color,claim)=>surveyPad(m,x+(horizontal?0:offset),z+(horizontal?offset:0),
      horizontal?length:width,horizontal?width:length,y,color,0,.10,claim);
    surfaces.push([step===1?roads.paveFirstStreet:step,()=>strip(0,width,.17,pedestrian?'#d8c7a7':asphalt,carriageways)]);
    for(const side of [-1,1])strip(side*(width/2+.41),.82,.26,curb,sidewalks);
    if(pedestrian){
      for(let d=5;d<length-2;d+=7){
        const [px,pz]=surveyed(x+1.22,a.z+trimA+d);tree(m,px,pz,.56,.19);
      }
      continue;
    }
    const crosswalks=[];
    if(a.z!==boulevard&&b.z!==boulevard){
      for(const [end,node] of [[2,a],[length-2,b]]){
        const openings=node.links.map(e=>e.step).sort((a,b)=>a-b);
        const crossing=Math.max(step,openings[2]??Infinity);
        if(!Number.isFinite(crossing))continue;
        crosswalks.push(end);
        const markings=at(crossing);
        for(let i=-2;i<=2;i++){
          const across=i*.61,px=horizontal?a.x+trimA+end:x+across,pz=horizontal?z+across:a.z+trimA+end;
          surveyPad(markings,px,pz,horizontal?.74:.27,horizontal?.27:.74,.189,'#e5deca',0,.008);
        }
      }
    }
    for(let d=4;d<length-1;d+=5.2){
      if(crosswalks.some(end=>Math.abs(d-end)<1.095))continue;
      const px=horizontal?a.x+trimA+d:x,pz=horizontal?z:a.z+trimA+d;
      surveyPad(m,px,pz,horizontal?1.45:.11,horizontal?.11:1.45,.188,'#eadfbc',0,.01);
    }
  }
  // Later roads extend the existing junction even when a stage is rewound.
  for(const [,draw] of surfaces.sort((a,b)=>a[0]-b[0]))draw();
}
