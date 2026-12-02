import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as nextTurn} from 'node:timers/promises';
import {storeTownClock} from '../runtime/construction-clock.mjs';
import {openTownClock,recoverTownClocks} from '../studies/creek-hamlet/source/town-clock.js';
import {clockCalendar,jumpTo,readClock} from '../studies/creek-hamlet/source/simulation-clock.js';

test('the browser imports an old clock, protects a newer tab, and retries the checkpoint left by an offline close',async t=>{
  const key='milestone.townClock.10.ancient.4', clock=readClock(null,{paused:true,dragMode:'pan'});
  jumpTo(clock,9.25,121);
  const data=new Map([[key,JSON.stringify(clock)]]);
  const local={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:local});
  t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;});
  let record,offline=false;
  const snapshot=()=>({boundAt:10,world:{eras:{ancient:{seed:4}}},clocks:record?{ancient:record}:{}});
  async function write(packet){
    if(offline)throw Error('collector unavailable');
    const result=storeTownClock(packet,record,10,{ancient:4});
    assert.equal(result.status,200);record=result.record;return record;
  }
  const live=openTownClock(snapshot(),'ancient',write);
  const stale=openTownClock(snapshot(),'ancient',write);
  assert.equal(clockCalendar(live.initial).year,2);
  live.save(live.initial);await nextTurn();
  assert.ok(stale.stale());stale.save({...clock,dayOffset:0});await nextTurn();
  assert.equal(clockCalendar(record.clock).day,121);
  assert.equal(record.clock.dragMode,undefined);
  offline=true;jumpTo(clock,20,132);live.save(clock);await nextTurn();
  const closed=snapshot();await recoverTownClocks(closed,write);
  assert.equal(clockCalendar(openTownClock(closed,'ancient',write).initial).day,132);
  offline=false;const reopened=snapshot();await recoverTownClocks(reopened,write);
  assert.equal(clockCalendar(reopened.clocks.ancient.clock).day,132);
  assert.ok(Math.abs(clockCalendar(reopened.clocks.ancient.clock).hour-20)<1e-8);
  assert.equal(reopened.clocks.ancient.clock.paused,true);
});
