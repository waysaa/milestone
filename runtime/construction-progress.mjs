import {catalogue, eraPlanVersions, currentConstructionRules, legacyConstructionRules} from './construction-catalog.mjs';

export const eraBudgets = Object.freeze({ancient:15, medieval:30, sailing:45, industrial:60, modern:75});
const eraKeys = Object.keys(eraPlanVersions);

function completedLines(tasks) {
  const ordered = tasks.filter(t => Number.isFinite(t.completedAt))
    .sort((a,b) => a.completedAt - b.completedAt || a.id.localeCompare(b.id));
  const seen = new Set();
  return ordered.filter(task => {
    if (seen.has(task.id)) return false;
    seen.add(task.id);
    return true;
  });
}

function timeline(tasks, timeZone) {
  const calendar = new Intl.DateTimeFormat('en-CA', {timeZone, year:'numeric', month:'2-digit', day:'2-digit'});
  const days = new Map();
  const events = [];
  for (const task of tasks) {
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

function projectLegacy(era, seed, manifest, events, start, running) {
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

// Freeze the assignments made by the retired shared-credit scheduler. Only
// subsequent, unassigned tasks participate in single-site construction.
export function savedContributions(world) {
  const baseline={};
  for (const [era,city] of Object.entries(world?.eras ?? {})) {
    const lots={};
    for (const lot of city.lots) {
      if(lot.taskIds.length || lot.builtAt!=null) lots[lot.id]={taskIds:lot.taskIds,builtAt:lot.builtAt};
    }
    baseline[era]={progress:city.progress,completedAt:city.completedAt,lots};
  }
  return baseline;
}

function projectSequential(era, seed, manifest, tasks, start, running, baseline, initialCount = 0) {
  const lots = manifest.map(lot => {
    const prior=baseline?.lots[lot.id];
    if (lot.step < initialCount) return {...lot, initial:true, required:0, earned:0, taskIds:[]};
    return {...lot,...prior,earned:prior?.taskIds.length ?? 0,taskIds:[...(prior?.taskIds ?? [])]};
  });
  const max = lots.length-1;
  let cursor = start, progress = Math.max(baseline?.progress ?? 0, initialCount - 1), completedAt = baseline?.completedAt ?? null;
  while (cursor < tasks.length && progress < max) {
    const task = tasks[cursor++], lot = lots[progress+1];
    lot.taskIds.push(task.id);
    lot.earned++;
    if (lot.earned === lot.required) {
      lot.builtAt = task.completedAt;
      progress++;
      if (progress === max) completedAt = lot.builtAt;
    }
  }
  const next = lots[progress+1];
  const sites = next && (next.earned || running) ? [next] : [];
  return {city:{seed,max,progress,completedAt,lots,sites},cursor};
}

const hasPending = tasks => tasks.some(t => t.state==='running' && !Number.isFinite(t.completedAt));

export function projectEra(era, seed, lots, tasks, timeZone='UTC', rules=currentConstructionRules) {
  const completed = completedLines(tasks);
  if (rules === legacyConstructionRules) return projectLegacy(era,seed,lots,timeline(completed,timeZone),0,tasks.some(t=>t.state==='running')).city;
  return projectSequential(era,seed,lots,completed,0,hasPending(tasks)).city;
}

export function constructionWorld({seeds,timeZone,tasks,manifests,rules=currentConstructionRules,baseline,foundingAfter='ancient'}) {
  const completed = completedLines(tasks), legacy = rules === legacyConstructionRules;
  const assigned = new Set(Object.values(baseline ?? {}).flatMap(city=>Object.values(city.lots).flatMap(lot=>lot.taskIds)));
  const events = legacy ? timeline(completed,timeZone) : completed.filter(task=>!assigned.has(task.id));
  const project = legacy ? projectLegacy : projectSequential;
  const running = hasPending(tasks);
  const eras = {};
  let cursor = 0, activeEra = eraKeys.at(-1), reached = true;
  for (const era of eraKeys) {
    const seed = seeds[era], manifest = manifests?.[era] ?? catalogue(era,seed,undefined,rules);
    const eligible = reached && !legacy && eraKeys.indexOf(era) > eraKeys.indexOf(foundingAfter);
    const initialCount = eligible ? Math.min(100, manifest.length) : 0;
    const {city,cursor:next} = project(era,seed,manifest,events,cursor,reached && running,baseline?.[era],initialCount);
    eras[era] = city;
    cursor = next;
    if (reached && city.progress < city.max) {
      activeEra = era;
      reached = false;
    }
  }
  return {activeEra, eras};
}
