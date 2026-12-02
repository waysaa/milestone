import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3, Group, Vector3} from 'three';
import {constructionWorker} from '../studies/creek-hamlet/source/construction-worker.js';
import {constructionSites,constructionPhase} from '../studies/creek-hamlet/source/construction-sites.js';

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
  assert.equal(site.crew.visible,false);
  assert.equal(sites.get(1).entry.earned,1);
  sites.animate(10,true);
  assert.equal(site.crew.visible,true);
  sites.state({live:true,seed:3,progress:5,sites:[]});
  sites.animate(10);
  assert.equal(sites.get(1),site);
  sites.animate(12,false);
  assert.equal(site.crew.visible,false);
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


test('the five-credit first house shows the frame on one credit and enclosure on three', () => {
  const phases = [0,1,2,3,4].map(earned=>constructionPhase({step:1,required:5,earned},'ancient'));
  assert.deepEqual(phases,[0,1,1,2,2]);
  assert.equal(constructionPhase({step:1,required:2,earned:1},'ancient'),1);
  assert.equal(constructionPhase({step:2,required:5,earned:1},'ancient'),0);
});
