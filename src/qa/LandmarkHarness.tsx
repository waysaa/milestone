import {createRoot} from 'react-dom/client';
import {useEffect,useRef} from 'react';
import {loadPixelAssets} from '../pixelAssets';
import {paintSprite} from '../pixelTerrain';
import {LANDMARK_DESIGNS,landmarkFor} from '../landmarks';
import {structureRaster} from '../structureRaster';
import {PixelAtmosphere} from '../pixelAtmosphere';
import {environmentAt} from '../environment';

function Harness(){const ref=useRef<HTMLCanvasElement>(null);useEffect(()=>{let active=true;loadPixelAssets().then(assets=>{if(!active)return;const canvas=ref.current!,ctx=canvas.getContext('2d')!,texture=document.createElement('canvas');texture.width=texture.height=64;const tile=assets.surfaces.frames[4];texture.getContext('2d')!.drawImage(tile.image,tile.x,tile.y,tile.w,tile.h,0,0,64,64);ctx.fillStyle=ctx.createPattern(texture,'repeat')!;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingEnabled=false;const atmosphere=new PixelAtmosphere(assets),env=environmentAt({elapsed:500,running:false,weatherOverride:'clear'},1200008016);
 for(const [i,d]of LANDMARK_DESIGNS.entries()){const x=i%6*240+120,y=Math.floor(i/6)*265+205,width=landmarkFor({landmark:d.role,landmarkDesign:d.id})!.width,sprite=structureRaster(assets[d.atlas].frames[d.index],width);atmosphere.shadow(ctx,sprite,{x,y},width*31,env,false,true);atmosphere.foundation(ctx,sprite,{x,y},width*31,env);paintSprite(ctx,atmosphere.surface(sprite,env),{x,y},width*31);ctx.fillStyle='#f0e5ca';ctx.font='15px sans-serif';ctx.textAlign='center';ctx.fillText(d.label,x,y+35);ctx.font='12px sans-serif';ctx.fillText(`${d.id} · ${width}`,x,y+55);}canvas.dataset.ready='true';});return()=>{active=false;};},[]);return <canvas ref={ref} width={1440} height={795} aria-label="18款完整地标素材检查" style={{width:'100%',maxWidth:1440}}/>;}
createRoot(document.getElementById('root')!).render(<Harness/>);
