import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';

test('the npm archive contains only the confirmed era product and its required runtime assets',()=>{
 const root=resolve('dist/town-npm/package'),pkg=JSON.parse(readFileSync(root+'/package.json','utf8'));
 const entries=execFileSync('tar',['-tzf',resolve(`dist/little-town-local-${pkg.version}.tgz`)],{encoding:'utf8'}).split('\n');
 assert.ok(entries.includes('package/web/index.html'));assert.ok(entries.includes('package/.agents/plugins/marketplace.json'));
 assert.ok(!entries.some(p=>/character-demo|original-3d|\.glb$|web\/models\/|\.dmg$|\.app\/|node_modules\//.test(p)));assert.ok(!entries.includes('package/runtime/node'));
 const bundle=readdirSync(root+'/web/assets').filter(p=>/\.(js|css)$/.test(p)).map(p=>readFileSync(root+'/web/assets/'+p,'utf8')).join('\n');
 assert.ok(!/character-demo\/|人物成长体验|TIME \/ 人物小样|WebGLRenderer|\/models\/|\/api\/debug|\/api\/hook/.test(bundle));
 const images=JSON.parse(readFileSync(root+'/web/image-assets.json','utf8')),original=JSON.parse(readFileSync('public/image-assets.json','utf8'));
 assert.ok(images.images.length>50);assert.ok(images.images.every(r=>(r.image.startsWith('/pixel/')||r.image.startsWith('/illustrated/medieval/'))));
 for(const row of images.images){
  assert.deepEqual(row,original.images.find(r=>r.image===row.image),'authored coordinates, anchors and hashes must remain unchanged');
  assert.equal(createHash('sha256').update(readFileSync(root+'/web'+row.image)).digest('hex'),row.sha256);
 }
 assert.equal(images.bytesAfter,images.images.reduce((n,r)=>n+r.afterBytes,0));
 assert.ok(!existsSync('dist/town-mac'));assert.ok(!existsSync('dist/town-marketplace'));assert.ok(!readdirSync('dist').some(p=>/\.dmg$|\.tar\.gz$/.test(p)));
});
