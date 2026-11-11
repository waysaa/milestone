import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {relative} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

export function webpDimensions(bytes:Buffer){
 assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
 for(let offset=12;offset+8<=bytes.length;){
  const kind=bytes.toString('ascii',offset,offset+4),size=bytes.readUInt32LE(offset+4),data=offset+8;
  assert.ok(data+size<=bytes.length,'complete WebP chunk');
  if(kind==='VP8X')return{width:bytes.readUIntLE(data+4,3)+1,height:bytes.readUIntLE(data+7,3)+1};
  if(kind==='VP8L'){assert.equal(bytes[data],0x2f);const bits=bytes.readUInt32LE(data+1);return{width:(bits&0x3fff)+1,height:((bits>>>14)&0x3fff)+1};}
  if(kind==='VP8 '){assert.equal(bytes.toString('hex',data+3,data+6),'9d012a');return{width:bytes.readUInt16LE(data+6)&0x3fff,height:bytes.readUInt16LE(data+8)&0x3fff};}
  offset=data+size+(size%2);
 }
 throw Error('Missing WebP image dimensions');
}

/** Verify the encoded file while exposing the unchanged authored atlas space. */
export function readRuntimeImageFile(source:string|URL){
 const root=new URL('../../public/',import.meta.url),path=source instanceof URL?fileURLToPath(source):source;
 const manifest=JSON.parse(readFileSync(new URL('image-assets.json',root),'utf8'));
 const key='/'+relative(fileURLToPath(root),path),record=manifest.images.find((r:any)=>r.source===key||r.image===key);
 assert.ok(record,'runtime image is listed: '+key);
 const bytes=readFileSync(new URL('.'+record.image,root)),encoded=webpDimensions(bytes);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256,'runtime image hash');
 assert.equal(encoded.width,record.encodedWidth);assert.equal(encoded.height,record.encodedHeight);
 return{bytes,width:record.width as number,height:record.height as number,encodedWidth:encoded.width,encodedHeight:encoded.height,record};
}
