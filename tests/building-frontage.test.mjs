import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as T from 'three';
import {buildingPlanting} from '../studies/creek-hamlet/source/building-planting.js';
import {buildingLawn,perimeterMetrics} from '../studies/creek-hamlet/source/building-lawn.js';
import {surveyIndustry} from '../studies/ironworks/industrial-plan.js';
import {projectRigidTreeLine} from '../studies/ironworks/industrial-ground.js';

const eras=['ancient','medieval','sailing','industrial','modern'];
const house=[-3,0,-2.5,3,4,2.5];
const large=[-7.5,0,-4.5,7.5,9,4.5];
const tight=[-1.5,0,-1.2,1.5,3,1.2];

for(const era of eras)test(era+' frontage reserves 10–20% perimeter, keeps central entry clear, uses 1:1 isotropic scale and cached indexed geometry',()=>{
  for(const [bounds,role] of [[house,'residential'],[tight,'residential'],[large,'civic'],[house,'commercial'],[house,'workshop']]){
    const pm=perimeterMetrics(era,bounds,{role});
    assert.ok(pm.reservedRatio>=.10&&pm.reservedRatio<=.21,`${era}/${role} reserved ratio ${pm.reservedRatio} should stay near 10–20%`);
    for(let seed=0;seed<6;seed++){
      const m=buildingPlanting(era,bounds,seed,{role}),again=buildingPlanting(era,bounds,seed,{role});
      assert.equal(m.userData.frontage,role);
      assert.equal(m.geometry,again.geometry);
      assert.equal(m.material,again.material);
      assert.deepEqual(m.scale.toArray(),[1,1,1],'1:1 uniform scale prevents flat/stretched pots and flowers');
      assert.ok(m.geometry.index,'frontage geometry must remain indexed for BatchedMesh');
      const {position,color}=m.geometry.attributes;
      assert.equal(color.count,position.count);
      assert.ok(position.count<6500,'frontage remains a lightweight cached mesh');
      m.updateMatrix();
      const box=m.geometry.boundingBox.clone().applyMatrix4(m.matrix);
      assert.ok(box.min.x>=bounds[0]-pm.sideReach-.25&&box.max.x<=bounds[3]+pm.sideReach+.25);
      assert.ok(box.max.z-bounds[5]<=pm.frontReach+.25,'keep front depth within reserved perimeter');
      assert.ok(box.max.y-bounds[1]>.50,'volumetric 3D flowers and planters have real height');
      for(let i=0;i<position.count;i++){
        if(position.getZ(i)>-.05)assert.ok(Math.abs(position.getX(i))>pm.entry*.42,'keep central entrance walkway clear');
      }
    }
  }
  assert.notEqual(buildingPlanting(era,house,0,{role:'residential'}).geometry,buildingPlanting(era,house,1,{role:'residential'}).geometry);
  assert.notEqual(buildingPlanting(era,house,0,{role:'residential'}).geometry,buildingPlanting(era,house,0,{role:'workshop'}).geometry);
});

test('very small parcels stay clear',()=>{
  assert.equal(buildingPlanting('ancient',[0,0,0,1.2,1,1.5],0,{role:'residential'}),null);
  assert.equal(buildingLawn('sailing',[0,0,0,1.1,2,1.5],1),null);
});

test('perimeter lawn wraps front and flanks within 10–20% reserve without covering the entrance',()=>{
  for(const era of eras){
    const pm=perimeterMetrics(era,house,{role:'residential'});
    const lawn=buildingLawn(era,house,9,{role:'residential'});
    const {position,normal}=lawn.geometry.attributes;
    assert.ok(lawn.geometry.index,'lawn geometry must be indexed');
    let side=0,front=0;
    for(let i=0;i<lawn.geometry.userData.surfaceVertices;i++){
      const x=position.getX(i),z=position.getZ(i);
      assert.ok(normal.getY(i)>.85);
      assert.ok(Math.abs(x)>pm.entry*.44,'keep the entry open');
      assert.ok(z<=house[5]+pm.frontReach+.06&&Math.abs(x)<=house[3]+pm.sideReach+.06,'confine to reserved perimeter');
      if(Math.abs(x)>house[3]+.05&&z<house[5]-.5)side++;
      if(z>house[5]+.35)front++;
    }
    assert.ok(side>0&&front>0);
  }
});

test('perimeter lawn slopes with the land and skips a steep drop',()=>{
  const slope=(x,z)=>x*.01+z*.03;
  const m=buildingLawn('ancient',house,1,{role:'residential',groundAt:slope});
  const a=m.geometry.attributes.position;
  for(let i=0;i<m.geometry.userData.surfaceVertices;i++)assert.ok(Math.abs(a.getY(i)-slope(a.getX(i),a.getZ(i))-.052)<1e-6);
  assert.equal(buildingLawn('ancient',house,1,{groundAt:()=>-2}),null);
});

test('industrial baked valley trees keep rigid 3D crown dimensions across seeds without flattening',()=>{
  const buf=zlib.gunzipSync(fs.readFileSync('studies/ironworks/greywick.glb.gz'));
  const jsonLen=buf.readUInt32LE(12);
  const gltf=JSON.parse(buf.subarray(20,20+jsonLen).toString('utf8'));
  const bin=buf.subarray(20+jsonLen+8);
  const readAccessor=idx=>{
    const acc=gltf.accessors[idx],bv=gltf.bufferViews[acc.bufferView];
    const off=(bv.byteOffset||0)+(acc.byteOffset||0);
    const comps={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[acc.type];
    const Ctor={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[acc.componentType];
    return new Ctor(bin.buffer,bin.byteOffset+off,acc.count*comps);
  };
  const buildTreeRoot=()=>{
    const gNode=gltf.nodes.find(n=>n.name==='Greywick valley and tree line');
    const root=new T.Group();root.name='Greywick_valley_and_tree_line';
    for(const p of gltf.meshes[gNode.mesh].primitives){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(readAccessor(p.attributes.POSITION)),3));
      if(p.indices!==undefined)geo.setIndex(new T.BufferAttribute(new Uint32Array(readAccessor(p.indices)),1));
      root.add(new T.Mesh(geo,new T.MeshStandardMaterial({name:gltf.materials[p.material].name})));
    }
    root.updateMatrixWorld(true);
    return root;
  };
  const ref=buildTreeRoot();
  const refLeaf=ref.children.find(c=>c.material.name==='leaf').geometry.attributes.position;
  const refBoxes=[];
  for(let k=0;k<refLeaf.count;k+=144){
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
    for(let i=k;i<k+144;i++){
      const x=refLeaf.getX(i),y=refLeaf.getY(i),z=refLeaf.getZ(i);
      if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;if(z<minZ)minZ=z;if(z>maxZ)maxZ=z;
    }
    refBoxes.push([maxX-minX,maxY-minY,maxZ-minZ]);
  }
  for(const seed of [1,2,45,63,137]){
    const plan=surveyIndustry(seed,7);
    const root=buildTreeRoot();
    projectRigidTreeLine(root,plan,plan.map);
    const leaf=root.children.find(c=>c.material.name==='leaf').geometry.attributes.position;
    let maxErr=0;
    for(let c=0;c<refBoxes.length;c++){
      let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
      for(let i=c*144;i<(c+1)*144;i++){
        const x=leaf.getX(i),y=leaf.getY(i),z=leaf.getZ(i);
        if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;if(z<minZ)minZ=z;if(z>maxZ)maxZ=z;
      }
      const [rw,rh,rd]=refBoxes[c];
      maxErr=Math.max(maxErr,Math.abs((maxX-minX)-rw),Math.abs((maxY-minY)-rh),Math.abs((maxZ-minZ)-rd));
    }
    assert.ok(maxErr<1e-3,`seed ${seed} had crown distortion ${maxErr}m`);
  }
});
