// The ledger and all five renderers address the same physical lots, in the
// same order. Ordinary roads and natural scenery are absent from these lists.
import {constructionLots} from '../studies/era-growth/construction.js';
import {towns} from '../studies/era-growth/eras.js';
import harbor from '../studies/sail-harbor/port/catalog.json' with {type:'json'};
import {surveyHarbor,harborConstruction} from '../studies/sail-harbor/port/harbor-plan.js';
import {surveyIndustry,industrialConstruction,industrialPlanVersion} from '../studies/ironworks/industrial-plan.js';
import {surveyModern} from '../studies/modern-harbor/modern-plan.js';
import {surveyBusStops} from '../studies/modern-harbor/road-network.js';
import {gardens,residentialDesigns} from '../studies/modern-harbor/residential-plan.js';
import {signatureTowers,regionalTowers} from '../studies/modern-harbor/skyline-district.js';
import {towerNames} from '../studies/modern-harbor/metropolitan-districts.js';
import {surveyFrame} from '../studies/modern-harbor/survey.js';
import {Vector3} from 'three';

export const catalogueVersion = 13;
export const eraPlanVersions = Object.freeze({ancient:3, medieval:5, sailing:4, industrial:industrialPlanVersion, modern:6});
export const legacyConstructionRules = 1;
export const currentConstructionRules = 2;
const legacyCosts = {
  ancient:    {animal:1, goods:1, equipment:1, garden:2, home:3, building:3, dock:3, bridge:3, vehicle:2, vessel:3, landmark:4},
  medieval:   {animal:1, goods:1, equipment:2, garden:2, home:3, building:4, dock:4, bridge:5, vehicle:3, vessel:4, landmark:6},
  sailing:    {animal:1, goods:1, equipment:2, garden:2, home:3, building:4, dock:5, bridge:4, vehicle:3, vessel:5, landmark:7},
  industrial: {animal:1, goods:1, equipment:3, garden:2, home:3, building:5, dock:5, bridge:6, vehicle:4, vessel:5, landmark:8},
  modern:     {animal:1, goods:1, equipment:2, garden:2, home:3, building:5, dock:5, bridge:7, vehicle:5, vessel:5, landmark:9},
};
const costs = {animal:3, goods:3, equipment:3, garden:5, home:5, vehicle:5,
  building:10, dock:10, bridge:10, vessel:10, landmark:20};
const villageDocks = new Set(['canoeLanding','stake-jetty','reed-pontoon','haul-ramp','mooring-piles']);
const settlementTypes = {furniture:'equipment', civic:'building', industry:'building', trade:'building', access:'equipment'};
function villageKind(lot) {
  if(lot.harborYard){
    if(['heavy','winch','rope'].includes(lot.harborRole))return 'equipment';
    if(['slip','landing'].includes(lot.harborRole))return 'dock';
    if(lot.harborRole==='cart')return 'vehicle';
  }
  if (lot.site === 'crossing') return 'bridge';
  if (lot.site === 'dock' || villageDocks.has(lot.asset)) return 'dock';
  if (lot.group === 'transport') return lot.site === 'water' ? 'vessel' : 'vehicle';
  if (lot.site === 'wall' || lot.asset === '02-gatehouse') return 'building';
  if (lot.asset === 'fire') return 'equipment';
  return settlementTypes[lot.group] ?? lot.group;
}
function villageLots(era, seed, version) {
  const town = towns[era];
  return constructionLots(town.generate(seed,version)).map(lot=>{
    const asset=town.assets.get(lot.asset);
    const name=version===1?(asset.archivedName??asset.name):asset.name;
    return {id:lot.id,name,kind:villageKind(lot),x:lot.x,z:lot.z};
  });
}

const fixedPortDocks = new Set([187,189,190,191,194,195,197]);
const dockTypes = new Set(['apron','navalPier','cargoPier','workPontoon']);
const dockBuildings = new Set(['timberHall','customs','watchPost']);
function harborKind(item,version) {
  if (!item) return 'animal'; // Founding dog has member 0, outside the asset catalog.
  if (item.hull) return 'vessel';
  if (item.id === 200) return 'bridge';
  if (fixedPortDocks.has(item.id) || dockTypes.has(item.dockModel)) return 'dock';
  if (item.plan || dockBuildings.has(item.dockModel)) return 'building';
  if (version >= 2 && ['clothLoft','victualVault'].includes(item.dockModel)) return 'building';
  if (version >= 2 && item.dockModel === 'baleStack') return 'goods';
  if (item.group === '物产与植被' || ['barrels','sparStack'].includes(item.dockModel)) return 'goods';
  return 'equipment';
}
function portLots(seed,version) {
  const data = surveyHarbor(harbor,seed,version);
  const items = new Map([...data.items,...data.upperStreet,...data.terminals.buildings].map(row=>[row.id,row]));
  return harborConstruction(data,seed).map(({name,members,ward,constructionKind,x,z})=>{
    const item = items.get(members[0]);
    return {id:'port/'+members[0], name, kind:constructionKind ?? harborKind(item,version),
      district:ward, x:x ?? item?.position?.[0], z:z ?? item?.position?.[2]};
  });
}

const industrialTypes = {'汽车':'vehicle','轨道车辆':'vehicle','跨区车辆':'vehicle','住宅':'home','货物':'goods',
  '铁路':'building','工矿':'building','商铺':'building','城镇':'building'};
function worksKind(lot, items, coreHall) {
  if (lot.id === 'dog') return 'animal';
  if (lot.id === coreHall) return 'landmark';
  if (lot.id.endsWith('-bridge')) return 'bridge';
  if (lot.id.endsWith('-quay')) return 'dock';
  const item = items.get(lot.id.split('/')[0]);
  if (['rail_footbridge','road_bridge'].includes(item.key)) return 'bridge';
  if (['tug','lighter'].includes(item.service)) return 'vessel';
  if (['allotment','coldframe','greenhouse'].includes(item.key)) return 'garden';
  if (['bicycle','barrow','handtruck'].includes(item.key)) return 'vehicle';
  if (item.key === 'waiting_bench') return 'equipment';
  return industrialTypes[item.group] ?? 'equipment';
}
function worksLots(seed,version) {
  const plan = surveyIndustry(seed,version);
  const items = new Map(plan.items.map(item=>[item.key,item]));
  return industrialConstruction(plan).lots.map(lot=>{
    const archived = plan.archivedAddress && !plan.railAdjusted.has(lot.id);
    const project = archived ? plan.archivedAddress : plan.map;
    const address = archived ? plan.originalPlots.get(lot.id) : null;
    const [x,y] = lot.id === 'dog' ? [-7,-4] : project(...(address ?? [lot.x,lot.y]));
    const kind = lot.constructionKind ?? items.get(lot.id.split('/')[0])?.constructionKind ?? worksKind(lot,items,plan.coreHall);
    return {id:lot.id, name:lot.name, kind, x:lot.worldSite?.x ?? x, z:lot.worldSite?.z ?? -y};
  });
}

const cityGardens = new Set([...gardens,'park','musicLawn','waterGarden','court']);
const cityHomes = new Set([...residentialDesigns,'midrise','oceanFlats','brickCourt']);
const cityLandmarks = new Set([...Object.keys(towerNames),...Object.keys(signatureTowers),...Object.keys(regionalTowers),'broadcast','tidal','concert','wheel']);
function cityKind(lot) {
  const {id} = lot, design = lot.design ?? lot.kind;
  if (id === 'dog') return 'animal';
  if (cityLandmarks.has(design)) return 'landmark';
  if (cityGardens.has(design) || id.startsWith('farm-')) return 'garden';
  if (cityHomes.has(design) || id.startsWith('west-house-')) return 'home';
  if (/^(harbor-train|express|aircraft)-/.test(id)) return 'vehicle';
  if (/^(yacht-|ferry-|feeder$|islet-ferry$)/.test(id)) return 'vessel';
  if (id === 'metro' || id.includes('bridge') || id.startsWith('overpass-')) return 'bridge';
  if (id.includes('pier') || id === 'quay' || id === 'islet-terminal' || id.startsWith('marina-')) return 'dock';
  if (/^(bus|crane|kiosk)-/.test(id)) return 'equipment';
  return 'building';
}
function cityLots(seed,version) {
  return surveyModern(seed,surveyBusStops(),version).lots.map(lot=>{
    const result = {id:lot.id,name:lot.name,kind:lot.constructionKind ?? cityKind(lot)};
    const b = lot.block, p = lot.plot;
    if (lot.worldSite) {
      Object.assign(result,{x:lot.worldSite.x,z:lot.worldSite.z,district:b?.id});
    } else if (b) {
      const pos = new Vector3(p?.x ?? b.x+lot.dx,0,p?.z ?? b.z+lot.dz+(b.region==='island'&&b.j===1?4.7:0));
      if (b.region==='south') pos.applyMatrix4(surveyFrame(b.x,b.z));
      Object.assign(result,{x:pos.x,z:pos.z,district:b.id});
    } else if (lot.site) Object.assign(result,{x:lot.site.x,z:lot.site.z});
    return result;
  });
}

const cache = new Map();
export function catalogue(era,seed,version=eraPlanVersions[era],rules=currentConstructionRules) {
  if (!Object.hasOwn(eraPlanVersions,era)) throw new RangeError('Unknown construction era: '+era);
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Invalid construction seed');
  const prior = cache.get(era);
  if (prior?.seed === seed && prior.version === version && prior.rules === rules) return prior.lots;
  const source = towns[era] ? villageLots(era,seed,version) : ({sailing:portLots,industrial:worksLots,modern:cityLots})[era](seed,version);
  const lots = Object.freeze(source.map((lot,step)=>{
    const {id,name,kind} = lot;
    const legacy = rules === legacyConstructionRules;
    let required = (legacy ? legacyCosts[era] : costs)[kind];
    if (!step) required = 0;
    else if (legacy && era === 'ancient' && step === 1) required = 2;
    else if (era === 'sailing' && step === source.length-1) required = legacy ? 7 : 20;
    if (!name || !Number.isInteger(required)) throw new Error('Missing construction type for '+era+'/'+id);
    return Object.freeze({...lot,step,required});
  }));
  cache.set(era,{seed,version,rules,lots});
  return lots;
}
