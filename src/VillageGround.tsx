import {useMemo,useEffect} from 'react';
import * as THREE from 'three';
import {environmentMaterial,Sculpt,ART_MATERIAL} from './art';
import {groundHeight} from './terrain';
import type {World} from './world';
const mat=environmentMaterial();mat.transparent=true;mat.depthWrite=false;
const before=mat.onBeforeCompile;mat.onBeforeCompile=(s,r)=>{before(s,r);s.vertexShader='attribute float fade; varying float vFade;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFade=fade;');s.fragmentShader='varying float vFade;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vFade;');};mat.customProgramCacheKey=()=> 'village-working-yards-v1';
/** Worn working ground at entrances creates shared civic space without moving a saved element. */
export function VillageGround({world}:{world:World}){
 const {geometry,details}=useMemo(()=>{
  const positions:number[]=[],colors:number[]=[],fades:number[]=[],b=new Sculpt(),soil=new THREE.Color('#b39c78');
  for(const e of world.elements.filter(e=>['shelter','granary','kitchen','pottery','loomHut','fire','toolHut','kilnHut'].includes(e.kind))){
   const x=e.access.x,z=e.access.z,r=e.kind==='fire'?1.8:e.kind==='shelter'?1.2:1,segments=24;
   const center=[x,groundHeight(x,z,world.seed)+.019,z];
   for(let i=0;i<segments;i++){const a=i/segments*Math.PI*2,n=(i+1)/segments*Math.PI*2,rr=r*(1+.12*Math.sin(i*.8+e.variant));for(const [v,alpha]of[[center,.75],[[x+Math.cos(a)*rr,groundHeight(x+Math.cos(a)*rr,z+Math.sin(a)*rr,world.seed)+.019,z+Math.sin(a)*rr],0],[[x+Math.cos(n)*rr,groundHeight(x+Math.cos(n)*rr,z+Math.sin(n)*rr,world.seed)+.019,z+Math.sin(n)*rr],0]]as [number[],number][]){positions.push(...v);colors.push(soil.r,soil.g,soil.b);fades.push(alpha);}}
   if(e.kind==='shelter'){
    const c=Math.cos(e.rotation),s=Math.sin(e.rotation),at=(dx:number,dz:number):[number,number,number]=>{const xx=e.x+dx*c+dz*s,zz=e.z-dx*s+dz*c;return[xx,groundHeight(xx,zz,world.seed)+.04,zz];};
    for(let j=0;j<3;j++){const p=at(-.7+j*.12,1.1);b.log(j%2?'#9b805a':'#8c7352',[p[0],p[1]+.06,p[2]],[.045,.5,.045],[Math.PI/2,0,e.rotation]);}
    const p=at(.65,1.1);const start=b.parts.length;b.jar(p[0],p[2],.6);for(const g of b.parts.slice(start))g.translate(0,p[1],0);
   }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('fade',new THREE.Float32BufferAttribute(fades,1));g.setAttribute('foliage',new THREE.Float32BufferAttribute(new Array(fades.length).fill(-2),1));g.computeVertexNormals();return{geometry:g,details:b.finish()};
 },[world.elements,world.seed]);
 useEffect(()=>()=>{geometry.dispose();details.dispose();},[geometry,details]);return <><mesh geometry={geometry} material={mat} receiveShadow/><mesh geometry={details} material={ART_MATERIAL} castShadow receiveShadow/></>;
}
