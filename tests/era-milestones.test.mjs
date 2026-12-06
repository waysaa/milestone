import assert from 'node:assert/strict';
import test from 'node:test';
import {cityStops,harborStops,industryStops,settlementStops} from '../studies/creek-hamlet/source/growth-stops.js';
import {constructionLots} from '../studies/era-growth/construction.js';
import {towns} from '../studies/era-growth/eras.js';
import {harborConstruction,surveyHarbor} from '../studies/sail-harbor/port/harbor-plan.js';
import harbor from '../studies/sail-harbor/port/catalog.json' with {type:'json'};
import {industrialConstruction,surveyIndustry} from '../studies/ironworks/industrial-plan.js';
import {surveyModern} from '../studies/modern-harbor/modern-plan.js';
import {surveyBusStops} from '../studies/modern-harbor/road-network.js';
import {catalogue} from '../runtime/construction-catalog.mjs';
import {connectSceneMenu} from '../studies/creek-hamlet/source/scene-menu.js';
import {livePortrait} from '../studies/creek-hamlet/source/live-portrait.js';
import {selectionPulse} from '../studies/creek-hamlet/source/selection-pulse.js';
import * as T from 'three';
import {addOverviewBuilding,townOverview} from '../studies/creek-hamlet/source/town-overview.js';
import {dailyRoutine,returnProgress,streetCommute,homeWalk,walkingYaw} from '../studies/creek-hamlet/source/daily-routine.js';
import {groundSurvey} from '../studies/creek-hamlet/source/ground-survey.js';
import {pavingCoverage,subtractPaving} from '../studies/creek-hamlet/source/paved-strip.js';
import {advanceClock,climateControls,clockCalendar,clockLabel,jumpTo,readClock} from '../studies/creek-hamlet/source/simulation-clock.js';
import {outdoorClimate} from '../studies/creek-hamlet/source/outdoor-climate.js';
import {rainIntensity,snowIntensity} from '../studies/creek-hamlet/source/calendar.js';

test('the far stop frames the current buildings in orthographic and perspective towns',()=>{
  const camp=new T.Vector3(30,1,-40),points=[camp],axis=new T.Vector3(.18,.84,1);
  const opening=townOverview(points,axis,1.6,24,35);
  addOverviewBuilding(points,-64,3,-92,16,24,31,.4);
  addOverviewBuilding(points,92,0,28,10,35,8,-.7);
  for(const aspect of [1.42,1.6,2.16]){
    for(const fov of [0,35]){
      const frame=townOverview(points,axis,aspect,24,fov);
      const h=Math.max(frame.height,frame.width/aspect)/2;
      const camera=fov?new T.PerspectiveCamera(fov,aspect,.1,2000):new T.OrthographicCamera(-h*aspect,h*aspect,h,-h,.1,2000);
      camera.position.copy(frame.center).addScaledVector(frame.direction,fov?frame.distance:500);
      camera.lookAt(frame.center);camera.updateMatrixWorld();
      const screen=points.map(p=>p.clone().project(camera));
      assert.ok(screen.every(p=>Math.abs(p.x)<=.941&&Math.abs(p.y)<=.891));
      assert.ok(screen.some(p=>Math.abs(p.x)>.89||Math.abs(p.y)>.85));
      if(fov)assert.ok(frame.distance>opening.distance);
    }
  }
});

test('a road triangle clears a bank peak between all its surveyed vertices',()=>{
  const terrain=new T.BufferGeometry();
  terrain.setAttribute('position',new T.Float32BufferAttribute([.25,.1,.25, .8,.6,.25, .25,.1,.8],3));
  const sample=groundSurvey([terrain],[[1,1,2]]);
  const road=[[0,.15,0],[2,.15,0],[0,.15,2]];
  assert.ok(road.every(([x,,z])=>sample(x,z)<.15));
  assert.ok(Math.abs(sample.requiredLift(road,.028)-.478)<1e-7);
  terrain.dispose();
});

test('shared paving clips later faces at grade while preserving a crossing at another level',()=>{
  const polygon=(x,y)=>[[x,y,0],[x+2,y,0],[x+2,y,2],[x,y,2]];
  const claim=pavingCoverage(.1),area=pieces=>pieces.reduce((sum,points)=>{
    const doubled=points.reduce((n,[x,,z],i)=>{
      const next=points[(i+1)%points.length];
      return n+x*next[2]-z*next[0];
    },0);
    return sum+Math.abs(doubled)/2;
  },0);
  assert.equal(area(claim(polygon(0,.2))),4);
  assert.equal(area(claim(polygon(1,.2))),2);
  assert.equal(area(claim(polygon(0,2))),4);
  assert.equal(area(claim(polygon(1,2))),2);
  assert.equal(area(claim.clip(polygon(2,.2))),2);
  assert.equal(area(claim(polygon(3,.2))),4);
  const original=polygon(0,.2),withRepeatedCorner=[original[0],...original];
  assert.equal(area(subtractPaving(polygon(1,.2),withRepeatedCorner)),2);
});

test('automatic weather is constant between displayed midnights, including time previews and restored visits',()=>{
  const state=readClock(null,{paused:false}),seen=new Map();
  for(let t=0;t<700*10;t+=3.7){
    state.env=t;
    const {day,weather}=clockCalendar(state);
    if(seen.has(day))assert.equal(weather,seen.get(day));else seen.set(day,weather);
  }
  assert.ok(new Set(seen.values()).size===5);
  for(const hour of [15.33,20.37,0,23.99,2,12]){
    const before=clockCalendar(state);
    jumpTo(state,hour);
    const after=clockCalendar(readClock(null,state));
    assert.equal(after.day,before.day);assert.equal(after.weather,before.weather);
    assert.ok(Math.abs(after.hour-hour)<1e-8||Math.abs(after.hour-hour-24)<1e-8);
  }
});

test('debug date and time can jump forward and back through a paused calendar',()=>{
  const state=readClock(null,{paused:true,time:25,env:1840});
  jumpTo(state,23+59/60,93);
  const winter=clockCalendar(state);
  assert.deepEqual([winter.day,winter.seasonDay,winter.season,winter.weather],[93,3,3,5]);
  assert.equal(climateControls(state,clockLabel(winter)).time,'23:59');
  const restored=readClock(null,state);
  assert.equal(clockCalendar(restored).day,93);
  jumpTo(restored,1/60,2);
  const spring=clockCalendar(restored);
  assert.deepEqual([spring.day,spring.seasonDay,spring.season,spring.weather],[2,2,0,1]);
  assert.equal(climateControls(restored,clockLabel(spring)).time,'00:01');
  assert.deepEqual([restored.time,restored.env,restored.paused],[25,1840,true]);
});

test('dawn and dusk lighting advance on consecutive frames within one clock minute', t=>{
  for(const [name,value] of Object.entries({window:{},document:new EventTarget(),addEventListener(){},removeEventListener(){}})){
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>descriptor?Object.defineProperty(globalThis,name,descriptor):delete globalThis[name]);
  }
  const samples=[];
  const climate=outdoorClimate(new T.Group(),null,sample=>samples.push(sample));
  for(const [hour,direction] of [[6,1],[18,-1]]){
    climate.jump(hour);
    const label=climate.controls().label;
    samples.length=0;
    for(let i=0;i<4;i++)climate.advance(1/60);
    assert.equal(climate.controls().label,label);
    assert.equal(samples.length,4);
    for(let i=1;i<samples.length;i++){
      assert.ok(direction*(samples[i].altitude-samples[i-1].altitude)>0);
      assert.ok(direction*(samples[i].dusk-samples[i-1].dusk)<0);
    }
  }
  climate.pause();climate.advance(1);
  assert.equal(samples.length,4);
  climate.set('weather','4');
  assert.equal(samples.at(-1).foggy,true);
  climate.dispose();
});

test('seasons turn at midnight after thirty days and winter precipitation is snow',()=>{
  const clock=readClock(null,{paused:false});
  assert.equal(clock.climateSpeed,'5');
  advanceClock(clock,.25);
  assert.deepEqual([clock.env,clock.time],[1.25,.5]);
  const winter=new Set();
  for(let day=1;day<=120;day++){
    clock.env=(day-1)*700;
    const season=Math.floor((day-1)/30),seasonDay=(day-1)%30+1;
    jumpTo(clock,23.99);
    const evening=clockCalendar(clock);
    assert.deepEqual([evening.day,evening.season,evening.seasonDay],[day,season,seasonDay]);
    assert.ok(clockLabel(evening).startsWith('第 1 年 · 第 '+seasonDay+' 天'));
    if(season===3){winter.add(evening.weather);assert.equal(rainIntensity(evening.weather),0);}
    advanceClock(clock,.2);
    const morning=clockCalendar(clock);
    assert.deepEqual([morning.day,morning.season,morning.seasonDay],[day+1,Math.floor(day/30)%4,day%30+1]);
    assert.equal(morning.year,day===120?2:1);
    clock.offset=clock.dayOffset=0;
  }
  assert.deepEqual(winter,new Set([0,1,4,5,6]));
  for(const [season,weather,expected] of [
    ['3','0',0],['3','1',1],['3','4',4],['3','2',5],['3','3',6],['3','5',5],['3','6',6],['0','6',0]
  ]){
    const info=clockCalendar(readClock(null,{season,weather}));
    assert.equal(info.weather,expected);
    assert.equal(snowIntensity(info.weather),expected===5?.28:expected===6?1:0);
  }
});

test('town shifts follow the displayed day through a midnight rollover and paused clock previews',()=>{
  const clock=readClock();clock.climateSpeed='10';clock.speed='1';
  jumpTo(clock,23.99);advanceClock(clock,.2);
  const afterMidnight=clockCalendar(clock).hour;
  assert.ok(afterMidnight>0&&afterMidnight<1);
  for(const era of ['ancient','medieval','sailing','industrial','modern']){
    const people=Array.from({length:40},(_,i)=>dailyRoutine(era,i,'resident'));
    for(const shift of people){
      assert.equal(returnProgress(shift,23.99),-1);
      assert.equal(returnProgress(shift,afterMidnight),-1);
      assert.equal(returnProgress(shift,3),-1);
      assert.ok(Math.abs(returnProgress(shift,shift.retire+shift.walkHome*.5)-.5)<1e-12);
    }
    const dawn=people[0].wake;
    assert.ok(people.some(p=>p.wake<dawn)&&people.some(p=>p.wake>dawn));
    clock.paused=true;jumpTo(clock,13);advanceClock(clock,100);
    assert.ok(people.every(s=>returnProgress(s,clockCalendar(clock).hour)===0));
    const watch=dailyRoutine(era,1,'nightWatch');
    assert.equal(returnProgress(watch,afterMidnight),0);assert.equal(returnProgress(watch,13),-1);
  }
});

test('closing walks keep their daytime speed until the entrance across midnight, in either direction',()=>{
  for(const direction of [-1,1]){
    const commute=streetCommute(10,direction);
    assert.equal(commute(16*direction,0),16*direction);
    assert.equal(commute(16*direction,.5),16*direction);
    assert.equal(commute(16*direction,.99),16*direction);
    assert.equal(commute(17*direction,-1),17*direction);
    assert.equal(commute(19.9*direction,-1),19.9*direction);
    assert.equal(commute(20*direction,-1),null);
    assert.equal(commute(42*direction,-1),null);
    assert.equal(commute(100*direction,0),0);
    assert.equal(commute(101*direction,0),direction);
    commute(102*direction,.3);
    assert.equal(commute(102*direction,-1,true),null);
  }
  // Walkers sharing a block return to, and wake at, their own entrance.
  for(const direction of [-1,1]){
    const commute=streetCommute(10,direction,3);
    commute(6*direction,0);
    commute(6*direction,.5);
    assert.equal(commute(20*direction,-1),null);
    assert.equal(commute(100*direction,0),3);
  }
  const walk=homeWalk([{x:1,z:2},{x:1,z:2},{x:5,z:2},{x:5,z:6}]);
  assert.deepEqual(walk(0),{x:1,z:2,y:0,yaw:Math.PI/2,distance:0,arrived:false});
  const a=walk(2),b=walk(4),c=walk(3);
  assert.deepEqual([a.x,a.z,b.x,b.z,b.yaw,c.distance,c.arrived],[3,2,5,4,Math.PI/4,8,true]);
  assert.deepEqual(walk(0),c);
  assert.equal(walkingYaw(0,Math.PI,.1),Math.PI);
});

test('inspector uses the selected live batch slot and retains its pose, gait and tint after compaction',()=>{
  const geometry=new T.BoxGeometry(),material=new T.MeshBasicMaterial();
  const gait=new T.InstancedBufferAttribute(new Float32Array([.1,.6]),1);
  geometry.setAttribute('gait',gait);
  const actor=new T.InstancedMesh(geometry,material,2),world=new T.Group();
  world.position.x=20;world.add(actor);
  actor.setMatrixAt(1,new T.Matrix4().makeTranslation(3,0,0));actor.setColorAt(1,new T.Color(0x404fb3));
  let slot=1;
  const portrait=livePortrait({node:actor,slot:()=>slot});
  const center=()=>portrait.update().getCenter(new T.Vector3());
  assert.equal(center().x,23);
  const copy=portrait.group.children[0],color=new T.Color();
  assert.equal(copy.geometry.getAttribute('gait').getX(0),gait.getX(1));
  copy.getColorAt(0,color);assert.equal(color.getHex(),0x404fb3);
  slot=0;actor.count=1;gait.setX(0,.87);actor.setMatrixAt(0,new T.Matrix4().makeTranslation(6,1,0));
  assert.deepEqual(center().toArray(),[26,1,0]);
  assert.equal(copy.geometry.getAttribute('gait').getX(0),gait.getX(0));
  slot=-1;assert.ok(portrait.update().isEmpty());assert.equal(copy.visible,false);
  portrait.dispose();actor.dispose();geometry.dispose();material.dispose();
});

test('the vehicle portrait holds the chassis in place through a turn while wheels and the map-space highlight move',()=>{
  const body=new T.Group(),wheel=new T.Mesh(new T.BoxGeometry(1,1,.2)),shell=new T.Mesh(new T.BoxGeometry(6,2,2));
  body.add(shell,wheel);wheel.position.set(-1.8,-1,1);
  const portrait=livePortrait(body),frame=()=>{portrait.update();portrait.group.updateMatrixWorld(true);};
  frame();const chassis=portrait.group.children[0],tire=portrait.group.children[1];
  const initial=chassis.matrixWorld.clone(),initialWheel=tire.matrixWorld.clone();
  body.position.set(125,2,60);body.rotation.y=2.5;wheel.rotation.z=1.2;
  frame();
  assert.ok(chassis.matrixWorld.elements.every((x,i)=>Math.abs(x-initial.elements[i])<1e-8));
  assert.ok(!tire.matrixWorld.equals(initialWheel));assert.ok(chassis.matrix.equals(shell.matrixWorld));
  portrait.dispose();wheel.geometry.dispose();shell.geometry.dispose();
});

test('the selection wash follows one animated batch slot and releases only its own resources',()=>{
  const scene=new T.Scene(),original=new T.MeshStandardMaterial(),box=new T.BoxGeometry();
  const gait={value:.4};
  original.onBeforeCompile=shader=>{shader.uniforms.gait=gait;};
  const crowd=new T.InstancedMesh(box,original,3);scene.add(crowd);
  const camera=new T.PerspectiveCamera(),portrait=livePortrait({node:crowd,slot:1});
  const effect=selectionPulse(portrait.group,scene,camera);
  const group=scene.children[1],overlay=group.children[0];
  assert.ok(camera.layers.test(overlay.layers));assert.ok(!new T.PerspectiveCamera().layers.test(overlay.layers));
  const shader={uniforms:{},fragmentShader:T.ShaderLib.standard.fragmentShader};
  overlay.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.gait,gait);
  assert.match(shader.fragmentShader,/gl_FragColor\.a\s*\*=\s*selectionStrength/);
  const strength=shader.uniforms.selectionStrength;
  const t=performance.now();
  crowd.setMatrixAt(1,new T.Matrix4().makeTranslation(4,0,7));portrait.update();effect.update(t,false);
  assert.equal(overlay.count,1);assert.equal(overlay.matrix.elements[12],4);
  assert.equal(overlay.material.depthWrite,false);assert.ok(overlay.material.depthTest);
  const bright=strength.value;effect.update(t+800,false);const dim=strength.value;
  assert.ok(dim>=.15&&bright>dim+.6);
  effect.update(t,true);const steady=strength.value;effect.update(t+800,true);
  assert.equal(strength.value,steady);assert.ok(steady>dim&&steady<bright);
  crowd.visible=false;portrait.update();effect.update(t,false);assert.equal(overlay.visible,false);
  effect.dispose();portrait.dispose();
  assert.deepEqual(scene.children,[crowd]);assert.equal(crowd.material,original);assert.equal(camera.layers.mask,1);
  assert.ok(box.index&&box.attributes.position&&original.depthWrite&&!original.transparent);
  crowd.dispose();original.dispose();box.dispose();
});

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
  for (const [i,lot] of lots.entries()) {
    if (lot.milestone) assert.ok(stops.some(([step]) => step === i),lot.name);
  }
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

test('the medieval and sailing ports, industrial works and city landmarks match the formal ledger',()=>{
  for(const seed of [0,10,137,894]){
    const port=surveyHarbor(harbor,seed), works=surveyIndustry(seed), city=surveyModern(seed,surveyBusStops());
    const lots=harborConstruction(port,seed), rail=industrialConstruction(works);
    const borough=constructionLots(towns.medieval.generate(seed));
    const samples=[
      ['medieval',borough,settlementStops(borough,towns.medieval.assets),l=>l.id],
      ['sailing',lots,harborStops(lots,port.terminals),l=>'port/'+l.members[0]],
      ['industrial',rail.lots,industryStops(rail,works),l=>l.id],
      ['modern',city.lots,cityStops(city),l=>l.id],
    ];
    for(const [era,local,menu,id] of samples){
      const manifest=catalogue(era,seed);
      assert.equal(manifest.length,local.length);
      for(const [step,label] of menu.slice(1)){
        assert.equal(manifest[step].id,id(local[step]));
        assert.equal(manifest[step].name,label);
        const lot=local[step];
        if(!lot.milestone&&!lot.harborYard)continue;
        assert.ok(Number.isFinite(manifest[step].x) && Number.isFinite(manifest[step].z),label);
        if(lot.constructionKind)assert.equal(manifest[step].kind,lot.constructionKind,label);
      }
    }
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
  frame.eraInitialPreferences = {season:'3',drag:'pan',paused:true};
  const clock = readClock(null, {season:'1',dragMode:'rotate',paused:false,env:739});
  assert.deepEqual([clock.season,clock.dragMode,clock.paused,clock.env],['3','pan',true,739]);
});
