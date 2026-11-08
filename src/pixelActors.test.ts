import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {actorAnimation,actorPhase,directionForScreen,directionForFacing,ACTOR_DIRECTIONS,V3_SOURCE_DIRECTIONS,V3_REQUIRED_ACTIONS,validateV3ActorMetadata,createActorAtlas,getActorFrame,actorAnchorOffset,type ActorMetadata,type ActorRequest} from './pixelActors.ts';

const resident:ActorRequest={archetypeId:0,variant:9021,facing:0,time:0,speed:1,mode:'travel',activity:'walk'};
test('authored pixel actor directions distinguish all diagonals and front/back views',()=>{
 const vectors=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
 assert.deepEqual(vectors.map(([x,y])=>directionForScreen(x,y)),[...ACTOR_DIRECTIONS]);
 const directions=new Set(Array.from({length:64},(_,i)=>directionForFacing(i/64*Math.PI*2)));assert.equal(directions.size,8);
});
test('walking with actual goods chooses held-payload walk, while delivery waits never march in place',()=>{
 const carrying={...resident,cargo:{kind:'pottery' as const,amount:2}};
 assert.equal(actorAnimation(carrying),'carry-pottery');assert.equal(actorAnimation({...carrying,mode:'work',activity:'carry'}),'hold-pottery');
 const action={name:'carry-pottery',frames:6,duration:1.2};
 const phases=new Set(Array.from({length:30},(_,i)=>actorPhase({...carrying,time:i/20},action)));assert.equal(phases.size,6);
 for(const time of[0,.2,1,4,15])assert.equal(actorPhase({...carrying,mode:'work',activity:'carry',time},action),0);
 assert.equal(actorAnimation({...carrying,mode:'work',activity:'pottery'}),'pottery');
 assert.equal(actorAnimation({...resident,seated:true,paddling:true}),'paddle');
 assert.equal(actorPhase({...resident,reducedMotion:true,time:8},{name:'walk',frames:8,duration:1}),0);
});
test('pixel atlases cover ten whole appearances, eight directions and complete cargo/work cycles',()=>{
 for(let archetype=0;archetype<10;archetype++){
  const base=new URL(`../tests/fixtures/actor-art/v2/actors-${archetype}`,import.meta.url).pathname,bytes=readFileSync(base+'.png'),m=JSON.parse(readFileSync(base+'.json','utf8'));
  assert.equal(bytes.readUInt32BE(16),m.width);assert.equal(bytes.readUInt32BE(20),m.height);assert.equal(m.archetype,archetype);assert.equal(m.clippingAudit.edgeTouchingFrames,0);assert.equal(m.faceInkPreserved,true);assert.ok(['Walking_A','Walking_C'].includes(m.actions.find((a:any)=>a.name==='walk').sourceClip));assert.equal(m.cellWidth,48);assert.equal(m.cellHeight,64);
  const keys=new Set(m.frames.map((f:any)=>`${f.action}/${f.direction}/${f.frame}`));assert.equal(keys.size,m.frames.length);
  for(const action of m.actions){if(action.name.startsWith('hold-'))assert.equal(action.sourceClip,'Idle');assert.ok(action.frames>=4);assert.ok(action.duration>0);for(const direction of ACTOR_DIRECTIONS)for(let phase=0;phase<action.frames;phase++)assert.ok(keys.has(`${action.name}/${direction}/${phase}`));}
  for(const goods of['grain','vegetables','fish','water','flour','meal','clay','pottery','fiber','cloth','tools'])for(const pose of['carry-','hold-'])assert.ok(m.actions.some((a:any)=>a.name===pose+goods));
  for(const name of['walk','idle','plant','harvest','water','pottery','weave','cook','chop','wash','rest','sit','paddle'])assert.ok(m.actions.some((a:any)=>a.name===name));
  for(const frame of m.frames){const expected:Record<string,[number,number]>={E:[1,0],SE:[1,1],S:[0,1],SW:[-1,1],W:[-1,0],NW:[-1,-1],N:[0,-1],NE:[1,-1]};const [dx,dy]=expected[frame.direction];assert.equal(Math.sign(frame.forward.x),dx);assert.equal(Math.sign(frame.forward.y),dy);const bounds=frame.captureBounds;assert.ok(bounds.x>0&&bounds.y>0&&bounds.x+bounds.width<m.renderCellWidth&&bounds.y+bounds.height<m.renderCellHeight);const r=frame.rect;assert.ok(r.x>=0&&r.y>=0&&r.width>0&&r.height>0&&r.x+r.width<=m.width&&r.y+r.height<=m.height);assert.ok(Number.isFinite(frame.anchor.x)&&Number.isFinite(frame.anchor.y));if(frame.action.startsWith('carry-')||frame.action.startsWith('hold-'))assert.equal(frame.cargoIncluded,true);}
 }
});


test('v3 authored sources cover five real views, complete whole-image mirrors and fixed source-group scales',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../designs/actor-base/v3/manifest.json',import.meta.url),'utf8'));
 assert.equal(manifest.version,3);assert.equal(manifest.complete,true);assert.equal(manifest.atlases.length,10);
 for(const row of manifest.atlases){
  const metadata=JSON.parse(readFileSync(new URL('../designs/actor-base/v3/'+row.metadata,import.meta.url),'utf8')) as ActorMetadata;
  const bytes=readFileSync(new URL('../designs/actor-base/v3/'+row.image,import.meta.url));
  assert.equal(bytes.readUInt32BE(16),metadata.width);assert.equal(bytes.readUInt32BE(20),metadata.height);validateV3ActorMetadata(metadata);
  const atlas=createActorAtlas({} as CanvasImageSource,metadata);
  assert.equal(atlas.frames.size,8*Object.values(V3_REQUIRED_ACTIONS).reduce((n,v)=>n+v,0));
  for(const f of metadata.frames){assert.ok(V3_SOURCE_DIRECTIONS.includes(f.direction as any));assert.deepEqual(f.anchor,f.feetGround);}
  for(const [source,mirror]of[['E','W'],['SE','SW'],['NE','NW']]){
   const a=atlas.frames.get('walk/'+source+'/0')!,b=atlas.frames.get('walk/'+mirror+'/0')!;
   assert.equal(a.flip,false);assert.equal(b.flip,true);assert.deepEqual(b.grip,a.grip);assert.deepEqual(b.feetGround,a.feetGround);assert.equal(b.x,a.x);assert.equal(b.y,a.y);
   const pa=actorAnchorOffset(a,a.grip,48),pb=actorAnchorOffset(b,b.grip,48);assert.equal(pa.x,-pb.x);assert.equal(pa.y,pb.y);
  }
 }
});

test('v3 generic complete carry poses preserve requested goods semantics, static holds and boat seat anchors',()=>{
 const metadata=JSON.parse(readFileSync(new URL('../designs/actor-base/v3/actors-0.json',import.meta.url),'utf8')) as ActorMetadata;
 const atlas=createActorAtlas({} as CanvasImageSource,metadata),actors=[atlas];
 const carrying={...resident,cargo:{kind:'grain' as const,amount:2}};
 const frame=getActorFrame(actors,carrying)!;assert.equal(frame.action,'carry-grain');assert.equal(frame.cargoIncluded,true);assert.equal(frame.sourceVersion,3);
 for(const time of[0,.5,3,50]){const held=getActorFrame(actors,{...carrying,mode:'wait',time})!;assert.equal(held.action,'hold-grain');assert.equal(held.phase,0);}
 const bent=getActorFrame(actors,{...resident,mode:'work',activity:'plant'})!;assert.equal(bent.action,'bend');
 const seated=getActorFrame(actors,{...resident,seated:true,paddling:false})!;assert.equal(seated.action,'sit');assert.equal(seated.ax,seated.seat.x);assert.equal(seated.ay,seated.seat.y);assert.deepEqual(actorAnchorOffset(seated,seated.seat,48),{x:0,y:0});
 const missing=structuredClone(metadata);missing.frames.pop();assert.throws(()=>validateV3ActorMetadata(missing),/Missing v3 complete whole frame/);
});

test('v3 opposite foot contacts retain a stable body root instead of dragging the whole figure sideways',()=>{
 const m=JSON.parse(readFileSync(new URL('../designs/actor-base/v3/actors-0.json',import.meta.url),'utf8')) as ActorMetadata;
 const contacts=[0,2].map(phase=>m.frames.find(f=>f.action==='walk'&&f.direction==='NE'&&f.frame===phase)!);
 assert.equal(contacts[0].rect.width,contacts[1].rect.width);
 assert.ok(Math.abs((contacts[0].anchor.x-contacts[0].rect.x)-(contacts[1].anchor.x-contacts[1].rect.x))<=1);
 for(const f of contacts)assert.equal(f.anchor.y,f.rect.y+f.rect.height);
});

test('actor sampling freezes a nonzero displayed pose and returns stable held-frame objects',()=>{
 const m=JSON.parse(readFileSync(new URL('../designs/actor-base/v3/actors-0.json',import.meta.url),'utf8')) as ActorMetadata;
 const actors=[createActorAtlas({} as CanvasImageSource,m)],request={...resident,variant:0,motionKey:'freeze-proof'};
 getActorFrame(actors,{...request,time:0});const moving=getActorFrame(actors,{...request,time:.3})!;assert.ok(moving.phase>0);
 assert.equal(getActorFrame(actors,{...request,time:8,reducedMotion:true}),moving);assert.equal(getActorFrame(actors,{...request,time:100,reducedMotion:true,facing:Math.PI}),moving);
 assert.equal(getActorFrame(actors,{...request,time:101}),moving);assert.equal(getActorFrame(actors,{...request,time:101,paused:true}),moving);
 const carrying={...resident,variant:4,motionKey:'held-cache',cargo:{kind:'grain' as const,amount:2},time:1};
 const a=getActorFrame(actors,carrying),b=getActorFrame(actors,{...carrying,time:1.001});assert.equal(a,b);
});

test('unkeyed actor inspection stays pure across interleaved fixed views and sampled times',()=>{
 const m=JSON.parse(readFileSync(new URL('../designs/actor-base/v3/actors-0.json',import.meta.url),'utf8')) as ActorMetadata,actors=[createActorAtlas({} as CanvasImageSource,m)];
 const a={...resident,time:8.12},first=getActorFrame(actors,a)!;
 for(let i=0;i<40;i++)getActorFrame(actors,{...a,time:40-i,facing:i/40*Math.PI*2});
 assert.equal(getActorFrame(actors,a),first);assert.equal(first.phase,actorPhase(a,m.actions.find(a=>a.name==='walk')!));assert.equal(first.direction,directionForFacing(a.facing));
 const fresh=getActorFrame(actors,{...resident,mode:'work',activity:'plant',time:80,motionKey:'new-work-instance'})!;assert.equal(fresh.phase,0);
});
