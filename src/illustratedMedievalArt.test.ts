import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {MEDIEVAL_DESIGNS,MEDIEVAL_WORKSHOP_DESIGNS,MEDIEVAL_HOME_STYLES,MEDIEVAL_INTERACTION_ART,MEDIEVAL_WORKSHOP_INTERACTION_ART} from './medievalArt.ts';
import {INTERACTION_ART} from './interactionArt.ts';
const root=new URL('../public/illustrated/medieval/',import.meta.url);
const read=(name:string)=>JSON.parse(readFileSync(new URL(name+'.json',root),'utf8'));
const structures=read('structures'),workshops=read('workshops'),nature=read('nature');

test('illustrated medieval catalog uses distinct authored silhouettes rather than palette aliases',()=>{
 assert.equal(structures.frames.length,48);
 assert.equal(workshops.frames.length,12);
 assert.equal(nature.frames.length,6);
 assert.equal(MEDIEVAL_HOME_STYLES.length,18);
 assert.deepEqual(structures.frames.map((f:any)=>f.styleId),MEDIEVAL_DESIGNS.map(d=>d.id));
 assert.deepEqual(workshops.frames.map((f:any)=>f.styleId),MEDIEVAL_WORKSHOP_DESIGNS.map(d=>d.id));
 for(const metadata of [structures,workshops,nature]){
  assert.equal(new Set(metadata.frames.map((f:any)=>f.rgbaSha256)).size,metadata.frames.length);
  assert.equal(new Set(metadata.frames.map((f:any)=>f.styleId)).size,metadata.frames.length);
 }
});

test('illustrated assets preserve alpha and declare smooth high-resolution sampling',()=>{
 const records=read('manifest-records');
 for(const name of ['structures','workshops','nature']){
  const metadata=read(name),bytes=readFileSync(new URL(name+'.webp',root));
  const record=records.find((r:any)=>r.source.endsWith('/'+name+'.webp'));
  assert.equal(metadata.smooth,true);assert.equal(metadata.alphaCutoff,0);
  assert.equal(record.width/metadata.cols,384);assert.equal(record.height/metadata.rows,384);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256);
  // VP8X transparency flag verifies that runtime WebP is not an opaque sheet;
  // cutoff=0 + smooth=true protects authored soft edges from hard alpha testing.
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.equal(bytes.toString('ascii',12,16),'VP8X');assert.ok((bytes[20]&0x10)!==0);
 }
});

test('illustrated crop, foot and doorway anchors remain in their own 384px cells',()=>{
 for(const meta of [structures,workshops,nature])for(const f of meta.frames){
  const [l,t,r,b]=f.bounds,cell=384,baseX=(f.index%meta.cols)*cell,baseY=Math.floor(f.index/meta.cols)*cell;
  assert.ok(l>=0&&t>=0&&r<=cell&&b<=cell&&r>l&&b>t);
  assert.ok(f.anchor[0]>=l&&f.anchor[0]<=r&&f.anchor[1]>=t&&f.anchor[1]<=b);
  assert.ok(f.entranceAnchor.x>=baseX+l&&f.entranceAnchor.x<=baseX+r);
  assert.ok(f.entranceAnchor.y>=baseY+t&&f.entranceAnchor.y<=baseY+b);
 }
});

test('runtime interaction registrations exactly follow new metadata instead of retired pixel coordinates',()=>{
 for(const [meta,registrations,used] of [
  [structures,MEDIEVAL_INTERACTION_ART,INTERACTION_ART.medievalStructures],
  [workshops,MEDIEVAL_WORKSHOP_INTERACTION_ART,INTERACTION_ART.medievalWorkshops],
 ] as const){
  assert.ok(registrations.length>0);assert.equal(registrations.length,meta.frames.length);
  assert.deepEqual(registrations,meta.frames.map((f:any)=>f.interaction));assert.deepEqual(used,registrations);
  for(const p of registrations){
   assert.ok(Number.isFinite(p.contact.x)&&Number.isFinite(p.contact.y));
   assert.ok(Math.abs(p.contact.x)<=.5&&Math.abs(p.contact.y)<=.5);
   assert.ok(p.handHeight>=0&&p.handHeight<=.5&&Number.isFinite(p.standX));
  }
 }
});
