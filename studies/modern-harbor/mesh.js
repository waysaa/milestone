import {winterPaint} from '../creek-hamlet/source/winter-surface.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const vec=(x,y,z)=>new T.Vector3(x,y,z);
export function generator(seed) {
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
}
const cube=new T.BoxGeometry(1,1,1);
export const roofSlab=cube.clone();roofSlab.userData.roof=true;
const cylinder=new T.CylinderGeometry(1,1,1,16);
const sphere=new T.IcosahedronGeometry(1,1);
const up=vec(0,1,0);
const rotation=new T.Quaternion(), euler=new T.Euler(), matrix=new T.Matrix4();
export const stone=new T.MeshStandardMaterial({color:0xffffff,roughness:.86});
export const canopyMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.92});
export class CityMeshes {
  constructor(){this.batches=new Map();this.surfaces=new Map();}
  instance(geo,x,y,z,w,h,d,color,angle=0,quat=null) {
    if(!this.batches.has(geo))this.batches.set(geo,[]);
    matrix.compose(vec(x,y,z),quat||rotation.setFromEuler(euler.set(0,angle,0)),vec(w,h,d));
    this.batches.get(geo).push([matrix.clone(),new T.Color(color)]);
  }
  box(x,y,z,w,h,d,c,angle=0){this.instance(cube,x,y,z,w,h,d,c,angle);}
  ground(x,y,z,w,h,d,color){this.box(x,y,z,w,h,d,color);}
  column(x,y,z,r,h,c){this.instance(cylinder,x,y,z,r,h,r,c);}
  oval(x,y,z,w,h,d,c,angle=0){this.instance(sphere,x,y,z,w,h,d,c,angle);}
  beam(a,b,width,color,depth=width){
    const dir=b.clone().sub(a), length=dir.length(), mid=a.clone().lerp(b,.5);
    this.instance(cube,mid.x,mid.y,mid.z,width,length,depth,color,0,new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
  }
  surface(geo,mat){if(!this.surfaces.has(mat))this.surfaces.set(mat,[]);this.surfaces.get(mat).push(geo);}
  finish(scene,track=null){
    // Keep dense city geometry instanced or merged within districts so an apron
    // or shop close-up can cull the other islands, including in the water pass.
    function districts(items,position){
      const groups=new Map();
      for(const item of items){
        const [x,z]=position(item),key=Math.floor(x/86)+','+Math.floor(z/86);
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(item);
      }
      return groups.values();
    }
    for(const [geo,items] of this.batches){
      const chunks=items.length>1600?districts(items,([m])=>[m.elements[12],m.elements[14]]):[items];
      for(const chunk of chunks){
        const mesh=new T.InstancedMesh(geo,geo.userData.roof?winterPaint(stone,'roof'):geo.hasAttribute('color')?canopyMaterial:stone,chunk.length);
        chunk.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
        mesh.receiveShadow=mesh.castShadow=true;scene.add(mesh);
        track?.(mesh,chunk);
      }
    }
    for(const [mat,list] of this.surfaces){
      const chunks=list.length>90?districts(list,g=>[g.attributes.position.getX(0),g.attributes.position.getZ(0)]):[list];
      for(const chunk of chunks){
        const mesh=new T.Mesh(mergeGeometries(chunk),mat);
        mesh.receiveShadow=true;mesh.castShadow=!mat.userData?.noCastShadow;scene.add(mesh);
        track?.(mesh,chunk);
      }
      list.forEach(g=>g.dispose());
    }
    this.batches.clear();this.surfaces.clear();
  }
}
// Four horizontal building corners clipped to an octagon. Each facade keeps its own
// physical UV scale, so an extra floor adds windows instead of stretching them.
export function ring(x,z,w,d,clip=.09,angle=0) {
  const a=w/2,b=d/2,c=Math.min(w,d)*clip,cos=Math.cos(angle),sin=Math.sin(angle);
  return [[-a+c,-b],[-a,-b+c],[-a,b-c],[-a+c,b],[a-c,b],[a,b-c],[a,-b+c],[a-c,-b]].map(([u,v])=>[x+u*cos+v*sin,z-u*sin+v*cos]);
}
export function facade(mesh,mat,bottom,top,y0,y1,scale=1){
  const p=[],uv=[];
  for(let i=0;i<bottom.length;i++){
    const j=(i+1)%bottom.length,a=bottom[i],b=bottom[j],c=top[j],d=top[i];
    const w=Math.hypot(a[0]-b[0],a[1]-b[1])/(12*scale),h=(y1-y0)/(15*scale);
    for(const [v,y,u,t] of [[a,y0,0,0],[b,y0,w,0],[c,y1,w,h],[a,y0,0,0],[c,y1,w,h],[d,y1,0,h]]){
      p.push(v[0],y,v[1]);uv.push(u,t);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();mesh.surface(g,mat);
}
export function cap(mesh,points,y,mat){
  const p=[],uv=[];for(let i=1;i<points.length-1;i++)for(const q of [points[0],points[i],points[i+1]]){p.push(q[0],y,q[1]);uv.push(q[0]/8,q[1]/8);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();mesh.surface(g,mat);
}

// Meter-scale grain follows the object in all camera views, including reflections.
const grainSize=128,grainData=new Uint8Array(grainSize*grainSize*4),grainRandom=generator(709);
for(let i=0;i<grainData.length;i+=4){
  const value=Math.floor(grainRandom()*255);grainData.set([value,value,value,255],i);
}
const grain=new T.DataTexture(grainData,grainSize,grainSize);
grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=true;grain.magFilter=T.LinearFilter;
grain.minFilter=T.LinearMipmapLinearFilter;grain.needsUpdate=true;
export function weathering(material,strength=.13){
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 surfacePoint;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 cityPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      cityPoint=instanceMatrix*cityPoint;
      #endif
      surfacePoint=(modelMatrix*cityPoint).xyz;
      #include <project_vertex>`);
    shader.uniforms.surfaceGrain={value:grain};
    shader.fragmentShader='uniform sampler2D surfaceGrain;varying vec3 surfacePoint;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 q=surfacePoint;
      vec2 st=q.xz+vec2(q.y*.29,q.y*.74);
      float mottling=texture2D(surfaceGrain,st*.00082).r+texture2D(surfaceGrain,st*.0097).r-.98;
      diffuseColor.rgb*=1.+${strength.toFixed(3)}*mottling;`);
  };
  material.customProgramCacheKey=()=>String(strength);return material;
}
weathering(stone,.073);
