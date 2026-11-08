import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import {environmentMaterial} from './art';
import {isField,definition} from './catalog';
import {elementBoundary,type World} from './world';
import {edgeDistance,polygonDistance} from './footprints';
import {groundHeight,waterDistance} from './terrain';
const SOIL_MATERIAL=environmentMaterial();SOIL_MATERIAL.transparent=true;SOIL_MATERIAL.depthWrite=false;const baseCompile=SOIL_MATERIAL.onBeforeCompile;SOIL_MATERIAL.onBeforeCompile=(shader,renderer)=>{baseCompile(shader,renderer);shader.vertexShader='attribute float groundFade;varying float vGroundFade;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGroundFade=groundFade;');shader.fragmentShader='varying float vGroundFade;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vGroundFade;');};SOIL_MATERIAL.customProgramCacheKey=()=> 'soft-field-verge-v5';
// Shared, irregular working ground connects neighbouring plots without changing their saved identities.
export function FieldCommons({world}:{world:World}){
 const geometry=useMemo(()=>{const positions:number[]=[],colors:number[]=[],fades:number[]=[],groups=new Map<string,World['elements']>();for(const e of world.elements.filter(e=>isField(e.kind)))groups.set(e.districtId,[...(groups.get(e.districtId)??[]),e]);
 const color=new THREE.Color();for(const fields of groups.values()){
  const outlines=fields.map(elementBoundary),all=outlines.flat(),minX=Math.min(...all.map(p=>p.x))-.7,maxX=Math.max(...all.map(p=>p.x))+.7,minZ=Math.min(...all.map(p=>p.z))-.7,maxZ=Math.max(...all.map(p=>p.z))+.7;
  const links=fields.flatMap((a,i)=>fields.slice(i+1).filter(b=>Math.hypot(a.x-b.x,a.z-b.z)<5.5).map(b=>[a.access,b.access] as const));
  for(let z=minZ;z<maxZ;z+=.32)for(let x=minX;x<maxX;x+=.32){const p={x:x+.16,z:z+.16},edge=Math.min(...outlines.map(poly=>polygonDistance(p,poly))),passage=links.length?Math.min(...links.map(([a,b])=>edgeDistance(p,a,b))):Infinity,width=.22+.1*Math.sin(x*2.7+z*1.9);
   if(edge>.65&&passage>width+.35||waterDistance(p.x,p.z,world.seed)<.5)continue;
   if(world.settlements.some(s=>s.homeLots.some(h=>Math.hypot(p.x-h.x,p.z-h.z)<1.8)))continue;
   if(world.elements.some(e=>['home','building','water'].includes(definition(e.kind).group)&&Math.hypot(e.x-p.x,e.z-p.z)<definition(e.kind).radius+.15))continue;
   color.set('#b1a17e');
   for(const [dx,dz]of[[0,0],[0,.32],[.32,0],[.32,0],[0,.32],[.32,.32]]){positions.push(x+dx,groundHeight(x+dx,z+dz,world.seed)+.018,z+dz);colors.push(color.r,color.g,color.b);const q={x:x+dx,z:z+dz},d=Math.min(...outlines.map(poly=>polygonDistance(q,poly))),trail=links.length?Math.min(...links.map(([a,b])=>edgeDistance(q,a,b))):Infinity;const fade=Math.max(Math.max(0,1-d/.6),Math.max(0,1-Math.max(0,trail-width)/.35));fades.push(fade*fade*.82);}
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('groundFade',new THREE.Float32BufferAttribute(fades,1));g.setAttribute('foliage',new THREE.Float32BufferAttribute(new Array(positions.length/3).fill(0),1));g.computeVertexNormals();return g;},[world.elements,world.seed]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);return <mesh geometry={geometry} material={SOIL_MATERIAL} receiveShadow/>;
}
