import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ELEMENT_KINDS,isAnimal} from './catalog.ts';
import {LEGACY_ANIMAL_KINDS,LIVING_ANIMAL_KINDS} from './pixelAnimals.ts';
import {selectAnimalAction} from './animalActions.ts';
import {readRuntimeImageFile} from './qa/runtimeImageFile.ts';
test('ten animal species retain complete skinned source meshes and usable authored locomotion',()=>{
 const species=LEGACY_ANIMAL_KINDS;assert.equal(ELEMENT_KINDS.filter(isAnimal).length,14);assert.equal(species.length,10);
 for(const name of species){const bytes=readFileSync(new URL(`../public/models/animals/${name}.glb`,import.meta.url));assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(8),bytes.length);const n=bytes.readUInt32LE(12),model=JSON.parse(bytes.subarray(20,20+n).toString());assert.ok(model.skins?.some((s:{joints:number[]})=>s.joints.length>=6),`${name} requires a complete skeleton`);const animations=model.animations.map((a:{name:string})=>a.name);assert.ok(animations.some((n:string)=>/(?:^|\|)(Walk|Run)$/i.test(n)),`${name}: walk`);assert.ok(animations.some((n:string)=>/(?:^|\|)Idle$/i.test(n)),`${name}: idle`);assert.ok(model.meshes.length>0);for(const b of model.buffers)assert.ok(!b.uri);for(const image of model.images??[])assert.ok(!image.uri);}
});
test('all actual animal clips select safe daily actions, including missing feeding clips',()=>{
 for(const name of LEGACY_ANIMAL_KINDS){
  const b=readFileSync(new URL('../public/models/animals/'+name+'.glb',import.meta.url)),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString()),names=g.animations.map((a:{name:string})=>a.name);
  for(const walking of[false,true])for(const night of[false,true])for(const feeding of[false,true]){
   const selected=selectAnimalAction(names,{walking,night,feeding});assert.ok(selected,name+' needs a safe fallback');assert.ok(!/death|attack|hitreact|jump|headbutt/i.test(selected!));
  }
 }
 assert.equal(selectAnimalAction(['Death','Attack','Idle'],{walking:false,night:false,feeding:true}),'Idle');
 assert.equal(selectAnimalAction(['Death'],{walking:false,night:false,feeding:true}),undefined);
 assert.equal(selectAnimalAction(['Armature|Death','Armature|Idle_Peck','Armature|Idle'],{walking:false,night:false,feeding:true}),'Armature|Idle_Peck');
});

 test('four additional species have complete authored five-view walk, idle and feeding frames',()=>{
 for(const kind of LIVING_ANIMAL_KINDS){const base=new URL('../public/pixel/'+(kind==='crane'?'v8/':kind==='rabbit'?'v7/':'v6/')+kind,import.meta.url),asset=readRuntimeImageFile(base.pathname+'.png'),m=JSON.parse(readFileSync(base.pathname+'.json','utf8'));assert.equal(asset.width,m.width);assert.equal(asset.height,m.height);assert.equal(m.frames.length,30);for(const direction of['E','SE','NE','S','N']){const row=m.frames.filter((f:any)=>f.direction===direction);assert.deepEqual(row.map((f:any)=>f.phase),[0,1,2,3,4,5]);for(const f of row){assert.ok(f.contentBounds.width>5&&f.contentBounds.height>5);assert.equal(f.anchor.y,f.contentBounds.y+f.contentBounds.height-1);}}}
 });
