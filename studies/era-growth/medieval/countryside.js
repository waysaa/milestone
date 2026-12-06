import {meadowGrass} from '../../creek-hamlet/source/meadow-grass.js';
import * as T from 'three';
import {random,hash} from '../../../src/random.ts';
import {ground,bankDistance} from './river.js';
import {byId} from './catalog.js';
import {polygonDistance,edgeDistance} from '../../../src/footprints.ts';
import {footprint} from '../footprint.js';
import {insideIsland} from '../streets.js';
import {townOutline} from './survey.js';
import {addRidgeRocks} from '../ridge-rocks.js';

// Keep the fine survey at the waterline and below the town. Widen the same mesh
// toward the horizon so a rotating or panning camera never exposes a cut edge.
export function countryside(plan){
  const t=plan.terrain,root=new T.Group(),axis=[0];
  for(let d=0;d<1050;){d+=d<85?.85:d<155?2.2:d<260?4.6:14;axis.push(d);}
  const coords=axis.slice(1).reverse().map(x=>-x).concat(axis),n=coords.length;
  const waterLevel=.014,wp=[],wc=[],wi=[],wet=new Uint8Array(n*n);
  const coast=t.plain?.water==='sea',deep=new T.Color(coast?'#407c95':'#467e81'),edge=new T.Color(coast?'#a0c5b2':'#91b79e');
  const pos=[],col=[],idx=[],base=new T.Color('#85925a'),leaf=new T.Color('#acb074'),chalk=new T.Color('#90968a'),soil=new T.Color('#ad9e77'),tone=new T.Color();
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=coords[i],z=coords[j],h=ground(t,x,z),d=bankDistance(t,x,z);
    pos.push(x,h,z);
    const patch=.46+.18*Math.sin(x*.081+z*.065+t.phase)+.16*Math.cos(z*.12-x*.049)+.12*Math.sin(x*.153+z*.13);
    tone.copy(base).lerp(leaf,patch).lerp(chalk,T.MathUtils.smoothstep(h-t.quayRise,3.8,13)*(.50+.35*patch))
      .lerp(soil,1-T.MathUtils.smoothstep(d,.1,2.4));
    col.push(tone.r,tone.g,tone.b);
    const k=j*n+i;wet[k]=Number(h<=waterLevel);
    wp.push(x,waterLevel,z);tone.copy(deep).lerp(edge,1-T.MathUtils.smoothstep(-d,0,coast?10:5));wc.push(tone.r,tone.g,tone.b);
    if(i&&j){
      idx.push(k-n-1,k-1,k,k-n-1,k,k-n);
      if(wet[k]||wet[k-1]||wet[k-n]||wet[k-n-1])wi.push(k-n-1,k-1,k,k-n-1,k,k-n);
    }
  }
  function coloredMesh(vertices,colors,indices,opts){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
    const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,...opts}));root.add(m);return m;
  }
  const land=coloredMesh(pos,col,idx,{roughness:1});land.material.shadowSide=T.FrontSide;land.castShadow=true;land.receiveShadow=true;
  const water=coloredMesh(wp,wc,wi,{roughness:.43,metalness:.12,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  const boundary=townOutline(plan.elements,plan.streets,t);
  root.add(meadowGrass(land,plan.seed,(x,y,z)=>y>.48&&!insideIsland(boundary,x,z,-.8)&&
    !(plan.exits??[]).some(path=>path.slice(1).some((q,i)=>edgeDistance({x,z},path[i],q)<2))));
  addRidgeRocks(root,plan);
  return {root,water,land,updateLots:streetGround(land.material,plan)};
}

export function outerWoodland(plan){
  const t=plan.terrain,r=random(hash(plan.seed+':outer-woods')),trees=['detail-poplar','detail-hazel','detail-apple'],out=[];
  const expanded=Boolean(plan.overview);
  const town=townOutline(expanded?plan.elements.slice(0,200):plan.elements,
    expanded?plan.streets.filter(st=>!st.id.startsWith('garden-lane-')&&!st.id.startsWith('shipyard-lane-')):plan.streets,t);
  for(let i=0;i<167;i++){
    const cx=(r()-.5)*475,cz=(r()-.5)*370,id=trees[Math.floor(r()*trees.length)],spread=4+r()*9;
    for(let k=0;k<13;k++){
      const x=cx+(r()+r()-1)*spread*2,z=cz+(r()+r()-1)*spread*2;
      if(insideIsland(town,x,z,-1)||bankDistance(t,x,z)<1.5||plan.exits?.some(path=>path.some(p=>Math.hypot(p.x-x,p.z-z)<3)))continue;
      out.push({id,x,z,yaw:r()*6.28,scale:.73+r()*.70});
    }
  }
  if(!expanded)return out;
  // Keep the same groves, random draws and tree identities on both maps.
  // A new street or plot only opens a gap in the part of the grove it occupies.
  const lots=plan.elements.slice(200);
  const plots=lots.map(e=>({lot:e,shape:footprint(byId.get(e.asset),e,e.scale,e.yaw)}));
  const lanes=plan.streets.filter(st=>st.id.startsWith('garden-lane-')||st.id.startsWith('shipyard-lane-'));
  const routes=lots.map(e=>({points:[e.approach,e.front],width:.45}));
  for(const lane of lanes){
    const station=Math.max(0,...lots.filter(e=>e.lane===lane.id).map(e=>e.station));
    if(station)routes.push({points:lane.points.slice(0,station+1),width:lane.width});
  }
  return out.filter(tree=>{
    const crown=1.25*tree.scale;
    return !plots.some(({lot,shape})=>Math.hypot(tree.x-lot.x,tree.z-lot.z)<lot.radius+crown+1&&polygonDistance(tree,shape)<crown+.48)&&
      !routes.some(path=>path.points.slice(1).some((q,i)=>edgeDistance(tree,q,path.points[i])<path.width+crown));
  });
}


// Blend packed earth and stone into the actual frontage and yard of every
// occupied plot. Moving the construction cursor restores the earlier meadow.
function streetGround(material,plan){
  const size=plan.harborWorks?512:256,span=224,cx=plan.island.x,cz=plan.island.z,pixel=span/size;
  const pixels=new Uint8Array(size*size),wear=new T.DataTexture(pixels,size,size,T.RedFormat);
  wear.minFilter=wear.magFilter=T.LinearFilter;wear.needsUpdate=true;
  material.addEventListener('dispose',()=>wear.dispose());
  material.onBeforeCompile=shader=>{
    shader.uniforms.streetWear={value:wear};
    shader.uniforms.surveyOrigin={value:new T.Vector2(cx,cz)};
    shader.vertexShader='varying vec2 meadowXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n meadowXZ=position.xz;');
    shader.fragmentShader='varying vec2 meadowXZ; uniform sampler2D streetWear; uniform vec2 surveyOrigin;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 uv=(meadowXZ-surveyOrigin)/224.+.5;
      float use=texture2D(streetWear,uv).r;
      float grain=.5+.5*sin(meadowXZ.y*7.7+.9*sin(meadowXZ.x*5.1))*cos(meadowXZ.x*6.2);
      float fine=1.-smoothstep(.2,1.2,length(fwidth(meadowXZ)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.405,.308)*(.95+.09*grain*fine),use);
      diffuseColor.rgb*=1.+(grain-.5)*.045*fine;`);
  };
  const lanes=new Map(plan.streets.map(st=>[st.id,st.points]));
  function haulTrack(a,b,width){
    const pad=width*1.35;
    const col=x=>Math.max(0,Math.min(size,Math.floor((x-cx)/pixel+size/2)));
    const row=z=>Math.max(0,Math.min(size,Math.floor((z-cz)/pixel+size/2)));
    for(let j=row(Math.min(a.z,b.z)-pad);j<row(Math.max(a.z,b.z)+pad);j++){
      for(let i=col(Math.min(a.x,b.x)-pad);i<col(Math.max(a.x,b.x)+pad);i++){
        const p={x:(i+.5-size/2)*pixel+cx,z:(j+.5-size/2)*pixel+cz};
        const d=edgeDistance(p,a,b)/width+.055*Math.sin(p.x*1.45+p.z*.53);
        const k=j*size+i;pixels[k]=Math.max(pixels[k],(1-T.MathUtils.smoothstep(d,.45,1.27))*237);
      }
    }
  }
  return lots=>{
    pixels.fill(0);
    for(const e of lots){
      if(e.site!=='land'||!e.harborYard&&!['home','industry','trade','civic','landmark','garden'].includes(e.group))continue;
      if(e.harborYard){
        const path=lanes.get(e.lane)??[];
        for(let i=1;i<path.length;i++)haulTrack(path[i-1],path[i],1.33);
        if(e.harborRole==='slip')haulTrack(e,e.launchWay?.[0]??plan.harborWorks.quay,2.26);
      }
      const b=byId.get(e.asset).bounds,c=Math.cos(e.yaw),s=Math.sin(e.yaw);
      const w=(b[3]-b[0])*e.scale*.55+(e.harborYard?1.85:.64);
      const h=(b[5]-b[2])*e.scale*.55+(e.harborYard?2.61:.92);
      const fx=(b[0]+b[3])*e.scale*.5,fz=(b[2]+b[5])*e.scale*.5+.6;
      const x=e.x+fx*c+fz*s,z=e.z+fz*c-fx*s,r=Math.hypot(w,h)*1.3;
      const u=(x-cx)/pixel+size/2,v=(z-cz)/pixel+size/2;
      for(let j=Math.max(0,Math.floor(v-r/pixel));j<Math.min(size,v+r/pixel);j++){
        for(let i=Math.max(0,Math.floor(u-r/pixel));i<Math.min(size,u+r/pixel);i++){
          const dx=(i+.5-u)*pixel,dz=(j+.5-v)*pixel;
          const d=Math.max(Math.abs(dx*c-dz*s)/w,Math.abs(dx*s+dz*c)/h)+(e.harborYard?.068*Math.sin(dx*1.07+dz*.72):0);
          const value=(1-T.MathUtils.smoothstep(d,.62,1.24))*(e.group==='garden'?166:224);
          const k=j*size+i;pixels[k]=Math.max(pixels[k],value);
        }
      }
    }
    wear.needsUpdate=true;
  };
}
