import {scenePointer} from './scenePointer';
import {useMemo} from 'react';
import {expansionGeometry} from './ExpansionModels';
import {STALL_DESIGNS,type StallKind} from './marketCatalog';
import {ART_MATERIAL} from './art';
import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type * as THREE from 'three';
import {Part} from './Landscape';
import {Parcel} from './GoodsView';
import {NewThing} from './Elements';
import {groundHeight} from './terrain';
import {MARKET_GOODS,MARKET_NAMES,marketsFor,type MarketStall} from './markets';
import type {World} from './world';
import type {Goods} from './goods';
import type {VillageSimulation} from './simulation';

function StallStructure({stall}:{stall:MarketStall}){
 const variant=stall.variant%3,geometry=useMemo(()=>{const spec=STALL_DESIGNS[stall.kind as StallKind];if(!spec)return;return expansionGeometry({...stall,kind:spec.elementKind,model:0,settlementId:'',districtId:'',createdAt:0});},[stall.kind,stall.variant]);
 if(geometry)return <mesh geometry={geometry} material={ART_MATERIAL} castShadow receiveShadow/>;
 return <group>
  {[-1,1].flatMap(side=>[-1,1].map(end=><Part key={`${side}:${end}`} color={side>0?'#8e724d':'#a38959'} at={[side*.62,.55,end*.33]} size={[.055,1.12,.055]} turn={[end*.025,0,side*.025]} shape="cylinder"/>))}
  <Part color="#a58a57" at={[0,.43,.22]} size={[1.28,.075,.42]}/>
  {Array.from({length:9},(_,i)=><Part key={i} color={i%3===0?'#ba9e67':'#9c8054'} at={[-.71+i*.177,1.16+Math.sin(i*3+variant)*.025,-.05]} size={[.036,.94,.036]} turn={[-Math.PI/2-.11,0,.035*Math.sin(i)]} shape="cylinder"/>)}
  {Array.from({length:12},(_,i)=><Part key={`reed-${i}`} color={i%2?'#baa26c':'#ab915c'} at={[-.7+i*.126,1.17+(i%3)*.008,-.08]} size={[.03,.77+(i%4)*.045,.03]} turn={[-Math.PI/2-.1,.04*Math.sin(i),.025]} shape="cylinder"/>)}
  <Part color="#8c724a" at={[0,1.12,-.36]} size={[.045,1.48,.045]} shape="cylinder" turn={[0,0,Math.PI/2]}/>
  <Part color="#9b8052" at={[0,1.05,.4]} size={[.05,1.5,.05]} shape="cylinder" turn={[0,0,Math.PI/2]}/>
  {stall.kind==='textiles'&&[-1,0,1].map((i)=><Part key={`cloth-${i}`} color={['#bcaa83','#c9bc94','#ad9b7c'][i+1]} at={[i*.29,.77,-.32]} size={[.24,.48,.025]} turn={[0,0,i*.055]}/>)}
  {stall.kind==='pottery'&&<><Part color="#aa8b61" at={[-.57,.75,-.15]} size={[.06,.58,.06]} shape="cylinder"/><Part color="#9f8359" at={[-.23,.59,-.2]} size={[.7,.06,.22]}/></>}
  {stall.kind==='tools'&&[-1,0,1].map(i=><Part key={`rack-${i}`} color="#8e7952" at={[i*.3,.79,-.31]} size={[.025,.48,.025]} turn={[0,0,.12*i]} shape="cylinder"/>)}
  {stall.kind==='food'&&[-1,1].map(i=><Part key={`mat-${i}`} color={i>0?'#a78b55':'#b39a63'} at={[i*.29,.025,.54]} size={[.38,.025,.29]}/>)}
 </group>;
}

/** New civic facilities use the same saved parcels and live goods in both renderers. */
export function MarketView({world,simulation,onSelect,recent=null,reducedMotion=false}:{world:World;simulation:VillageSimulation;onSelect?:(title:string,detail:string,id?:string)=>void;recent?:string|null;reducedMotion?:boolean}){
 const refs=useRef(new Map<string,THREE.Group>()),markets=marketsFor(world);
 useFrame(()=>{const stocks=simulation.marketStocks;for(const [key,group]of refs.current){const [id,kind]=key.split('/');group.visible=(stocks.get(id)?.[kind as Goods]??0)>0;}});
 const event=world.events.find(e=>e.id===recent);
 return <>{markets.map(m=><group key={m.id}>
  {m.stalls.map(stall=><group key={stall.id} position={[stall.x,groundHeight(stall.x,stall.z,world.seed)+.035,stall.z]} rotation={[0,stall.rotation,0]} {...scenePointer} onClick={e=>{e.stopPropagation();const stock=simulation.marketStocks.get(stall.id),amount=Object.values(stock??{}).reduce((n,v)=>n+(v??0),0);onSelect?.(MARKET_NAMES[stall.kind],`${world.settlements.find(s=>s.id===m.settlementId)?.name??'村落'}的以物易物处 · 当前 ${amount} 份货物。村民从田地与作坊送货，在这里交换后带回家。`,stall.id);}}>
   <NewThing born={!!event&&event.elementIds.includes(stall.id)} reducedMotion={reducedMotion}><StallStructure stall={stall}/></NewThing>
   {MARKET_GOODS[stall.kind].map((kind,i)=><group key={kind} ref={el=>{if(el)refs.current.set(`${stall.id}/${kind}`,el);else refs.current.delete(`${stall.id}/${kind}`);}} position={[-.43+(i%3)*.3,i<3?.48:.04,i<3?.19:.62]}><Parcel kind={kind} scale={.55}/></group>)}
  </group>)}
 </group>)}</>;
}
