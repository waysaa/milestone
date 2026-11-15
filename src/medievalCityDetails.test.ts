import test from 'node:test';
import assert from 'node:assert/strict';
import {cityDetails} from './medievalCityDetails.ts';
import {cityProgress} from './medievalCityProgress.ts';
import {CITY_PLACES} from './medievalCityLayout.ts';
import type {World} from './world.ts';
const progress=(n:number)=>cityProgress({elements:Array.from({length:n},(_,i)=>({id:String(i),kind:'shelter',createdAt:i})),events:[]} as unknown as World);
test('each paid detail has a unique bounded visual, not only five global batches',()=>{
 const p=progress(200),details=cityDetails(p.assignments);
 assert.equal(details.length,183);assert.equal(new Set(details.map(d=>d.id)).size,183);
 assert.equal(new Set(details.map(d=>`${d.plotId}:${d.x}:${d.y}`)).size,183);
 for(const d of details){const plot=d.plotId==='bridge'?{x:1190,y:901}:d.plotId==='harbor'?{x:1264,y:674}:CITY_PLACES.find(p=>p.id===d.plotId)!;assert.ok(Math.abs(d.x-plot.x)<=44);assert.ok(d.y>=plot.y&&d.y<=plot.y+40);}
 for(let n=1;n<200;n++){const a=cityDetails(progress(n).assignments),b=cityDetails(progress(n+1).assignments);assert.deepEqual(b.filter(d=>a.some(v=>v.id===d.id)),a);}
 assert.deepEqual(cityDetails(progress(0).assignments),[]);
});
