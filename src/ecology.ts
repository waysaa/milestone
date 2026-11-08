import {definition} from './catalog.ts';
import {edgeDistance,polygonDistance,transformPolygon} from './footprints.ts';
import {hash} from './random.ts';
import {waterDistance,type Point} from './terrain.ts';
import type {World} from './world.ts';
import type {SceneryItem} from './woodland.ts';

export function treeRootRadius(tree:Pick<SceneryItem,'scale'>){return .22+tree.scale*.14;}
/** The trunk and its root disk, rather than only the sprite centre, must stand on land. */
export function treeSiteIsDry(tree:Pick<SceneryItem,'x'|'z'|'scale'>,seed:number){
 const radius=treeRootRadius(tree);
 return waterDistance(tree.x,tree.z,seed)>=.6&&Array.from({length:8},(_,i)=>{
  const a=i/8*Math.PI*2;return waterDistance(tree.x+Math.cos(a)*radius,tree.z+Math.sin(a)*radius,seed)>=.28;
 }).every(Boolean);
}
export function invalidScenery(world:Pick<World,'seed'|'scenery'>){return world.scenery.filter(t=>!treeSiteIsDry(t,world.seed));}

/** Compatibility repair: move only invalid trunks; never reseed the forest or the world. */
export function repairScenery<T extends World>(world:T):T{
 if(!invalidScenery(world).length)return world;
 const fixed=world.scenery.filter(t=>treeSiteIsDry(t,world.seed)),routes=[...world.paths.map(p=>p.points),...world.links.flatMap(l=>[l.points,l.landA,l.landB])];
 const lots=world.elements.filter(e=>e.kind!=='person'&&definition(e.kind).group!=='animal').map(e=>({radius:e.kind==='shelter'&&e.variant%6===4?1.8:definition(e.kind).radius,at:e,poly:transformPolygon(e.boundary,e,e.rotation)}));
 const reserved=world.settlements.flatMap(s=>s.homeLots),markets=world.markets?.flatMap(m=>m.stalls)??[];
 const scenery=world.scenery.map(tree=>{
  if(treeSiteIsDry(tree,world.seed))return tree;
  let best:SceneryItem|undefined;const offset=(hash(tree.id)%64)/64*Math.PI*2;
  outer:for(let radius=.25;radius<=20;radius+=.25)for(let i=0;i<64;i++){
   const a=offset+i/64*Math.PI*2,p={x:tree.x+Math.cos(a)*radius,z:tree.z+Math.sin(a)*radius},candidate={...tree,...p};
   if(!treeSiteIsDry(candidate,world.seed)||fixed.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<.9)||reserved.some(p2=>Math.hypot(p2.x-p.x,p2.z-p.z)<1.8))continue;
   if(lots.some(l=>Math.hypot(l.at.x-p.x,l.at.z-p.z)<l.radius+1&&polygonDistance(p,l.poly)<.6)||markets.some(s=>polygonDistance(p,transformPolygon(s.boundary,s,s.rotation))<.6))continue;
   if(routes.some(path=>path.some((b,j)=>j>0&&edgeDistance(p,path[j-1],b)<.55)))continue;
   best=candidate;break outer;
  }
  // A very dense existing save may have no nearby parcel. Keep searching outside its busy centre.
  if(!best)for(let radius=21;radius<=80&&!best;radius++)for(let i=0;i<64;i++){const a=offset+i/64*Math.PI*2,candidate={...tree,x:tree.x+Math.cos(a)*radius,z:tree.z+Math.sin(a)*radius};if(treeSiteIsDry(candidate,world.seed)&&fixed.every(t=>Math.hypot(t.x-candidate.x,t.z-candidate.z)>.9)){best=candidate;break;}}
  if(!best)throw Error('No dry land for saved tree '+tree.id);
  fixed.push(best);return best;
 });
 return{...world,scenery};
}
