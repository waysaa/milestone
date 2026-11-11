import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceEnvironment,DAY_SECONDS,SEASON_DAYS,YEAR_SECONDS,environmentAt,initialEnvironment,setHour,setSeason,validEnvironment,normalizeEnvironment,WEATHER} from './environment.ts';
import {createWorld} from './world.ts';
import {VillageSimulation} from './simulation.ts';
import {definition} from './catalog.ts';
test('time advances only while visible and running, with no offline catch-up',()=>{const state=initialEnvironment(),start=state.elapsed;advanceEnvironment(state,1,true);assert.equal(state.elapsed,start+5);advanceEnvironment(state,3600,false);assert.equal(state.elapsed,start+5);state.running=false;advanceEnvironment(state,1,true);assert.equal(state.elapsed,start+5);assert.ok(validEnvironment(state));assert.ok(!validEnvironment({...state,elapsed:NaN}));});
test('twenty-minute days, seven-day seasons, daylight and year boundaries are coherent',()=>{const state=initialEnvironment();for(let season=0;season<4;season++){state.elapsed=season*DAY_SECONDS*SEASON_DAYS+DAY_SECONDS*.5;const s=environmentAt(state,8016);assert.equal(s.season,season);assert.equal(s.hour,12);assert.ok(s.daylight>.99);assert.equal(s.dayInSeason,1);}state.elapsed=YEAR_SECONDS+DAY_SECONDS*.95;const s=environmentAt(state,8016);assert.equal(s.year,2);assert.equal(s.season,0);assert.ok(s.night);assert.equal(s.daylight,0);});
test('weather remains seeded and never generates snow in any season',()=>{const state=initialEnvironment(),seen=new Set<string>();for(let i=0;i<800;i++){state.elapsed=i*210;const s=environmentAt(state,6179);assert.deepEqual(environmentAt({...state},6179),s);assert.equal(s.snow,0);seen.add(s.weather);}assert.deepEqual([...seen].sort(),[...WEATHER].sort());assert.equal(new Set<string>(WEATHER).has('snow'),false);assert.equal(environmentAt({...state,weatherOverride:'snow'},6179).weather,'cloudy');assert.equal(environmentAt({...state,weatherOverride:'mist'},6179).weather,'cloudy');assert.equal(environmentAt(state,6179).fog,0);});
test('automatic weather is fixed for a complete game day, including the opening and season boundaries',()=>{
 for(const seed of[8016,3247,6179])for(let day=0;day<SEASON_DAYS*8;day++){
  const state={...initialEnvironment(),elapsed:day*DAY_SECONDS},weather=environmentAt(state,seed).weather;
  for(const second of[1,209,210,419,599,600,630,840,1050,DAY_SECONDS-.001])assert.equal(environmentAt({...state,elapsed:state.elapsed+second},seed).weather,weather,`${seed}/${day}/${second}`);
  assert.equal(environmentAt(JSON.parse(JSON.stringify(state)),seed).weather,weather);
  if(day===0)assert.equal(weather,'clear');
 }
 const state={...initialEnvironment(),elapsed:DAY_SECONDS*10+234,weatherOverride:'downpour' as const,running:false,speed:10,lifeSpeed:4},before=JSON.stringify(state);
 assert.equal(environmentAt(state,8016).weather,'downpour');assert.equal(JSON.stringify(state),before,'weather sampling never resets a saved clock or preview');
});
test('manual previews preserve the selected hour and migrate retired weather without resetting time',()=>{const state=initialEnvironment();setHour(state,22);assert.equal(environmentAt(state,8016).hour,22);assert.ok(!state.running);setSeason(state,3);state.weatherOverride='snow';assert.equal(environmentAt(state,8016).weather,'cloudy');setSeason(state,1);assert.equal(state.weatherOverride,'cloudy');assert.equal(environmentAt(state,8016).hour,22);state.running=true;const start=state.elapsed;advanceEnvironment(state,1,true);assert.equal(state.elapsed,start+5);});
test('winter reuses autumn visuals and legacy snow saves preserve their moment, speeds and pause',()=>{
 const state={...initialEnvironment(),elapsed:25750,running:false,weatherOverride:'snow' as const,lifeSpeed:4,speed:10},migrated=normalizeEnvironment(state);
 assert.ok(validEnvironment(state));assert.deepEqual(migrated,{...state,weatherOverride:'cloudy'});assert.equal(normalizeEnvironment(migrated),migrated);
 const autumn=initialEnvironment(),winter=initialEnvironment();setSeason(autumn,2);setSeason(winter,3);
 const a=environmentAt(autumn,6179),w=environmentAt(winter,6179);assert.equal(w.season,3);assert.equal(w.visualSeason,a.visualSeason);assert.equal(w.visualSeasonMix,a.visualSeasonMix);assert.equal(w.snow,0);
});
test('night and heavy rain redirect most residents home or under cover',()=>{for(const night of[false,true]){const world=createWorld(8016,'作息测试',0);if(night)setHour(world.environment,22);else world.environment.weatherOverride='downpour';const sim=new VillageSimulation(world);for(let i=0;i<1400;i++)sim.tick(.08);const covered=[...sim.actors.values()].filter(a=>{const target=world.elements.find(e=>e.id===a.targetId);return target&&definition(target.kind).covered;});assert.ok(covered.length>=4);assert.equal(sim.journeys.size,0);}});
