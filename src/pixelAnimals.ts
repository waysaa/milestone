import type {Sprite} from './pixelAssets';
import {directionForFacing,type ActorDirection} from './pixelActors.ts';

export const LEGACY_ANIMAL_KINDS=['sheep','pig','chicken','cow','horse','donkey','dog','deer','fox','wolf'] as const;
export const LIVING_ANIMAL_KINDS=['duck','rabbit','goose','crane'] as const;
export const PIXEL_ANIMAL_KINDS=[...LEGACY_ANIMAL_KINDS,...LIVING_ANIMAL_KINDS] as const;
export type PixelAnimalKind=typeof PIXEL_ANIMAL_KINDS[number];
export const ANIMAL_SOURCE_DIRECTIONS=['E','SE','NE','S','N'] as const;
export type AnimalSourceDirection=typeof ANIMAL_SOURCE_DIRECTIONS[number];
export type AnimalAction='walk'|'idle'|'feed'|'rest';
type Rect={x:number;y:number;width:number;height:number};
export type AnimalSourceFrame={species:PixelAnimalKind;phase:number;direction?:AnimalSourceDirection;rect:Rect;anchor:{x:number;y:number};contentBounds:Rect};
export type AnimalSourceMetadata={width:number;height:number;columnWidth:number;alphaFloor?:number;frames:AnimalSourceFrame[]};
export type AnimalFrame=Sprite&{action:AnimalAction;direction:ActorDirection;sourceDirection:AnimalSourceDirection;phase:number;flip:boolean};
export type PixelAnimalAtlas={image:CanvasImageSource;frames:Map<string,AnimalFrame>};
export type PixelAnimals=Map<string,PixelAnimalAtlas>;
export type AnimalRequest={kind:string;facing:number;time:number;walking:boolean;seed:number;reducedMotion?:boolean;night?:boolean;feeding?:boolean};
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
 if(request.walking)return'walk';if(request.night)return'rest';if(request.feeding)return'feed';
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
 const atlas=animals.get(request.kind);if(!atlas)return;const action=animalAnimation(request),direction=directionForFacing(request.facing),phase=animalPhase(request,action);
 return atlas.frames.get(`${action}/${direction}/${phase}`);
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
 const revision='?v=20261107-authored-directions-6-author-outline',image=new Image();image.src=path+'.png'+revision;await image.decode();
 const response=await fetch(path+'.json'+revision);if(!response.ok)throw Error('Missing animal art '+path);const metadata=await response.json() as AnimalSourceMetadata;
 if(metadata.width!==image.width||metadata.height!==image.height)throw Error('Animal art dimensions '+path);
 const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const pixels=canvas.getContext('2d',{willReadFrequently:true})!;pixels.drawImage(image,0,0);return{image,metadata,pixels};
}
type Native={width:number;height:number;anchor:{x:number;y:number};pixels:Uint8ClampedArray};
function nativeFrame(source:Source,f:AnimalSourceFrame,scale:number,ground:number):Native{
 const b=f.contentBounds,l=Math.max(f.rect.x,b.x-2),t=Math.max(f.rect.y,b.y-2),r=Math.min(f.rect.x+f.rect.width,b.x+b.width+2),bottom=Math.min(f.rect.y+f.rect.height,b.y+b.height+2),sw=Math.ceil(r-l),sh=Math.ceil(bottom-t),w=Math.max(1,Math.round(sw*scale)),h=Math.max(1,Math.round(sh*scale));
 const data=source.pixels.getImageData(l,t,sw,sh).data;return{width:w+4,height:h+4,anchor:{x:2+(f.anchor.x-l)*w/sw,y:2+(ground-t)*h/sh},pixels:normalizeAnimalPixels(data,sw,sh,w,h,source.metadata.alphaFloor??28)};
}
export function loadPixelAnimals():Promise<PixelAnimals>{
 return pending??=(async()=>{
  const [east,se,ne,s,n,feed,idle]=await Promise.all([loadSource('/pixel/animals-walk'),...['SE','NE','S','N','feed','idle'].map(d=>loadSource('/pixel/v2/animals-'+d))]);
  const sources:Record<AnimalSourceDirection,Source>={E:east,SE:se,NE:ne,S:s,N:n},canvas=document.createElement('canvas');canvas.width=1024;canvas.height=2048;const ctx=canvas.getContext('2d',{willReadFrequently:true})!,animals:PixelAnimals=new Map();let x=0,y=0,rowHeight=0;
  const pack=(native:Native)=>{if(x+native.width+2>canvas.width){x=0;y+=rowHeight+2;rowHeight=0;}if(y+native.height>canvas.height)throw Error('Animal native atlas overflow');const at={x,y},buffer=ctx.createImageData(native.width,native.height);buffer.data.set(native.pixels);ctx.putImageData(buffer,x,y);x+=native.width+2;rowHeight=Math.max(rowHeight,native.height);return at;};
  for(const kind of LEGACY_ANIMAL_KINDS){
   const frames=new Map<string,AnimalFrame>(),old=east.metadata.frames.filter(f=>f.species===kind),referenceHeight=median(old.map(f=>f.contentBounds.height))/east.metadata.columnWidth*LEGACY_WIDTHS[kind]/1.3*48,walks=new Map<string,AnimalFrame>(),feeds=new Map<AnimalSourceDirection,AnimalFrame>(),neutrals=new Map<AnimalSourceDirection,AnimalFrame>();
   for(const direction of ANIMAL_SOURCE_DIRECTIONS){
    const source=sources[direction],row=source.metadata.frames.filter(f=>f.species===kind),scale=Math.max(10,referenceHeight*DEPTH[direction])/median(row.map(f=>f.contentBounds.height));
    for(const f of row){const native=nativeFrame(source,f,scale,f.anchor.y),at=pack(native);walks.set(`${direction}/${f.phase}`,{image:canvas,x:at.x,y:at.y,w:native.width,h:native.height,ax:at.x+native.anchor.x,ay:at.y+native.anchor.y,baseW:48,baseH:64,action:'walk',sourceDirection:direction,direction,phase:f.phase,flip:false});}
    const down=feed.metadata.frames.find(f=>f.species===kind&&f.direction===direction);if(!down)throw Error(`Missing authored feeding animal ${kind}/${direction}`);
    // Preserve a lowered neck's actual pose-height rather than stretching it upright.
    const feedScale=scale*source.metadata.columnWidth/feed.metadata.columnWidth,native=nativeFrame(feed,down,feedScale,down.anchor.y),at=pack(native);feeds.set(direction,{image:canvas,x:at.x,y:at.y,w:native.width,h:native.height,ax:at.x+native.anchor.x,ay:at.y+native.anchor.y,baseW:48,baseH:64,action:'feed',sourceDirection:direction,direction,phase:1,flip:false});
    const quiet=idle.metadata.frames.find(f=>f.species===kind&&f.direction===direction);if(!quiet)throw Error(`Missing authored quiet animal ${kind}/${direction}`);const quietScale=Math.max(10,referenceHeight*DEPTH[direction])/quiet.contentBounds.height,standing=nativeFrame(idle,quiet,quietScale,quiet.anchor.y),position=pack(standing);neutrals.set(direction,{image:canvas,x:position.x,y:position.y,w:standing.width,h:standing.height,ax:position.x+standing.anchor.x,ay:position.y+standing.anchor.y,baseW:48,baseH:64,action:'idle',sourceDirection:direction,direction,phase:0,flip:false});
   }
   for(const direction of ['E','SE','S','SW','W','NW','N','NE'] as ActorDirection[]){const{source,flip}=animalSourceDirection(direction);for(let phase=0;phase<4;phase++)frames.set(`walk/${direction}/${phase}`,{...walks.get(`${source}/${phase}`)!,direction,flip});const neutral=neutrals.get(source)!;for(const action of ['idle','rest','feed'] as AnimalAction[])frames.set(`${action}/${direction}/0`,{...neutral,action,direction,phase:0,flip});frames.set(`feed/${direction}/1`,{...feeds.get(source)!,direction,flip});}
   animals.set(kind,{image:canvas,frames});
  }
  for(const kind of LIVING_ANIMAL_KINDS){
   const source=await loadSource((kind==='crane'?'/pixel/v8/':kind==='rabbit'?'/pixel/v7/':'/pixel/v6/')+kind),frames=new Map<string,AnimalFrame>(),targetHeight={duck:14,rabbit:14,goose:20,crane:29}[kind];
   for(const direction of ['E','SE','S','SW','W','NW','N','NE'] as ActorDirection[]){const{source:sd,flip}=animalSourceDirection(direction),row=source.metadata.frames.filter(f=>f.direction===sd),scale=targetHeight/median(row.slice(0,5).map(f=>f.contentBounds.height));
    for(const f of row){const native=nativeFrame(source,f,scale,f.anchor.y),at=pack(native),base={image:canvas,x:at.x,y:at.y,w:native.width,h:native.height,ax:at.x+native.anchor.x,ay:at.y+native.anchor.y,baseW:48,baseH:64,sourceDirection:sd,direction,flip};
     if(f.phase<4)frames.set(`walk/${direction}/${f.phase}`,{...base,action:'walk',phase:f.phase});
     else if(f.phase===4)for(const action of ['idle','rest','feed'] as AnimalAction[])frames.set(`${action}/${direction}/0`,{...base,action,phase:0});
     else frames.set(`feed/${direction}/1`,{...base,action:'feed',phase:1});
    }
   }
   animals.set(kind,{image:canvas,frames});
  }
  return animals;
 })().catch(e=>{pending=undefined;throw e;});
}
