import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CHARACTER_STEPS,characterStep,shiverStrength} from './characterDemoState.ts';
import {readFileSync} from 'node:fs';
test('character demo progresses one item at a time and retains clothing, bed and window',()=>{
 let step=0;const stages=[0];for(let i=0;i<12;i++){step=characterStep(step,'next');stages.push(step);}
 assert.deepEqual(stages.slice(0,6),[0,1,2,3,4,5]);assert.equal(step,5);
 assert.deepEqual(CHARACTER_STEPS.map(s=>s.person),[0,1,2,3,3,3]);
 assert.deepEqual(CHARACTER_STEPS.map(s=>s.room),['empty','empty','empty','empty','bed','window']);
 assert.equal(CHARACTER_STEPS[5].next,null);
});
test('back and reset are bounded and reversible at every stage',()=>{
 for(let i=0;i<6;i++){assert.equal(characterStep(i,'reset'),0);if(i<5)assert.equal(characterStep(characterStep(i,'next'),'back'),i);}
 assert.equal(characterStep(0,'back'),0);assert.equal(characterStep(5,'next'),5);
});
test('clothes soften the same shiver, bed alone does not block wind, window stops it',()=>{
 assert.ok(shiverStrength(0)>shiverStrength(1));assert.ok(shiverStrength(1)>shiverStrength(2));assert.ok(shiverStrength(2)>shiverStrength(3));assert.equal(shiverStrength(3),shiverStrength(4));assert.equal(shiverStrength(5),0);
});
test('product tabs preserve mounted town and guard its independent clocks',()=>{
 const read=(name:string)=>readFileSync(new URL(name,import.meta.url),'utf8');
 const shell=read('./ProductDemo.tsx');assert.match(shell,/hidden=\{product!==\x27town\x27\}/);assert.match(shell,/townVisited&&/);assert.match(shell,/ProductActivityContext value=\{product===\x27town\x27\}/);
 assert.match(read('./Village.tsx'),/paused=\(props.paused\?\?false\)\|\|!productActive/);
 assert.match(read('./Atmosphere.tsx'),/productActive&&!document.hidden/);
 assert.match(read('./MainVillageApp.tsx'),/!batch\|\|!simulation\|\|!productActive/);
 assert.doesNotMatch(read('./CharacterDemo.tsx'),/localStorage|fetch\(/);
});
