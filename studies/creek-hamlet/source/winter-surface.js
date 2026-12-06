import * as T from 'three';

// Each era runs in its own viewer. The calendar changes one uniform, including
// materials drawn for the first time halfway through a winter construction step.
const winter={value:0},paints=new WeakMap(),originals=new WeakMap();
export const setWinter=season=>{winter.value=Number(season===3);};
export const originalPaint=material=>originals.get(material)??material;

// At most three sites are active at once. Keep both the current and finishing
// crews' surveyed ground clear until the actual building takes their place.
const workPads={value:Array.from({length:6},()=>new T.Vector4())};
const workAxes={value:Array.from({length:6},()=>new T.Vector2())},workCount={value:0};
export function winterSites(sites){
  let count=0;
  for(const site of sites){
    if(!site.workArea)continue;
    site.root.updateWorldMatrix(true,false);
    const e=site.root.matrixWorld.elements,w=Math.hypot(e[0],e[2]),d=Math.hypot(e[8],e[10]);
    workPads.value[count].set(e[12],e[14],site.workArea[0]*w,site.workArea[1]*d);
    workAxes.value[count].set(e[0]/w,e[2]/w);
    if(++count===workPads.value.length)break;
  }
  workCount.value=count;
}

export function winterPaint(source,kind,mask='1.0'){
  let variants=paints.get(source);
  if(!variants){
    variants=new Map();paints.set(source,variants);
    source.addEventListener('dispose',function release(){
      source.removeEventListener('dispose',release);paints.delete(source);
      for(const variant of variants.values())variant.dispose();
    });
  }
  const key=kind+'/'+mask;
  if(variants.has(key))return variants.get(key);
  const material=source.clone(),roof=kind!=='land',packed=kind==='packed',hasNormal=kind!=='grass'&&!source.isMeshBasicMaterial;
  material.customProgramCacheKey=()=>source.customProgramCacheKey()+'-winter-'+key;
  material.onBeforeCompile=(shader,renderer)=>{
    source.onBeforeCompile(shader,renderer);
    Object.assign(shader.uniforms,{winterCover:winter,snowWorkCount:workCount,snowWorkPads:workPads,snowWorkAxes:workAxes});
    shader.vertexShader='varying vec3 snowPosition;\n'+(hasNormal?'varying vec3 snowNormal;\n':'')+(packed?'attribute float roofExposure; varying float snowExposure;\n':'')+
      shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        vec4 snowVertex=vec4(transformed,1.);
        ${hasNormal?'vec3 snowNorm=objectNormal;':''}
        #ifdef USE_BATCHING
          snowVertex=batchingMatrix*snowVertex;
          ${hasNormal?'snowNorm=mat3(batchingMatrix)*snowNorm;':''}
        #endif
        #ifdef USE_INSTANCING
          snowVertex=instanceMatrix*snowVertex;
          ${hasNormal?'snowNorm=mat3(instanceMatrix)*snowNorm;':''}
        #endif
        snowPosition=(modelMatrix*snowVertex).xyz;
        ${hasNormal?'snowNormal=mat3(modelMatrix)*snowNorm;':''}
        ${packed?'snowExposure=roofExposure;':''}`);
    const noise=`uniform int snowWorkCount;
      uniform vec4 snowWorkPads[6];
      uniform vec2 snowWorkAxes[6];
      float snowHash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float snowNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(snowHash(i),snowHash(i+vec2(1,0)),f.x),mix(snowHash(i+vec2(0,1)),snowHash(i+1.),f.x),f.y);
      }
      float meadowSnow(vec2 p){
        float drift=.62*snowNoise(p*.095)+.27*snowNoise(p*.24)+.11*snowNoise(p*.76);
        float cover=smoothstep(.37,.53,drift);
        for(int i=0;i<6;i++){
          if(i>=snowWorkCount)break;
          vec4 pad=snowWorkPads[i];vec2 delta=p-pad.xy,axis=snowWorkAxes[i];
          vec2 edge=abs(vec2(dot(delta,axis),dot(delta,vec2(-axis.y,axis.x))))-pad.zw;
          cover*=smoothstep(-.16,.38,max(edge.x,edge.y));
        }
        return cover;
      }`;
    const header='uniform float winterCover; varying vec3 snowPosition;'+(hasNormal?' varying vec3 snowNormal;':'')+'\n'+noise+'\n';
    if(kind==='grass'){
      shader.fragmentShader=header+shader.fragmentShader.replace('#include <alphatest_fragment>',`
        #include <alphatest_fragment>
        if(winterCover>.5&&meadowSnow(floor(snowPosition.xz*3.+.5)/3.)>.55)discard;`);
      return;
    }
    shader.fragmentShader=header+(packed?'varying float snowExposure;\n':'')+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      if(winterCover>.5){
        float up;
        ${hasNormal?`float nlen=length(snowNormal);
        if(nlen>.0001){
          up=(gl_FrontFacing?snowNormal.y:-snowNormal.y)/nlen;
        }else{
          vec3 face=cross(dFdx(snowPosition),dFdy(snowPosition));
          up=face.y/max(length(face),.0000001);
        }`:`vec3 face=cross(dFdx(snowPosition),dFdy(snowPosition));
        up=face.y/max(length(face),.0000001);`}
        vec2 p=snowPosition.xz;
        float drift=${roof?'.62*snowNoise(p*.63)+.27*snowNoise(p*1.7)+.11*snowNoise(p*3.9)':'meadowSnow(p)'};
        float cover=${roof?'smoothstep(.11,.80,up)*smoothstep(.21,.55,drift+.12*up)':'smoothstep(.2,.86,up)*drift'};
        float shade=dot(diffuseColor.rgb,vec3(.23,.63,.14));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.83,.88)*(.80+.14*drift+.14*clamp(shade,0.,1.)),
          cover*.93*${packed?'snowExposure*':''}(${mask}));
      }
      #include <roughnessmap_fragment>`);
  };
  originals.set(material,source);variants.set(key,material);return material;
}

// The early eras pack walls, roofs and their painted details into one atlas.
// Bake a small overhead height field once per model to exclude covered porches,
// window sills and interiors, including across separate parts of a building.
const roofModels=new WeakMap();
export function dressRoof(root,template=root){
  const meshes=[];root.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh)meshes.push(o);});
  if(!meshes.length)return;
  let geometries=roofModels.get(template);
  if(!geometries){
    root.updateWorldMatrix(true,true);
    const origin=root.matrixWorld.clone().invert(),bounds=new T.Box3(),point=new T.Vector3();
    const positions=meshes.map(mesh=>{
      const matrix=new T.Matrix4().multiplyMatrices(origin,mesh.matrixWorld),p=mesh.geometry.attributes.position,xyz=new Float32Array(p.count*3);
      for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i).applyMatrix4(matrix);point.toArray(xyz,3*i);bounds.expandByPoint(point);}
      return xyz;
    });
    const cell=Math.max(.065,(bounds.max.x-bounds.min.x)/64,(bounds.max.z-bounds.min.z)/64);
    const cols=Math.ceil((bounds.max.x-bounds.min.x)/cell)+2,rows=Math.ceil((bounds.max.z-bounds.min.z)/cell)+2;
    const level=new Float32Array(cols*rows).fill(-Infinity);
    const gx=x=>(x-bounds.min.x)/cell,gz=z=>(z-bounds.min.z)/cell;
    meshes.forEach(({geometry},j)=>{
      const xyz=positions[j],idx=geometry.index,count=idx?.count??xyz.length/3;
      for(let i=0;i<count;i+=3){
        const a=(idx?idx.getX(i):i)*3,b=(idx?idx.getX(i+1):i+1)*3,c=(idx?idx.getX(i+2):i+2)*3;
        const x=gx(xyz[a]),z=gz(xyz[a+2]),dx=gx(xyz[b])-x,dz=gz(xyz[b+2])-z,ex=gx(xyz[c])-x,ez=gz(xyz[c+2])-z;
        const det=dx*ez-dz*ex;if(Math.abs(det)<.001)continue;
        for(let v=Math.max(0,Math.floor(z+Math.min(0,dz,ez)));v<=Math.ceil(z+Math.max(0,dz,ez));v++){
          for(let u=Math.max(0,Math.floor(x+Math.min(0,dx,ex)));u<=Math.ceil(x+Math.max(0,dx,ex));u++){
            const s=((u-x)*ez-(v-z)*ex)/det,t=(dx*(v-z)-dz*(u-x))/det;
            if(s<0||t<0||s+t>1)continue;
            const h=xyz[a+1]+s*(xyz[b+1]-xyz[a+1])+t*(xyz[c+1]-xyz[a+1]);
            level[v*cols+u]=Math.max(level[v*cols+u],h);
          }
        }
      }
    });
    geometries=meshes.map(({geometry},j)=>{
      const xyz=positions[j],mask=new Uint8Array(xyz.length/3);
      const min=bounds.min.y+(bounds.max.y-bounds.min.y)*.19;
      for(let i=0;i<mask.length;i++){
        const x=Math.round(gx(xyz[3*i])),z=Math.round(gz(xyz[3*i+2])),y=xyz[3*i+1];
        mask[i]=Number(y>min&&y>=level[z*cols+x]-cell*1.6);
      }
      const g=new T.BufferGeometry();g.index=geometry.index;g.attributes={...geometry.attributes};
      g.groups=geometry.groups;g.boundingBox=geometry.boundingBox;g.boundingSphere=geometry.boundingSphere;
      g.userData=geometry.userData;g.setAttribute('roofExposure',new T.Uint8BufferAttribute(mask,1));
      geometry.addEventListener('dispose',function release(){
        geometry.removeEventListener('dispose',release);g.dispose();
      });
      return g;
    });
    roofModels.set(template,geometries);
  }
  meshes.forEach((mesh,j)=>{mesh.geometry=geometries[j];mesh.material=winterPaint(mesh.material,'packed');});
}
