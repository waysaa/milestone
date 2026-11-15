import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {readRuntimeImageFile} from './qa/runtimeImageFile.ts';
import {validateV3ActorMetadata} from './pixelActors.ts';

const root=new URL('../public/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('image-assets.json',root),'utf8'));

test('every shipped raster uses a verified compression record and the legacy set preserves its approved budget while smooth assets have an explicit size budget',()=>{
 const paths=readdirSync(root,{recursive:true}).filter(path=>/\.(png|webp|jpe?g)$/i.test(String(path))).map(String).sort();
 assert.deepEqual(paths,manifest.images.map((r:any)=>r.image.slice(1)).sort(),'no duplicate originals or omitted runtime images');
 assert.ok(manifest.images.length>=70);
 let before=0,after=0;
 for(const record of manifest.images){
  const asset=readRuntimeImageFile(new URL('.'+record.source,root));
  assert.equal(asset.bytes.length,record.afterBytes);assert.ok(record.afterBytes<record.beforeBytes);
  assert.equal(record.alphaLosslessAfterResize,true);before+=record.beforeBytes;after+=record.afterBytes;
 }
 assert.equal(before,manifest.bytesBefore);assert.equal(after,manifest.bytesAfter);
 const legacy=manifest.images.filter((r:any)=>!r.image.startsWith('/illustrated/'));
 assert.ok(legacy.reduce((n:number,r:any)=>n+r.afterBytes,0)<=legacy.reduce((n:number,r:any)=>n+r.beforeBytes,0)*.1,'existing pixel payload retains its approved 90% reduction');
 const illustrated=manifest.images.filter((r:any)=>r.image.startsWith('/illustrated/'));
 assert.ok(illustrated.reduce((n:number,r:any)=>n+r.afterBytes,0)<6*1024*1024,'new smooth illustrated payload stays under 6 MiB without pixel downsampling');
});

test('all ten native people retain their full authored resolution, cell size, complete poses and contact anchors',()=>{
 const actors=JSON.parse(readFileSync(new URL('pixel/v9/manifest.json',root),'utf8'));
 assert.equal(actors.atlases.length,10);
 for(const row of actors.atlases){
  const base=new URL('pixel/v9/',root),asset=readRuntimeImageFile(new URL(row.image,base)),metadata=JSON.parse(readFileSync(new URL(row.metadata,base),'utf8'));
  assert.equal(asset.encodedWidth,asset.width);assert.equal(asset.encodedHeight,asset.height);
  assert.equal(asset.width,metadata.width);assert.equal(asset.height,metadata.height);
  assert.equal(metadata.cellWidth,48);assert.equal(metadata.cellHeight,64);validateV3ActorMetadata(metadata);
 }
});

test('the accepted landmark result is shipped with its original authored crop space',()=>{
 const asset=readRuntimeImageFile(new URL('pixel/v12/landmarks.webp',root));
 assert.equal(asset.record.sha256,'4ae0a7fe3569b1836f0132e039375cc318919a98ce8157f5b93fc7cdcbe04fcb');
 assert.deepEqual([asset.width,asset.height],[6695,3762]);
 assert.deepEqual([asset.encodedWidth,asset.encodedHeight],[3348,1881]);
 const metadata=JSON.parse(readFileSync(new URL('pixel/v12/landmarks.json',root),'utf8'));
 assert.equal(metadata.frames.length,15);assert.equal(metadata.width,asset.width);assert.equal(metadata.height,asset.height);
});
