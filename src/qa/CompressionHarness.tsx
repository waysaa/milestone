import {createRoot} from 'react-dom/client';
import {useEffect,useRef,useState} from 'react';
import {loadImageAsset} from '../imageAssets';
import {loadPixelAssets,ATLAS_NAMES,type PixelAssets} from '../pixelAssets';
import {loadPixelActors,type PixelActors} from '../pixelActors';
import {loadPixelAnimals,PIXEL_ANIMAL_KINDS,getAnimalFrame,type PixelAnimals} from '../pixelAnimals';
import {paintActorSprite} from '../pixelActorPaint';
import {paintSprite} from '../pixelTerrain';

function Harness(){
 const canvas=useRef<HTMLCanvasElement>(null),[decoded,setDecoded]=useState(0),[error,setError]=useState(''),[loaded,setLoaded]=useState<{assets:PixelAssets;actors:PixelActors;animals:PixelAnimals}>();
 useEffect(()=>{let active=true;(async()=>{
  const manifest=await fetch('/image-assets.json').then(r=>r.json());
  const all=Promise.all(manifest.images.map(async(r:{source:string})=>{await loadImageAsset(r.source);if(active)setDecoded(n=>n+1);}));
  const[assets,actors,animals]=await Promise.all([loadPixelAssets(),loadPixelActors(),loadPixelAnimals()]);await all;
  if(active)setLoaded({assets,actors,animals});
 })().catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[]);
 useEffect(()=>{if(!loaded)return;let raf=0;const draw=(ms:number)=>{
  const el=canvas.current!,ctx=el.getContext('2d')!,time=ms/1000;ctx.fillStyle='#d8e0cb';ctx.fillRect(0,0,1440,1080);ctx.imageSmoothingEnabled=false;ctx.fillStyle='#354831';ctx.font='18px sans-serif';ctx.fillText('10种人物 · 原生裁框 / 脚底 / 坐姿 · 连续播放',24,26);
  for(const[cast,atlas]of loaded.actors.entries()){
   const action=['walk','carry','work','paddle'][Math.floor(time/4)%4],spec=atlas.metadata.actions.find(a=>a.name===action)!,phase=Math.floor(time*6)%spec.frames,f=atlas.frames.get(`${action}/SE/${phase}`)!;
   paintActorSprite(ctx,f,{x:85+cast*140,y:150},96,f.flip);ctx.fillText(String(cast)+' '+action,35+cast*140,177);
  }
  ctx.fillText('14种动物 · 八步行走 / 站立 / 低头 / 进食 / 抬头',24,218);
  const phase=Math.floor(time*5)%12;
  for(const[i,kind]of PIXEL_ANIMAL_KINDS.entries()){
   const f=getAnimalFrame(loaded.animals,{kind,facing:Math.floor(time/3)%8*Math.PI/4,time,walking:phase<8,seed:i,gait:phase/8,behavior:phase===9?'lower':phase===10?'feed':phase===11?'raise':'idle'})!;
   const x=95+i%7*203,y=340+Math.floor(i/7)*135;ctx.strokeStyle='#8b9c79';ctx.beginPath();ctx.moveTo(x-65,y);ctx.lineTo(x+65,y);ctx.stroke();paintActorSprite(ctx,f,{x,y},144,f.flip);ctx.fillText(kind+' '+f.phase,x-65,y+30);
  }
  for(const[i,name]of ATLAS_NAMES.entries()){
   const x=100+i%7*203,y=645+Math.floor(i/7)*135,f=loaded.assets[name].frames[0];paintSprite(ctx,f,{x,y},95);ctx.fillStyle='#354831';ctx.font='13px sans-serif';ctx.fillText(name,x-88,y+27);
  }
  el.dataset.ready='true';el.dataset.phase=String(phase);el.dataset.decoded=String(decoded);el.dataset.actors=String(loaded.actors.length);el.dataset.animals=String(loaded.animals.size);el.dataset.atlases=String(ATLAS_NAMES.length);raf=requestAnimationFrame(draw);
 };raf=requestAnimationFrame(draw);return()=>cancelAnimationFrame(raf);},[loaded,decoded]);
 return <main style={{background:'#d8e0cb',fontFamily:'sans-serif'}}><p role="status">{error||`完整图片解码 ${decoded} / 70；${loaded?'人物、动物与场景图集已载入':'正在加载…'}`}</p><canvas ref={canvas} width={1440} height={1080} style={{width:'100%',maxWidth:1440}} aria-label="压缩后全部运行素材与连续动作"/></main>;
}
createRoot(document.getElementById('root')!).render(<Harness/>);
