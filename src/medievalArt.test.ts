import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MEDIEVAL_DESIGNS,MEDIEVAL_HOME_STYLES,MEDIEVAL_INTERACTION_ART,medievalStructure} from './medievalArt.ts';
import type {WorldElement} from './world.ts';
const metadata=JSON.parse(readFileSync(new URL('../public/pixel/medieval/structures.json',import.meta.url),'utf8'));
test('medieval catalog has 48 distinct authored sprites including eighteen homes and twelve compact street elements',()=>{
 assert.equal(MEDIEVAL_DESIGNS.length,48);assert.equal(MEDIEVAL_HOME_STYLES.length,18);
 assert.equal(new Set(MEDIEVAL_DESIGNS.map(d=>d.id)).size,48);
 assert.equal(metadata.frames.length,48);assert.equal(new Set(metadata.frames.map((f:any)=>f.rgbaSha256)).size,48);
 assert.equal(MEDIEVAL_INTERACTION_ART.length,48);
});
test('sprite crops and frontage anchors stay inside their own atlas cells',()=>{
 for(const f of metadata.frames){const [l,t,r,b]=f.bounds;assert.ok(l>=0&&t>=0&&r<=192&&b<=192&&r>l&&b>t);assert.ok(f.anchor[0]>=l&&f.anchor[0]<=r);assert.ok(f.anchor[1]<=b);assert.ok(Number.isFinite(f.entranceAnchor.x));}
});
test('medieval appearances never affect ancient untagged elements and obey physical scale budget',()=>{
 assert.equal(medievalStructure({kind:'shelter'} as WorldElement),undefined);
 const tiny=medievalStructure({kind:'gate',medievalStyle:'gatehouse'} as WorldElement)!;
 assert.ok(tiny.width<2);assert.equal(tiny.index,15);
});
test('transport atlas contains loaded and empty complete directional gait pairs',()=>{
 const meta=JSON.parse(readFileSync(new URL('../public/pixel/medieval/transport.json',import.meta.url),'utf8'));
 assert.equal(meta.frames.length,16);assert.equal(meta.cols,4);assert.equal(meta.rows,4);
 assert.equal(new Set(meta.frames.map((f:any)=>f.rgbaSha256)).size,16);
});

import {MEDIEVAL_WORKSHOP_DESIGNS,MEDIEVAL_WORKSHOP_INTERACTION_ART,getMedievalStyles} from './medievalArt.ts';
import {definition} from './catalog.ts';
import {elementName} from './world.ts';
test('twelve function-specific workshops have complete distinct crops and valid scale/interaction registrations',()=>{
 const meta=JSON.parse(readFileSync(new URL('../public/pixel/medieval/workshops.json',import.meta.url),'utf8'));
 assert.equal(meta.frames.length,12);assert.equal(MEDIEVAL_WORKSHOP_DESIGNS.length,12);assert.equal(MEDIEVAL_WORKSHOP_INTERACTION_ART.length,12);
 assert.equal(new Set(meta.frames.map((f:any)=>f.rgbaSha256)).size,12);
 for(const f of meta.frames){const [l,t,r,b]=f.bounds;assert.ok(l>0&&t>0&&r<192&&b<192);}
 for(const d of MEDIEVAL_WORKSHOP_DESIGNS){const sprite=medievalStructure({kind:'saltHearth',medievalStyle:d.id} as WorldElement)!;assert.equal(sprite.atlas,'medievalWorkshops');assert.ok(sprite.width<=definition('saltHearth').radius*2.1+.45);}
});
test('medieval function labels and sprites do not turn charcoal, cooking or stone tools into unrelated services',()=>{
 assert.deepEqual(getMedievalStyles('fire'),['brick-oven']);assert.deepEqual(getMedievalStyles('hideHut'),['tannery']);assert.deepEqual(getMedievalStyles('charcoalPit'),['charcoal-kiln']);assert.deepEqual(getMedievalStyles('toolHut'),['stone-tool-workshop']);
 assert.deepEqual(getMedievalStyles('ochreWorkshop'),[]);
 assert.equal(elementName({kind:'communalGranary',era:'medieval',medievalStyle:'keep'} as WorldElement),'城堡粮库');
 assert.equal(elementName({kind:'fire',era:'medieval',medievalStyle:'brick-oven'} as WorldElement),'街坊炊炉');
});

test('missing medieval appearance tags use compatible shells without altering saved state',()=>{
 const cases={fishingShelter:'rope-net-workshop',fishDryingHut:'drying-shelter',bowlHut:'carpenter',packFrameHut:'carpenter',sandalHut:'weaver',milkingHut:'cheese-dairy',shellfishHut:'warehouse',brewingHut:'inn',ferryShelter:'warehouse',woodYard:'carpenter',gate:'gatehouse',reedWorkshop:'basket-bench'} as const;
 for(const [kind,style] of Object.entries(cases)){
  const e={kind,era:'medieval',variant:0} as WorldElement,before=JSON.stringify(e),art=medievalStructure(e)!;
  assert.ok(art,kind);
  const catalog=art.atlas==='medievalWorkshops'?MEDIEVAL_WORKSHOP_DESIGNS:MEDIEVAL_DESIGNS;
  assert.equal(catalog[art.index].id,style,kind);
  assert.equal(art.name,elementName(e),`${kind} retains function rather than borrowed shell name`);
  assert.equal(JSON.stringify(e),before);
  assert.equal(medievalStructure({...e,era:'ancient'}),undefined);
  assert.equal(medievalStructure({...e,era:undefined}),undefined);
 }
});
test('unsupported walls and small tools are never replaced by unrelated complete buildings',()=>{
 for(const kind of ['stoneWall','toolRack','trough','feeder','mortar','stoneQuarry','clayPit'] as const){
  assert.deepEqual(getMedievalStyles(kind),[]);
  assert.equal(medievalStructure({kind,era:'medieval'} as WorldElement),undefined);
 }
});
