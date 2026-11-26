import * as T from 'three';
import {hash,random} from '../../src/random.ts';

const water=-2.77;
function barMaterial(){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 barPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbarPosition=position;');
    shader.fragmentShader=`varying vec3 barPosition;
      float soilHash(vec2 a){return fract(sin(dot(a,vec2(96.11,32.89)))*43758.54);}
      float riverSoil(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);
        return mix(mix(soilHash(i),soilHash(i+vec2(1,0)),f.x),mix(soilHash(i+vec2(0,1)),soilHash(i+1.),f.x),f.y);}
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 p=barPosition.xz;
        float n=riverSoil(p*.18)*.58+riverSoil(p*.71)*.28+riverSoil(p*2.7)*.14;
        float fleck=riverSoil(p*7.);
        float wet=1.-smoothstep(-2.65,-1.72,barPosition.y+n*.29);
        diffuseColor.rgb*=.78+.37*n+.09*fleck;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.155,.146,.101),(.10+.24*wet)*smoothstep(.45,.74,n));
        diffuseColor.rgb+=wet*.085*smoothstep(.67,.84,fleck);`);
  };return material;
}

export function riverIslands(scene,plan){
  if(!plan.river.islands.length)return;
  const rand=random(hash('Greywick floodplain/'+plan.seed)),trunks=[],leaves=[],reeds=[],stones=[],grasses=[];
  const gravel=new T.Color(0x908270),silt=new T.Color(0xa59673),sedge=new T.Color(0x848857),meadow=new T.Color(0x647852);
  for(const rows of plan.river.islands){
    const vertices=[],colors=[],indices=[],cols=32,tint=new T.Color();
    for(const [i,r] of rows.entries()){
      for(let j=0;j<=cols;j++){
        const u=j*2/cols-1,[x,y]=plan.map(r.x+u*r.radius,r.y);
        const edge=u<r.crest?(r.crest-u)/(1+r.crest):(u-r.crest)/(1-r.crest);
        const grain=.50*Math.sin(.20*x+.13*y)+.30*Math.cos(.31*x-.18*y)+.20*Math.sin(.73*x+.48*y);
        const profile=(1-edge**1.6)*(1+.19*grain)+.15*(1-edge)*Math.sin(.12*y+r.phase);
        const h=water-.67+r.height*profile;
        vertices.push(x,h,-y);
        tint.copy(gravel).lerp(silt,T.MathUtils.smoothstep(h-water+.16*grain,-.15,.57))
          .lerp(sedge,T.MathUtils.smoothstep(h-water+grain*.42,.25,.95))
          .lerp(meadow,T.MathUtils.smoothstep(h-water+grain*.62,.74,1.78)).multiplyScalar(1+.085*grain);
        colors.push(tint.r,tint.g,tint.b);
        if(!i||!j)continue;
        const k=i*(cols+1)+j;
        indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    const land=new T.Mesh(geo,barMaterial());land.name='Alluvial_bar';land.receiveShadow=true;scene.add(land);
    // Sample the actual triangle plane. Group willow growth on the high back of
    // the bar, sedges at the wet margin and rounded shingle on exposed banks.
    for(let k=0;k<indices.length;k+=3){
      const [a,b,c]=[indices[k],indices[k+1],indices[k+2]].map(idx=>idx*3);
      const area=Math.abs((vertices[b]-vertices[a])*(vertices[c+2]-vertices[a+2])-(vertices[b+2]-vertices[a+2])*(vertices[c]-vertices[a]))*.5;
      if(rand()>Math.min(.8,area*.42))continue;
      const f=Math.sqrt(rand()),g=rand(),point=[0,1,2].map(j=>vertices[a+j]*(1-f)+f*((1-g)*vertices[b+j]+g*vertices[c+j]));
      const [x,h,z]=point,patch=Math.sin(.16*x+.061*z+radians(plan.seed))+.71*Math.cos(.115*z-.10*x);
      if(h<water+.08)continue;
      if(h>water+.65&&rand()<.43){
        for(let n=0;n<4;n++){
          const t=rand()*Math.PI*2,r=rand()*.43,size=.21+rand()*.48;
          grasses.push([x+r*Math.cos(t),h+size*.45,z+r*Math.sin(t),size*.18,size,size*.15,t,n%2?0x88915d:0x768157]);
        }
      }
      if(h>water+.92&&patch>.48&&rand()<.095){
        const scale=1.7+rand()*2.1;trunks.push([x,h+scale*.28,z,scale*.056,scale*.58,scale*.056,0,0x6b6452]);
        for(let side=0;side<4;side++){
          const yaw=side*2.4+rand(),r=scale*(side===3?.06:.24);
          leaves.push([x+r*Math.cos(yaw),h+scale*(side===3?.87:.66),z+r*Math.sin(yaw),scale*.39,scale*(.42+rand()*.15),scale*.36,yaw,side%2?0x677953:0x798963]);
        }
      }else if(h<water+1.3&&patch>-.35&&rand()<.62){
        for(let n=0;n<5;n++){
          const size=.34+rand()*.69;
          reeds.push([x+(rand()-.5)*.59,h+size*.48,z+(rand()-.5)*.59,.052+size*.042,size,.08,rand()*7,n%2?0x939467:0x748258]);
        }
      }else if(h<water+.78&&rand()<.19){
        const r=.17+rand()*.43;stones.push([x,h+.04,z,r,r*.45,r*.72,rand()*7,rand()<.5?0x968b76:0x827d70]);
      }
    }
  }
  function batch(entries,geometry,name){
    if(!entries.length){geometry.dispose();return;}
    const mesh=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({roughness:1,flatShading:true}),entries.length);
    mesh.name=name;const point=new T.Object3D(),color=new T.Color();
    entries.forEach(([x,y,z,w,h,d,yaw,tint],i)=>{
      point.position.set(x,y,z);point.scale.set(w,h,d);point.rotation.set(0,yaw,0);point.updateMatrix();
      mesh.setMatrixAt(i,point.matrix);mesh.setColorAt(i,color.setHex(tint));
    });mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
  }
  batch(trunks,new T.CylinderGeometry(.72,1,1,6),'Willow_stems');
  batch(leaves,new T.IcosahedronGeometry(1,1),'Willow_crowns');
  batch(reeds,new T.ConeGeometry(1,1,3),'Reed_beds');
  batch(grasses,new T.ConeGeometry(1,1,3),'River_sedge');
  batch(stones,new T.IcosahedronGeometry(1,0),'River_shingle');
}
const radians=seed=>(seed%360)*Math.PI/180;
