import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld} from './livingWorld.ts';
import {densifyMedievalLayout} from './medievalLayout.ts';
import {medievalUrbanGround,pointInsideUrbanGround} from './medievalGround.ts';
import {isAnimal,isCrossing} from './catalog.ts';
import {elementBoundary,type World} from './world.ts';
import {polygonDistance} from './footprints.ts';
import {sampleTerrain} from './terrain.ts';
import {distanceToSegment} from './navigation.ts';
const base:World={...createLivingWorld(1201176646,1),era:'medieval'};
const planned=densifyMedievalLayout(base);
const full:World={...planned,elements:planned.plan!.lots.map(l=>l.element),paths:[...planned.plan!.roads,...planned.plan!.lots.flatMap(l=>l.paths)]};
test('urban quarters grow with actual structures, cache, and never affect ancient archives',()=>{
 const before=JSON.stringify(full),opening=medievalUrbanGround(planned),grown=medievalUrbanGround(full);
 assert.ok(opening.cells.length>20);assert.ok(grown.cells.length>opening.cells.length*3);
 assert.equal(medievalUrbanGround(full),grown);assert.equal(medievalUrbanGround({...full,environment:{...full.environment}}),grown);assert.equal(JSON.stringify(full),before);
 assert.deepEqual(medievalUrbanGround({...full,era:'ancient'}),{cells:[],quarters:[]});
 assert.deepEqual(medievalUrbanGround(structuredClone(full)),grown);
 for(const cell of grown.cells)assert.ok(pointInsideUrbanGround(full,cell));
 assert.equal(pointInsideUrbanGround(full,{x:10000,z:10000}),false);
});
test('paving avoids all future footprints, agricultural ground, trees and wet banks',()=>{
 const obstacles=full.plan!.lots.filter(l=>l.element.kind!=='person'&&!isAnimal(l.element.kind)&&!isCrossing(l.element.kind)).map(l=>elementBoundary(l.element));
 for(const cell of medievalUrbanGround(full).cells){
  for(const polygon of obstacles)assert.ok(polygonDistance(cell,polygon)>=cell.size/Math.sqrt(2)+.119);
  for(const dx of[-.5,.5])for(const dz of[-.5,.5])assert.ok(sampleTerrain(cell.x+dx*cell.size,cell.z+dz*cell.size,full.seed).waterDistance>=.6);
  for(const tree of full.scenery.filter(t=>!t.botany))assert.ok(Math.hypot(cell.x-tree.x,cell.z-tree.z)>=cell.size/Math.sqrt(2)+.45+tree.scale*.32);
 }
});
test('each connected court has contact with a real built street',()=>{
 const cells=medievalUrbanGround(full).cells,size=cells[0].size;
 const map=new Map(cells.map(c=>[Math.round(c.x/size)+':'+Math.round(c.z/size),c]));
 const road=full.paths.filter(p=>p.kind!=='garden'&&!p.structureId).flatMap(p=>p.points.slice(1).map((b,i)=>({a:p.points[i],b})));
 while(map.size){const start=map.keys().next().value!,queue=[start];let street=false;
  for(let i=0;i<queue.length;i++){const key=queue[i],c=map.get(key);if(!c)continue;map.delete(key);if(road.some(s=>distanceToSegment(c,s.a,s.b)<.65))street=true;
   const[x,z]=key.split(':').map(Number);for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const next=(x+dx)+':'+(z+dz);if(map.has(next))queue.push(next);}
  }assert.ok(street,'no disconnected paving islands');
 }
});
test('multiple terrain seeds retain safe connected urban surfaces',()=>{
 for(const seed of[1200008016,1200003247,1200006179]){
  const source:World={...createLivingWorld(seed,1),era:'medieval'},city=densifyMedievalLayout(source);
  const world:World={...city,elements:city.plan!.lots.map(l=>l.element),paths:[...city.plan!.roads,...city.plan!.lots.flatMap(l=>l.paths)]};
  const ground=medievalUrbanGround(world),obstacles=world.elements.filter(e=>e.kind!=='person'&&!isAnimal(e.kind)&&!isCrossing(e.kind)).map(elementBoundary);
  assert.ok(ground.cells.length>100&&ground.cells.length<2000);
  for(const cell of ground.cells){
   assert.ok(sampleTerrain(cell.x,cell.z,seed).waterDistance>=.6);
   for(const polygon of obstacles)assert.ok(polygonDistance(cell,polygon)>=cell.size/Math.sqrt(2)+.119);
  }
 }
});
