import {scenePointer} from './scenePointer';
import {MainVillageSimulation} from './mainVillageSimulation';
import {Parcel,StoreGoods} from './GoodsView';
import type {Goods} from './goods';
import {memo,useEffect,useMemo,useRef,useState,type RefObject} from 'react';
import {useFrame,useLoader} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
import {appearanceFor,elementName,random,type Activity,type World,type WorldElement} from './world';
import {NewThing} from './Elements';
import {groundHeight} from './Landscape';
import {VillageSimulation,type ResidentState} from './simulation';
import {pathHeight} from './navigation';
import {Canoes} from './Transport';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
type V3=[number,number,number];
const BOX=new THREE.BoxGeometry(1,1,1),ROCK=new THREE.IcosahedronGeometry(1,0),ROUND=new THREE.IcosahedronGeometry(1,1),LOG=new THREE.CylinderGeometry(1,1,1,7);
const JAR=new THREE.LatheGeometry([new THREE.Vector2(.025,0),new THREE.Vector2(.075,.02),new THREE.Vector2(.095,.1),new THREE.Vector2(.055,.18),new THREE.Vector2(.055,.2)],8);
const skins=['#d6ac83','#c69b72','#b8835d','#9d704f','#81543c','#d1a080'],hairs=['#48352b','#6c4b31','#99704b','#382e29','#b8a991','#846e58','#a08766'],cloths=['#ad8d61','#9c8158','#b7a579','#8d916a','#99785c','#b49778','#8c7a60','#b9ad86'];
const materials=new Map<string,THREE.MeshStandardMaterial>();
function mat(color:string){if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:1,flatShading:true}));return materials.get(color)!;}
function Piece({color,at=[0,0,0],size=[1,1,1],turn=[0,0,0],shape='box'}:{color:string;at?:V3;size?:V3;turn?:V3;shape?:'box'|'round'|'rock'|'log'|'jar'}){return <mesh geometry={{box:BOX,round:ROUND,rock:ROCK,log:LOG,jar:JAR}[shape]} material={mat(color)} position={at} scale={size} rotation={turn} castShadow/>;}
function clothColor(look:ReturnType<typeof appearanceFor>){const color=new THREE.Color(cloths[look.cloth]),skin=new THREE.Color(skins[look.skin]);const lum=(c:THREE.Color)=>c.r*.2126+c.g*.7152+c.b*.0722;return Math.abs(lum(color)-lum(skin))<.09?new THREE.Color(lum(skin)>.2?'#76674f':'#c1b58d'):color;}
function skinMaterial(source:THREE.Material,look:ReturnType<typeof appearanceFor>){
 const m=source.clone() as THREE.MeshStandardMaterial;m.roughness=1;m.metalness=0;
 m.onBeforeCompile=s=>{s.uniforms.vSkin={value:new THREE.Color(skins[look.skin])};s.uniforms.vHair={value:new THREE.Color(hairs[look.hair])};s.uniforms.vLeather={value:new THREE.Color(cloths[(look.cloth+3)%cloths.length])};
  s.vertexShader='attribute vec3 _village;\nvarying vec3 vVillageRegion;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvVillageRegion=_village;');
  s.fragmentShader='uniform vec3 vSkin;\nuniform vec3 vHair;\nuniform vec3 vLeather;\nvarying vec3 vVillageRegion;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float lum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
   diffuseColor.rgb=mix(diffuseColor.rgb,vSkin*(.62+lum*.85),vVillageRegion.r);
   diffuseColor.rgb=mix(diffuseColor.rgb,vHair*(.72+lum*1.4),vVillageRegion.g);
   diffuseColor.rgb=mix(diffuseColor.rgb,vLeather*(.58+lum*.9),vVillageRegion.b*.92);
  `);
 };m.customProgramCacheKey=()=> 'ancient-villager-regions-v4';return m;
}
function bindGeometry(original:THREE.SkinnedMesh,g:THREE.BufferGeometry,m:THREE.Material){const mesh=new THREE.SkinnedMesh(g,m);mesh.position.copy(original.position);mesh.quaternion.copy(original.quaternion);mesh.scale.copy(original.scale);mesh.bind(original.skeleton,original.bindMatrix);mesh.castShadow=true;mesh.frustumCulled=false;return mesh;}
function garment(original:THREE.SkinnedMesh,look:ReturnType<typeof appearanceFor>,variant:number){
 const positions:number[]=[],indices:number[]=[],weights:number[]=[],joints:number[]=[],colors:number[]=[],r=random(variant),segments=14;
 const bone=(name:string)=>Math.max(0,original.skeleton.bones.findIndex(b=>b.name===name));const hips=bone('hips'),spine=bone('spine'),chest=bone('chest');
 const hem=[.43,.5,.35,.46][look.garment];const rows=[{y:1.3,x:.16,z:.13},{y:1.18,x:.37,z:.23},{y:.95,x:.39,z:.27},{y:hem,x:look.garment===2?.46:.43,z:.29}];
 const color=clothColor(look);
 rows.forEach((row,j)=>{for(let i=0;i<segments;i++){const a=i/segments*6.28;let y=row.y;if(j===3)y+=Math.sin(a*3+variant)*.038+(r()-.5)*.035;if(look.garment===3&&j===0)y+=Math.cos(a)*.07;positions.push(Math.cos(a)*row.x,y,Math.sin(a)*row.z);const blend=THREE.MathUtils.clamp((y-.66)/.54,0,1);joints.push(blend>.5?chest:spine,hips,0,0);weights.push(blend,1-blend,0,0);const c=color.clone().multiplyScalar(.91+(i%3)*.05);colors.push(c.r,c.g,c.b);}});
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<segments;i++){const a=j*segments+i,b=j*segments+(i+1)%segments,c=(j+1)*segments+i,d=(j+1)*segments+(i+1)%segments;indices.push(a,b,c,b,d,c);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide});return bindGeometry(original,g,m);
}
function tiedHair(original:THREE.SkinnedMesh,look:ReturnType<typeof appearanceFor>,style:number){
 const out:THREE.SkinnedMesh[]=[],head=Math.max(0,original.skeleton.bones.findIndex(b=>b.name==='head'));
 const add=(x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{const g=new THREE.IcosahedronGeometry(1,1);g.scale(sx,sy,sz);g.translate(x,y,z);const n=g.getAttribute('position').count;g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(Array.from({length:n},()=>[head,0,0,0]).flat(),4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(Array.from({length:n},()=>[1,0,0,0]).flat(),4));out.push(bindGeometry(original,g,mat(hairs[look.hair])));};
 if(style===2||style===3)for(const x of(style===3?[-.43,.43]:[.43]))for(let j=0;j<5;j++)add(x+(j%2?-.025:.025),1.59-j*.13,.16,.105-j*.009,.12,.095);
 if(style===5)for(let j=0;j<9;j++){const a=j/9*Math.PI*2;add(Math.cos(a)*.4,2.14+Math.sin(j*2)*.055,Math.sin(a)*.35,.15,.16,.17);}
 if(style===6)add(0,2.13,-.34,.22,.19,.22);
 if(out.length>1){const g=mergeGeometries(out.map(m=>m.geometry))!;out.forEach(m=>m.geometry.dispose());return[bindGeometry(original,g,mat(hairs[look.hair]))];}return out;
}
function paddleClip(source:GLTF){const base=source.animations.find(a=>a.name==='2H_Melee_Idle')!,tracks:THREE.KeyframeTrack[]=[];for(const track of base.tracks){if(!track.name.endsWith('.quaternion')||!/^(upperarm|lowerarm|wrist|hand|spine|chest)/.test(track.name))continue;const times:number[]=[],values:number[]=[],q=new THREE.Quaternion().fromArray(track.values,0),isArm=/^(upperarm|lowerarm)/.test(track.name),amp=isArm?(/r\.quaternion$/.test(track.name)?.35:.23):.065;for(let i=0;i<=12;i++){const phase=i/12*Math.PI*2,axis=isArm?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0),next=q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(axis,Math.sin(phase)*amp));times.push(i/12*1.8);values.push(next.x,next.y,next.z,next.w);}tracks.push(new THREE.QuaternionKeyframeTrack(track.name,times,values));}return new THREE.AnimationClip('Paddle',1.8,tracks);}
function prepareAvatar(source:any,element:WorldElement,hairSource?:GLTF){
 const scene=cloneSkeleton(source.scene),look=appearanceFor(element.variant,element.archetypeId),owned:THREE.Material[]=[],geometries:THREE.BufferGeometry[]=[],cache=new Map<THREE.Material,THREE.Material>();
 scene.traverse(o=>{const mesh=o as THREE.SkinnedMesh;if(!(mesh as any).isMesh)return;mesh.visible=!!mesh.isSkinnedMesh;if(!mesh.visible)return;mesh.castShadow=true;mesh.frustumCulled=false;const make=(m:THREE.Material)=>{if(!cache.has(m)){const next=skinMaterial(m,look);cache.set(m,next);owned.push(next);}return cache.get(m)!;};mesh.material=Array.isArray(mesh.material)?mesh.material.map(make):make(mesh.material);});
 const body=scene.getObjectByName(look.base==='elder'?'Barbarian_Body':'Rogue_Body') as THREE.SkinnedMesh;
 if(body){const coat=garment(body,look,element.variant);body.visible=false;body.parent!.add(coat);geometries.push(coat.geometry);owned.push(coat.material as THREE.Material);}
 const head=scene.getObjectByName(look.base==='elder'?'Barbarian_Head':'Rogue_Head') as THREE.SkinnedMesh;
 if(head){const g=head.geometry.clone(),p=g.getAttribute('position'),region=g.getAttribute('_village');for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(region?.getY(i)>.5){if(look.base==='young'){if(look.hairstyle===1&&y<1.6)y=1.5+(y-1.5)*.16;if([0,3,5,6].includes(look.hairstyle)&&y<1.78){y=1.7+(y-1.7)*.13;x*=.88;z*=.8;}if(look.hairstyle===2&&y<1.65){x*=.58;z-=.14;}if(look.hairstyle===4){x*=1.2;z*=1.14;if(y>1.85)y+=(y-1.85)*.18+Math.sin(x*19+z*17)*.025;}}else if(y<1.6){if(look.hairstyle===7||look.hairstyle===8)y=1.58+(y-1.58)*.38;else y=1.6+(y-1.6)*1.15;}}x*=look.head;y=1.65+(y-1.65)*look.head;p.setXYZ(i,x,y,z);}g.computeVertexNormals();head.geometry=g;geometries.push(g);for(const bun of tiedHair(head,look,look.hairstyle)){head.parent!.add(bun);geometries.push(bun.geometry);}}

 if(head&&look.archetype===8&&hairSource){const donor=hairSource.scene.getObjectByName('Rogue_Head') as THREE.SkinnedMesh;const g=donor.geometry.clone(),region=g.getAttribute('_village'),p=g.getAttribute('position'),index=g.index,triangles:number[]=[];for(let i=0;i<(index?.count??p.count);i+=3){const ids=[0,1,2].map(j=>index?index.getX(i+j):i+j);if(ids.every(j=>region.getY(j)>.5))triangles.push(...ids);}g.setIndex(triangles);const joints=g.getAttribute('skinIndex');for(let i=0;i<joints.count;i++)for(let j=0;j<4;j++){const name=donor.skeleton.bones[joints.getComponent(i,j)]?.name;const next=head.skeleton.bones.findIndex(b=>b.name===name);joints.setComponent(i,j,Math.max(0,next));}for(let i=0;i<p.count;i++){const y=p.getY(i);p.setXYZ(i,p.getX(i)*look.head,y<1.78?1.7+(y-1.7)*.13:y,p.getZ(i)*look.head);}g.computeVertexNormals();const hair=bindGeometry(head,g,mat(hairs[look.hair]));head.parent!.add(hair);geometries.push(g);}

 scene.updateMatrixWorld(true);const bounds=new THREE.Box3();scene.traverse(o=>{if((o as THREE.SkinnedMesh).isSkinnedMesh&&o.visible)bounds.expandByObject(o,true);});const s=look.height/Math.max(.1,bounds.max.y-bounds.min.y);scene.scale.set(s*look.width,s,s*.97);scene.position.y=-bounds.min.y*s;
 const mixer=new THREE.AnimationMixer(scene),actions=new Map<string,THREE.AnimationAction>();const arm=/^(upperarm|lowerarm|wrist|hand|handslot|elbowIK|handIK)/;
 for(const original of source.animations as THREE.AnimationClip[]){actions.set(original.name,mixer.clipAction(original));if(original.name.startsWith('Walking_'))actions.set(original.name+'_Carry',mixer.clipAction(new THREE.AnimationClip(original.name+'_Carry',original.duration,original.tracks.filter(t=>!arm.test(t.name)))));}
 const seated=source.animations.find((a:THREE.AnimationClip)=>a.name==='Sit_Chair_Idle');actions.set('Sit_Paddle_Base',mixer.clipAction(new THREE.AnimationClip('Sit_Paddle_Base',seated.duration,seated.tracks.filter((t:THREE.KeyframeTrack)=>!arm.test(t.name)))));
 actions.set('Paddle',mixer.clipAction(paddleClip(source)));
 const p=source.animations.find((a:THREE.AnimationClip)=>a.name==='2H_Melee_Idle');actions.set('carryArms',mixer.clipAction(new THREE.AnimationClip('carryArms',p.duration,p.tracks.filter((t:THREE.KeyframeTrack)=>arm.test(t.name)))));

 return{scene,mixer,actions,owned,geometries,right:scene.getObjectByName('handslotr'),left:scene.getObjectByName('handslotl'),look};
}
const Villager=memo(function Villager({element,source,seed,recent,reducedMotion,onSelect,state,hairSource,world,simulation}:{simulation:VillageSimulation;world:World;hairSource:GLTF;element:WorldElement;state:ResidentState;source:GLTF;seed:number;recent:string|null;reducedMotion:boolean;onSelect:(a:string,b:string,id?:string)=>void}){
 const avatar=useMemo(()=>prepareAvatar(source,element,hairSource),[source,hairSource,element.id,element.variant,element.archetypeId]);
 const root=useRef<THREE.Group>(null),held=useRef<THREE.Group>(null),drops=useRef<THREE.Group>(null),fishingLine=useRef<THREE.Mesh>(null),current=useRef<THREE.AnimationAction|null>(null),carry=useRef<THREE.AnimationAction|null>(null),turn=useRef(0),right=useMemo(()=>new THREE.Vector3(),[]),left=useMemo(()=>new THREE.Vector3(),[]);
 const[activity,setActivity]=useState(element.activity??'rest'),shown=useRef<Activity>(element.activity??'rest'),[aboard,setAboard]=useState(false),[paddler,setPaddler]=useState(false),paddle=useRef<THREE.AnimationAction|null>(null),screen=useMemo(()=>new THREE.Vector3(),[]);
 const [cargo,setCargo]=useState<Goods|undefined>(state.cargo?.kind);
 const motionTime=useRef(0),lastSharedTime=useRef<number|undefined>(undefined);
 const phase=element.variant%997/71,baseY=groundHeight(element.x,element.z,seed)+.04;
 useEffect(()=>()=>{avatar.mixer.stopAllAction();current.current=null;carry.current=null;avatar.owned.forEach(m=>m.dispose());avatar.geometries.forEach(g=>g.dispose());},[avatar]);
 useFrame(({camera},delta)=>{
  if(!root.current)return;const shared=simulation.time,dt=reducedMotion||lastSharedTime.current===undefined?0:Math.max(0,shared-lastSharedTime.current);lastSharedTime.current=shared;motionTime.current=shared;const t=shared+phase;
  if(cargo!==state.cargo?.kind)setCargo(state.cargo?.kind);
  if(aboard!==state.seated)setAboard(state.seated);if(paddler!==state.paddling)setPaddler(state.paddling);
  const activityAliases:Partial<Record<Activity,Activity>>={angle:'fish',net:'weave',prepareFish:'hang',sortShells:'wash',crack:'chop',press:'grind',knead:'grind',brew:'cook',milk:'rest',strain:'water',mixSalve:'pottery',braid:'weave',carve:'chop',haft:'rope',split:'chop',fold:'weave',mold:'pottery',mixDaub:'plant',assemble:'rope',waitBoat:'rest'};
  const working=activityAliases[state.activity]??state.activity,motion:Activity=state.seated?(working==='fish'&&!state.paddling?'fish':'rest'):state.mode==='travel'||state.mode==='board'||state.mode==='land'?(state.activity==='carry'?'carry':'walk'):state.mode==='greet'||state.mode==='chat'||state.mode==='visit'?'chat':state.mode==='rest'||state.mode==='wait'?'rest':working;
  if(shown.current!==motion){shown.current=motion;setActivity(motion);}
  root.current.position.set(state.x-element.x,(state.y??pathHeight(state,seed,world.bridges))-baseY,state.z-element.z);
  const d=Math.atan2(Math.sin(state.facing-turn.current),Math.cos(state.facing-turn.current));turn.current+=d*(reducedMotion?1:1-Math.exp(-dt*9));root.current.rotation.y=turn.current;
  screen.set(state.x,(state.y??pathHeight(state,seed,world.bridges))+.7,state.z).applyAxisAngle(new THREE.Vector3(0,1,0),-.16);screen.y+=.1;screen.project(camera);root.current.visible=!state.inside&&Math.abs(screen.x)<1.2&&Math.abs(screen.y)<1.2;if(!root.current.visible)return;
  let name='Idle',speed=state.speed,time=0,once=false;
  if(state.seated)name=state.paddling?'Sit_Paddle_Base':'Sit_Chair_Idle';
  else if(state.mode==='wait')name='Idle';
  else if(motion==='walk'||motion==='carry')name=motion==='carry'?'Walking_B_Carry':element.variant%2?'Walking_A':'Walking_C';
  else if(motion==='rest')name=element.variant%4===0?'Lie_Idle':'Sit_Floor_Idle';
  else if(state.mode==='greet')name='Use_Item';
  else if(state.mode==='chat')name=t%3>.9?'Idle':'Interact';
  else if(motion==='fish')name='2H_Melee_Idle';
  else{const work=({plant:'PickUp',harvest:'PickUp',pottery:'Interact',weave:'Interact',water:'Use_Item',cook:'Use_Item',sow:'Throw',chop:'1H_Melee_Attack_Chop',celebrate:'Cheer',wash:'PickUp',hang:'Use_Item',feed:'Throw',grind:'Interact',bake:'Use_Item',smoke:'Use_Item',rope:'Interact'} as Record<string,string>)[motion]??'Interact';const action=avatar.actions.get(work),duration=(action?.getClip().duration??1.5)/speed,rest=.5+(element.variant%8)*.1,p=t%(rest+duration);if(p>rest){name=work;time=(p-rest)*speed;once=true;}}
  const action=avatar.actions.get(name)??avatar.actions.get('Idle');
  if(action&&current.current!==action){current.current?.fadeOut(.24);action.reset().setEffectiveWeight(1).setEffectiveTimeScale(speed).setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,once?1:Infinity);action.clampWhenFinished=once;action.time=time||(once?0:phase%action.getClip().duration);action.fadeIn(.24).play();current.current=action;}
  if(motion==='carry'&&!carry.current){const a=avatar.actions.get('carryArms');if(a){a.setEffectiveWeight(1).play();carry.current=a;}}
  if(motion!=='carry'&&carry.current){carry.current.stop();carry.current=null;}
  if(state.paddling){if(!paddle.current){paddle.current=avatar.actions.get('Paddle')!;paddle.current.reset().setEffectiveWeight(1).play();}paddle.current.time=t%1.8;}else if(paddle.current){paddle.current.stop();paddle.current=null;}
  if(reducedMotion){if(action){action.fadeIn(0);action.time=once?time:.4%action.getClip().duration;}avatar.mixer.update(0);}else avatar.mixer.update(dt);
  if(avatar.right&&avatar.left&&held.current){root.current.updateWorldMatrix(true,true);avatar.right.getWorldPosition(right);held.current.parent!.worldToLocal(right);avatar.left.getWorldPosition(left);held.current.parent!.worldToLocal(left);if(state.paddling){held.current.rotation.set(Math.sin(t/1.8*6.28)*.45,0,1.3+Math.cos(t/1.8*6.28)*.3);}else held.current.rotation.set(0,0,0);if(activity==='carry')held.current.position.copy(right).add(left).multiplyScalar(.5);else held.current.position.copy(right);if(activity==='fish'&&fishingLine.current){const length=Math.max(.12,right.y+.14+baseY-.025);fishingLine.current.position.y=.14-length/2;fishingLine.current.scale.y=length;}}
  if(drops.current)drops.current.children.forEach((p,i)=>{const f=(t*.9+i*.17)%1;if(activity==='water'){p.position.set(right.x+.08,Math.max(.025,right.y-f*.43),right.z+.06+f*.1);p.scale.setScalar(reducedMotion?0:.012);}else{p.position.set(Math.sin(i*4)*f*.5,.12+Math.sin(f*Math.PI)*.28,.25+f*.6);p.scale.setScalar(reducedMotion?0:.013*(1-f));}});
 });
 const work=['pottery','weave','chop','grind','rope'].includes(activity);
 return <group position={[element.x,baseY,element.z]} rotation={[0,0,0]} {...scenePointer} onClick={e=>{e.stopPropagation();onSelect(state.marketStallId?`${elementName(element).split(' · ')[0]} · 集市摊主`:elementName({...element,activity:state.activity}),state.taskLabel??'这位村民有自己的居所，会沿小径劳作、休息，也会与伙伴打招呼。',element.id);}}>
  <group ref={root}>
   <NewThing born={recent===element.id} reducedMotion={reducedMotion}>
    <primitive object={avatar.scene} dispose={null}/>
    {(!aboard||activity==='fish')&&['carry','water','fish','harvest','chop','cook','wash','hang','feed','bake','smoke'].includes(activity)&&<group ref={held}>
     {cargo&&activity==='carry'?<Parcel kind={cargo} scale={1.7}/>:activity==='wash'||activity==='hang'?<Piece color="#d7c9ae" size={[.17,.025,.14]} turn={[0,0,.3]}/>:activity==='cook'||activity==='bake'||activity==='smoke'?<Piece color="#846f47" shape="log" at={[0,.125,.5]} size={[.009,1.03,.009]} turn={[1.325,0,0]}/>:activity==='chop'?<Piece color="#989a87" shape="rock" size={[.065,.055,.055]}/>:activity==='water'?<group rotation={[0,0,-.4]}><Piece color="#b48968" shape="jar" size={[.8,.8,.8]}/></group>:activity==='fish'?<><Piece color="#8d764c" shape="log" at={[0,.07,.4]} size={[.008,.82,.008]} turn={[1.4,0,0]}/><mesh ref={fishingLine} geometry={LOG} material={mat('#b8aa83')} position={[0,0,.8]} scale={[.0018,1,.0018]}/></>:activity==='carry'&&!state.tripId&&element.variant%3===0?<>{[0,1,2].map(i=><Piece key={i} color="#94744e" shape="log" at={[0,(i-1)*.04,0]} size={[.034,.43,.034]} turn={[0,0,Math.PI/2]}/>)}</>:<><Piece color="#b7a16e" shape="jar" size={[.85,.6,.85]}/><Piece color="#8c9e60" shape="round" at={[0,.12,0]} size={[.08,.07,.075]}/></>}
    </group>}
    {!aboard&&['water','sow'].includes(activity)&&<group ref={drops}>{Array.from({length:7},(_,i)=><mesh key={i} geometry={ROUND} material={mat(activity==='water'?'#a8cbc0':'#e2cf9a')}/>)}</group>}
   {aboard&&paddler&&<group ref={held}><Piece color="#9d7c50" shape="log" at={[0,-.08,0]} size={[.014,.8,.014]}/><Piece color="#ad8a58" shape="round" at={[0,-.58,0]} size={[.085,.17,.03]}/></group>}
   {!aboard&&work&&<group position={[0,0,.43]}><Piece color="#a89f83" shape="rock" at={[0,.12,0]} size={[.25,.15,.2]}/>{activity==='pottery'?<Piece color="#bd9472" shape="jar" at={[0,.21,0]} size={[.7,.7,.7]}/>:activity==='weave'?<Piece color="#b29c67" shape="jar" at={[0,.2,0]} size={[.8,.55,.8]}/>:<Piece color="#d0c4a2" shape="rock" at={[0,.25,0]} size={[.12,.09,.08]}/>}</group>}
   {!aboard&&state.mode!=='wait'&&activity==='rest'&&<Piece color="#b2a476" at={[0,.006,.2]} size={[.6,.014,.8]}/>}
   </NewThing>
  </group>
 </group>;
});
export function Residents({world,recent,reducedMotion,onSelect,speechLayer,journeyStatus,simulation}:{simulation:VillageSimulation;journeyStatus:RefObject<HTMLDivElement|null>;world:World;recent:string[];reducedMotion:boolean;onSelect:(a:string,b:string,id?:string)=>void;speechLayer:RefObject<HTMLDivElement|null>}){
 const models=useLoader(GLTFLoader,['/models/villagers/barbarian.glb?v=living3','/models/villagers/rogue.glb?v=living3']);
 const bubbles=useRef(new Map<string,HTMLDivElement>()),pos=useMemo(()=>new THREE.Vector3(),[]);
 useEffect(()=>{const layer=speechLayer.current;if(!layer)return;for(const e of world.elements.filter(e=>e.kind==='person'))if(!bubbles.current.has(e.id)){const bubble=document.createElement('div');bubble.className='speech-bubble';bubble.setAttribute('role','img');bubble.setAttribute('aria-label','村民正在交谈');for(let i=0;i<3;i++)bubble.appendChild(document.createElement('i'));layer.appendChild(bubble);bubbles.current.set(e.id,bubble);}},[world.elements,speechLayer]);
 useEffect(()=>()=>{for(const el of bubbles.current.values())el.remove();bubbles.current.clear();},[simulation]);
 useFrame(({camera,size})=>{const status=journeyStatus.current;if(status){const trip=[...simulation.journeys.values()].sort((a,b)=>Number(b.purpose==='pioneer')-Number(a.purpose==='pioneer'))[0];if(!trip)status.style.display='none';else{const actor=simulation.actors.get(trip.actors[0])!,destination=world.settlements.find(v=>v.id===(trip.phase==='return'?trip.from:trip.to))!.name,verb=trip.phase==='visit'?'正在拜访':trip.phase==='return'?'正在返回':actor.mode==='sail'?'正划舟前往':actor.mode==='board'?'正登舟前往':actor.mode==='land'?'正靠岸抵达':'正沿小径前往',value=`${trip.purpose==='pioneer'?'开拓新家':'聚落往来'}\n${trip.actors.length}人${verb}${destination}`;status.style.display='block';if(status.textContent!==value)status.textContent=value;}}for(const[id,el]of bubbles.current){const actor=simulation.actors.get(id)!;const visible=(actor.mode==='chat'||actor.mode==='greet')&&!!actor.socialUntil;el.style.display=visible?'flex':'none';if(visible){pos.set(actor.x,groundHeight(actor.x,actor.z,world.seed)+1.18,actor.z).applyAxisAngle(new THREE.Vector3(0,1,0),-.16);pos.y+=.1;pos.project(camera);el.style.left=`${(pos.x*.5+.5)*size.width}px`;el.style.top=`${(-pos.y*.5+.5)*size.height}px`;el.style.visibility=Math.abs(pos.x)<1.1&&Math.abs(pos.y)<1.1?'visible':'hidden';}}},-1);
 return <group>{simulation instanceof MainVillageSimulation&&<StoreGoods simulation={simulation}/>}<Canoes simulation={simulation} reducedMotion={reducedMotion} onSelect={onSelect}/>{world.elements.filter(e=>e.kind==='person').map(e=><Villager simulation={simulation} world={world} key={e.id} element={e} state={simulation.actors.get(e.id)!} hairSource={models[1]} source={models[appearanceFor(e.variant,e.archetypeId).base==='elder'?0:1]} seed={world.seed} recent={recent.includes(e.id)?e.id:null} reducedMotion={reducedMotion} onSelect={onSelect}/>)}</group>;
}
