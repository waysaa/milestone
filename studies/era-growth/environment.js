import {sceneVisit} from '../creek-hamlet/source/scene-menu.js';
import * as T from 'three';
import {outdoorClimate} from '../creek-hamlet/source/outdoor-climate.js';
import {rainRingsGLSL} from '../creek-hamlet/source/rain-field.js';

export function settlementClimate(scene,plan,landscape,hemi,sun,sunOffset,trees){
  const world=new T.Group();scene.add(world);
  const time={value:0},wet={value:0},gold={value:0};
  const water=landscape.water.material;
  water.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{uLife:time,uWet:wet,uGold:gold});
    shader.vertexShader='varying vec2 riverXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n riverXZ=position.xz;');
    shader.fragmentShader='varying vec2 riverXZ; uniform float uLife,uWet,uGold;\n'+rainRingsGLSL+'\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float flow=sin(riverXZ.x*1.3-riverXZ.y*4.7-uLife*1.6+.8*sin(riverXZ.y*2.+uLife*.4));
      float fleck=smoothstep(.86,1.,flow)*(1.-smoothstep(.12,.65,fwidth(flow)));
      diffuseColor.rgb+=vec3(.05,.09,.08)*fleck+vec3(.30,.22,.09)*uGold*fleck+vec3(.42,.52,.52)*rainRings(riverXZ,uLife,uWet);`);
  };
  const emitsLight=e=>['home','trade','landmark','industry'].includes(e.group);
  const lampCapacity=plan.elements.filter(emitsLight).length;
  const lamps=new T.InstancedMesh(new T.SphereGeometry(.12,8,6),new T.MeshBasicMaterial({color:'#ffbc64',toneMapped:false}),lampCapacity);
  const pools=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{glow:{value:0}},
    vertexShader:'varying vec2 xy;void main(){xy=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 xy;uniform float glow;void main(){float a=max(0.,1.-dot(xy,xy));gl_FragColor=vec4(1.,.45,.12,glow*a*a);}'
  }),lampCapacity);
  pools.count=lamps.count=0;world.add(lamps,pools);
  if(plan.terrain.geography)scene.fog=new T.Fog(0xc7cbb7,373,680);
  const color=new T.Color(),light=new T.Color(),matrix=new T.Matrix4();
  let season,foggy=false;
  const clock=outdoorClimate(world,null,({hour,season:next,foggy:mist,rainfall,night,altitude,cloud,dusk})=>{
    const rim=dusk*(1-night)*(1-cloud);
    foggy=mist;wet.value=rainfall;gold.value=rim;
    scene.background.set(plan.terrain.geography?'#dce2d1':'#eee9da').lerp(color.set('#9faeba'),cloud*.60).lerp(color.set('#f7c18e'),rim*.68).lerp(color.set('#333e55'),night);
    scene.fog?.color.copy(scene.background);
    sun.color.set('#fff0d8').lerp(light.set('#ffad61'),rim*.96).lerp(light.set('#b9ccf0'),night);
    sun.intensity=(2.05+.35*rim)*(1-cloud*.71)*(1-night*.87);
    hemi.color.set('#fff4df').lerp(color.set('#d5e3ef'),cloud).lerp(color.set('#97b5e2'),night);
    hemi.intensity=1.42-.52*night;hemi.groundColor.set(next>=2?'#987c61':'#898565');
    sunOffset.set(-42*Math.cos((hour-6)*Math.PI/12)-28*Math.max(0,altitude),12+42*Math.max(0,altitude),19);
    lamps.visible=pools.visible=night>.16;pools.material.uniforms.glow.value=.52*night;
    if(season!==next){
      season=next;landscape.land.material.color.set(next>=2?'#efc680':next===0?'#f0ffdd':'#ffffff');
      for(const tree of trees.children){
        const tint=next>=2?'#ecc37c':next===0?'#f1ffde':'#ffffff';
        for(let i=0;i<tree.instanceMatrix.count;i++)tree.setColorAt(i,color.set(tint));
        tree.instanceColor.needsUpdate=true;
      }
    }
  },sceneVisit(plan.seed)?.clock);
  return {clock,get foggy(){return foggy;},tick(){time.value=clock.state.time;},lights(lots){
    let i=0;
    for(const e of lots.filter(emitsLight)){
      const p=e.front??e;
      const y=landscape.height(p.x,p.z);
      matrix.makeTranslation(p.x,y+(plan.era==='medieval'?1.45:.85),p.z);lamps.setMatrixAt(i,matrix);
      matrix.makeScale(1.55,1,1.3).setPosition(p.x,y+.09,p.z);pools.setMatrixAt(i++,matrix);
    }
    for(const mesh of [lamps,pools]){mesh.count=i;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();}
  },dispose(){clock.dispose();world.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose();});world.removeFromParent();scene.fog=null;}};
}
