import {diversifyHomes} from './homeAppearance.ts';
import {ERA_ELEMENT_LIMIT,eraComplete,eraElementCount} from './eraProgress.ts';
import {withStartingCamp} from './startingCamp.ts';
import {ensureVillageLandscape} from './villageLandscape.ts';
import {validGrowthBatch} from './growthBatch.ts';
import {createPlannedWorld,growPlannedWorld} from './plannedWorld.ts';
import {DEFAULT_MAP_FRAME,ONE_SCREEN_FRAME,EXPANDED_MAP_FRAME,V5_MAP_FRAME,inPlan,type MapFrame} from './worldPlan.ts';
import {elementBoundary} from './world.ts';
import {createWorld,grow,parseSave,POPULATION_LIMITS,WORLD_PRESETS,type World} from './world.ts';
import {freshLivingSeed,isLivingTerrain,themeFor,LIVING_SEED_BASE,type TerrainTheme} from './terrain.ts';
import {validMarkets} from './markets.ts';
import {validEnvironment} from './environment.ts';
import {ELEMENTS} from './catalog.ts';
import type {VillageStorage} from './villagePersistence.ts';

export const LIVING_ID='living-main-village';
export const LEGACY_LIVING_STORAGE='little-worlds.living-village.v2';
export const PREVIOUS_LIVING_STORAGE='little-worlds.living-village.v3';
export const RETIRED_LIVING_STORAGE='little-worlds.living-village.v4';
export const SUPERSEDED_LIVING_STORAGE='little-worlds.living-village.v5';
export const LIVING_STORAGE='little-worlds.living-village.v6';
export const LIVING_BACKUP='little-worlds.living-village.pre-one-screen.backup-20261108';
export const LIVING_FRAME_STORAGE='little-worlds.living-map-frame.v6';
export function isExpandedWorld(world:World){return world.plan?.version===2&&world.plan.revision===6&&world.plan.frame.layout==='watershed'&&world.plan.frame.width===EXPANDED_MAP_FRAME.width&&world.plan.frame.height===EXPANDED_MAP_FRAME.height;}
export function isOneScreenWorld(world:World){return world.plan?.frame.width===ONE_SCREEN_FRAME.width&&world.plan.frame.height===ONE_SCREEN_FRAME.height;}
export function createLegacyLivingWorld(seed=LIVING_SEED_BASE+8016,at=Date.now()):World{
 const world=createWorld(seed,'',at,LIVING_ID);
 if(!isLivingTerrain(seed))throw Error('Living world requires versioned terrain');
 return{...world,name:world.settlements[0].name,environment:{...world.environment,elapsed:480}};
}
export function freshLegacyLivingWorld(previousSeed?:number,theme:TerrainTheme='plain',at=Date.now()){
 for(let i=0;i<12;i++){const seed=freshLivingSeed(theme);if(seed===previousSeed)continue;try{return createLegacyLivingWorld(seed,at);}catch{}}
 for(const seed of[8016,3247,6179].map(n=>n+LIVING_SEED_BASE))if(seed!==previousSeed)try{return createLegacyLivingWorld(seed,at);}catch{}
 throw Error('No reachable village site');
}
export const growLegacyLivingWorld=(world:World,id:string,at=Date.now())=>grow(world,id,at);
export function parseLegacyLivingWorld(raw:string|null):World|null{
 try{
  if(!raw)return null;const data=JSON.parse(raw),w=data.world as World;
  if(data.version!==2||w.id!==LIVING_ID||w.profile!=='living'||w.terrainVersion!==2||!isLivingTerrain(w.seed)||themeFor(w.seed)!==w.theme||!validEnvironment(w.environment)||!validMarkets(w))return null;
  // Reuse the complete world/assignment/route validator without altering any v5 world.
  const other=WORLD_PRESETS.filter(p=>p.theme!==w.theme).map(p=>createWorld(p.seed,p.name,0,'validation-'+p.theme));
  const parsed=parseSave(JSON.stringify({version:5,activeId:w.id,worlds:[w,...other]}));
  const current=parsed?.worlds.find(v=>v.id===w.id);return current?diversifyHomes(current):null;
 }catch{return null;}
}
export const createLivingWorld=(seed=LIVING_SEED_BASE+8016,at=Date.now(),frame:MapFrame=EXPANDED_MAP_FRAME)=>diversifyHomes(createPlannedWorld(seed,frame,at));
/** New installs and deliberate restarts use the quiet person-and-dog opening. */
export const createCompanionWorld=(seed=LIVING_SEED_BASE+8016,at=Date.now(),frame:MapFrame=EXPANDED_MAP_FRAME)=>withStartingCamp(createLivingWorld(seed,at,frame));
export function growLivingWorld(world:World,id:string,at=Date.now()):World{
 if(eraComplete(world))return world;
 const next=world.plan?growPlannedWorld(world,id,at,ERA_ELEMENT_LIMIT):grow(world,id,at);
 return next===world||eraElementCount(next)>ERA_ELEMENT_LIMIT?world:diversifyHomes(next);
}
function validFrame(frame:MapFrame){return frame&&[frame.width,frame.height,frame.referenceWidth,frame.referenceHeight].every(n=>Number.isFinite(n)&&n>0&&n<=400)&&(frame.layout==='watershed'?[EXPANDED_MAP_FRAME,V5_MAP_FRAME].some(f=>frame.width===f.width&&frame.height===f.height&&frame.referenceWidth===f.referenceWidth&&frame.referenceHeight===f.referenceHeight):Math.abs(frame.width/frame.referenceWidth-.8)<1e-7&&Math.abs(frame.height/frame.referenceHeight-.8)<1e-7);}
export function validPlan(world:World){
 const p=world.plan;if(!p||![1,2].includes(p.version)||!validFrame(p.frame)||![p.center?.x,p.center?.y].every(Number.isFinite)||!Array.isArray(p.districts)||!Array.isArray(p.lots)||!Array.isArray(p.roads))return false;
 const points=(v:any)=>Array.isArray(v)&&v.length>=2&&v.every(q=>[q.x,q.z].every(Number.isFinite));
 if(p.districts.some(d=>!world.settlements.some(s=>s.id===d.settlementId)||!points(d.outline)||d.outline.length<3||![d.center?.x,d.center?.z,d.angle,d.access?.x,d.access?.z].every(Number.isFinite)))return false;
 const ids=new Set<string>();for(const lot of p.lots){const e=lot.element;if(!e||ids.has(e.id)||!Object.hasOwn(ELEMENTS,e.kind)||![e.x,e.z,e.rotation,e.variant,e.model,e.access?.x,e.access?.z,e.createdAt].every(Number.isFinite)||!Number.isInteger(e.variant)||e.variant<0||!Number.isInteger(e.model)||e.model<0||e.model>2||!p.districts.some(d=>d.id===e.districtId)||!points(e.boundary)||!elementBoundary(e).every(q=>inPlan(p,q,.05))||!inPlan(p,e.access)||!Array.isArray(lot.paths)||lot.paths.some(path=>!points(path.points)||!path.points.every(q=>inPlan(p,q)))||!Array.isArray(lot.dependencies))return false;ids.add(e.id);}
 if(p.roads.some(path=>!points(path.points)||path.points.some(q=>!inPlan(p,q))))return false;
 if(p.landscape&&(p.landscape.version!==1||!Array.isArray(p.landscape.exits)||p.landscape.exits.length<1||p.landscape.exits.length>2||p.landscape.exits.some(exit=>!points(exit.points))))return false;
 for(const e of world.elements){if(!elementBoundary(e).every(q=>inPlan(p,q))||!inPlan(p,e.access))return false;if(e.cultivation&&(!Number.isInteger(e.cultivation.level)||e.cultivation.level<1||e.cultivation.level>e.cultivation.maximum||e.cultivation.maximum!==4||!points(e.cultivation.outline)))return false;}
 return true;
}
export function parseLivingWorld(raw:string|null):World|null{
 try{if(!raw)return null;const data=JSON.parse(raw);if(![3,4,5,6].includes(data.version)||(!validPlan(data.world)||!validGrowthBatch(data.world.growthBatch)))return null;return parseLegacyLivingWorld(JSON.stringify({version:2,world:data.world}));}catch{return null;}
}
export function freshLivingWorld(previousSeed?:number,theme:TerrainTheme='plain',at=Date.now(),frame:MapFrame=EXPANDED_MAP_FRAME){
 for(let i=0;i<20;i++){const seed=freshLivingSeed(theme);if(seed===previousSeed)continue;try{return createCompanionWorld(seed,at,frame);}catch{}}
 for(const seed of[8016,3247,6179,42,31,26].map(n=>n+LIVING_SEED_BASE))if(seed!==previousSeed&&themeFor(seed)===theme)try{return createCompanionWorld(seed,at,frame);}catch{}
 throw Error('固定范围内尚未找到完整可达的村落布局');
}
export function persistLivingWorld(storage:VillageStorage,world:World){
 if(world.id!==LIVING_ID||world.profile!=='living'||!isExpandedWorld(world)||!validPlan(world))throw Error('Invalid, stale or unrelated world cannot overwrite the expanded village');
 const raw=JSON.stringify({version:6,world});storage.setItem(LIVING_STORAGE,raw);if(storage.getItem(LIVING_STORAGE)!==raw)throw Error('Save readback failed');
 storage.setItem(LIVING_FRAME_STORAGE,JSON.stringify(world.plan!.frame));
}
export function loadLivingWorld(storage:VillageStorage=localStorage){
 let next:World|undefined;
 try{
  const current=parseLivingWorld(storage.getItem(LIVING_STORAGE));if(current&&isExpandedWorld(current)){const refined=ensureVillageLandscape(current);if(refined!==current)try{persistLivingWorld(storage,refined);}catch{/* Keep this village running; the scene retries and reports the save failure. */}return refined;}
  // The user chose a fresh main village without a new backup. Only use the
  // retired village's terrain preference, never its layout/progress as fallback.
  let theme:TerrainTheme='plain',previousSeed:number|undefined;
  for(const key of[LIVING_STORAGE,SUPERSEDED_LIVING_STORAGE,RETIRED_LIVING_STORAGE,PREVIOUS_LIVING_STORAGE,LEGACY_LIVING_STORAGE]){try{const old=JSON.parse(storage.getItem(key)??'null')?.world;if(old&&['plain','valley','wetland'].includes(old.theme)){theme=old.theme;previousSeed=old.seed;break;}}catch{}}
  next=freshLivingWorld(previousSeed,theme);
  persistLivingWorld(storage,next);const verified=parseLivingWorld(storage.getItem(LIVING_STORAGE));if(!verified||!isExpandedWorld(verified))throw Error('New layout readback failed');
  for(const key of[SUPERSEDED_LIVING_STORAGE,RETIRED_LIVING_STORAGE,PREVIOUS_LIVING_STORAGE,LEGACY_LIVING_STORAGE])storage.removeItem?.(key);
  return verified;
 }catch{return next??freshLivingWorld();}
}
