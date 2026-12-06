// Each stop is an address in the seed's real construction order. The same
// address drives the preview, item name and camera, including grouped wharves.
function stops(lots, indices, name = lot => lot.name) {
  const end = lots.length - 1;
  const milestones = lots.flatMap((lot, step) => lot.milestone ? [step] : []);
  return [...new Set([0, ...indices, ...milestones, end])]
    .filter(i => Number.isInteger(i) && i >= 0 && i <= end)
    .sort((a, b) => a - b)
    .map(i => [i, i === 0 ? '一人一犬' : name(lots[i])]);
}

export function settlementStops(lots, assets) {
  const first = group => lots.findIndex(lot => lot.group === group);
  const landmarks = lots.flatMap((lot, i) => lot.group === 'landmark' ? [i] : []);
  // Later streets bring new trades and services even after the second landmark.
  // Show a design the player first encounters in that part of this settlement.
  const known = new Set();
  const introductions = lots.flatMap((lot, step) => {
    if (known.has(lot.asset)) return [];
    known.add(lot.asset);
    return [{step, group: lot.group}];
  });
  function districtProject(from, until, groups) {
    const choices = introductions.filter(({step}) => step >= from * lots.length && step < until * lots.length);
    for (const group of groups) {
      const project = choices.find(choice => choice.group === group);
      if (project) return project.step;
    }
    return lots.findIndex((lot, i) => i >= from * lots.length && i < until * lots.length && groups.includes(lot.group));
  }
  return stops(lots, [
    first('home'), lots.findIndex(lot => lot.site === 'crossing'), first('trade'),
    first('transport'), ...landmarks, lots.findIndex(lot => lot.asset === 'garden-riverside'),
    ...lots.flatMap((lot,i)=>lot.harborYard?[i]:[]),
    districtProject(.45, .62, ['industry', 'civic', 'trade']),
    districtProject(.63, .78, ['transport', 'trade', 'industry']),
    districtProject(.80, .94, ['civic', 'industry', 'garden']),
  ], lot => assets.get(lot.asset).name);
}

export function harborStops(lots, terminals) {
  const [trade, navy] = terminals.docks;
  const subjects = [
    195, 25, 191, trade.berths[0].id, terminals.workyard?.rows[0].id,
    trade.rows[3].id, navy.berths[2].id, trade.berths[3].id, navy.berths[0].id,
  ];
  return stops(lots, subjects.map(id => lots.findIndex(lot => lot.members.includes(id))));
}

export function industryStops(construction, plan) {
  const projects = [plan.coreHall, 'rail-bridge', 'bakehouse/0', 'steam_quay_crane/0',
    'estuary-quay', 'mineral-bridge', 'tug/0', 'bus/0', 'tram/0', 'district_bus/0'];
  const seen = new Set([plan.coreHall.split('/')[0]]);
  for (const yard of plan.yards) {
    const hall = yard.parts[0], design = hall.split('/')[0];
    if (!seen.has(design)) projects.push(hall);
    seen.add(design);
  }
  return stops(construction.lots, projects.map(id => construction.stage.get(id)));
}

export function cityStops(plan) {
  const {lots, stage} = plan;
  return stops(lots, [
    1, stage.get('bridge-south'), stage.get('ferry-0'), stage.get('library'),
    lots.findIndex(lot => lot.block?.civic === 'park'),
    lots.findIndex(lot => lot.block?.civic === 'market'), stage.get('harbor-train-0'),
    ...lots.flatMap((lot,i)=>lot.constructionKind==='landmark'?[i]:[]),
    stage.get('station'), stage.get('aircraft-2'), lots.findLastIndex(lot => lot.block?.highrise),
  ]);
}
