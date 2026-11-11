import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PIXEL_ANIMAL_KINDS,LEGACY_ANIMAL_KINDS,ANIMAL_SOURCE_DIRECTIONS,animalSourceDirection,animalAnimation,animalPhase,getAnimalFrame,normalizeAnimalPixels,type AnimalRequest,type PixelAnimals,type AnimalFrame} from './pixelAnimals.ts';
import {ACTOR_DIRECTIONS,directionForFacing} from './pixelActors.ts';
import {readRuntimeImageFile} from './qa/runtimeImageFile.ts';

const request:AnimalRequest={kind:'sheep',facing:0,time:0,walking:false,seed:0};
test('animals use five authored camera angles to cover eight screen directions, with whole left sprites mirrored',()=>{
 const sources=ACTOR_DIRECTIONS.map(animalSourceDirection);
 assert.deepEqual(sources,[{source:'E',flip:false},{source:'SE',flip:false},{source:'S',flip:false},{source:'SE',flip:true},{source:'E',flip:true},{source:'NE',flip:true},{source:'N',flip:false},{source:'NE',flip:false}]);
 const frames=new Map<string,AnimalFrame>();for(const direction of ACTOR_DIRECTIONS){const{source,flip}=animalSourceDirection(direction);for(let phase=0;phase<4;phase++)frames.set(`walk/${direction}/${phase}`,{direction,sourceDirection:source,flip,phase,action:'walk'} as AnimalFrame);}
 const animals:PixelAnimals=new Map([['sheep',{image:{} as CanvasImageSource,frames}]]),seen=new Set();
 for(let i=0;i<128;i++){const r={...request,walking:true,facing:i/128*Math.PI*2},frame=getAnimalFrame(animals,r)!;assert.equal(frame.direction,directionForFacing(r.facing));assert.equal(frame.flip,animalSourceDirection(frame.direction).flip);seen.add(frame.direction);}
 assert.equal(seen.size,8);assert.equal(getAnimalFrame(animals,{...request,kind:'unknown'}),undefined);
});
test('quiet animals hold authored feeding poses rather than playing walking frames',()=>{
 assert.equal(animalAnimation({...request,walking:true,feeding:true}),'walk');assert.equal(animalAnimation({...request,night:true}),'rest');assert.equal(animalAnimation({...request,feeding:true}),'feed');
 assert.equal(animalPhase({...request,time:1},'feed'),0);for(const time of[2,3,4,5,6,7,8])assert.equal(animalPhase({...request,time},'feed'),1);
 for(const action of['idle','rest'] as const)for(const time of[0,.3,1,8,20])assert.equal(animalPhase({...request,time},action),0);
 assert.equal(new Set(Array.from({length:25},(_,i)=>animalPhase({...request,time:i/20},'walk'))).size,4);
 for(const action of['walk','idle','feed','rest'] as const)assert.equal(animalPhase({...request,time:20,reducedMotion:true},action),0);
});
test('compressed animal images retain authored dimensions, alpha-gutter crops and grounded anchors for every species',()=>{
 for(const direction of['SE','NE','S','N','feed','idle']){
  const base=new URL(`../public/pixel/v2/animals-${direction}`,import.meta.url).pathname,asset=readRuntimeImageFile(base+'.png'),m=JSON.parse(readFileSync(base+'.json','utf8'));
  const single=direction==='feed'||direction==='idle';assert.equal(m.version,3);assert.equal(asset.width,m.width);assert.equal(asset.height,m.height);assert.equal(m.frames.length,single?50:40);assert.equal(m.rowBoundaries.length,11);assert.equal(m.columnCenters.length,single?5:4);assert.equal(m.alphaFloor,28);
  const keys=new Set(m.frames.map((f:any)=>`${f.species}/${f.direction}/${f.phase}`));assert.equal(keys.size,m.frames.length);
  for(const kind of LEGACY_ANIMAL_KINDS){const frames=m.frames.filter((f:any)=>f.species===kind);assert.equal(frames.length,single?5:4);if(single)assert.deepEqual(frames.map((f:any)=>f.direction),[...ANIMAL_SOURCE_DIRECTIONS]);}
  for(const f of m.frames){const r=f.rect,b=f.contentBounds,row=LEGACY_ANIMAL_KINDS.indexOf(f.species);assert.ok(r.x>=0&&r.y>=m.rowBoundaries[row]&&r.x+r.width<=m.width&&r.y+r.height<=m.rowBoundaries[row+1]);assert.ok(b.x>=r.x&&b.y>=r.y&&b.x+b.width<=r.x+r.width&&b.y+b.height<=r.y+r.height);assert.ok(f.anchor.x>=r.x&&f.anchor.x<=r.x+r.width);assert.equal(f.anchor.y,b.y+b.height-1,`${f.species}/${direction} actual planted foot anchor`);}
 }
});
test('native normalization removes faint halos and retains the authored contour without filling surrounding transparent pixels',()=>{
 const input=new Uint8ClampedArray(8*8*4);for(let y=0;y<8;y++)for(let x=0;x<8;x++){const i=(y*8+x)*4;input[i]=255;input[i+1]=0;input[i+2]=0;input[i+3]=1;if(x>=2&&x<=5&&y>=1&&y<=6){input[i]=239;input[i+1]=211;input[i+2]=169;input[i+3]=255;}}
 const authoredInk=(1*8+2)*4;input.set([55,43,32,255],authoredInk);
 const pixels=normalizeAnimalPixels(input,8,8,8,8),stride=12;
 for(let y=0;y<12;y++)for(let x=0;x<12;x++){const i=(y*stride+x)*4,body=x>=4&&x<=7&&y>=3&&y<=8;assert.equal(pixels[i+3],body?255:0,'only authored coverage may be opaque');}
 const contour=(3*stride+4)*4;assert.deepEqual([...pixels.slice(contour,contour+4)],[55,43,32,255]);const middle=(5*stride+5)*4;assert.ok(pixels[middle]>200&&pixels[middle+1]>160&&pixels[middle+2]>100);
});
test('coverage downsampling keeps two one-pixel legs and their gap without a second external outline',()=>{
 const input=new Uint8ClampedArray(32*32*4);
 for(let y=8;y<30;y++)for(let x=8;x<24;x++)if(y<20||x===10||x===11||x===20||x===21)input.set([108,70,43,255],(y*32+x)*4);
 const pixels=normalizeAnimalPixels(input,32,32,16,16),stride=20;
 for(let y=0;y<20;y++)for(let x=0;x<20;x++){const body=x>=6&&x<=13&&y>=6&&y<=11,leg=(x===7||x===12)&&y>=12&&y<=16;assert.equal(pixels[(y*stride+x)*4+3],body||leg?255:0);}
});
