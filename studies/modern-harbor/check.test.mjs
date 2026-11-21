import assert from 'node:assert/strict';
import test from 'node:test';
import {stops,trainCycle,trainPosition} from './transit.js';

test('both legs of the metro call at all three platforms and turn back continuously',()=>{
  const calls=[];
  let previous=trainPosition(0);
  for(let step=0;step<=trainCycle*20;step++){
    const t=step/20,x=trainPosition(t);
    assert(x>=stops[0].x && x<=stops.at(-1).x);
    assert(Math.abs(x-previous)<.6,'train position jumped');
    const station=stops.find(s=>s.x===x && trainPosition(t+.5)===x);
    if(station && calls.at(-1)!==station.name)calls.push(station.name);
    previous=x;
  }
  assert.deepEqual(calls,[stops[0].name,stops[1].name,stops[2].name,stops[1].name,stops[0].name]);
  assert.equal(trainPosition(-1),trainPosition(trainCycle-1));
});

import {avenues,streets,portAvenues,portStreets,boulevard,railZ,islands} from './island-plan.js';

function inside(x,z,polygon){
  let hit=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)hit=!hit;
  }
  return hit;
}

test('streets and platforms fit the two grassy islands and the bridge spans open water',()=>{
  for(const [xs,zs,loop] of [[avenues,streets,islands[0]],[portAvenues,portStreets,islands[1]]]){
    for(const x of xs)for(const z of zs)assert(inside(x,z,loop),'submerged junction at '+[x,z]);
  }
  for(const [i,stop] of stops.entries()){
    for(const end of [-12,12])assert(inside(stop.x+end,railZ,islands[i===2?1:0]));
  }
  for(const z of [boulevard,railZ]){
    assert(inside(121,z,islands[0]));assert(inside(202,z,islands[1]));
    assert(islands.every(loop=>!inside(162,z,loop)));
  }
});
