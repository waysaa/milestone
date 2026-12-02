import assert from 'node:assert/strict';
import test from 'node:test';
import {catalogue,legacyConstructionRules} from '../runtime/construction-catalog.mjs';
import {eraBudgets,projectEra} from '../runtime/construction-progress.mjs';

// Run the full seed audit with FORMAL_TOWN_SEEDS=100 node --test tests/construction-pacing.test.mjs.
const daysInMs = 86_400_000;
function sampleTasks(perDay, days) {
  return Array.from({length:perDay*days},(_,i)=>({
    id:'line-'+i, state:'completed',
    completedAt:Date.UTC(2026,0,1,12) + Math.floor(i/perDay)*daysInMs + i%perDay*1000,
  }));
}

for (const [era,goal] of Object.entries(eraBudgets)) {
  test(era+' builds its seed-specific finale on the scheduled active day',()=>{
    const count = Number(process.env.FORMAL_TOWN_SEEDS ?? 2);
    for (let i=0;i<count;i++) {
      const seed = Math.imul(i,2654435761)>>>0;
      const lots = catalogue(era,seed,undefined,legacyConstructionRules);
      assert.equal(lots[0].required,0);
      assert.equal(new Set(lots.map(l=>l.id)).size,lots.length);
      assert.equal(lots[0].kind,'animal');
      assert.ok(lots.every((l,i)=>l.step===i && l.name && (i===0 || l.required>0)));
      if (era==='ancient') {
        assert.equal(lots[1].kind,'home');
        assert.equal(lots[1].required,2);
        assert.equal(lots.at(-1).required,4);
      }
      for (const perDay of [1,3,10]) {
        const days = Math.ceil(goal/(4*perDay/(perDay+1)));
        const tasks = sampleTasks(perDay,days);
        const before = projectEra(era,seed,lots,tasks.slice(0,-perDay),'UTC',legacyConstructionRules);
        assert.ok(before.progress < lots.length-1);
        const city = projectEra(era,seed,lots,tasks,'UTC',legacyConstructionRules);
        assert.equal(city.progress,city.max,era+'/'+seed+'/'+perDay);
        assert.equal(city.lots[city.progress].id,lots.at(-1).id);
        assert.ok(city.completedAt >= tasks.at(-perDay).completedAt);
        for (const [step,lot] of city.lots.entries()) {
          if (!step) continue;
          assert.equal(new Set(lot.taskIds).size,lot.required);
          assert.equal(lot.earned,lot.required);
          assert.ok(lot.taskIds.every(id=>tasks[Number(id.slice(5))].completedAt<=lot.builtAt));
          if (step>1) assert.ok(lot.builtAt >= city.lots[step-1].builtAt);
        }
      }
    }
  });
}
