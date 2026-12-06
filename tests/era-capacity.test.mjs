import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogue,eraPlanVersions} from '../runtime/construction-catalog.mjs';
import {cityStops} from '../studies/creek-hamlet/source/growth-stops.js';
import {signatureTowers,regionalTowers} from '../studies/modern-harbor/skyline-district.js';
import {coastalThemes,regionalHouseStyles} from '../studies/modern-harbor/residential-plan.js';
import {surveyModern} from '../studies/modern-harbor/modern-plan.js';
import {surveyBusStops} from '../studies/modern-harbor/road-network.js';
import {towns} from '../studies/era-growth/eras.js';
import {surveyIndustry} from '../studies/ironworks/industrial-plan.js';
import indRegions from '../studies/ironworks/industrial-regions.json' with {type:'json'};
import {surveyHarbor} from '../studies/sail-harbor/port/harbor-plan.js';
import portRegions from '../studies/sail-harbor/port/port-regions.json' with {type:'json'};
import source from '../studies/sail-harbor/port/catalog.json' with {type:'json'};

test('compact blueprints restore every original lot, address, cost and finale while expanded saves remain reproducible',()=>{
  const compactVersions={ancient:3,medieval:5,sailing:4,industrial:5,modern:5};
  for(const seed of [2,137,3964193037]){
    for(const [era,version] of Object.entries(compactVersions)){
      const original=catalogue(era,seed,version-2),expanded=catalogue(era,seed,version-1),compact=catalogue(era,seed,version);
      assert.equal(expanded.length,Math.round(original.length*(era==='ancient'?1.5:1.3)),era);
      const addresses=lots=>lots.map(({name,...lot})=>lot);
      assert.deepEqual(addresses(compact),addresses(original),era+' '+seed);
      assert.ok(compact.some((lot,i)=>lot.name!==original[i].name),era);
    }
    // v6 industrial & modern cleanly expand capacity over v5 while keeping v5 saves reproducible.
    assert.ok(catalogue('industrial',seed,6).length>catalogue('industrial',seed,5).length,'industrial v6 expands capacity '+seed);
    assert.ok(catalogue('modern',seed,6).length>=920,'modern v6 expands capacity '+seed);
  }
});

test('house and work styles fit their original parcel and preserve every lane and entrance',()=>{
  for(const [era,seed] of [['ancient',894],['medieval',137]]){
    const town=towns[era],p=town.generate(seed),original=town.generate(seed,eraPlanVersions[era]-2);
    assert.deepEqual(p.streets,original.streets);assert.deepEqual(p.scenery,original.scenery);
    const hosts=new Map(original.elements.map(e=>[e.id,e]));
    const styled=p.elements.filter(e=>town.assets.get(e.asset).courtyard);
    assert.ok(new Set(styled.map(e=>e.asset)).size>=12,era+' mixed styled variety');
    for(const e of styled){
      const old=hosts.get(e.id),style=town.assets.get(e.asset),base=town.assets.get(old.asset);
      assert.deepEqual(e.approach,old.approach);assert.equal(e.yaw,old.yaw);
      assert.deepEqual(e.doorPath.at(-1),e.front);
      assert.ok(Math.abs(Math.hypot(e.front.x-e.x,e.front.z-e.z)-style.bounds[5]*e.scale-.14)<1e-8);
      for(const i of [0,2,3,5])assert.ok((style.bounds[i]*e.scale-base.bounds[i]*old.scale)*(i<3?-1:1)<1e-8,e.id);
    }
  }
});

test('working wharves, industrial streets, and modern districts preserve legacy surveys and expand cleanly in v6',()=>{
  const port=surveyHarbor(source,9),before=surveyHarbor(source,9,2);
  assert.equal(port.workshops,undefined);assert.equal(port.terminals.workshopStreets,undefined);
  assert.ok(port.terminals.buildings.filter(r=>r.workshopStyle).length>=10);
  assert.deepEqual(port.terminals.buildings.map(r=>r.position),before.terminals.buildings.map(r=>r.position));
  const indV5=surveyIndustry(1,5),oldIndustry=surveyIndustry(1,3),indV6=surveyIndustry(1,6);
  assert.deepEqual(indV5.items.map(i=>i.places),oldIndustry.items.map(i=>i.places));
  assert.ok(indV6.items.filter(i=>i.styles).length>=10);
  assert.ok(indV6.items.length>indV5.items.length,'industrial v6 adds infill structures');
  const cityV5=surveyModern(2,surveyBusStops(),5),oldCity=surveyModern(2,surveyBusStops(),3),cityV6=surveyModern(2,surveyBusStops(),6);
  assert.deepEqual(cityV5.lots.map(l=>l.plot),oldCity.lots.map(l=>l.plot));
  const westBlocks=cityV6.blocks.filter(b=>b.j>=13);
  const westCivic=westBlocks.filter(b=>b.civic).length;
  assert.ok(westBlocks.length>=45,'modern v6 builds out western peninsula');
  assert.ok(westCivic>=westBlocks.length*.60,'western peninsula is mostly non-residential');
});

test('a modern skyline uses each signature building once and opens it from the actual lot',()=>{
  const p=surveyModern(2,surveyBusStops());
  const signs=p.lots.filter(l=>Object.hasOwn(signatureTowers,l.design));
  assert.deepEqual(new Set(signs.map(l=>l.design)),new Set(Object.keys(signatureTowers)));
  assert.equal(signs.length,8);
  const ledger=catalogue('modern',2),menu=new Map(cityStops(p));
  for(const l of signs){
    assert.ok(l.block.highrise&&l.plot);assert.equal(menu.get(p.stage.get(l.id)),l.name);
    const site=ledger[p.stage.get(l.id)];assert.equal(site.kind,'landmark');assert.equal(site.name,signatureTowers[l.design]);
  }
});

test('all five eras mix expanded styles across traditions within every town instead of single-style monoculture',()=>{
  // 1. Ancient: 60 regional GLBs mixed across all 5 civilizations in a single seed
  const anc=towns.ancient;
  const ancPool=[...anc.assets.values()].filter(a=>a.courtyard).length;
  assert.ok(ancPool>=60,'ancient regional pool >= 60');
  const ancUsed=new Set(anc.generate(4).elements.filter(e=>anc.assets.get(e.asset).courtyard).map(e=>e.asset));
  const ancTraditions=new Set([...ancUsed].map(id=>id.split('-')[0]));
  assert.ok(ancTraditions.size>=4&&ancUsed.size>=18,'ancient mixes multiple civilizations per seed');

  // 2. Medieval: 60 regional GLBs mixed across all 5 regions in a single seed
  const med=towns.medieval;
  const medPool=[...med.assets.values()].filter(a=>a.courtyard).length;
  assert.ok(medPool>=60,'medieval regional pool >= 60');
  const medUsed=new Set(med.generate(137).elements.filter(e=>med.assets.get(e.asset).courtyard).map(e=>e.asset));
  const medTraditions=new Set([...medUsed].map(id=>id.split('-')[0]));
  assert.ok(medTraditions.size>=4&&medUsed.size>=20,'medieval mixes multiple regions per seed');

  // 3. Sailing: 75 regional GLBs mixed across all 5 maritime traditions in a single seed
  const sailPool=Object.keys(portRegions).length;
  assert.ok(sailPool>=75,'sailing regional pool >= 75');
  const sailPlan=surveyHarbor(source,9);
  const sailUsed=new Set([...sailPlan.items,...(sailPlan.upperStreet||[])].map(r=>r.portStyle).filter(Boolean));
  const sailTraditions=new Set([...sailUsed].map(id=>id.split('_')[0]));
  assert.ok(sailTraditions.size>=4&&sailUsed.size>=20,'sailing mixes multiple port traditions per seed');

  // 4. Industrial: 80 regional GLBs mixed across all 5 architectural traditions + varied valley layouts
  const indPool=Object.keys(indRegions).length;
  assert.ok(indPool>=80,'industrial regional pool >= 80');
  const indPlan=surveyIndustry(1);
  const indUsed=new Set(indPlan.items.flatMap(i=>i.styles?Object.values(i.styles).map(v=>v.key):[]));
  const indTraditions=new Set([...indUsed].map(id=>id.split('_')[0]));
  assert.ok(indTraditions.size>=4&&indUsed.size>=25,'industrial mixes multiple traditions per seed');
  const indLayouts=new Set([1,2,45,63,137].map(s=>{const p=surveyIndustry(s);return `${Math.round(p.angle*100)}|${p.biome}`;}));
  assert.ok(indLayouts.size>=4,'industrial seeds vary orientation and biome');

  // 5. Modern: 50 regional coastal residential + tower designs mixed across themes within every seed
  const stops=surveyBusStops();
  const modPoolSet=new Set([...coastalThemes.flatMap(t=>Object.values(regionalHouseStyles[t]).flat()),...Object.keys(regionalTowers)]);
  assert.ok(modPoolSet.size>=50,'modern regional pool >= 50');
  const modPlan=surveyModern(2,stops);
  const modUsed=new Set(modPlan.lots.map(l=>l.design).filter(d=>modPoolSet.has(d)));
  const themesHit=coastalThemes.filter(t=>Object.values(regionalHouseStyles[t]).flat().some(d=>modUsed.has(d)));
  assert.ok(themesHit.length>=4&&modUsed.size>=25,'modern mixes coastal styles across themes per seed');
});
