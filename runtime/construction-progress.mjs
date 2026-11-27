import {catalogue} from './construction-catalog.mjs';

export const eraBudgets = Object.freeze({ancient:15, medieval:30, sailing:45, industrial:60, modern:75});
const eraKeys = Object.keys(eraBudgets);

function timeline(tasks, timeZone) {
  const calendar = new Intl.DateTimeFormat('en-CA', {timeZone, year:'numeric', month:'2-digit', day:'2-digit'});
  const days = new Map(), unique = new Set();
  const ordered = tasks.filter(t => Number.isFinite(t.completedAt))
    .sort((a,b) => a.completedAt - b.completedAt || a.id.localeCompare(b.id));
  const events = [];
  for (const task of ordered) {
    if (unique.has(task.id)) continue;
    unique.add(task.id);
    const day = calendar.format(task.completedAt);
    const n = (days.get(day) ?? 0) + 1;
    days.set(day, n);
    // f(n)-f(n-1), with f(n)=4n/(n+1). Carry the ordinal across an era handoff.
    events.push({task, effort:4/(n*(n+1))});
  }
  return events;
}

function nextSites(lots, progress) {
  const main = lots[progress + 1];
  if (!main) return [];
  if (progress === 0) return [main];
  const adjacent = lots.slice(progress + 2, progress + 14).filter(lot => {
    if (!lot.earned) return false;
    if ([main.x,main.z,lot.x,lot.z].every(Number.isFinite)) {
      return Math.hypot(lot.x-main.x, lot.z-main.z) <= Math.max(12, main.radius ?? 0, lot.radius ?? 0);
    }
    return main.district != null && main.district === lot.district;
  });
  return [main,...adjacent.slice(0,2)];
}

function project(era, seed, manifest, events, start, running) {
  const goal = eraBudgets[era], max = manifest.length-1;
  const lots = manifest.map(lot => ({...lot, earned:0, taskIds:[]}));
  let budget=0, progress=0, cursor=start, completedAt=null;
  // Early work concentrates on a few recognisable places. As working districts
  // open, more small lots can be completed together. The last lot opens at goal.
  const gate = step => step === 1 ? 0 : goal * Math.sqrt((step-1)/Math.max(1,max-1));
  function supply(lot, wanted) {
    // Each credit on a given lot has a distinct real source in this era.
    // Previously staged materials stay attributed when the district opens.
    for (let i=cursor-1; i>=start && lot.taskIds.length<wanted; i--) {
      const id=events[i].task.id;
      if (!lot.taskIds.includes(id)) lot.taskIds.push(id);
    }
    lot.earned=lot.taskIds.length;
  }
  while (cursor<events.length && progress<max) {
    const event=events[cursor++];
    budget=Math.min(goal, budget+event.effort);
    while (progress<max && gate(progress+1)<=budget+1e-9) {
      const lot=lots[progress+1];
      supply(lot,lot.required);
      if (lot.earned<lot.required) break;
      lot.builtAt=event.task.completedAt;
      progress++;
    }
    // Keep materials from previous work for the approaching district. Reserve
    // final assembly for its ordered construction step and verified completion.
    for (let step=progress+1; step<=max && (step===progress+1 || gate(step)<=budget+1); step++) {
      const lot=lots[step];
      supply(lot, Math.max(0,lot.required-1));
    }
    if (progress===max) completedAt=event.task.completedAt;
  }
  const active = running || cursor>start;
  const sites=active && progress<max ? nextSites(lots,progress) : [];
  return {city:{seed,max,progress,budget,goal,completedAt,lots,sites},cursor};
}

export function projectEra(era, seed, lots, tasks, timeZone='UTC') {
  return project(era,seed,lots,timeline(tasks,timeZone),0,tasks.some(t=>t.state==='running')).city;
}

export function constructionWorld({seeds,timeZone,tasks,manifests}) {
  const events = timeline(tasks,timeZone);
  const running = tasks.some(t => t.state==='running' && !Number.isFinite(t.completedAt));
  const eras = {};
  let cursor = 0, activeEra = eraKeys.at(-1), reached = true;
  for (const era of eraKeys) {
    const seed = seeds[era], manifest = manifests?.[era] ?? catalogue(era,seed);
    const {city,cursor:next} = project(era,seed,manifest,events,cursor,reached && running);
    eras[era] = city;
    cursor = next;
    if (reached && city.progress < city.max) {
      activeEra = era;
      reached = false;
    }
  }
  return {activeEra, eras};
}
