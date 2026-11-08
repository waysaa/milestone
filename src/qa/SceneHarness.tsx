import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {LivingVillageScene} from '../MainVillageApp';
import type {VisualStyle} from '../visualStyle';
import {setSeason} from '../environment';
import type {World} from '../world';
import '../styles.css';
const params=new URLSearchParams(location.search),theme=params.get('theme')??'plain',stage=params.get('stage')??'initial';
if(!['plain','valley','wetland'].includes(theme)||!['initial','600'].includes(stage))throw Error('Unknown QA fixture');
const world:World=await(await fetch(`/tests/fixtures/village-expansion-2026-11-08/${theme}-${stage}.json`)).json();
if(params.has('hour')){world.environment.elapsed=Number(params.get('hour'))/24*1200;world.environment.running=false;}
if(params.has('weather'))world.environment.weatherOverride=params.get('weather') as any;
if(params.has('season'))setSeason(world.environment,Number(params.get('season')));
if(params.get('flow')==='1')world.environment.running=!params.has('record');
if(params.has('speed'))world.environment.speed=Number(params.get('speed'));
function Harness(){const[style,setStyle]=useState<VisualStyle>('pixel'),[recording,setRecording]=useState(false),[video,setVideo]=useState('');const record=()=>{if(params.get('flow')==='1'){world.environment.elapsed=Number(params.get('hour')??16.5)/24*1200;world.environment.running=true;}const canvas=document.querySelector('canvas')!,chunks:BlobPart[]=[],stream=canvas.captureStream(30),recorder=new MediaRecorder(stream,{mimeType:'video/webm'});recorder.ondataavailable=e=>chunks.push(e.data);recorder.onstop=()=>{const reader=new FileReader();reader.onload=()=>{setVideo(String(reader.result));setRecording(false);};reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));stream.getTracks().forEach(track=>track.stop());};setRecording(true);setVideo('');recorder.start();setTimeout(()=>recorder.stop(),12000);};return <><LivingVillageScene visualStyle={style} setVisualStyle={setStyle} initialWorld={world} temporary/>{params.has('record')&&<div style={{position:'fixed',left:12,top:110,zIndex:100,opacity:recording?0:1}}><button onClick={record} disabled={recording}>录制 12 秒</button>{video&&<a href={video} download={'village-'+theme+'.webm'}>下载检查录像</a>}</div>}</>;}
createRoot(document.getElementById('root')!).render(<Harness/>);
