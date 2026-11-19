import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {schedule} from './source/worker-motion.js';
import {Object3D,PropertyBinding} from 'three';
import {freightServices,freightPose,wardLife} from './source/ward-life.js';
import {marketLife} from './source/market-life.js';
import {districtLife} from './source/study-life.js';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));

test('every design has a placed mesh with a visible palette and the required anatomical channels',()=>{
  const models=new URL('models/',import.meta.url),restored=new Map();
  const base={shelter:1,villager:2,pottery:10,granary:17,dog:49};
  const keys=new Set(json('source/placement.json').map(([key])=>base[key]??key));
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
  assert.equal(expected.size,200);assert.deepEqual(new Set(restored.keys()),expected);assert.deepEqual(keys,expected);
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

test('the medieval collection contains 200 textured assets and playable work cycles',()=>{
  const dir=new URL('medieval/models/',import.meta.url);
  const files=readdirSync(dir).filter(name=>name.endsWith('.glb')).sort();
  assert.equal(files.length,200);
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

function readTownNodes(){
  const bytes=readFileSync(new URL('medieval/river-town.glb',import.meta.url));
  const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  const world=new Object3D(),models=new Map();
  const nodes=gltf.nodes.map(n=>{
    const o=new Object3D();
    o.name=PropertyBinding.sanitizeNodeName(n.name);o.userData=n.extras??{};
    if(n.translation)o.position.fromArray(n.translation);
    if(n.rotation)o.quaternion.fromArray(n.rotation);
    if(n.scale)o.scale.fromArray(n.scale);
    if(o.userData.assetId)models.set(o.userData.assetId,o);
    return o;
  });
  gltf.nodes.forEach((n,i)=>{for(const id of n.children??[])nodes[i].add(nodes[id]);});
  for(const id of gltf.scenes[gltf.scene].nodes)world.add(nodes[id]);
  return {world,models};
}

test('deliveries cross the bridge, exchange cargo and board the ferry in order',()=>{
  const {world,models}=readTownNodes();
  assert.equal(models.size,200);
  const life=districtLife(models,world),barrow=models.get(47),ferry=models.get(49);
  const legs=[];barrow.traverse(n=>{if(n.userData.strideSide)legs.push(n);});
  assert.equal(legs.length,2);
  let peak=0;
  for(let t=10;t<=59;t+=.125){
    life.tick(t);
    if(Math.abs(barrow.position.z-7.53)<4.5){
      assert.ok(Math.abs(barrow.position.x+7.73)<.15,'wheel follows the centre of the bridge');
      peak=Math.max(peak,barrow.position.y);
    }
  }
  assert.ok(peak>1.5);
  const load=barrow.children.find(o=>o.name.includes('load'));
  const worker=models.get(96).children.find(o=>o.name.startsWith('worker'));
  const bag=worker.children.find(o=>o.name.includes('Flour_delivery'));
  const stock=models.get(96).children.find(o=>o.name.includes('Flour_delivery'));
  life.tick(30);assert.ok(load.visible);assert.ok(Math.abs(legs[0].rotation.x)>.01);
  life.tick(72);assert.ok(!load.visible&&bag.visible&&!stock.visible);
  life.tick(108);assert.ok(!bag.visible&&stock.visible);
  const plank=models.get(101).children.find(o=>o.name.includes('plank'));
  life.tick(12);const shore=ferry.position.z;assert.ok(Math.abs(plank.rotation.x)>1);
  life.tick(22);assert.equal(ferry.position.z,shore);assert.ok(Math.abs(plank.rotation.x)<.001);
  life.tick(53);assert.ok(ferry.position.z-shore>4&&Math.abs(plank.rotation.x)>1);
  assert.equal(life.stories.length,3);
});

test('each medieval market customer collects the portion from their own counter',()=>{
  const {world}=readTownNodes(),tick=marketLife(world),shopping=new Map(),stock=new Map();
  world.traverse(node=>{
    if(!node.userData.dailyRound)return;
    const job=JSON.parse(node.userData.dailyRound);
    if(job.role==='buyer')shopping.set(job.supply,node.children.find(c=>c.userData.parcel==='purchase'));
    if(job.mode==='stall')stock.set(job.supply,node.children.find(c=>c.userData.parcel==='stock'));
  });
  assert.equal(shopping.size,13);assert.deepEqual(new Set(shopping.keys()),new Set(stock.keys()));
  const listeners=world.children.filter(o=>o.userData.dailyRound&&JSON.parse(o.userData.dailyRound).mode==='listen');
  assert.equal(listeners.length,3);
  const exchanged=new Set(),returned=new Set(),last=new Map();
  for(let frame=0;frame<500;frame++){
    tick(frame*.125);
    for(const listener of listeners){
      listener.updateMatrix();assert.ok(listener.matrix.elements[5]>.70,'listener stays upright when turning inland');
    }
    for(const [id,basket] of shopping){
      const counter=stock.get(id);
      assert.ok(counter&&basket);
      assert.ok(!(counter.visible&&basket.visible));
      if(last.get(id)===false&&basket.visible)exchanged.add(id);
      if(last.get(id)===true&&!basket.visible)returned.add(id);
      last.set(id,basket.visible);
    }
  }
  assert.equal(exchanged.size,13);assert.equal(returned.size,13);
});

test('the freight fleet clears the ferry, quays and river banks through each round trip',()=>{
  const {world,models}=readTownNodes(),life=wardLife(models,world);
  assert.equal(life.actors.length,6);
  // Independently sample the authored Blender channel and the swept hull envelope.
  function shore(x){
    let t=Math.min(1,Math.max(0,(Math.abs(x)-14)/18));t=t*t*(3-2*t);
    const north=4.70-.38*Math.sin(x*.33)-.19*Math.sin(x*.63)-t*1.10*Math.sin(x*.19);
    return [north,north+4.95+t*(x>0?7.1:3.0)];
  }
  const lengths=[5.84,3.72,4.1,4.9,3.18,3.32];
  const hides=freightServices.find(service=>service.key==='hides');
  const buoy=models.get(191).position,load=models.get(145).children.find(o=>o.userData.freightLoad);
  let loaded=false,empty=false;
  for(let t=0;t<hides.reach.period;t+=.2){
    life.tick(t);
    const p=models.get(145).position;
    assert.ok(Math.hypot(p.x-buoy.x,p.z-buoy.z)>1.0,'skin boat clears the marker buoy');
    if(load.visible)loaded=true;else empty=true;
  }
  assert.ok(loaded&&empty,'bundled hides are unloaded at the berth');
  for(const [i,service] of freightServices.entries()){
    let min=Infinity,max=-Infinity,stopped=0,changes=0,previous;
    for(let t=0;t<=service.reach.period+.2;t+=.12){
      life.tick(t);
      const pose=freightPose(service,t),p=life.actors[i].root.position,d=pose.direction;
      min=Math.min(min,p.x);max=Math.max(max,p.x);
      if(!pose.speed)stopped++;
      if(previous!==undefined&&pose.loaded!==previous){
        assert.equal(pose.speed,0);changes++;
      }
      previous=pose.loaded;
      for(const [along,width] of [[-1,.16],[-.62,.8],[0,1],[.6,.87],[1,.27]])for(const side of [-1,1]){
        const a=along*lengths[i]/2,b=side*width*service.beam/2;
        const x=p.x+a*d.x-b*d.z,z=p.z+a*d.z+b*d.x,[n,s]=shore(x);
        assert.ok(z>n&&z<s,service.key+' hull grazes shore');
        assert.ok(Math.abs(x-24)>2.5&&Math.abs(x+7.73)>1.5);
        if(x>=5.6&&x<=10.5)assert.ok(z>5.85);
        if(x>36.2&&x<50.2)assert.ok(z>9.36,'clear the moored merchant ship');
      }
      for(const peer of freightServices.slice(i+1)){
        if(peer.reach!==service.reach)continue;
        const q=freightPose(peer,t).position;
        assert.ok(Math.hypot(q.x-p.x,q.z-p.z)>(peer.beam+service.beam)/2+.50);
      }
    }
    assert.ok(max-min>15&&stopped>20&&changes===2,service.key+' visits both berths');
  }
  const wheel=models.get(113).children.find(n=>n.userData.wardMotion==='mill');
  const sling=models.get(112).children.find(n=>n.userData.wardMotion==='hoist');
  life.tick(0);const low=sling.position.y;life.tick(8);
  assert.ok(sling.position.y>low+2&&wheel.rotation.z>2);
});

test('outer ward workers travel to their own stations and continue working there',()=>{
  const {world,models}=readTownNodes(),tick=marketLife(world);
  const hired=Array.from({length:14},(_,i)=>models.get(148+i));
  const routes=hired.map(person=>JSON.parse(person.userData.dailyRound));
  assert.equal(new Set(routes.map(job=>job.role)).size,14);
  const walkers=routes.filter(job=>job.points.length>1);
  assert.equal(walkers.length,6);
  for(const [i,job] of routes.entries()){
    const root=hired[i],torso=root.children.find(node=>node.userData.boroughTorso);
    assert.ok(torso?.children.some(node=>node.userData.boroughGrip),job.role+' keeps both hands and tools together');
    const visited=job.points.map(()=>false);
    let min=Infinity,max=-Infinity;
    for(let step=0;step<260;step++){
      tick(step*.19);
      for(const [j,[x,y]] of job.points.entries()){
        if(Math.hypot(root.position.x-x,root.position.z+y)<.40)visited[j]=true;
      }
      min=Math.min(min,torso.rotation.x);max=Math.max(max,torso.rotation.x);
    }
    assert.ok(visited.every(Boolean),job.role+' reaches the authored work stops');
    assert.ok(max-min>.02,job.role+' has an active pose');
  }
});
