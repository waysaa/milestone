export const ATLAS_NAMES=['buildings','nature','props','props-life','paddling','facilities','effects','surfaces','natureVariants','fences','cargo-contents','livingShelters','livingFacilities','livingObjects','livingCrops','livingCargo','livingWoodland','livingCrossings','livingGoods','compactMill','expansionStructures','expansionStalls','expansionGoods','communalHomes','floweringHerbs','landmarks','garden','landmarkVariants'] as const;
import {loadImageAsset} from './imageAssets.ts';
export type AtlasName=typeof ATLAS_NAMES[number];
export type Sprite={image:CanvasImageSource;x:number;y:number;w:number;h:number;ax:number;ay:number;baseW:number;baseH:number;pivot?:{x:number;y:number};seatX?:number;seatY?:number;chimneyX?:number;chimneyY?:number;fireX?:number;fireY?:number;endA?:{x:number;y:number};endB?:{x:number;y:number};screenAngle?:number;entranceX?:number;entranceY?:number};
export type PixelAssets=Record<AtlasName,{image:CanvasImageSource;frames:Sprite[]}>;
let pending:Promise<PixelAssets>|undefined;
export function loadPixelAssets(){return pending??=Promise.all(ATLAS_NAMES.map(async name=>{
 const v2=['facilities','effects','surfaces','natureVariants','fences'].includes(name),directory=name==='cargo-contents'?'/pixel/v4':v2?'/pixel/v2':'/pixel';
 const url=name==='landmarkVariants'?'/pixel/v12/landmarks':name==='landmarks'||name==='garden'?'/pixel/v11/'+name:name==='communalHomes'?'/pixel/v10/homes':name==='floweringHerbs'?'/pixel/v10/herbs':name.startsWith('expansion')?'/pixel/v9/'+name.slice(9).toLowerCase():name.startsWith('compact')?'/pixel/v7/'+name.slice(7).toLowerCase():name.startsWith('living')?'/pixel/v6/'+name.slice(6).toLowerCase():`${directory}/${name}`;
 const{image,width,height}=await loadImageAsset(`${url}.${name==='landmarkVariants'?'webp':'png'}`);
 const metadata=await fetch(name==='livingCrossings'?'/pixel/v7/crossings.json':`${url}.json`).then(r=>{if(!r.ok)throw Error(`素材 ${name} 未完整加载`);return r.json();}),cols=metadata?.cols??6,rows=metadata?.rows??4,cw=width/cols,ch=height/rows;
 const normalized=document.createElement('canvas');normalized.width=width;normalized.height=height;const ctx=normalized.getContext('2d',{willReadFrequently:true})!;ctx.imageSmoothingEnabled=false;ctx.drawImage(image,0,0,width,height);const pixels=ctx.getImageData(0,0,width,height);
 // Keep the authoritative cutouts in CPU-backed memory. Large GPU-backed
 // atlas canvases could be discarded together during repeated scene loads.
 // Alpha testing on authored cutouts prevents faint export halos from becoming tile seams.
 const cutoff=metadata?.alphaCutoff??20,frameCutoffs=new Map<number,number>((metadata?.frames??[]).filter((f:any)=>f.alphaCutoff!==undefined).map((f:any)=>[f.index,f.alphaCutoff]));
 for(let i=0;i<pixels.data.length;i+=4){const pixel=i/4,x=pixel%width,y=Math.floor(pixel/width),cell=Math.floor(y/ch)*cols+Math.floor(x/cw),a=pixels.data[i+3],opaque=name==='surfaces'||name==='nature'&&cell>=20||name==='effects'&&cell<3;pixels.data[i+3]=opaque?255:a<(frameCutoffs.get(cell)??cutoff)?0:a>224?255:a;}
 ctx.putImageData(pixels,0,0);
 const byIndex=metadata?.sprites&&!Array.isArray(metadata.sprites)?Object.values(metadata.sprites):metadata?.sprites;
 const frames=Array.from({length:cols*rows},(_,i)=>{const meta=metadata?.frames?.find((f:any)=>f.index===i)??byIndex?.find((f:any)=>f.index===i),rect=meta?.rect,baseX=i%cols*cw,baseY=Math.floor(i/cols)*ch,bounds=meta?.bounds;
 const x=rect?.x??(bounds?baseX+bounds[0]:baseX),y=rect?.y??(bounds?baseY+bounds[1]:baseY),w=rect?.width??(bounds?bounds[2]-bounds[0]:cw),h=rect?.height??(bounds?bounds[3]-bounds[1]:ch);
 const anchor=name==='paddling'&&i<4?meta?.seatAnchor:meta?.anchor;return{image:normalized,x,y,w,h,baseW:cw,baseH:ch,pivot:meta?.pivot,seatX:meta?.seatAnchor?.x,seatY:meta?.seatAnchor?.y,chimneyX:meta?.chimneyAnchor?.x,chimneyY:meta?.chimneyAnchor?.y,fireX:meta?.fireAnchor?.x,fireY:meta?.fireAnchor?.y,endA:meta?.endA,endB:meta?.endB,screenAngle:meta?.screenAngle,entranceX:meta?.entranceAnchor?.x,entranceY:meta?.entranceAnchor?.y,ax:Array.isArray(anchor)?baseX+anchor[0]:anchor?.x??baseX+cw/2,ay:(Array.isArray(anchor)?baseY+anchor[1]:anchor?.y??baseY+ch*.91)-(name==='natureVariants'?[8,7,4,6,7,7,3,3,8,8][i%10]:0)};});
 if(name==='nature'){const panel=document.createElement('canvas');panel.width=panel.height=256;panel.getContext('2d')!.drawImage(normalized,1280,768,256,256,0,0,256,256);document.documentElement.style.setProperty('--pixel-panel',`url("${panel.toDataURL()}")`);}
 return[name,{image:normalized,frames}] as const;
})).then(items=>Object.fromEntries(items) as PixelAssets).catch(error=>{pending=undefined;throw error;});}
