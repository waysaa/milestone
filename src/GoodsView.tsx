import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {Sculpt,ART_MATERIAL} from './art';
import {groundHeight} from './terrain';
import {MainVillageSimulation} from './mainVillageSimulation';
import type {Goods} from './goods';
const cache=new Map<Goods,THREE.BufferGeometry>();
function goodsGeometry(kind:Goods){
 if(cache.has(kind))return cache.get(kind)!;const b=new Sculpt();
 if(kind==='water'){b.jar(0,0,1.05,'#ba9171');b.log('#83b7b1',[0,.4,0],[.08,.008,.08]);}
 else if(kind==='pottery'){b.jar(-.09,0,.72).jar(.12,.04,.55);}
 else if(kind==='cloth'||kind==='fiber'){for(let i=0;i<3;i++)b.log(kind==='cloth'?'#c1aa87':'#a6a078',[-.1+i*.1,.12,0],[.055,.3,.055],[Math.PI/2,0,0]);b.beam([-.16,.16,0],[.16,.16,0],.012,'#7d6e4a');}
 else if(kind==='tools'){b.basket(0,0,.7);b.beam([-.08,.08,0],[.06,.38,0],.022);b.rock('#969f96',[.07,.34,0],[.09,.04,.055]);}
 else if(kind==='clay'){b.basket(0,0,.7);for(let i=0;i<3;i++)b.rock('#a47c63',[(i-1)*.07,.21,0],[.075,.055,.07]);}
 else if(kind==='basket'){b.basket(0,0,.85);}
 else if(kind==='wood'){for(let i=0;i<5;i++)b.log(i%2?'#7f614c':'#aa8c6a',[(i%3-1)*.065,.08+Math.floor(i/3)*.07,0],[.04,.36,.04],[Math.PI/2,0,.1]);}
 else if(kind==='stone'||kind==='charcoal'){b.basket(0,0,.75);for(let i=0;i<4;i++)b.rock(kind==='stone'?'#9da9a9':'#4e5354',[(i%2-.5)*.11,.24+Math.floor(i/2)*.05,0],[.075,.06,.07]);}
 else if(kind==='pigment'||kind==='salt'){b.jar(0,0,.75);b.rock(kind==='pigment'?'#b66e52':'#e0dece',[0,.3,0],[.1,.02,.1]);}
 else if(kind==='honey'||kind==='drink'){b.jar(0,0,.9,kind==='honey'?'#d4cbb4':'#9c6b50');b.rock(kind==='honey'?'#c69240':'#708d5d',[0,.37,0],[.07,.02,.07]);}
 else if(kind==='rope'){for(let i=0;i<20;i++){const a=i/20*Math.PI*2,bb=(i+1)/20*Math.PI*2;b.beam([Math.cos(a)*.13,.06,Math.sin(a)*.13],[Math.cos(bb)*.13,.06,Math.sin(bb)*.13],.025,'#a1a37c');}}
 else if(kind==='hide'||kind==='mat'){for(let i=0;i<3;i++)b.box(kind==='hide'?'#c6af92':'#8d9d79',[-.02,.05+i*.035,0],[.28,.035,.3]);b.beam([-.15,.15,0],[.15,.15,0],.012,'#786c50');}
 else{
  b.basket(0,0,.85);
  if(kind==='fish')for(let i=0;i<3;i++){const x=(i-1)*.075;b.rock('#8caaa5',[x,.29,0],[.035,.04,.16],[0,.15*i,0]);b.triangle([x,.3,.14],[x-.055,.31,.21],[x+.055,.31,.21],'#799f9b');}
  else if(kind==='grain'||kind==='flour'){for(let i=0;i<7;i++){const a=i*2.4;b.ball('#d1b372',[Math.cos(a)*.09,.25+(i%2)*.018,Math.sin(a)*.09],[.065,.035,.05]);}if(kind==='grain')for(let i=0;i<4;i++)b.beam([-.07+i*.04,.2,0],[-.07+i*.04,.46,0],.008,'#c4b17a');}
  else if(kind==='meal'){for(let i=0;i<3;i++)b.ball('#c99c63',[(i-1)*.07,.28,0],[.075,.045,.065]);}
  else if(kind==='fruit'){for(let i=0;i<3;i++)b.ball(i%2?'#a5b56b':'#bc6454',[(i-1)*.08,.27,0],[.07,.075,.07]);}
  else if(kind==='nuts'){for(let i=0;i<5;i++)b.ball('#a47b51',[Math.cos(i*2.4)*.08,.27,Math.sin(i*2.4)*.08],[.045,.04,.04]);}
  else if(kind==='mushrooms'){for(let i=0;i<3;i++){const x=(i-1)*.08;b.beam([x,.2,0],[x,.3,0],.025,'#d9c9ac');b.ball('#ad9273',[x,.32,0],[.075,.035,.065]);}}
  else for(let i=0;i<4;i++)b.ball(i%2?'#8ba36c':'#b99963',[Math.cos(i*2.4)*.08,.27,Math.sin(i*2.4)*.08],[.07,.055,.065]);
 }
 const g=b.finish();cache.set(kind,g);return g;
}
export function Parcel({kind,scale=1}:{kind:Goods;scale?:number}){return <mesh geometry={goodsGeometry(kind)} material={ART_MATERIAL} scale={scale} castShadow receiveShadow/>;}
export function StoreGoods({simulation}:{simulation:MainVillageSimulation}){
 const refs=useRef(new Map<string,THREE.Group>()),nodes=useMemo(()=>[
  {id:'main-granary',kind:'grain' as Goods},{id:'main-granary',kind:'vegetables' as Goods},{id:'grain-field',kind:'grain' as Goods},{id:'vegetable-field',kind:'vegetables' as Goods},{id:'main-dock',kind:'fish' as Goods},{id:'main-fire',kind:'meal' as Goods},
  ...simulation.world.elements.filter(e=>e.kind==='granary'&&e.id!=='main-granary').map(e=>({id:e.id,kind:'grain' as Goods})),
  ...simulation.world.elements.filter(e=>e.kind==='shelter').map(e=>({id:e.id,kind:'meal' as Goods}))
 ],[simulation,simulation.world.elements]);
 useFrame(()=>{for(const [key,group]of refs.current){const [id,kind,index]=key.split('/'),amount=simulation.stock(id,kind as Goods);group.visible=amount>Number(index)*2;}});
 return <>{nodes.map(({id,kind},n)=>{const e=simulation.world.elements.find(e=>e.id===id),point=e?.access??simulation.waterway.dock.land,angle=e?.rotation??0,x=point.x+Math.cos(angle)*.48,z=point.z-Math.sin(angle)*.48;return <group key={id+kind} position={[x,groundHeight(x,z,simulation.world.seed)+.025,z]} rotation={[0,angle,0]}>{Array.from({length:4},(_,i)=><group key={i} ref={el=>{if(el)refs.current.set(id+'/'+kind+'/'+i,el);else refs.current.delete(id+'/'+kind+'/'+i);}} position={[(i%2)*.3+(n===1?.6:0),Math.floor(i/2)*.24,0]}><Parcel kind={kind} scale={.75}/></group>)}</group>;})}</>;
}
export function BoatGoods({boat}:{boat:{cargo?:{kind:Goods;amount:number}}}){const ref=useRef<THREE.Group>(null);useFrame(()=>{if(ref.current)ref.current.visible=!!boat.cargo;});return <group ref={ref} position={[0,.14,.7]}><Parcel kind="fish" scale={.75}/></group>;}
