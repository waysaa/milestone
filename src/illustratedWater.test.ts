import test from 'node:test';
import assert from 'node:assert/strict';
import {paintIllustratedWater} from './illustratedWater.ts';
test('illustrated water limits glints and uses only cached wet points',()=>{
 let strokes=0;const ctx={save(){},restore(){},beginPath(){},moveTo(){},quadraticCurveTo(){},stroke(){strokes++;}} as unknown as CanvasRenderingContext2D;
 const points=Array.from({length:3000},(_,i)=>({x:(i%50)/10,z:Math.floor(i/50)/10}));
 paintIllustratedWater(ctx,{x:0,y:0,width:1200,height:800,scale:20},8016,points,10,false);assert.equal(strokes,60);
 strokes=0;paintIllustratedWater(ctx,{x:0,y:0,width:1200,height:800,scale:20},8016,[],10,true);assert.equal(strokes,0);
});
