import test from 'node:test';
import assert from 'node:assert/strict';
import {sunFanAlpha} from './sunFanRaster.ts';
import {sunFanCenter,sunFanWidth} from './weatherVisuals.ts';
test('cached angular sunlight preserves the authored fan to one alpha byte',()=>{
 for(const phase of[0,.5,1])for(const breath of[-.008,0,.008]){
  const w=288,h=180,alpha=sunFanAlpha(w,h,phase,breath,.4),source=sunFanCenter(phase,0);
  for(let y=0;y<h;y+=7)for(let x=0;x<w;x+=5){
   const v=y/h,angular=(x/w-sunFanCenter(phase,v))/sunFanWidth(v),fade=Math.exp(-Math.pow(v/1.05,2))/(1+v*.55),edge=Math.exp(-Math.pow(angular/1.02,8)),halo=Math.exp(-.5*(((x/w-source)/.13)**2+(v/.18)**2)),core=Math.exp(-.5*(((x/w-source)/.045)**2+(v/.085)**2));let rays=0;
   for(const[i,slope]of[-.88,-.58,-.29,.03,.37,.72,.95].entries())rays+=Math.exp(-.5*((angular-slope-breath*Math.sin(i*2))/(.065+i%3*.018))**2)*(.12+i%2*.035);
   const expected=Math.round(Math.min(.72,core*.4+halo*.18+(edge*.045+rays)*fade)*.4*255);
   assert.ok(Math.abs(alpha[y*w+x]-expected)<=1);
  }
 }
});
