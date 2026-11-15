import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CITY_PLOTS,CITY_WIDTH,CITY_HEIGHT,CITY_TRAFFIC_ROUTES,CITY_PLACES} from './medievalCityLayout.ts';
import {MEDIEVAL_CITY_BUILDING_IDS,MEDIEVAL_CITY_STALL_IDS} from './medievalCityProgress.ts';
import {sampleCityTraffic} from './medievalCityTraffic.ts';
test('authored city has a civic center and fixed gate, river port, church, market composition',()=>{
 const byId=new Map(CITY_PLOTS.map(p=>[p.id,p]));assert.equal(byId.size,CITY_PLOTS.length);
 const hall=byId.get('townhall')!,church=byId.get('church')!,gate=byId.get('gatehouse')!,port=byId.get('harbor')!;
 assert.ok(Math.abs(hall.x-CITY_WIDTH/2)<70&&hall.y<CITY_HEIGHT/2);
 assert.ok(church.x>hall.x+300&&church.y<hall.y+60);assert.ok(gate.x<400&&gate.y>850);assert.ok(port.x>1200&&port.y>750);
 assert.equal(CITY_PLOTS.filter(p=>p.id.startsWith('market-')).length,3);
 assert.deepEqual([...new Set(CITY_PLACES.map(p=>p.id))].sort(),[...MEDIEVAL_CITY_BUILDING_IDS,...MEDIEVAL_CITY_STALL_IDS].sort());
});
test('city roads are bounded authored centerlines and traffic respects constructed districts',()=>{
 for(const r of CITY_TRAFFIC_ROUTES){assert.ok(r.requires?.length);for(const p of r.points)assert.ok(p.x>=0&&p.x<=CITY_WIDTH&&p.y>=0&&p.y<=CITY_HEIGHT);}
 assert.equal(sampleCityTraffic(40,{routes:CITY_TRAFFIC_ROUTES},{builtIds:new Set()}).length,0);
 const people=sampleCityTraffic(40,{routes:CITY_TRAFFIC_ROUTES},{builtIds:new Set(CITY_PLACES.map(p=>p.id))});assert.equal(people.filter(p=>p.kind==='cart').length,2);assert.ok(people.filter(p=>p.kind==='walk').length<=12);
});
test('medieval scene is independent of old terrain, parcel generation and pixel renderer',()=>{
 for(const file of ['MedievalCityScene.tsx','medievalCityRenderer.ts','medievalCityLayout.ts']){
  const source=readFileSync(new URL(file,import.meta.url),'utf8');assert.doesNotMatch(source,/from\s+['"].*(?:pixelRenderer|worldPlan|roadDesign|terrain|livingWorld|pixelAssets)/i,file);
 }
});
