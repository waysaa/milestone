import {random} from './random.ts';
import {sampleTerrain,waterDistance,type Point} from './terrain.ts';
import {edgeDistance,polygonDistance,transformPolygon} from './footprints.ts';
import type {VillageMarket} from './markets.ts';
export const TREE_NAMES=['阔冠栎','伞冠榆','白桦','槭树','赤杨','垂柳','松树','冷杉','野苹果','梨树','野樱','野桃','木兰','山楂'];
export type SceneryItem=Point&{id:string;botany?:'flower';species:number;model:number;scale:number;rotation:number};
export function seedScenery(world:{seed:number;theme:string;elements:(Point&{kind:string})[];paths:{points:Point[]}[];links:{points:Point[];landA:Point[];landB:Point[]}[];settlements:{center:Point;homeLots:Point[]}[];markets?:VillageMarket[]}):SceneryItem[]{
 const marketPlots=world.markets?.flatMap(m=>m.stalls.map(s=>transformPolygon(s.boundary,s,s.rotation)))??[];
 const out:SceneryItem[]=[],routes=[...world.paths.map(p=>p.points),...world.links.flatMap(l=>[l.points,l.landA,l.landB]),...(world.markets??[]).flatMap(m=>m.connectors.map(p=>p.points))],reserved=world.settlements.flatMap(s=>s.homeLots);
 const pool=world.theme==='valley'?[0,2,3,6,7]:world.theme==='wetland'?[1,2,4,5,9]:[0,1,3,6,8,9];
 for(let i=0;i<6000;i++){
  // Each candidate has its own RNG: skipping one never reshuffles the rest of the forest.
  const r=random(world.seed+i*929+79),x=(r()-.5)*180,z=(r()-.5)*180,t=sampleTerrain(x,z,world.seed),p={x,z},cluster=Math.sin(x*.19+world.seed)+Math.cos(z*.24-world.seed);
  const near=Math.min(...world.settlements.map(s=>Math.hypot(s.center.x-x,s.center.z-z)));if(t.waterDistance<1.25||cluster<-.35||!t.forest&&r()<(near<22?.35:.85))continue;
  if(world.settlements.some(s=>Math.hypot(s.center.x-x,s.center.z-z)<5.5)||world.elements.some(e=>Math.hypot(e.x-x,e.z-z)<2.3)||reserved.some(q=>Math.hypot(q.x-x,q.z-z)<2))continue;
  if(marketPlots.some(poly=>polygonDistance(p,poly)<.8))continue;
  if(routes.some(path=>path.some((b,j)=>j>0&&edgeDistance(p,path[j-1],b)<1.15))||out.some(q=>Math.hypot(q.x-x,q.z-z)<1.6))continue;
  const species=t.waterDistance<4&&r()<.7?(world.theme==='wetland'?5:4):pool[Math.floor(r()*pool.length)];
  out.push({id:`tree-${i}`,x,z,species,model:Math.floor(r()*3),scale:.68+r()*.72,rotation:r()*6.28});if(out.length>=700)break;
 }
 return out;
}
