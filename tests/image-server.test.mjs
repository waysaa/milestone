import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createTownService} from '../runtime/server.mjs';

test('the bundled viewer serves actual WebP bytes and revalidates image coordinates after an upgrade',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'little-town-image-http-')),webRoot=join(directory,'web');mkdirSync(webRoot);
 const image=readFileSync(new URL('../public/pixel/v4/cargo-contents.webp',import.meta.url));
 writeFileSync(join(webRoot,'index.html'),'<!doctype html>');writeFileSync(join(webRoot,'image.webp'),image);writeFileSync(join(webRoot,'image-assets.json'),JSON.stringify({version:1,images:[]}));
 const service=createTownService({dataDir:join(directory,'data'),webRoot,port:0,verify:async()=> 'unknown'});
 try{
  await service.start();const base=`http://127.0.0.1:${service.server.address().port}`;
  const response=await fetch(base+'/image.webp?asset=current');assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/webp');assert.deepEqual(Buffer.from(await response.arrayBuffer()),image);
  const manifest=await fetch(base+'/image-assets.json');assert.equal(manifest.headers.get('cache-control'),'no-cache');assert.equal(manifest.headers.get('content-type'),'application/json');assert.equal((await manifest.json()).version,1);
 }finally{await service.close();rmSync(directory,{recursive:true,force:true});}
});
