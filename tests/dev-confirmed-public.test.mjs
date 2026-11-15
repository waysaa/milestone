import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,symlink,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {confirmedAssetPath,syncConfirmedAsset,watchConfirmedPublic} from '../scripts/dev-confirmed-public.mjs';
async function fixture(t){const root=await mkdtemp(join(tmpdir(),'confirmed-public-'));t.after(()=>rm(root,{recursive:true,force:true}));const source=join(root,'public'),target=join(root,'mirror');await mkdir(join(source,'pixel'),{recursive:true});return{root,source,target};}
test('dev mirror only accepts existing release folders and filtered image manifest',async t=>{
 const {source,target}=await fixture(t);assert.equal(watchConfirmedPublic(source,target).apply,'serve');
 assert.equal(confirmedAssetPath(source,join(source,'character/private.webp')),null);assert.equal(confirmedAssetPath(source,join(source,'../secret')),null);
 const file=join(source,'pixel/new.webp');await writeFile(file,'complete-image');assert.equal(await syncConfirmedAsset(source,target,file,{settleMs:1}),true);assert.equal(await readFile(join(target,'pixel/new.webp'),'utf8'),'complete-image');
 const manifest=join(source,'image-assets.json');await writeFile(manifest,JSON.stringify({version:1,images:[{image:'/pixel/new.webp',beforeBytes:12,afterBytes:6},{image:'/private/demo.webp',beforeBytes:90,afterBytes:80}]}));await syncConfirmedAsset(source,target,manifest,{settleMs:1});const value=JSON.parse(await readFile(join(target,'image-assets.json')));assert.equal(value.images.length,1);assert.equal(value.bytesBefore,12);assert.equal(value.bytesAfter,6);
});
test('malformed writes preserve prior JSON; later complete writes replace atomically and deletions sync',async t=>{
 const {source,target}=await fixture(t),file=join(source,'pixel/new.json');await writeFile(file,'{"frames":[]}');await syncConfirmedAsset(source,target,file,{settleMs:1});await writeFile(file,'{"frames":');await assert.rejects(syncConfirmedAsset(source,target,file,{settleMs:1,retries:2}));assert.equal(await readFile(join(target,'pixel/new.json'),'utf8'),'{"frames":[]}');
 await writeFile(file,'{"frames":[1]}');await syncConfirmedAsset(source,target,file,{settleMs:1});assert.equal(await readFile(join(target,'pixel/new.json'),'utf8'),'{"frames":[1]}');assert.deepEqual(await readdir(join(target,'pixel')),['new.json']);await rm(file);await syncConfirmedAsset(source,target,file,{settleMs:1,retries:2});assert.deepEqual(await readdir(join(target,'pixel')),[]);
});
test('symlink cannot smuggle a private asset through the pixel allowlist',async t=>{
 const {root,source,target}=await fixture(t),secret=join(root,'private');await writeFile(secret,'secret');const file=join(source,'pixel/leak.webp');await symlink(secret,file);assert.equal(await syncConfirmedAsset(source,target,file,{settleMs:1}),false);
});
