import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {LivingVillageScene} from '../MainVillageApp';
import {PixelMark} from '../TownHud';
import {setSeason} from '../environment';
import {eraElementCount} from '../eraProgress';
import type {World} from '../world';
import '../styles.css';

function Ancient200Preview(){
 const[world,setWorld]=useState<World>();
 const[error,setError]=useState('');
 const params=new URLSearchParams(location.search);
 const closeView=params.get('overview')==='1'?false:true;

 useEffect(()=>{
  const worker=new Worker(new URL('./ancient200.worker.ts',import.meta.url),{type:'module'});
  worker.onmessage=(event:MessageEvent<{world?:World;error?:string}>)=>{
   if(event.data.error||!event.data.world){
    setError(event.data.error??'暂时无法生成 200 元素远古村落');
   }else{
    const next=event.data.world;
    if(params.has('hour')){next.environment.elapsed=Number(params.get('hour'))/24*1200;next.environment.running=false;}
    if(params.has('weather'))next.environment.weatherOverride=params.get('weather') as World['environment']['weatherOverride'];
    if(params.has('season'))setSeason(next.environment,Number(params.get('season')));
    if(params.has('speed'))next.environment.speed=Number(params.get('speed'));
    if(params.get('flow')==='1')next.environment.running=true;
    if(typeof document!=='undefined')document.title=`远古时代 · ${eraElementCount(next)} 个元素预览`;
    setWorld(next);
   }
   worker.terminate();
  };
  worker.onerror=()=>{
   setError('生成远古村落时出错');
   worker.terminate();
  };
  const seedParam=params.get('seed');
  worker.postMessage({
   theme:params.get('theme')??'plain',
   seed:seedParam!==null&&seedParam!==''?Number(seedParam):undefined,
  });
  return()=>worker.terminate();
 },[]);

 return world
  ?<LivingVillageScene initialWorld={world} initialCloseView={closeView} temporary/>
  :<main className="village-loading" role="status"><PixelMark kind="era"/><p>{error||'正在将远古村落扩充至 200 个元素…'}</p></main>;
}

createRoot(document.getElementById('root')!).render(<Ancient200Preview/>);
