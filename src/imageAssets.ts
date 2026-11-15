export type ImageAssetRecord={source:string;image:string;width:number;height:number;encodedWidth:number;encodedHeight:number;sha256:string};
export type ImageAssetManifest={version:number;images:ImageAssetRecord[]};
export type LoadedImageAsset={image:HTMLImageElement;width:number;height:number};
let pending:Promise<Map<string,ImageAssetRecord>>|undefined;

function imageAssets(){
 return pending??=fetch('/image-assets.json').then(async response=>{
  if(!response.ok)throw Error('图片素材清单未完整加载');
  const manifest=await response.json() as ImageAssetManifest;
  if(manifest.version!==1||!Array.isArray(manifest.images))throw Error('图片素材清单格式不正确');
  const records=new Map<string,ImageAssetRecord>();
  for(const record of manifest.images){records.set(record.source,record);records.set(record.image,record);}
  return records;
 }).catch(error=>{pending=undefined;throw error;});
}

/** Encoded resolution is independent of authored crop and contact coordinates. */
export async function loadImageAsset(source:string):Promise<LoadedImageAsset>{
 const url=new URL(source,location.href),records=await imageAssets(),record=url.origin===location.origin?records.get(url.pathname):undefined;
 const encoded=record?new URL(record.image,url):url;
 if(record){encoded.search=url.search;encoded.searchParams.set('asset',record.sha256.slice(0,12));}
 const image=new Image();image.src=encoded.href;await image.decode().catch(error=>{throw Error('图片无法解码：'+encoded.pathname,{cause:error});});
 if(record&&(image.naturalWidth!==record.encodedWidth||image.naturalHeight!==record.encodedHeight))throw Error('压缩图片尺寸不正确：'+record.image);
 return{image,width:record?.width??image.naturalWidth,height:record?.height??image.naturalHeight};
}

/** Native people stay native; larger atlases regain their authored coordinate space. */
export function logicalImageAsset(asset:LoadedImageAsset):CanvasImageSource{
 const{image,width,height}=asset;
 if(image.naturalWidth===width&&image.naturalHeight===height)return image;
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d')!;ctx.imageSmoothingEnabled=false;ctx.drawImage(image,0,0,width,height);
 return canvas;
}
