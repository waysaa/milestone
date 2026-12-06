import test from 'node:test';
import assert from 'node:assert/strict';
import {buildingPlanting} from '../studies/creek-hamlet/source/building-planting.js';

const eras=['ancient','medieval','sailing','industrial'];
const house=[-3,0,-2.5,3,4,2.5];
const tight=[-1.5,0,-1.2,1.5,3,1.2];
const updated=(era,bounds,seed,residential)=>buildingPlanting(era,bounds,seed,{residential});

for(const era of eras)test(era+' facade stays on its lot width, keeps the central entry clear, and uses cached geometry',()=>{
  for(const [bounds,residential,expected] of [[house,true,'yard'],[tight,true,'garden'],[house,false,'frontage']]){
    for(let seed=0;seed<6;seed++){
      const m=updated(era,bounds,seed,residential),again=updated(era,bounds,seed,residential);
      assert.equal(m.userData.frontage,expected);
      assert.equal(m.geometry,again.geometry);
      assert.equal(m.material,again.material);
      const {position,color}=m.geometry.attributes;
      assert.equal(color.count,position.count);
      assert.ok(position.count<2400,'frontage remains a single lightweight mesh');
      m.updateMatrix();
      const box=m.geometry.boundingBox.clone().applyMatrix4(m.matrix);
      assert.ok(box.min.x>=bounds[0]&&box.max.x<=bounds[3]);
      assert.ok(box.max.z-bounds[5]<.53,'keep depth clear of the street');
      for(let i=0;i<position.count;i++)assert.ok(Math.abs(position.getX(i)*m.scale.x)>(bounds[3]-bounds[0])*.10);
    }
  }
  assert.notEqual(updated(era,house,0,true).geometry,updated(era,house,1,true).geometry);
  assert.notEqual(updated(era,house,0,true).geometry,updated(era,house,0,false).geometry);
});
test('very small parcels stay clear and modern planting is untouched',()=>{
  assert.equal(updated('ancient',[0,0,0,1.2,1,1.5],0,true),null);
  assert.equal(updated('modern',house,0,true),null);
});

import {buildingLawn} from '../studies/creek-hamlet/source/building-lawn.js';

test('residential lawn wraps the front and side without covering the entrance',()=>{
  for(const era of eras){
    const lawn=buildingLawn(era,house,9),{position,normal}=lawn.geometry.attributes;
    let side=0,front=0;
    for(let i=0;i<lawn.geometry.userData.surfaceVertices;i++){
      const x=position.getX(i),z=position.getZ(i);
      assert.ok(normal.getY(i)>.9);
      assert.ok(Math.abs(x)>.60,'keep the entry open');
      assert.ok(z<house[5]+1.15&&Math.abs(x)<house[3]+.68,'confine to the doorstep');
      if(Math.abs(x)>house[3]+.10&&z<house[5]-.6)side++;
      if(z>house[5]+.5)front++;
    }
    assert.ok(side>0&&front>0);
    assert.ok(lawn.geometry.index.count<520);
  }
});

test('residential lawn slopes with the land and skips a steep drop',()=>{
  const slope=(x,z)=>x*.01+z*.03;
  const m=buildingLawn('ancient',house,1,{groundAt:slope});
  const a=m.geometry.attributes.position;
  for(let i=0;i<m.geometry.userData.surfaceVertices;i++)assert.ok(Math.abs(a.getY(i)-slope(a.getX(i),a.getZ(i))-.052)<1e-6);
  assert.equal(buildingLawn('ancient',house,1,{groundAt:()=>-2}),null);
  assert.equal(buildingLawn('modern',house,1),null);
  assert.equal(buildingLawn('sailing',[0,0,0,1.1,2,1.5],1),null);
});
