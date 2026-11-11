import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,grow,STORAGE_KEY,WORLD_PRESETS,type Save} from './world.ts';
import {createMainVillage,growMainVillage,SAMPLE_STORAGE} from './mainVillageWorld.ts';
import {loadVillageSave,loadMainVillageSave,persistVillageSave,persistMainVillageSave,type VillageStorage} from './villagePersistence.ts';
import {legacyOriginal3DLink,ORIGINAL_3D_PATH} from './visualStyleState.ts';

class MemoryStorage implements VillageStorage{
 data=new Map<string,string>();reads:string[]=[];writes:string[]=[];removed:string[]=[];failWrite=false;failRemove=false;
 getItem(key:string){this.reads.push(key);return this.data.get(key)??null;}
 setItem(key:string,value:string){if(this.failWrite)throw Error('storage full');this.writes.push(key);this.data.set(key,value);}
 removeItem(key:string){if(this.failRemove)throw Error('cleanup unavailable');this.removed.push(key);this.data.delete(key);}
}
const retiredWorld='little-worlds.slime-worlds.v1',retiredMain='little-worlds.slime-main-village.v1';
function savedWorlds():Save{
 return{version:5,activeId:'world-valley',worlds:WORLD_PRESETS.map(p=>{
  let w=createWorld(p.seed,p.name,100,`world-${p.theme}`);
  for(let i=0;i<3;i++)w=grow(w,`${p.theme}-saved-${i}`,200+i);
  return w;
 })};
}

test('explicit old 3D links open the independent entry while town and character URLs stay in place',()=>{
 for(const path of ['/','/index.html']){
  const link=legacyOriginal3DLink(new URL(`http://127.0.0.1:5173${path}?style=original&worlds=retained&qa#village`));
  assert.equal(link,`http://127.0.0.1:5173${ORIGINAL_3D_PATH}?worlds=retained&qa=#village`);
 }
 for(const path of ['/','/?style=pixel','/?style=wild','/?style=slime','/?product=character&style=original','/character?style=original','/original-3d.html'])assert.equal(legacyOriginal3DLink(new URL(path,'http://127.0.0.1:5173')),null);
});

test('retained village loads preserve seeds, layouts, progress and assignments and never read abandoned keys',()=>{
 const storage=new MemoryStorage(),save=savedWorlds(),main=growMainVillage(createMainVillage(),'saved-main',300);
 const normalRaw=JSON.stringify(save),mainRaw=JSON.stringify({version:1,world:main});
 storage.data.set(STORAGE_KEY,normalRaw);storage.data.set(SAMPLE_STORAGE,mainRaw);
 storage.data.set(retiredWorld,'retired independent data');storage.data.set(retiredMain,'retired independent data');
 assert.deepEqual(loadVillageSave(storage),save);assert.deepEqual(loadMainVillageSave(storage),main);
 assert.deepEqual(storage.reads,[STORAGE_KEY,SAMPLE_STORAGE]);assert.deepEqual(storage.writes,[]);assert.deepEqual(storage.removed,[]);
 assert.equal(storage.data.get(STORAGE_KEY),normalRaw);assert.equal(storage.data.get(SAMPLE_STORAGE),mainRaw);
});

test('when retained keys are absent, abandoned saves cannot become human village progress',()=>{
 const storage=new MemoryStorage();
 storage.data.set(retiredWorld,JSON.stringify({...savedWorlds(),realm:'slime'}));
 storage.data.set(retiredMain,JSON.stringify({version:1,world:{...createMainVillage(),id:'slime-main-village-sample'}}));
 const fresh=loadVillageSave(storage),main=loadMainVillageSave(storage);
 assert.equal(fresh.activeId,'world-plain');assert.ok(fresh.worlds.every(w=>w.events.length===0&&w.id.startsWith('world-')));
 assert.equal(main.id,'main-village-sample');assert.equal(main.events.length,0);
 assert.deepEqual(storage.reads,[STORAGE_KEY,SAMPLE_STORAGE]);assert.deepEqual(storage.removed,[]);
});

test('failed retained saves preserve old and abandoned keys; successful writes clean only the matching retired save',()=>{
 const storage=new MemoryStorage(),save=savedWorlds(),main=createMainVillage();
 for(const key of[STORAGE_KEY,SAMPLE_STORAGE,retiredWorld,retiredMain,'little-worlds.poc.v4'])storage.data.set(key,'original:'+key);
 const before=[...storage.data];storage.failWrite=true;
 assert.throws(()=>persistVillageSave(storage,save),/storage full/);assert.throws(()=>persistMainVillageSave(storage,main),/storage full/);
 assert.deepEqual([...storage.data],before);assert.deepEqual(storage.removed,[]);
 storage.failWrite=false;persistVillageSave(storage,save);
 assert.equal(storage.data.get(STORAGE_KEY),JSON.stringify(save));assert.equal(storage.data.has(retiredWorld),false);
 assert.equal(storage.data.has('little-worlds.poc.v4'),false);assert.equal(storage.data.get(SAMPLE_STORAGE),'original:'+SAMPLE_STORAGE);
 assert.equal(storage.data.get(retiredMain),'original:'+retiredMain);
 persistMainVillageSave(storage,main);
 assert.equal(storage.data.get(SAMPLE_STORAGE),JSON.stringify({version:1,world:main}));assert.equal(storage.data.has(retiredMain),false);
 assert.equal(storage.data.get(STORAGE_KEY),JSON.stringify(save));
 storage.failRemove=true;assert.doesNotThrow(()=>persistMainVillageSave(storage,main));
 assert.equal(storage.data.get(SAMPLE_STORAGE),JSON.stringify({version:1,world:main}));
});

test('stale retired realm state cannot overwrite retained keys or trigger retired-save cleanup',()=>{
 const storage=new MemoryStorage(),save=savedWorlds(),main=growMainVillage(createMainVillage(),'preserved-main',500);
 storage.data.set(STORAGE_KEY,JSON.stringify(save));storage.data.set(SAMPLE_STORAGE,JSON.stringify({version:1,world:main}));
 storage.data.set(retiredWorld,'abandoned world');storage.data.set(retiredMain,'abandoned main');
 const before=[...storage.data];
 const staleSaves=[
  {...save,realm:'slime'},
  {...save,slimeVersion:1},
  {...save,activeId:'slime-world-plain'},
  {...save,worlds:save.worlds.map((w,i)=>i===0?{...w,inhabitantKind:'slime'}:w)},
  {...save,worlds:save.worlds.map((w,i)=>i===0?{...w,id:'slime-world-plain'}:w)},
 ];
 const staleMain=[{...main,id:'slime-main-village-sample'},{...main,inhabitantKind:'slime'},{...main,realm:'slime'},{...main,slimeVersion:1}];
 for(const payload of staleSaves)assert.throws(()=>persistVillageSave(storage,payload),/Retired independent/);
 for(const payload of staleMain)assert.throws(()=>persistMainVillageSave(storage,payload),/Retired independent/);
 assert.deepEqual([...storage.data],before);assert.deepEqual(storage.writes,[]);assert.deepEqual(storage.removed,[]);
});

test('retained keys contaminated with retired metadata are rejected on load without any storage mutation',()=>{
 const storage=new MemoryStorage(),save=savedWorlds(),main=growMainVillage(createMainVillage(),'not-human',500);
 storage.data.set(STORAGE_KEY,JSON.stringify({...save,worlds:save.worlds.map((w,i)=>i===0?{...w,inhabitantKind:'slime'}:w)}));
 storage.data.set(SAMPLE_STORAGE,JSON.stringify({version:1,realm:'slime',world:main}));
 const before=[...storage.data],fresh=loadVillageSave(storage),freshMain=loadMainVillageSave(storage);
 assert.ok(fresh.worlds.every(w=>w.events.length===0));assert.equal(freshMain.events.length,0);
 assert.deepEqual([...storage.data],before);assert.deepEqual(storage.writes,[]);assert.deepEqual(storage.removed,[]);
});
