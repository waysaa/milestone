import assert from 'node:assert/strict';
import test from 'node:test';
import {cityStops,harborStops,industryStops,settlementStops} from '../studies/creek-hamlet/source/growth-stops.js';
import {constructionLots} from '../studies/era-growth/construction.js';
import {towns} from '../studies/era-growth/eras.js';
import {harborConstruction,surveyHarbor} from '../studies/sail-harbor/port/harbor-plan.js';
import harbor from '../studies/sail-harbor/port/catalog.json' with {type:'json'};
import {industrialConstruction,surveyIndustry} from '../studies/ironworks/industrial-plan.js';
import {surveyModern} from '../studies/modern-harbor/modern-plan.js';
import {connectSceneMenu} from '../studies/creek-hamlet/source/scene-menu.js';

// A dropped optional harbour, a reordered project, or a repeated dwelling must
// never make the menu preview a different item from the one on its label.
function check(stops, lots, name = lot => lot.name) {
  assert.deepEqual(stops[0], [0, '一人一犬']);
  assert.equal(stops.at(-1)[0], lots.length - 1);
  for (let i = 1; i < stops.length; i++) {
    const [step, label] = stops[i];
    assert.ok(step > stops[i - 1][0]);
    assert.equal(label, name(lots[step]));
  }
  assert.ok(stops.some(([i]) => i > 0 && i < lots.length / 4));
  assert.ok(stops.some(([i]) => i >= lots.length / 4 && i < lots.length * .75));
  assert.ok(stops.some(([i]) => i >= lots.length * .75));
}

test('all five era menus lead to named, ordered projects in the visited seed', () => {
  for (const seed of [0, 2, 137, 2701]) {
    for (const era of Object.values(towns)) {
      const lots = constructionLots(era.generate(seed));
      const stops = settlementStops(lots, era.assets);
      check(stops, lots, lot => era.assets.get(lot.asset).name);
      for (const group of ['home','transport','landmark']) {
        assert.ok(stops.some(([i]) => lots[i].group === group));
      }
      for (const [from, until] of [[.45,.62], [.63,.78], [.80,.94]]) {
        assert.ok(stops.some(([i]) => i >= from * lots.length && i < until * lots.length),
          'working districts must keep opening between the second landmark and the finale');
      }
    }
    const port = surveyHarbor(harbor,seed), berths = harborConstruction(port,seed);
    check(harborStops(berths,port.terminals),berths);
    const works = surveyIndustry(seed), construction = industrialConstruction(works);
    check(industryStops(construction,works),construction.lots);
    const city = surveyModern(seed);
    check(cityStops(city),city.lots);
  }
});

test('a loading scene keeps its last complete visit, including progress behind a preview', t => {
  const frame = {};
  const shell = {postMessage() {}};
  for (const [name, value] of Object.entries({
    window: {frameElement: frame}, location: {origin:'http://localhost'}, parent: shell, addEventListener() {},
  })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {value, configurable:true});
    t.after(() => descriptor ? Object.defineProperty(globalThis,name,descriptor) : delete globalThis[name]);
  }
  let build = {seed:12,step:30,progress:4,busy:false};
  let time = 8;
  const sync = connectSceneMenu(() => ({build,view:'homes'}), () => {}, () => ({time}));
  time = 9;
  const complete = frame.captureVisit();
  assert.deepEqual(complete,{seed:12,step:30,progress:4,view:'homes',focusedStep:null,clock:{time:9}});
  build = {seed:27,step:0,progress:0,busy:true};
  sync();
  assert.deepEqual(frame.captureVisit(), complete);
  build.busy = false;
  sync();
  assert.equal(frame.captureVisit().seed, 27);
});
