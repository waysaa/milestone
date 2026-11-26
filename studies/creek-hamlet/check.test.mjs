import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {schedule} from './source/worker-motion.js';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));

test('every design has a placed mesh with a visible palette and the required anatomical channels',()=>{
  const models=new URL('models/',import.meta.url),restored=new Map();
  const base={shelter:1,villager:2,pottery:10,granary:17,dog:49};
  const rigs=json('source/wildlife-rigs.json');
  for(const filename of readdirSync(models).filter(name=>name.endsWith('.glb'))){
    const bytes=readFileSync(new URL(filename,models)),stem=filename.slice(0,-4);
    const id=base[stem]??Number(stem.slice(0,3));
    assert.equal(bytes.readUInt32LE(8),bytes.length,filename);
    const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
    assert.equal(doc.meshes.length,1,filename);
    const primitive=doc.meshes[0].primitives[0],attrs=primitive.attributes;
    assert.ok('POSITION' in attrs&&'NORMAL' in attrs&&'COLOR_0' in attrs,filename);
    const person=id===2||(id>=185&&id<=188);
    if(person||rigs[id]){
      const channel=doc.accessors[attrs[person?'_REGION':'_PART']];
      assert.equal(channel.count,doc.accessors[attrs.POSITION].count,filename);
      assert.equal(channel.type,'SCALAR');assert.equal(channel.componentType,5126);
      const view=doc.bufferViews[channel.bufferView];
      const offset=28+bytes.readUInt32LE(12)+(view.byteOffset??0)+(channel.byteOffset??0);
      const values=new Set();
      for(let i=0;i<channel.count;i++)values.add(bytes.readFloatLE(offset+i*(view.byteStride??4)));
      const count=person?6:rigs[id].length;
      assert.deepEqual(values,new Set(Array.from({length:count},(_,index)=>index)),filename);
    }
    assert.ok(!restored.has(id),filename);restored.set(id,filename);
  }
  const expected=new Set(json('source/designs.json').map(item=>item.number));
  assert.equal(expected.size,200);assert.deepEqual(new Set(restored.keys()),expected);
});

test('work, acceleration, braking and the return leg meet continuously at both stations',()=>{
  const path={getLength:()=>3},pace=.6,rest=4,period=2*(rest+3/pace+.48);
  let last=schedule(path,0,pace,rest),furthest=0;
  for(let i=1;i<=Math.ceil(period*240);i++){
    const sample=schedule(path,i/240,pace,rest);
    assert.ok(sample.u>=0&&sample.u<=1);
    assert.ok(Math.abs(sample.u-last.u)*3<=pace/240+.000001);
    assert.ok(Math.abs(sample.walk-last.walk)<.012);
    if(sample.hold>=0){assert.equal(sample.walk,0);assert.equal(sample.u,sample.hold);}
    furthest=Math.max(sample.u,furthest);last=sample;
  }
  assert.equal(furthest,1);assert.equal(last.u,0);
});

test('the medieval collection contains 202 textured assets and playable work cycles',()=>{
  const dir=new URL('medieval/models/',import.meta.url);
  const files=readdirSync(dir).filter(name=>name.endsWith('.glb')).sort();
  assert.equal(files.length,202);
  for(const [index,file] of files.entries()){
    const buffer=readFileSync(new URL(file,dir));
    assert.equal(buffer.readUInt32LE(8),buffer.length,file);
    const model=JSON.parse(buffer.subarray(20,20+buffer.readUInt32LE(12)).toString());
    assert.equal(model.nodes.filter(n=>n.extras?.assetId===index+1).length,1,file);
    if(index+1===27){
      const roof=model.meshes.flatMap(m=>m.primitives).map(p=>model.accessors[p.attributes.POSITION].max[1]);
      assert.ok(Math.abs(Math.max(...roof)-7.1)<.10,'the wind cowls rise above both kiln roofs');
    }
    if(index+1>=95&&index+1<=110){
      assert.equal(model.animations?.length,1,file);
      assert.ok(model.animations[0].channels.length>=3,file);
    }
    assert.ok(model.extensionsRequired.includes('KHR_draco_mesh_compression'),file);
    assert.ok(model.images.every(image=>image.bufferView!==undefined),file);
    for(const mesh of model.meshes)for(const primitive of mesh.primitives){
      assert.ok('TEXCOORD_0' in primitive.attributes&&'NORMAL' in primitive.attributes,file);
      const material=model.materials[primitive.material];
      assert.ok(material.pbrMetallicRoughness.baseColorTexture,file);
      if(material.normalTexture)assert.ok('COLOR_0' in primitive.attributes,file);
    }
  }
});

import {readClock,advanceClock,clockCalendar,jumpTo,clockLabel} from './source/simulation-clock.js';

test('life and climate advance independently and manual weather and time work while paused',()=>{
  const state=readClock('isolated.clock');
  Object.assign(state,{paused:false,speed:'5',climateSpeed:'1'});
  advanceClock(state,2);
  assert.deepEqual([state.time,state.env],[10,2]);
  Object.assign(state,{speed:'1',climateSpeed:'10'});advanceClock(state,2);
  assert.deepEqual([state.time,state.env],[12,22]);
  state.paused=true;advanceClock(state,200);
  assert.deepEqual([state.time,state.env],[12,22]);
  Object.assign(state,{weather:'3',season:'2'});jumpTo(state,18.55);
  assert.match(clockLabel(clockCalendar(state)),/秋 · 大雨 · 18:33$/);
});
