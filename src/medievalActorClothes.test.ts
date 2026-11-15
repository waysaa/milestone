import test from 'node:test';
import assert from 'node:assert/strict';
import {dyeClothingPixels,isLinenPixel,clothingRows} from './medievalActorClothes.ts';

test('cloth mask excludes exposed skin, outlines and face/foot rows',()=>{
 for(const action of ['idle','walk','bend','carry','sit','paddle','milk','strike']){
  for(let y=0;y<64;y++){
   assert.equal(isLinenPixel(230,178,132,y,action),false);
   assert.equal(isLinenPixel(65,45,25,y,action),false);
  }
  assert.equal(isLinenPixel(245,228,195,40,action),false);
  assert.equal(isLinenPixel(245,228,195,60,action),false);
  assert.equal(isLinenPixel(245,228,195,clothingRows(action)[0],action),true);
 }
});
test('whole-pose material preserves alpha and all non-cloth pixels',()=>{
 const d=new Uint8ClampedArray(48*64*4);for(let i=0;i<d.length;i+=4){d[i]=230;d[i+1]=178;d[i+2]=132;d[i+3]=255;}
 const index=(50*48+24)*4;d.set([245,228,195,255],index);const original=d.slice();
 assert.equal(dyeClothingPixels(d,48,64,'idle',0),1);
 for(let i=0;i<d.length;i++){if(i>=index&&i<index+3)assert.notEqual(d[i],original[i]);else assert.equal(d[i],original[i]);}
});
test('warm cloth identities remain authored across every pose',()=>{
 for(const id of [2,3,4,7])for(const action of ['idle','bend','sit','walk','carry']){
  const d=new Uint8ClampedArray(48*64*4).fill(240),original=d.slice();
  assert.equal(dyeClothingPixels(d,48,64,action,id),0);assert.deepEqual(d,original);
 }
});

test('cached whole pose rebases all contact points without shifting mirrored or seated actors',async()=>{
 const {medievalActorFrame}=await import('./medievalActorClothes.ts');
 const previous=globalThis.document;let creations=0;
 globalThis.document={createElement:()=>{creations++;return{width:0,height:0,getContext:()=>({imageSmoothingEnabled:false,drawImage(){},getImageData:()=>({data:new Uint8ClampedArray(48*64*4)}),putImageData(){}})}}} as unknown as Document;
 try{
  const frame={image:{} as CanvasImageSource,x:96,y:128,w:48,h:64,baseW:48,baseH:64,ax:120,ay:188,grip:{x:124,y:178},seat:{x:120,y:182},feetGround:{x:120,y:188},action:'carry-grain',direction:'SE' as const,phase:1,cargoIncluded:false,flip:false,sourceVersion:3 as const};
  const changed=medievalActorFrame(frame,0)!;
  assert.equal(changed.ax,24);assert.equal(changed.ay,60);assert.deepEqual(changed.grip,{x:28,y:50});assert.deepEqual(changed.seat,{x:24,y:54});assert.deepEqual(changed.feetGround,{x:24,y:60});
  assert.equal(medievalActorFrame(frame,0),changed);assert.equal(creations,1);
  const mirrored=medievalActorFrame({...frame,direction:'SW',flip:true},0)!;
  assert.equal(mirrored.flip,true);assert.equal(mirrored.direction,'SW');assert.equal(mirrored.image,changed.image);
  const seated=medievalActorFrame({...frame,ax:120,ay:182},0)!;assert.equal(seated.ay,54);assert.deepEqual(seated.feetGround,{x:24,y:60});
 }finally{globalThis.document=previous;}
});
