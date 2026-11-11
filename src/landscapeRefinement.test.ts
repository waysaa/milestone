import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {clampPlanView,explorationFrame,overviewSpan,EXPANDED_MAP_FRAME} from './worldPlan.ts';
import {ensureVillageLandscape,clearingDistance} from './villageLandscape.ts';
import {precipitationProfile,sunFanWidth,sunFanCenter} from './weatherVisuals.ts';
import {fromPlane} from './pixelProjection.ts';
import {samplePolyline} from './navigation.ts';
import {waterDistance} from './terrain.ts';
import {LANDMARKS,LANDMARK_DESIGNS,chooseLandmarkDesign} from './landmarks.ts';
import {landmarkVariantGeometry} from './LandmarkVariants.ts';
import {structureArt} from './structureArt.ts';
import type {World} from './world.ts';
import {loadLivingWorld,LIVING_STORAGE} from './livingWorld.ts';
import {createCompanionWorld} from './livingWorld.ts';
import {readRuntimeImageFile} from './qa/runtimeImageFile.ts';

test('every point shown at minimum zoom remains reachable after zooming at both desktop aspect ratios',()=>{
 const world={plan:{center:{x:17,y:-8},frame:EXPANDED_MAP_FRAME}} as World;
 for(const [width,height]of[[1440,900],[1280,800],[1920,900]]){
  const area=explorationFrame(world,width,height),base=height/overviewSpan(EXPANDED_MAP_FRAME,width,height);
  for(const zoom of[1,1.2,2,4])for(const sx of[-1,1])for(const sy of[-1,1]){
   const view={x:0,y:0,width,height,scale:base*zoom,close:true},at=clampPlanView(world,sx*1e6,sy*1e6,view);
   assert.ok(Math.abs(at.x+sx*width/view.scale/2-(17+sx*area.width/2))<1e-8);
   assert.ok(Math.abs(at.y+sy*height/view.scale/2-(-8+sy*area.height/2))<1e-8);
   assert.deepEqual(clampPlanView(world,sx*1e6,sy*1e6,{...view,close:false}),at,'framing toggle cannot change the reachable world');
  }
 }
});

test('a grown save acquires stable dry forest exits without moving its buildings, people, homes, routes or cargo',()=>{
 const original=JSON.parse(readFileSync(new URL('../tests/fixtures/village-expansion-2026-11-08/plain-600.json',import.meta.url),'utf8')) as World;
 original.plan={...original.plan!,frame:EXPANDED_MAP_FRAME,revision:6};
 const before=JSON.stringify({elements:original.elements,events:original.events,paths:original.paths,links:original.links,settlements:original.settlements,plan:original.plan});
 const a=ensureVillageLandscape(original),b=ensureVillageLandscape(structuredClone(original));
 assert.equal(JSON.stringify({elements:original.elements,events:original.events,paths:original.paths,links:original.links,settlements:original.settlements,plan:original.plan}),before,'source save is immutable');
 assert.deepEqual(a.plan!.landscape,b.plan!.landscape);assert.deepEqual(a.scenery,b.scenery);
 assert.ok(a.plan!.landscape!.exits.length>=1&&a.plan!.landscape!.exits.length<=2);
 assert.equal(ensureVillageLandscape(a),a,'loading cannot plant another forest or reroll exits');
 assert.deepEqual(a.elements.map(e=>[e.id,e.x,e.z,e.homeId]),original.elements.map(e=>[e.id,e.x,e.z,e.homeId]));
 assert.equal(a.paths,original.paths);assert.equal(a.links,original.links);assert.equal(a.events,original.events);
 for(const exit of a.plan!.landscape!.exits)for(const p of samplePolyline(exit.points,.25))assert.ok(waterDistance(p.x,p.z,a.seed)>.25,'a visible exit must really be dry');
 assert.ok(a.scenery.filter(t=>t.id.startsWith('forest-fringe-')).length>150);
 for(const exit of a.plan!.landscape!.exits)for(const p of samplePolyline(exit.points,.3))assert.ok(a.scenery.filter(t=>!t.botany).every(t=>Math.hypot(t.x-p.x,t.z-p.z)>.75),'trees cannot block the saved entrance');
 const raw=JSON.stringify({version:6,world:original}),loaded=loadLivingWorld({getItem:k=>k===LIVING_STORAGE?raw:null,setItem:()=>{throw Error('quota');},removeItem:()=>{throw Error('must not delete');}});
 assert.equal(loaded.seed,original.seed);assert.equal(loaded.events.length,600);assert.deepEqual(loaded.elements.map(e=>[e.id,e.x,e.z,e.homeId]),original.elements.map(e=>[e.id,e.x,e.z,e.homeId]),'failed refinement write cannot display a fresh replacement village');
});

test('construction clearing has seed-specific wavy edges and obvious landmark scale hierarchy',()=>{
 const plan={frame:EXPANDED_MAP_FRAME,center:{x:0,y:0}},edge=[-9,-5,0,5,9].map(y=>clearingDistance(plan,1200008016,fromPlane(26,y)));
 assert.ok(Math.max(...edge)-Math.min(...edge)>.6);assert.ok(clearingDistance(plan,1200008016,fromPlane(0,0))>10);
 assert.notDeepEqual(edge,[-9,-5,0,5,9].map(y=>clearingDistance(plan,1200003247,fromPlane(26,y))));
 const home=structureArt({id:'shared-home',kind:'shelter',variant:4,model:0} as any)!;
 for(const l of Object.values(LANDMARKS)){assert.ok(l.width>home.width*1.4,'a landmark remains distinct from an ordinary roof');assert.ok(l.width<home.width*1.6,'a landmark must remain proportionate to the village');}
});

test('a saved companion camp with an accidentally empty backdrop restores the same forest without changing progress',()=>{
 const intact=createCompanionWorld(1200008016,1000),broken={...intact,scenery:[]};
 const restored=ensureVillageLandscape(broken),again=ensureVillageLandscape(structuredClone(broken));
 assert.ok(restored.scenery.filter(t=>t.id.startsWith('forest-fringe-')).length>150);
 assert.deepEqual(restored.scenery,again.scenery,'restoration is seeded and stable');
 assert.equal(restored.elements,broken.elements);assert.equal(restored.events,broken.events);
 assert.equal(restored.paths,broken.paths);assert.equal(restored.links,broken.links);assert.equal(restored.settlements,broken.settlements);
 assert.deepEqual(restored.plan!.lots,broken.plan!.lots);assert.deepEqual(restored.plan!.landscape,broken.plan!.landscape);
 assert.equal(ensureVillageLandscape(restored),restored,'reload cannot replace the restored forest');
});

test('downpour has over ten times the drizzle density, stronger streaks and a widening sunlight fan',()=>{
 const drizzle=precipitationProfile(.38),storm=precipitationProfile(1);assert.ok(storm.density>drizzle.density*10);assert.ok(storm.speed>drizzle.speed*1.4);assert.ok(storm.length>drizzle.length*1.8);assert.ok(storm.opacity>drizzle.opacity);assert.equal(precipitationProfile(0).density,0);
 assert.ok(sunFanWidth(.9)>sunFanWidth(.1)*2.9);
 for(const phase of[0,1/3,.5,1]){const top=sunFanCenter(phase,0),lower=sunFanCenter(phase,.6);assert.ok(lower-sunFanWidth(.6)<top-sunFanWidth(0),'left rays must radiate outward');assert.ok(lower+sunFanWidth(.6)>top+sunFanWidth(0),'right rays must radiate outward');}
});

test('fifteen new complete landmark designs have unique native structures, valid pixels and stable seeded selection',()=>{
 assert.equal(LANDMARK_DESIGNS.length,18);const added=LANDMARK_DESIGNS.filter(d=>d.atlas==='landmarkVariants');assert.equal(added.length,15);
 const asset=readRuntimeImageFile(new URL('../public/pixel/v12/landmarks.webp',import.meta.url)),webp=asset.bytes,meta=JSON.parse(readFileSync(new URL('../public/pixel/v12/landmarks.json',import.meta.url),'utf8'));
 assert.equal(meta.sourceHash,createHash('sha256').update(webp).digest('hex'));assert.equal(meta.frames.length,15);
 assert.equal(webp.toString('ascii',0,4),'RIFF');assert.equal(webp.toString('ascii',8,16),'WEBPVP8X');assert.ok(webp[20]&0x10,'landmark art retains its alpha channel');
 assert.equal(asset.width,meta.width);assert.equal(asset.height,meta.height);assert.ok(asset.encodedWidth<asset.width);assert.ok(asset.encodedHeight<asset.height);
 const meshes=new Set<string>();for(const d of added){const f=meta.frames[d.index];assert.equal(f.id,d.id);assert.ok(f.contentBounds.width>200&&f.contentBounds.height>200);assert.ok(f.anchor.x>=f.rect.x&&f.anchor.x<=f.rect.x+f.rect.width);assert.ok(f.anchor.y>=f.rect.y&&f.anchor.y<=f.rect.y+f.rect.height);const geometry=landmarkVariantGeometry({landmark:d.role,landmarkDesign:d.id,variant:17} as any)!;assert.ok(geometry);geometry.computeBoundingBox();assert.ok(geometry.boundingBox!.max.y<=2.5,'new landmarks stay modest');meshes.add(createHash('sha256').update(Buffer.from(geometry.getAttribute('position').array.buffer)).digest('hex'));geometry.dispose();}
 assert.equal(meshes.size,15,'silhouette changes require distinct native structures');
 for(const role of Object.keys(LANDMARKS) as (keyof typeof LANDMARKS)[]){const choices=new Set(Array.from({length:90},(_,i)=>chooseLandmarkDesign(role,i)));assert.equal(choices.size,6);assert.ok([...choices].every(id=>LANDMARK_DESIGNS.find(d=>d.id===id)?.role===role));assert.equal(chooseLandmarkDesign(role,12345),chooseLandmarkDesign(role,12345));}
});
