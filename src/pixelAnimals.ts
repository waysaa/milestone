import type {Sprite} from './pixelAssets';
import {loadImageAsset} from './imageAssets.ts';
import type {AnimalBehavior} from './animalBehavior.ts';
import {directionForFacing,type ActorDirection} from './pixelActors.ts';

export const LEGACY_ANIMAL_KINDS=['sheep','pig','chicken','cow','horse','donkey','dog','deer','fox','wolf'] as const;
export const LIVING_ANIMAL_KINDS=['duck','rabbit','goose','crane'] as const;
export const PIXEL_ANIMAL_KINDS=[...LEGACY_ANIMAL_KINDS,...LIVING_ANIMAL_KINDS] as const;
export type PixelAnimalKind=typeof PIXEL_ANIMAL_KINDS[number];
export const ANIMAL_SOURCE_DIRECTIONS=['E','SE','NE','S','N'] as const;
export type AnimalSourceDirection=typeof ANIMAL_SOURCE_DIRECTIONS[number];
export type AnimalAction='walk'|'idle'|'feed'|'rest';
type Rect={x:number;y:number;width:number;height:number};
export type AnimalSourceFrame={species:PixelAnimalKind;phase:number;direction?:AnimalSourceDirection;rect:Rect;anchor:{x:number;y:number};contentBounds:Rect;nativeScale?:number;bodyOrigin?:{x:number;y:number};supportFoot?:{x:number;y:number};contactRadius?:number};
export type AnimalSourceMetadata={width:number;height:number;columnWidth:number;alphaFloor?:number;frames:AnimalSourceFrame[]};
export type AnimalFrame=Sprite&{action:AnimalAction;direction:ActorDirection;sourceDirection:AnimalSourceDirection;phase:number;flip:boolean;supportOffset?:{x:number;y:number}};
export type PixelAnimalAtlas={image:CanvasImageSource;frames:Map<string,AnimalFrame>};
export type PixelAnimals=Map<string,PixelAnimalAtlas>;
export type AnimalRequest={kind:string;facing:number;time:number;walking:boolean;seed:number;reducedMotion?:boolean;night?:boolean;feeding?:boolean;behavior?:AnimalBehavior;actionTime?:number;gait?:number;paused?:boolean};
const LEGACY_WIDTHS:Record<typeof LEGACY_ANIMAL_KINDS[number],number>={sheep:1.02,pig:1.02,chicken:.64,cow:1.38,horse:1.38,donkey:1.02,dog:1.02,deer:1.02,fox:1.02,wolf:1.02};
const DEPTH:Record<AnimalSourceDirection,number>={E:1,SE:1.06,NE:1.06,S:1.1,N:1.1};
const PALETTE=[[55,43,32],[79,53,36],[108,70,43],[140,88,49],[171,111,58],[204,143,78],[233,176,105],[249,205,143],[255,231,187],[255,245,220],[201,177,143],[164,141,119],[128,110,100],[100,89,87],[143,130,128],[178,165,160],[209,199,187],[239,230,211],[246,180,165],[222,144,134],[183,112,105],[143,81,74],[247,204,189],[250,118,64],[215,83,43],[173,61,36],[236,169,44],[253,207,65],[187,129,37],[253,251,234],[239,211,169],[82,76,75]];
let pending:Promise<PixelAnimals>|undefined;
const median=(values:number[])=>{const v=[...values].sort((a,b)=>a-b);return(v[Math.floor((v.length-1)/2)]+v[Math.ceil((v.length-1)/2)])/2;};

/** Every screen direction uses a real authored view; only whole left sprites mirror. */
export function animalSourceDirection(direction:ActorDirection):{source:AnimalSourceDirection;flip:boolean}{
 const source=direction==='W'?'E':direction==='SW'?'SE':direction==='NW'?'NE':direction;
 return{source,flip:direction==='W'||direction==='SW'||direction==='NW'};
}
export function animalAnimation(request:AnimalRequest):AnimalAction{
 if(request.walking)return'walk';if(request.behavior)return request.behavior==='rest'?'rest':request.behavior==='idle'?'idle':'feed';if(request.night)return'rest';if(request.feeding)return'feed';
 const phase=((request.time+request.seed%37)%26+26)%26;return phase>15&&phase<24?'feed':'idle';
}
export function animalPhase(request:AnimalRequest,action:AnimalAction):number{
 if(request.reducedMotion)return 0;
 const offset=request.seed%79/19;
 if(action==='walk'){const speed=.95+(request.seed%20)/100;return Math.floor(((request.time*speed+offset)%1.25+1.25)%1.25/1.25*4);}
 // Quiet neutral then a held, genuinely head-down whole-body pose. No marching in place.
 if(action==='feed')return((request.time+offset)%8.5+8.5)%8.5<2?0:1;
 return 0;
}
export function getAnimalFrame(animals:PixelAnimals,request:AnimalRequest):AnimalFrame|undefined{
 const atlas=animals.get(request.kind);if(!atlas)return;const action=animalAnimation(request),direction=directionForFacing(request.facing);
 // New atlases keep every complete pose at one species/view scale. Gait follows
 // travelled distance, and quiet transitions follow the same runtime clock.
 const modern=atlas.frames.has(`walk/${direction}/7`);
 let phase=animalPhase(request,action);
 if(modern){if(request.reducedMotion)phase=8;else if(action==='walk')phase=Math.floor(((request.gait??request.time*.7)%1+1)%1*8);else if(action==='feed')phase=request.behavior==='lower'?9:request.behavior==='raise'?11:10;else phase=8;}
 return atlas.frames.get(`${action}/${direction}/${phase}`)??atlas.frames.get(`idle/${direction}/8`);
}
function paletteColour(r:number,g:number,b:number){let best=PALETTE[0],distance=Infinity;for(const c of PALETTE){const d=(r-c[0])**2*1.1+(g-c[1])**2*1.25+(b-c[2])**2;if(d<distance){distance=d;best=c;}}return best;}
/** Downsample complete authored images, preserving their own contours without expanding alpha. */
export function normalizeAnimalPixels(input:Uint8ClampedArray,sourceWidth:number,sourceHeight:number,width:number,height:number,alphaFloor=28):Uint8ClampedArray{
 const out=new Uint8ClampedArray((width+4)*(height+4)*4),stride=width+4;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const left=x*sourceWidth/width,right=(x+1)*sourceWidth/width,top=y*sourceHeight/height,bottom=(y+1)*sourceHeight/height;let coverage=0,r=0,g=0,b=0;
  for(let sy=Math.floor(top);sy<Math.ceil(bottom);sy++)for(let sx=Math.floor(left);sx<Math.ceil(right);sx++){
   const i=(sy*sourceWidth+sx)*4,a=input[i+3];if(a<alphaFloor)continue;
   const weight=(Math.min(right,sx+1)-Math.max(left,sx))*(Math.min(bottom,sy+1)-Math.max(top,sy))*a/255;coverage+=weight;r+=input[i]*weight;g+=input[i+1]*weight;b+=input[i+2]*weight;
  }
  if(coverage/((right-left)*(bottom-top))<.13)continue;
  const colour=paletteColour(r/coverage,g/coverage,b/coverage),i=((y+2)*stride+x+2)*4;out[i]=colour[0];out[i+1]=colour[1];out[i+2]=colour[2];out[i+3]=255;
 }
 return out;
}
type Source={image:HTMLImageElement;metadata:AnimalSourceMetadata;pixels:CanvasRenderingContext2D};
async function loadSource(path:string):Promise<Source>{
 const revision='?v=20261107-authored-directions-6-author-outline',asset=await loadImageAsset(path+'.png'+revision),{image,width,height}=asset;
 const response=await fetch(path+'.json'+revision);if(!response.ok)throw Error('Missing animal art '+path);const metadata=await response.json() as AnimalSourceMetadata;
 if(metadata.width!==width||metadata.height!==height)throw Error('Animal art dimensions '+path);
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const pixels=canvas.getContext('2d',{willReadFrequently:true})!;pixels.imageSmoothingEnabled=false;pixels.drawImage(image,0,0,width,height);return{image,metadata,pixels};
}
type Native={width:number;height:number;anchor:{x:number;y:number};pixels:Uint8ClampedArray};
function nativeFrame(source:Source,f:AnimalSourceFrame,scale:number,ground:number):Native{
 const b=f.contentBounds,l=Math.max(f.rect.x,b.x-2),t=Math.max(f.rect.y,b.y-2),r=Math.min(f.rect.x+f.rect.width,b.x+b.width+2),bottom=Math.min(f.rect.y+f.rect.height,b.y+b.height+2),sw=Math.ceil(r-l),sh=Math.ceil(bottom-t),w=Math.max(1,Math.round(sw*scale)),h=Math.max(1,Math.round(sh*scale));
 const data=source.pixels.getImageData(l,t,sw,sh).data;return{width:w+4,height:h+4,anchor:{x:2+(f.anchor.x-l)*w/sw,y:2+(ground-t)*h/sh},pixels:normalizeAnimalPixels(data,sw,sh,w,h,source.metadata.alphaFloor??28)};
}
export function loadPixelAnimals():Promise<PixelAnimals>{
 return pending??=(async()=>{
  const animals:PixelAnimals=new Map();
  await Promise.all(PIXEL_ANIMAL_KINDS.map(async kind=>{
   const source=await loadSource('/pixel/v11/'+kind),canvas=document.createElement('canvas');canvas.width=5*12*92;canvas.height=88;
   const ctx=canvas.getContext('2d',{willReadFrequently:true})!,frames=new Map<string,AnimalFrame>();let index=0;
   for(const f of source.metadata.frames){
    const native=nativeFrame(source,f,f.nativeScale!,f.bodyOrigin!.y),px=index++*92;const pixels=ctx.createImageData(native.width,native.height);pixels.data.set(native.pixels);ctx.putImageData(pixels,px,0);
    const common={image:canvas,x:px,y:0,w:native.width,h:native.height,ax:px+native.anchor.x,ay:native.anchor.y,baseW:48,baseH:64,sourceDirection:f.direction!,phase:f.phase,flip:false,supportOffset:{x:0,y:(f.supportFoot!.y-f.bodyOrigin!.y)*f.nativeScale!}};
    for(const direction of ['E','SE','S','SW','W','NW','N','NE'] as ActorDirection[]){const mapping=animalSourceDirection(direction);if(mapping.source!==f.direction)continue;const action:AnimalAction=f.phase<8?'walk':f.phase===8?'idle':'feed';frames.set(`${action}/${direction}/${f.phase}`,{...common,direction,flip:mapping.flip,action});if(f.phase===8)frames.set(`rest/${direction}/8`,{...common,direction,flip:mapping.flip,action:'rest'});}
   }
   animals.set(kind,{image:canvas,frames});
  }));
  return animals;
 })().catch(e=>{pending=undefined;throw e;});
}
