import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {LivingVillageScene} from '../MainVillageApp';
import type {World} from '../world';
import '../styles.css';
const params=new URLSearchParams(location.search);
function Harness(){const[world,setWorld]=useState<World>(),[error,setError]=useState('');useEffect(()=>{const worker=new Worker(new URL('./gardenAudit.worker.ts',import.meta.url),{type:'module'});worker.onmessage=e=>{if(e.data.error)setError(e.data.error);else{const w=e.data.world as World;w.environment.elapsed=Number(params.get('hour')??12)/24*1200;w.environment.running=params.get('flow')==='1';w.environment.weatherOverride=(params.get('weather')??'clear') as any;w.environment.speed=Number(params.get('speed')??1);setWorld(w);}worker.terminate();};worker.postMessage({seed:Number(params.get('seed')??1200008016),stage:Number(params.get('stage')??96),companion:params.get('companion')==='1'});return()=>worker.terminate();},[]);return world?<LivingVillageScene initialWorld={world} temporary/>:<p role="status">{error||'正在准备独立检查场景，不写入实际存档…'}</p>;}
createRoot(document.getElementById('root')!).render(<Harness/>);
