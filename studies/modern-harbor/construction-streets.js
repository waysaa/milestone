import {drawShoreWalk} from './shore-walk.js';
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
    for(let k=0;k<4;k++){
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
  return {links,nodes,regional,edgeStep,footways,shoreWalk:plan.shoreWalk};
}

export function paveStreets(roads,at){
  drawBoroughStreets(roads,at);
  if(roads.shoreWalk)drawShoreWalk(at(roads.shoreWalk.step),roads.shoreWalk);
  const asphalt='#546267',curb='#d8cdb7';
  for(const node of roads.nodes.values()){
    if(!Number.isFinite(node.step)||node.links.every(e=>e.street))continue;
    const width=node.z===boulevard?6.08:4.4;
    surveyPad(at(node.step),node.x,node.z,4.4,width,.17,asphalt,.3,.13);
  }
  for(const {a,b,step,street} of roads.links.values()){
    if(!Number.isFinite(step)||street)continue;
    const m=at(step),horizontal=a.z===b.z,pedestrian=promenade(a.x,a.z,b.x,b.z);
    const width=horizontal&&a.z===boulevard?6.08:3.92;
    const trimA=!horizontal&&a.z===boulevard?3.04:2.2,trimB=!horizontal&&b.z===boulevard?3.04:2.2;
    const length=Math.hypot(b.x-a.x,b.z-a.z)-trimA-trimB;
    const x=(a.x+b.x+(horizontal?trimA-trimB:0))/2,z=(a.z+b.z+(horizontal?0:trimA-trimB))/2;
    const strip=(offset,width,y,color)=>surveyPad(m,x+(horizontal?0:offset),z+(horizontal?offset:0),
      horizontal?length:width,horizontal?width:length,y,color,0,.10);
    strip(0,width,.17,pedestrian?'#d8c7a7':asphalt);
    for(const side of [-1,1])strip(side*(width/2+.41),.82,.26,curb);
    if(pedestrian){
      for(let d=5;d<length-2;d+=7){
        const [px,pz]=surveyed(x+1.22,a.z+trimA+d);tree(m,px,pz,.56,.19);
      }
      continue;
    }
    if(a.z!==boulevard&&b.z!==boulevard){
      for(const end of [2,length-2])for(let i=-2;i<=2;i++){
        const across=i*.61,px=horizontal?a.x+trimA+end:x+across,pz=horizontal?z+across:a.z+trimA+end;
        surveyPad(m,px,pz,horizontal?.74:.27,horizontal?.27:.74,.189,'#e5deca',0,.008);
      }
    }
    for(let d=4;d<length-1;d+=5.2){
      const px=horizontal?a.x+trimA+d:x,pz=horizontal?z:a.z+trimA+d;
      surveyPad(m,px,pz,horizontal?1.45:.11,horizontal?.11:1.45,.188,'#eadfbc',0,.01);
    }
  }
}
