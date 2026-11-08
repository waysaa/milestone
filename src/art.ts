import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {random} from './random.ts';
export type V3=[number,number,number];
const box=new THREE.BoxGeometry(1,1,1),round=new THREE.IcosahedronGeometry(1,1),rock=new THREE.IcosahedronGeometry(1,0),log=new THREE.CylinderGeometry(1,1,1,7),cone=new THREE.ConeGeometry(1,1,8);
export const visualUniforms={season:{value:0},snow:{value:0},wet:{value:0},wind:{value:0},time:{value:0}};
export function environmentMaterial(){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,flatShading:true,side:THREE.DoubleSide});m.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{uSeason:visualUniforms.season,uSnow:visualUniforms.snow,uWet:visualUniforms.wet,uWind:visualUniforms.wind,uTime:visualUniforms.time});
 s.vertexShader='attribute float foliage; varying float vFoliage; varying vec3 vArtNormal; uniform float uWind; uniform float uTime; uniform float uSeason;\n'+s.vertexShader;
 s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vFoliage=foliage;vArtNormal=normal;
 if(foliage>0.5&&foliage<4.5){transformed.x+=sin(uTime*1.4+position.x*3.0+position.z*2.0)*0.025*uWind*min(1.0,position.y*1.5);}
 if(foliage>2.5&&foliage<4.5){float winter=smoothstep(2.8,3.0,uSeason)*(1.0-smoothstep(3.8,4.0,uSeason));transformed.y*=mix(1.0,0.32,winter);}
 `);
 s.fragmentShader='varying float vFoliage; varying vec3 vArtNormal; uniform float uSeason; uniform float uSnow; uniform float uWet;\n'+s.fragmentShader;
 s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 
 float ss=mod(uSeason,4.0);float autumn=smoothstep(1.75,2.0,ss)*(1.0-smoothstep(2.85,3.0,ss));float winter=smoothstep(2.8,3.0,ss);
 if(vFoliage>0.5&&vFoliage<1.5){vec3 fall=mix(vec3(0.7,0.38,0.085),vec3(0.55,0.19,0.055),clamp((diffuseColor.g-0.27)*4.0,0.0,1.0));diffuseColor.rgb=mix(diffuseColor.rgb,fall,autumn*0.83);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.35,0.39,0.32),winter*0.7);}
 if(vFoliage>2.5&&vFoliage<4.5){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.63,0.47,0.26),autumn*0.55+winter*0.5);}
 diffuseColor.rgb*=1.0-uWet*0.13;
 float cap=smoothstep(0.1,0.75,vArtNormal.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.89,0.93,0.9),cap*uSnow*(vFoliage< -1.5?0.2:vFoliage>2.5?0.65:0.9));
 `);
 };m.customProgramCacheKey=()=> 'village-seasonal-art-v5';return m;}
export const ART_MATERIAL=environmentMaterial();
export class Sculpt{
 parts:THREE.BufferGeometry[]=[];
 add(source:THREE.BufferGeometry,color:string,at:V3=[0,0,0],size:V3=[1,1,1],turn:V3=[0,0,0],foliage=0){const g=source.index?source.toNonIndexed():source.clone();g.deleteAttribute('uv');g.scale(...size);g.rotateX(turn[0]);g.rotateY(turn[1]);g.rotateZ(turn[2]);g.translate(...at);const c=new THREE.Color(color),count=g.getAttribute('position').count;g.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:count},()=>[c.r,c.g,c.b]).flat(),3));g.setAttribute('foliage',new THREE.Float32BufferAttribute(new Array(count).fill(foliage),1));this.parts.push(g);return this;}
 box(color:string,at:V3,size:V3,turn:V3=[0,0,0],leaf=0){return this.add(box,color,at,size,turn,leaf);}
 ball(color:string,at:V3,size:V3,leaf=0){return this.add(round,color,at,size,[0,0,0],leaf);}
 rock(color:string,at:V3,size:V3,turn:V3=[0,0,0],leaf=0){return this.add(rock,color,at,size,turn,leaf);}
 log(color:string,at:V3,size:V3,turn:V3=[0,0,0],leaf=0){return this.add(log,color,at,size,turn,leaf);}
 cone(color:string,at:V3,size:V3,turn:V3=[0,0,0],leaf=0){return this.add(cone,color,at,size,turn,leaf);}
 beam(a:V3,b:V3,w=.035,color='#877153'){const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),delta=vb.clone().sub(va),g=log.clone();g.scale(w,delta.length(),w);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));g.translate(...va.add(vb).multiplyScalar(.5).toArray() as V3);this.add(g,color);g.dispose();return this;}
 triangle(a:V3,b:V3,c:V3,color:string,leaf=0){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c],3));g.computeVertexNormals();this.add(g,color,[0,0,0],[1,1,1],[0,0,0],leaf);g.dispose();return this;}
 surface(points:V3[],color:string,leaf=0){const v=points.map(p=>new THREE.Vector2(p[0],p[2])),tris=THREE.ShapeUtils.triangulateShape(v,[]);for(const [a,b,c]of tris)this.triangle(points[c],points[b],points[a],color,leaf);return this;}
 jar(x:number,z:number,scale=1,color='#bb8d70'){const g=new THREE.LatheGeometry([new THREE.Vector2(.04,0),new THREE.Vector2(.13,.02),new THREE.Vector2(.2,.19),new THREE.Vector2(.15,.34),new THREE.Vector2(.1,.36),new THREE.Vector2(.1,.39)],10);this.add(g,color,[x,.02,z],[scale,scale,scale]);g.dispose();this.log('#695744',[x,.407*scale,z],[.08*scale,.012,.08*scale]);return this;}
 basket(x:number,z:number,scale=1){this.jar(x,z,scale,'#b99e6b');for(let i=0;i<4;i++){const g=new THREE.TorusGeometry((.1+Math.sin((i+1)/5*Math.PI)*.065)*scale,.007,3,12);this.add(g,i%2?'#9c845c':'#c8b385',[x,.065+i*.065*scale,z],[1,1,1],[Math.PI/2,0,0]);g.dispose();}return this;}
 leaf(x:number,y:number,z:number,size=.17,color='#7e9b60',angle=0,tag=3){return this.rock(color,[x,y,z],[size,.035,size*.46],[0,angle,.18],tag);}
 finish(){if(!this.parts.length)this.rock('#afa58a',[0,.05,0],[.05,.05,.05]);const g=mergeGeometries(this.parts)!;this.parts.forEach(p=>p.dispose());g.computeVertexNormals();return g;}
}
// Authored roof surfaces with a sagging ridge and uneven eaves, rather than repeated box strips.
export function thatch(b:Sculpt,width:number,length:number,height:number,eave:number,seed:number,color='#c6b584'){
 const r=random(seed),columns=18,rows=4,shades=Array.from({length:18},()=>new THREE.Color(color).multiplyScalar(.97+r()*.055).getStyle());
 for(const side of[-1,1])for(let j=0;j<columns;j++)for(let k=0;k<rows;k++){
  const point=(u:number,v:number):V3=>{const x=side*width*.5*v,z=(u-.5)*length,y=height-(height-eave)*Math.pow(v,.85)-.055*Math.cos(u*Math.PI*2);return[x,y,z];};
  const u=j/columns,v=k/rows,a=point(u,v),c=point(u,v+1/rows+.02),d=point(u+1/columns,v+1/rows+.02),e=point(u+1/columns,v),shade=shades[j];
  b.triangle(a,c,d,shade).triangle(a,d,e,shade);
 }
 for(const side of[-1,1])b.beam([side*width*.5,eave-.02,-length*.52],[side*width*.5,eave-.02,length*.52],.018,'#b6a57a');
 b.beam([0,height-.04,-length*.55],[0,height-.04,length*.55],.045);
}
export function roundThatch(b:Sculpt,radius:number,height:number,eave:number,seed:number,skin=false){const r=random(seed);for(let i=0;i<28;i++){const a=i/28*6.28,n=(i+1)/28*6.28,c=skin?['#bda184','#c4ad90','#b29678'][i%3]:['#c4b184','#b5a57b','#d0be92'][i%3],top:V3=[.08,height,0],p:V3=[Math.cos(a)*radius,eave+(r()-.5)*.06,Math.sin(a)*radius],q:V3=[Math.cos(n)*radius,eave+(r()-.5)*.06,Math.sin(n)*radius];if(i<5&&skin)continue;b.triangle(top,p,q,c);if(i%4===0)b.beam([p[0],.02,p[2]],top,.023);}}
