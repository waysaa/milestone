import * as T from 'three';
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js';
import {random} from '../../src/random.ts';
import {rainRingsGLSL} from '../creek-hamlet/source/rain-field.js';
import {stream} from './surface.js';

// Sample a continuous height field around two circles so both edges of the
// texture wrap. Its signed slopes average toward a flat surface in the mipmaps.
function rippleSlopes(){
  const size=128,noise=new SimplexNoise({random:random(173)});
  const height=new Float32Array(size*size),pixels=new Uint8Array(size*size*4);
  const angle=2*Math.PI/size;
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    height[z*size+x]=noise.noise4d(1.32*Math.cos(x*angle),1.32*Math.sin(x*angle),
      1.32*Math.cos(z*angle),1.32*Math.sin(z*angle));
  }
  const at=(x,z)=>height[((z+size)%size)*size+(x+size)%size];
  const encode=d=>Math.round(127.5+127.5*T.MathUtils.clamp(d*2.6,-1,1));
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const i=4*(z*size+x);
    pixels[i]=encode(at(x+1,z)-at(x-1,z));pixels[i+1]=encode(at(x,z+1)-at(x,z-1));
    pixels[i+2]=Math.round(127.5+127.5*at(x,z));pixels[i+3]=255;
  }
  const texture=new T.DataTexture(pixels,size,size,T.RGBAFormat);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

export function settlementWater(water,plan,time,wet,gold){
  // Follow the surveyed bends without rotating the pattern with the camera.
  const position=water.geometry.attributes.position,channel=new Float32Array(position.count);
  const centers=new Map();
  for(let i=0;i<position.count;i++){
    const x=position.getX(i);
    if(!centers.has(x))centers.set(x,stream(plan.terrain,x));
    channel[i]=centers.get(x);
  }
  water.geometry.setAttribute('channelCenter',new T.BufferAttribute(channel,1));
  const texture=rippleSlopes(),material=water.material;
  material.addEventListener('dispose',()=>texture.dispose());
  water.receiveShadow=true;
  const scale=plan.era==='ancient'?1.32:.83;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{uSlopes:{value:texture},uScale:{value:scale},uLife:time,uWet:wet,uGold:gold});
    shader.vertexShader='attribute float channelCenter; varying vec3 waterCoord;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n waterCoord=vec3(position.xz,channelCenter);');
    shader.fragmentShader='varying vec3 waterCoord; uniform sampler2D uSlopes; uniform float uScale,uLife,uWet,uGold;\n'+rainRingsGLSL+'\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 current=vec2(waterCoord.x,waterCoord.y-waterCoord.z)*uScale;
        vec2 swell=texture2D(uSlopes,current*vec2(.031,.056)-uLife*vec2(.008,.001)).rg*2.-1.;
        mat2 breeze=mat2(.80,-.60,.60,.80);
        vec2 windUV=(breeze*waterCoord.xy)*uScale*.123+swell*.024+vec2(-.006,.003)*uLife;
        vec3 wavelet=texture2D(uSlopes,windUV).rgb;
        vec2 wind=wavelet.rg*2.-1.;
        float footprint=max(length(dFdx(windUV)),length(dFdy(windUV)));
        float detail=1.-smoothstep(.005,.030,footprint);
        vec2 slope=swell*(.24+.41*detail)+(wind*breeze)*(.35*detail);
        float skyPatch=smoothstep(-.18,.70,dot(slope,vec2(-.55,.83)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.69,.68),.14*skyPatch);
        // Only the windward shoulder catches the sky. Fade the curved glints
        // when a pixel spans too much of a wavelet to distinguish its crest.
        float shoulder=abs(wavelet.b-.55+.09*swell.y);
        float crest=(1.-smoothstep(.025,.14,shoulder))*smoothstep(.12,.54,dot(wind,vec2(.84,.54)))
                   *(.4+.6*smoothstep(-.55,.4,swell.x))*detail*detail;
        diffuseColor.rgb+=vec3(.063,.084,.080)*crest+vec3(.10,.063,.021)*uGold*(skyPatch+crest)
                         +vec3(.16,.21,.21)*rainRings(waterCoord.xy,uLife*.62,uWet*.72);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize(normal+mat3(viewMatrix)*vec3(-slope.x,0.,-slope.y)*.14);`);
  };
}
