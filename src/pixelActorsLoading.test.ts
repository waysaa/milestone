import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {loadPixelActors} from './pixelActors.ts';

test('actor loading shares image decoding but not identity metadata, preserving unique ancient atlases and retries',async()=>{
 const originals=new Map(['fetch','location','Image'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 let decoded=0,failDecode=false;
 const root=new URL('../public/illustrated/medieval/',import.meta.url);
 const manifest=JSON.parse(readFileSync(new URL('actors.json',root),'utf8'));
 const metadata=(i:number)=>JSON.parse(readFileSync(new URL(`actor-${i}.json`,root),'utf8'));
 class MockImage{
  src='';naturalWidth=2304;naturalHeight=960;
  async decode(){decoded++;if(failDecode)throw Error('test decode failure');}
 }
 try{
  Object.defineProperty(globalThis,'location',{configurable:true,value:{href:'https://town.test/',origin:'https://town.test'}});
  Object.defineProperty(globalThis,'Image',{configurable:true,value:MockImage});
  globalThis.fetch=(async(input:any)=>{
   const path=new URL(String(input),'https://town.test/').pathname;
   let data:any;
   if(path==='/image-assets.json')data={version:1,images:[]};
   else if(path.endsWith('manifest.json'))data=path.includes('unique')?{...manifest,atlases:manifest.atlases.map((a:any)=>({...a,image:`unique-${a.archetype}.webp`}))}:manifest;
   else data=metadata(Number(path.match(/actor-(\d+)\.json/)![1]));
   return new Response(JSON.stringify(data),{status:200});
  }) as typeof fetch;
  const actors=await loadPixelActors({manifestUrl:'/shared/manifest.json'});
  assert.equal(decoded,4);assert.equal(actors[0].image,actors[4].image);
  assert.notEqual(actors[0].metadata,actors[4].metadata);assert.notEqual(actors[0].frames,actors[4].frames);
  assert.equal(actors[4].metadata.archetype,4);
  assert.equal(await loadPixelActors({manifestUrl:'/shared/manifest.json'}),actors);assert.equal(decoded,4);
  await loadPixelActors({manifestUrl:'/unique/manifest.json'});assert.equal(decoded,14);
  failDecode=true;
  await assert.rejects(loadPixelActors({manifestUrl:'/retry/manifest.json'}),/图片无法解码/);
  failDecode=false;
  const retried=await loadPixelActors({manifestUrl:'/retry/manifest.json'});
  assert.equal(retried.length,10);assert.equal(decoded,22);
 }finally{
  for(const[key,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}
 }
});
