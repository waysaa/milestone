import {scenePointer} from './scenePointer';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {loadPixelAnimals,getAnimalFrame,type PixelAnimals} from './pixelAnimals';
import {groundHeight} from './terrain';
import {environmentAt} from './environment';
import type {AnimalState} from './villageRuntime';
import type {World,WorldElement} from './world';

/** Complete authored multi-view frames; the retained ten skinned animals are unchanged. */
export function LivingAnimal({world,element:e,state,reducedMotion,onSelect}:{world:World;element:WorldElement;state:AnimalState;reducedMotion:boolean;onSelect:()=>void}){
 const[animals,setAnimals]=useState<PixelAnimals|null>(null),sprite=useRef<THREE.Sprite>(null);
 useEffect(()=>{let active=true;loadPixelAnimals().then(value=>{if(active)setAnimals(value);});return()=>{active=false;};},[]);
 const texture=useMemo(()=>{if(!animals)return null;const source=animals.get(e.kind);if(!source)return null;const t=new THREE.CanvasTexture(source.image as HTMLCanvasElement);t.magFilter=t.minFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;return t;},[animals,e.kind]);
 useEffect(()=>()=>texture?.dispose(),[texture]);
 useFrame(()=>{
  if(!animals||!sprite.current||!texture)return;const env=environmentAt(world.environment,world.seed),frame=getAnimalFrame(animals,{kind:e.kind,facing:state.facing,time:state.time,walking:state.walking,seed:e.variant,reducedMotion,night:env.night,feeding:state.step%3===0,behavior:state.behavior,actionTime:state.actionTime,gait:state.gait});if(!frame)return;
  const image=frame.image as HTMLCanvasElement;texture.repeat.set((frame.flip?-1:1)*frame.w/image.width,frame.h/image.height);texture.offset.set((frame.flip?frame.x+frame.w:frame.x)/image.width,1-(frame.y+frame.h)/image.height);
  sprite.current.position.set(state.x,groundHeight(state.x,state.z,world.seed)+.02,state.z);sprite.current.scale.set(frame.w/frame.baseW*1.3,frame.h/frame.baseW*1.3,1);sprite.current.center.set(frame.flip?1-(frame.ax-frame.x)/frame.w:(frame.ax-frame.x)/frame.w,1-(frame.ay-frame.y)/frame.h);
 });
 return texture?<sprite ref={sprite} {...scenePointer} onClick={event=>{event.stopPropagation();onSelect();}}><spriteMaterial map={texture} transparent alphaTest={.15} depthWrite toneMapped={false}/></sprite>:null;
}
