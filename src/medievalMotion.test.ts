import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {windmillAngle,paintWindmillRotor,WINDMILL_AXLE,WINDMILL_PERIOD} from './medievalMotion.ts';
import type {Sprite} from './pixelAssets.ts';
test('windmill animation follows the shared clock, wraps and freezes for reduced motion',()=>{
 assert.equal(windmillAngle(0),0);assert.equal(windmillAngle(WINDMILL_PERIOD/4),Math.PI/2);assert.equal(windmillAngle(WINDMILL_PERIOD),0);
 assert.equal(windmillAngle(10,true),0);assert.equal(windmillAngle(NaN),0);assert.equal(windmillAngle(-1),0);assert.equal(windmillAngle(7),windmillAngle(7));
});
test('rotor draw stays registered to its tower axle at every scale and uses one cached image',()=>{
 const image={}as CanvasImageSource,rotor={image,x:192,y:0,w:192,h:192,baseW:192,baseH:192,ax:288,ay:96}as Sprite;
 for(const width of[32,96,192,384]){const commands:{name:string;args:unknown[]}[]=[],ctx={save(){},restore(){},translate(...args:unknown[]){commands.push({name:'translate',args});},rotate(...args:unknown[]){commands.push({name:'rotate',args});},drawImage(...args:unknown[]){commands.push({name:'draw',args});}}as unknown as CanvasRenderingContext2D;
  paintWindmillRotor(ctx,rotor,{x:100,y:200},width,10);
  assert.deepEqual(commands[0].args,[100+WINDMILL_AXLE.x*width,200+WINDMILL_AXLE.y*width]);assert.deepEqual(commands[1].args,[Math.PI/2]);assert.equal(commands[2].args[0],image);assert.equal(commands.filter(c=>c.name==='draw').length,1);assert.deepEqual(commands[2].args.slice(5),[-width/2,-width/2,width,width]);
 }
});
test('clean tower and rotor are separate registered frames with padding for full rotation',()=>{
 const meta=JSON.parse(readFileSync(new URL('../public/pixel/medieval/motion.json',import.meta.url),'utf8'));
 assert.equal(meta.frames.length,2);assert.equal(meta.cols,2);assert.deepEqual(meta.frames[0].anchor,[96,177]);assert.deepEqual(meta.frames[1].anchor,[96,96]);assert.ok(Math.abs(meta.axle[0]/192-.5-WINDMILL_AXLE.x)<1e-5);assert.ok(Math.abs(meta.axle[1]/192-177/192-WINDMILL_AXLE.y)<1e-5);
});
