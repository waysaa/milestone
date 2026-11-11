import {animalProfile} from './animalBehavior';
import type {AnimalState} from './villageRuntime';
import {useEffect,useMemo,useRef} from 'react';
import {useFrame,useLoader} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {NewThing} from './Elements';
import {groundHeight} from './terrain';
import {environmentAt,environmentSpeed} from './environment';
import type {World,WorldElement} from './world';
import {selectAnimalAction} from './animalActions';
import {ANIMAL_HEIGHTS as heights} from './animalMetrics';
import {LivingAnimal} from './LivingAnimal';
type AnimalProps={state:AnimalState;world:World;element:WorldElement;recent:boolean;reducedMotion:boolean;onSelect:()=>void};
export function Animal(props:AnimalProps){return ['duck','rabbit','goose','crane'].includes(props.element.kind)?<LivingAnimal {...props}/>:<SkinnedAnimal {...props}/>;}
function SkinnedAnimal({world,element:e,recent,reducedMotion,onSelect,state}:AnimalProps){
 const source=useLoader(GLTFLoader,`/models/animals/${e.kind}.glb`),root=useRef<THREE.Group>(null);
 const avatar=useMemo(()=>{const scene=clone(source.scene);scene.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(scene),scale=heights[e.kind]/Math.max(.01,bounds.max.y-bounds.min.y),mixer=new THREE.AnimationMixer(scene),actions=new Map(source.animations.map(a=>[a.name,mixer.clipAction(a)]));scene.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=o.receiveShadow=true;const material=(o.material as THREE.MeshStandardMaterial).clone();material.roughness=1;material.metalness=0;if(e.kind==='cow')material.color.set(material.color.r+material.color.g+material.color.b>1?'#bba47d':'#8c795e');if(e.kind==='dog'&&material.color.r+material.color.g+material.color.b>.45)material.color.lerp(new THREE.Color('#b6a282'),.5);o.material=material;}});const head=scene.getObjectByName('Head'),forward=new THREE.Vector3();if(head)head.getWorldPosition(forward).sub(bounds.getCenter(new THREE.Vector3()));const heading=head?Math.atan2(forward.x,forward.z):0;return{scene,mixer,actions,scale,y:-bounds.min.y*scale,heading};},[source,e.kind]);
 const action=useRef(''),lastTime=useRef(state.time);
 useEffect(()=>()=>{avatar.mixer.stopAllAction();avatar.scene.traverse(o=>{if(o instanceof THREE.Mesh)(o.material as THREE.Material).dispose();});},[avatar]);
 useFrame((_,dt)=>{
  const env=environmentAt(world.environment,world.seed),delta=Math.max(0,state.time-lastTime.current);lastTime.current=state.time;
  if(root.current){root.current.position.set(state.x,groundHeight(state.x,state.z,world.seed)+.03,state.z);root.current.rotation.y=state.facing-avatar.heading;}
  const next=selectAnimalAction([...avatar.actions.keys()],{walking:state.walking,night:state.behavior==='rest',feeding:['lower','feed','raise'].includes(state.behavior??'')});
  if(next&&next!==action.current){avatar.actions.get(action.current)?.fadeOut(.25);avatar.actions.get(next)!.reset().setEffectiveTimeScale(.95+(e.variant%20)/100).fadeIn(.25).play();action.current=next;}
  if(!reducedMotion&&delta>0){avatar.mixer.update(delta);if(state.walking){const clip=avatar.actions.get(next!);if(clip){clip.time=(state.gait??0)*clip.getClip().duration;avatar.mixer.update(0);}}}
 });
 return <group ref={root} position={[e.x,groundHeight(e.x,e.z,world.seed)+.03,e.z]} onClick={event=>{event.stopPropagation();onSelect();}}><NewThing born={recent} reducedMotion={reducedMotion}><group scale={avatar.scale} position={[0,avatar.y,0]}><primitive object={avatar.scene} dispose={null}/></group></NewThing></group>;
}
