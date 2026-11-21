import * as T from 'three';
import {mainEngineX,shuntStackX} from './operations.js';
import {mineralPose} from './region-traffic.js';
import {commuterX} from './services.js';

const noiseGLSL = `
float hash(vec2 p) {return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p) {
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p) {return .52*noise(p)+.27*noise(p*2.07+5.)+.14*noise(p*4.19+13.)+.07*noise(p*8.31);}
`;
const colourOutput = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

function makeSky(scene,shift) {
  const sky=new T.Mesh(new T.SphereGeometry(1850,40,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{shift},
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float shift;varying vec3 dir;${noiseGLSL}
      void main(){
        vec3 d=normalize(dir);float h=clamp(d.y,0.,1.);
        vec3 c=mix(vec3(.53,.61,.64),vec3(.17,.29,.39),smoothstep(0.,.64,h));
        float bank=fbm(vec2(atan(d.z,d.x)*2.9,d.y*14.+2.3));
        c+=vec3(.19,.17,.14)*(bank-.44)*1.9;
        vec2 uv=d.xz/max(.14,h+.12);float cloud=smoothstep(.45,.79,fbm(uv*1.6));
        c=mix(c,vec3(.81,.82,.78),cloud*.65*smoothstep(.015,.25,h));
        c=mix(c,vec3(.57,.32,.18)+vec3(.19,.14,.09)*bank,clamp(1.-abs(shift-1.),0.,1.)*.73);
        c=mix(c,vec3(.017,.031,.063)+.018*bank,clamp(shift-1.,0.,1.));
        gl_FragColor=vec4(c,1.);${colourOutput}
      }`
  }));
  sky.renderOrder=-20;scene.add(sky);
  // A directional sky reflection preserves the contrast of cast iron and riveted steel.
  const cv=document.createElement('canvas');cv.width=256;cv.height=128;
  const c=cv.getContext('2d'),g=c.createLinearGradient(0,0,0,128);
  for(const [p,col] of [[0,'#718999'],[.37,'#bacad0'],[.48,'#efdfbd'],[.54,'#838782'],[.70,'#5e615b'],[1,'#4b4c49']]) g.addColorStop(p,col);
  c.fillStyle=g;c.fillRect(0,0,256,128);
  const env=new T.CanvasTexture(cv);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;
  return env;
}

function canal(scene,shift) {
  const mat=new T.ShaderMaterial({
    uniforms:{clock:{value:0},shift},
    vertexShader:`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`uniform float clock,shift;varying vec3 w;${noiseGLSL}
      void main(){
        vec2 p=w.xz; float t=clock*.25;
        float drift=fbm(vec2(p.x*.62,p.y*.28-t*.25));
        float rip=sin(p.y*6.+p.x*.38+drift*10.+t*2.)*.5+.5;
        float spec=pow(rip,12.)*smoothstep(.41,.72,drift);
        float bend=clamp((-p.y-32.)/102.,0.,1.);
        float cx=48.+43.*bend*bend*(3.-2.*bend);
        float bank=smoothstep(0.,3.,9.7-abs(p.x-cx));
        float under=1.-smoothstep(3.4,5.4,abs(p.y-21.+drift*.4));
        vec3 c=mix(vec3(.047,.083,.084),vec3(.12,.21,.22),bank);
        c+=vec3(.043,.056,.059)*drift+vec3(.14,.145,.13)*spec*bank;
        c*=1.-under*.43;
        float dist=length(cameraPosition-w);
        c=mix(c,vec3(.12,.22,.24),smoothstep(150.,640.,dist)*.39);
        c*=mix(vec3(1.),vec3(.10,.14,.21),smoothstep(.4,2.,shift));
        gl_FragColor=vec4(c,1.);${colourOutput}
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(74,928),mat);
  mesh.rotation.x=-Math.PI/2;mesh.position.set(70,-2.77,-4);scene.add(mesh);
  return t=>{mat.uniforms.clock.value=t;};
}

function smoke(scene) {
  // Each puff remembers the funnel's position at emission, including for moving trains.
  const vents=[
    {x:()=>-41,y:25.5,z:31.1,r:1.45,life:15,dx:1.15,lift:.93,dark:1},
    {x:()=>-28,y:25.5,z:25.75,r:1.05,life:11.5,dx:1.15,lift:.91,dark:.75},
    {x:()=>22,y:26,z:23.05,r:.87,life:12,dx:1.15,lift:.86,dark:.55},
    {x:t=>mainEngineX(t)+2.62,y:-19,z:4.80,r:.46,life:6,dx:.86,lift:.70,dark:.85},
    {x:shuntStackX,y:-10,z:4.80,r:.38,life:5.5,dx:.86,lift:.62,dark:.5},
    {x:t=>commuterX(t)+2.62,y:-23,z:4.8,r:.39,life:6.4,dx:.86,lift:.68,dark:.72},
    {funnel:t=>{const p=mineralPose(t);return [p.x+2.62*Math.cos(p.angle),p.y+2.62*Math.sin(p.angle),p.z+4.04];},
      r:.39,life:6.1,dx:.87,lift:.70,dark:.81},
    {x:()=>267,y:57,z:31.1,r:1.05,life:12,dx:1.1,lift:.94,dark:.73},
    {x:()=>-296,y:91,z:24.6,r:.76,life:10,dx:1.05,lift:.89,dark:.70},
    {x:()=>126,y:25,z:31.1,r:1.1,life:14,dx:1.15,lift:.94,dark:.72},
    {x:()=>-139,y:41,z:24.6,r:.9,life:12.7,dx:1.15,lift:.84,dark:.63},
  ];
  const per=21,n=per*vents.length,geometry=new T.InstancedBufferGeometry();
  const quad=new T.PlaneGeometry(1,1);
  geometry.index=quad.index;geometry.setAttribute('position',quad.attributes.position);geometry.setAttribute('uv',quad.attributes.uv);
  const centres=new T.InstancedBufferAttribute(new Float32Array(n*3),3);
  const data=new T.InstancedBufferAttribute(new Float32Array(n*4),4);
  geometry.setAttribute('centre',centres);geometry.setAttribute('puff',data);geometry.instanceCount=n;
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 centre;attribute vec4 puff;varying vec2 tex;varying vec4 v;
      void main(){tex=uv;v=puff;vec4 mv=viewMatrix*vec4(centre,1.);
        float a=puff.y;mat2 rot=mat2(cos(a),-sin(a),sin(a),cos(a));
        mv.xy+=rot*position.xy*puff.x;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying vec2 tex;varying vec4 v;${noiseGLSL}
      void main(){vec2 p=tex-.5;float cloud=fbm(tex*4.6+v.y);
        float shape=1.-smoothstep(.12,.49,length(p)+(.5-cloud)*.28);
        float a=shape*v.z*(.45+cloud*.6);if(a<.004)discard;
        vec3 c=mix(vec3(.52,.56,.54),vec3(.065,.079,.086),v.w*.90);
        c+=.105*cloud;gl_FragColor=vec4(c,a);${colourOutput}
      }`
  });
  const mesh=new T.Mesh(geometry,mat);mesh.frustumCulled=false;mesh.renderOrder=4;scene.add(mesh);
  return t=>{
    vents.forEach((vent,i)=>{
      for(let j=0;j<per;j++){
        const f=T.MathUtils.euclideanModulo(t/vent.life+j/per+i*.123,1),age=f*vent.life;
        const k=i*per+j,phase=j*2.4+i;
        const [vx,vy,vz]=vent.funnel?vent.funnel(t-age):[vent.x(t-age),vent.y,vent.z];
        const x=vx+age*vent.dx+Math.sin(phase+f*4.3)*f*.91;
        centres.setXYZ(k,x,vz+age*vent.lift+f*Math.sin(phase)*.7,-vy-age*.30+Math.cos(phase+f*3)*f*.78);
        data.setXYZW(k,vent.r*(1.4+f*6.8),phase+f*.95,
          (1-f)**1.18*Math.min(1,f*28)*.72,vent.dark*(1-f*.49));
      }
    });
    centres.needsUpdate=true;data.needsUpdate=true;
  };
}

function furnaceSparks(scene) {
  const positions=new Float32Array(64*3),geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(positions,3));
  const mat=new T.PointsMaterial({size:.087,color:0xffae42,transparent:true,opacity:.84,depthWrite:false});
  const sparks=new T.Points(geo,mat);sparks.frustumCulled=false;scene.add(sparks);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d'),halo=ctx.createRadialGradient(48,48,0,48,48,48);
  halo.addColorStop(0,'rgba(255,110,27,.64)');halo.addColorStop(.28,'rgba(255,75,9,.25)');
  halo.addColorStop(1,'rgba(255,65,5,0)');ctx.fillStyle=halo;ctx.fillRect(0,0,96,96);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const lights=[[4,1.08,-5.49],[17,1.03,-10.77]].map(([x,y,z])=>{
    const glow=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    glow.position.set(x,y,z);glow.scale.set(4.1,3.35,1);scene.add(glow);return glow;
  });
  return t=>{
    lights.forEach((g,i)=>{g.material.opacity=.68+.12*Math.sin(t*5+i)+.08*Math.sin(t*9.1);});
    for(let i=0;i<64;i++){
      const f=(t*(.38+i%4*.07)+i*.618)%1, second=i%2===1;
      positions[i*3]=(second?17:4)+Math.sin(i*7.1)*f*1.27;
      positions[i*3+1]=.75+Math.sin(f*Math.PI)*(1+i%6*.32);
      positions[i*3+2]=-(second?10.48:5.32)+Math.cos(i*3.8)*f*1.27;
    }
    geo.attributes.position.needsUpdate=true;
  };
}

export function atmosphere(scene,renderer) {
  const shift={value:0};
  const input=makeSky(scene,shift),pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromEquirectangular(input).texture;
  scene.environmentIntensity=.57;input.dispose();pmrem.dispose();
  const water=canal(scene,shift),plumes=smoke(scene),sparks=furnaceSparks(scene);
  return (t,light)=>{shift.value=light;water(t);plumes(t);sparks(t);};
}
