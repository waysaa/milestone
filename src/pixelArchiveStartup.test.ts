import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const pixel=readFileSync(new URL('./PixelVillage.tsx',import.meta.url),'utf8');
const startup=pixel.slice(pixel.indexOf('// Warm only the current viewport.'),pixel.indexOf('useLayoutEffect(()=>{if(!assets'));
test('archive startup warms only current viewport without multiplying screen dimensions',()=>{
 assert.doesNotMatch(startup,/ZOOM_STEPS|width\s*:\s*[^,\n]*\*\s*zoom|for\s*\(const zoom/);
 assert.equal((startup.match(/prepared\.warmSprites\(/g)??[]).length,1);
 assert.match(startup,/prepared\.warmSprites\(ctx,live\.current\.world,runtime,view,/);
 assert.match(startup,/camera\.current\?\{\.\.\.camera\.current\}/);
});
test('terrain startup wait is bounded and cancellation checked after yielding',()=>{
 assert.match(startup,/prepareFrames>=12\|\|performance\.now\(\)-prepareStarted>=180/);
 assert.match(startup,/if\(!await nextFrame\(\)\)return/);
 assert.match(startup,/resolve\(active\)/);
 assert.match(startup,/return\(\)=>\{active=false;/);
 assert.match(pixel,/if\(frozen&&lastStaticWorld===l.world&&lastStaticKey===staticKey&&!p.terrainStats.pending/,'frozen archive still draws while terrain pending');
 assert.doesNotMatch(startup,/world\.(elements|scenery|paths|environment)\s*=/);
});
test('archived pause reaches the pixel renderer as a frozen scene',()=>{
 const town=readFileSync(new URL('./TownVillage.tsx',import.meta.url),'utf8');
 assert.match(town,/<PixelVillage[^\n]+reducedMotion=\{reducedMotion\|\|paused\}/);
 assert.match(town,/!paused&&!reducedMotion\)runtime.tick/);
});
