import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3, DirectionalLight, Group, Vector3} from 'three';
import {shadowFocus} from '../studies/creek-hamlet/source/shadow-focus.js';
import {constructionWorker} from '../studies/creek-hamlet/source/construction-worker.js';
import {constructionSites,constructionPhase} from '../studies/creek-hamlet/source/construction-sites.js';

test('a stationary construction site keeps its shadow texel alignment through sunrise and camera pans', () => {
  const town=new Group(),site=new Group(),sun=new DirectionalLight();
  town.position.set(210,2,-85);town.rotation.y=.68;
  town.add(site);site.position.set(14,.5,22);
  const center=site.getWorldPosition(new Vector3());
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24});
  sun.shadow.camera.updateProjectionMatrix();
  for(let i=0;i<40;i++){
    const target=center.clone().add(new Vector3(1+i*.018,.4,2));
    shadowFocus(sun,target,new Vector3(-41+i*.02,12+i*.08,19),site);
    sun.updateMatrixWorld();sun.target.updateMatrixWorld();sun.shadow.updateMatrices(sun);
    const uv=center.clone().applyMatrix4(sun.shadow.matrix);
    for(const coordinate of [uv.x,uv.y]){
      const texel=coordinate*2048;
      assert.ok(Math.abs(texel-Math.round(texel))<1e-7);
    }
    assert.ok(sun.target.position.distanceTo(target)<48/2048);
  }
});

test('the hammer rises above the carpenter and returns to its workpiece on the simulation clock', () => {
  const site = new Group();
  site.position.set(-19, 4, 31);
  site.rotation.y = 1.1;
  const animate = constructionWorker(site, 'modern', 1.5, 8, 6, 'building');
  let hammer, wedge;
  site.traverse(part => {
    const color = part.material?.color.getHexString();
    if (color === '57636a') hammer = part;
    if (color === 'b29462') wedge = part;
  });
  const position = () => hammer.getWorldPosition(new Vector3());
  animate(2.6);
  site.updateMatrixWorld(true);
  const struck = position();
  const wood = new Box3().setFromObject(wedge);
  const head = new Box3().setFromObject(hammer);
  assert.ok(Math.abs(head.min.y - wood.max.y) < .10, 'the head meets the top of the wooden wedge');
  assert.ok(wood.containsPoint(new Vector3(struck.x, wood.min.y, struck.z)));
  animate(.55);
  const raised = position();
  assert.ok(raised.y - struck.y > 1);
  animate(.55);
  assert.ok(raised.distanceTo(position()) < .0001, 'pausing the life clock holds the raised pose');
  animate(1.0);
  assert.ok(struck.distanceTo(position()) < .005, 'the first blow lands on the measured wedge');
});

test('a batch that includes the primary site retains its assembly, while reloading a finished town starts settled', () => {
  const step = {id:'house',step:1,kind:'home',required:2,earned:1};
  const resolve = () => ({x:0,y:0,z:0,unit:1,width:4,depth:3,height:3,name:'首屋'});
  const phases = [];
  const sites = constructionSites(new Group(),'ancient',resolve,() => ({
    advance(t) { phases.push(t); }, dispose() {}
  }));
  sites.state({live:true,seed:3,progress:0,sites:[step]});
  const site = sites.get(1);
  sites.animate(10,false);
  assert.notEqual(site.worker.parent,site.crew);
  assert.equal(site.worker.rotation.z,-Math.PI/2);
  assert.equal(sites.get(1).entry.earned,1);
  sites.animate(10,true);
  assert.equal(site.crew.visible,true);
  assert.equal(site.worker.rotation.z,-Math.PI/2,'a paused morning holds the resting pose');
  sites.state({live:true,seed:3,progress:5,sites:[]});
  sites.animate(10);
  assert.equal(sites.get(1),site);
  sites.animate(12,false);
  assert.notEqual(site.worker.parent,site.crew);
  assert.ok(phases.at(-1)>0 && phases.at(-1)<1);
  sites.animate(15);
  assert.ok(!sites.get(1));
  assert.equal(phases.at(-1),1);
  const before = phases.length;
  sites.state({live:false,seed:3,progress:0,sites:[]});
  sites.state({live:true,seed:3,progress:5,sites:[]});
  sites.animate(16);
  assert.equal(phases.length,before);

  const paused = constructionSites(new Group(),'ancient',resolve,() => false);
  paused.state({live:true,seed:3,progress:0,sites:[step,{...step,id:'shed',step:2}]});
  paused.state({live:true,seed:3,progress:1,sites:[{...step,id:'shed',step:2}]});
  paused.animate(0);
  assert.equal(paused.visualStep(1),0);
  paused.settle();
  assert.equal(paused.visualStep(1),1);
  assert.equal(paused.get(2).entry.id,'shed');
});

test('the carpenter walks the surveyed route, sleeps on arrival and retraces it at dawn', () => {
  const parent=new Group();
  parent.position.set(20,3,-18);parent.rotation.y=.7;
  const placement=()=>({x:8,y:1,z:16,yaw:-.3,unit:1,width:6,depth:4});
  let bend,bed;
  const sites=constructionSites(parent,'ancient',placement,undefined,(_entry,start)=>{
    bend=start.clone().add(new Vector3(0,0,2));
    bed=bend.clone().add(new Vector3(3,0,0));
    return {points:[bend,bed]};
  });
  const state=earned=>({live:true,seed:41,progress:0,sites:[{id:'hut',step:1,kind:'home',required:5,earned}]});
  sites.state(state(2));
  const site=sites.get(1),worker=site.worker,bench=site.crew.children[1];
  const localPosition=()=>parent.worldToLocal(worker.getWorldPosition(new Vector3()));
  const start=localPosition(),benchStart=bench.getWorldPosition(new Vector3());
  let time=0;
  function advance(onDuty,dt){
    const before=localPosition();
    sites.animate(time+=dt,onDuty,dt);
    const position=localPosition();
    assert.ok(position.distanceTo(before)<=dt*.92+1e-8,'bounded travel even when reparented');
    return position;
  }
  advance(true,0);
  advance(false,.5);
  assert.ok(localPosition().distanceTo(start.clone().lerp(bend,.46/2))<1e-8);
  const paused=localPosition(),quaternion=worker.quaternion.clone();
  sites.animate(time+=200,false,0);
  assert.ok(localPosition().distanceTo(paused)<1e-8 && quaternion.equals(worker.quaternion));
  sites.state(state(3));
  assert.equal(sites.get(1).worker,worker);
  assert.equal(site.root.userData.phase,2);
  assert.ok(localPosition().distanceTo(paused)<1e-8);
  for(let i=0;i<48;i++)advance(false,.1);
  assert.equal(Math.abs(worker.rotation.z),0,'still upright on the final leg');
  advance(false,.4);
  assert.ok(Math.abs(worker.rotation.z)>0 && Math.abs(worker.rotation.z)<Math.PI/2);
  for(let i=0;i<12;i++)advance(false,.1);
  assert.equal(worker.rotation.z,-Math.PI/2);
  assert.ok(localPosition().distanceTo(bed.clone().add(new Vector3(0,.19,0)))<1e-8);
  advance(true,.55);
  assert.ok(Math.abs(worker.rotation.z+Math.PI/4)<1e-8,'rises at the resting place');
  advance(true,.55);
  assert.ok(localPosition().distanceTo(bed)<1e-8);
  for(let i=0;i<55;i++)advance(true,.1);
  assert.equal(worker.parent,site.crew);
  assert.ok(localPosition().distanceTo(start)<1e-8);
  assert.ok(bench.getWorldPosition(new Vector3()).distanceTo(benchStart)<1e-8);
  advance(false,.4);
  advance(true,.4);
  assert.ok(localPosition().distanceTo(start)<1e-8,'dawn reverses an unfinished journey in place');
});

test('the five-credit first house shows the frame on one credit and enclosure on three', () => {
  const phases = [0,1,2,3,4].map(earned=>constructionPhase({step:1,required:5,earned},'ancient'));
  assert.deepEqual(phases,[0,1,1,2,2]);
  assert.equal(constructionPhase({step:1,required:2,earned:1},'ancient'),1);
  assert.equal(constructionPhase({step:2,required:5,earned:1},'ancient'),0);
});
