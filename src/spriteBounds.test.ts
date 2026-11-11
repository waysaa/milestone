import test from 'node:test';
import assert from 'node:assert/strict';
import {spriteBounds,spriteVisible} from './spriteBounds.ts';
import type {Sprite} from './pixelAssets.ts';
const frame={x:100,y:200,w:180,h:400,ax:140,ay:580,baseW:100} as Sprite;
test('tall and asymmetric sprites stay visible when the foot lies beyond the viewport',()=>{
 const view={width:1440,height:900};
 assert.equal(spriteVisible(frame,{x:800,y:1100},100,view),true);
 assert.equal(spriteVisible(frame,{x:-100,y:400},100,view),true);
 assert.equal(spriteVisible(frame,{x:1500,y:400},100,view,true),true);
 assert.equal(spriteVisible(frame,{x:800,y:1400},100,view),false);
 assert.deepEqual(spriteBounds(frame,{x:800,y:1100},100),{left:760,right:940,top:720,bottom:1120});
});
test('mirroring keeps the authored foot, crop and full selection bounds',()=>{
 const p={x:50,y:80},a=spriteBounds(frame,p,75),b=spriteBounds(frame,p,75,true);
 assert.equal(a.left-p.x,-(b.right-p.x));assert.equal(a.right-p.x,-(b.left-p.x));
 assert.equal(a.top,b.top);assert.equal(a.bottom,b.bottom);
});
