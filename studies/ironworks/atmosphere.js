import {rainRingsGLSL} from '../creek-hamlet/source/rain-field.js';
import * as T from 'three';
import {riverIslands} from './river-islands.js';
import {activeShunter} from './operations.js';
import {mainPose,passengerPose} from './rail-circuits.js';

const noiseGLSL = `
float hash(vec2 p) {return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p) {
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p) {return .52*noise(p)+.27*noise(p*2.07+5.)+.14*noise(p*4.19+13.)+.07*noise(p*8.31);}
`;
const colourOutput = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

function makeSky(scene,shift,cover) {
  const sky=new T.Mesh(new T.SphereGeometry(1850,40,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{shift,cover},
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float shift,cover;varying vec3 dir;${noiseGLSL}
      void main(){
        vec3 d=normalize(dir);float h=clamp(d.y,0.,1.);
        vec3 c=mix(vec3(.53,.61,.64),vec3(.17,.29,.39),smoothstep(0.,.64,h));
        float bank=fbm(vec2(atan(d.z,d.x)*2.9,d.y*14.+2.3));
        c+=vec3(.19,.17,.14)*(bank-.44)*1.9;
        vec2 uv=d.xz/max(.14,h+.12);float cloud=smoothstep(.45,.79,fbm(uv*1.6));
        c=mix(c,vec3(.81,.82,.78),cloud*.65*smoothstep(.015,.25,h));
        c=mix(c,vec3(.57,.32,.18)+vec3(.19,.14,.09)*bank,clamp(1.-abs(shift-1.),0.,1.)*.73);
        c=mix(c,vec3(.017,.031,.063)+.018*bank,clamp(shift-1.,0.,1.));
        c=mix(c,vec3(.29,.34,.37)*(.85+.38*bank)*(1.-.40*shift),cover*.83);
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

function canal(scene,shift,cover,plan,bridge,wet,mist) {
  const mat=new T.ShaderMaterial({
    fog:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clock:{value:0},shift,cover,bridge,wet,mist},
    vertexShader:`#include <fog_pars_vertex>
      attribute vec3 chart;varying vec3 w,section;
      void main(){w=(modelMatrix*vec4(position,1.)).xyz;section=chart;vec4 mvPosition=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader:`#include <fog_pars_fragment>
      uniform float clock,shift,cover,bridge,wet,mist;varying vec3 w,section;${noiseGLSL}
      ${rainRingsGLSL}
      void main(){
        vec2 p=w.xz; float t=clock*.25;
        float drift=fbm(vec2(p.x*.62,p.y*.28-t*.25));
        float rip=sin(p.y*6.+p.x*.38+drift*10.+t*2.)*.5+.5;
        float spec=pow(rip,12.)*smoothstep(.41,.72,drift);
        float bank=smoothstep(0.,3.,section.y*(1.-abs(section.x)));
        float under=bridge*(1.-smoothstep(3.4,5.4,abs(section.z+21.+drift*.4)));
        vec3 c=mix(vec3(.047,.083,.084),vec3(.12,.21,.22),bank);
        c+=vec3(.043,.056,.059)*drift+vec3(.14,.145,.13)*spec*bank;
        c*=1.-under*.43;
        float dist=length(cameraPosition-w);
        c=mix(c,vec3(.12,.22,.24),smoothstep(150.,640.,dist)*.39);
        c=mix(c,vec3(.20,.225,.23),mist*bank*(.18+.28*fbm(p*.039+vec2(t*.035,0.))));
        c=mix(c,vec3(.112,.139,.145),cover*.61)+rainRings(p,clock,wet)*vec3(.062,.074,.081);
        c*=mix(vec3(1.),vec3(.10,.14,.21),smoothstep(.4,2.,shift));
        gl_FragColor=vec4(c,1.);${colourOutput}
        #include <fog_fragment>
      }`
  });
  const geometry=new T.PlaneGeometry(1,1,1,234),pos=geometry.attributes.position,chart=[];
  for(let i=0;i<pos.count;i++){
    const row=Math.floor(i/2),y=row===0?3200:row===234?-3200:472-4*row,t=T.MathUtils.smoothstep(y,32,134),x=48+43*t+pos.getX(i)*22;
    const [px,py]=plan.map(x,y),cx=48+43*t;
    const left=plan.map(cx-9.7,y)[0],right=plan.map(cx+9.7,y)[0],width=(right-left)/2;
    pos.setXYZ(i,px,-2.77,-py);chart.push((px-(left+right)/2)/width,width,y);
  }
  geometry.setAttribute('chart',new T.Float32BufferAttribute(chart,3));geometry.computeBoundingSphere();
  const mesh=new T.Mesh(geometry,mat);scene.add(mesh);
  riverIslands(scene,plan);
  return t=>{mat.uniforms.clock.value=t;};
}

function smoke(scene,plan,construction) {
  const mineralPose=plan.rail.mineralPose;
  // Each puff remembers the funnel's position at emission, including for moving trains.
  const vents=[
    ...(plan.family===4?[{key:plan.coreHall,x:-28,y:25.5,z:25.75,r:1.05,life:11.5,dx:1.15,lift:.91,dark:.75}]:[]),
    {key:'blast_furnace/0',x:22,y:26,z:23.05,r:.87,life:12,dx:1.15,lift:.86,dark:.55},
    ...[[plan.trains?.main??mainPose,'rail-bridge','Locomotive'],[activeShunter,'rail-bridge','Fireless'],
        [plan.trains?.passenger??passengerPose,'passenger/0','SaddleTank'],[mineralPose,'mineral-bridge',plan.rail.mineralEngine]].map(
      ([pose,key,engine])=>{
        const fireless=engine==='Fireless';
        const along=fireless?2.54:2.64,lateral=fireless?.98:0;
        const funnel=t=>{
          const p=pose(t),c=Math.cos(p.angle),s=Math.sin(p.angle);
          return [p.x+along*c-lateral*s,p.y+along*s+lateral*c,p.z+(fireless?.84:4.04)];
        };
        return {key,funnel,r:fireless?.16:.43,life:fireless?2.4:6.1,dx:.86,lift:.70,dark:fireless?.03:.8};
      }),
  ];
  const stacks={boiler_stack:[31.1,1.35,.93],mill_stack:[24.6,.78,.68],chemical_chimney:[31.1,1.05,.72],
    cupola:[15.8,.49,.62],cooling_tower:[23.6,1.28,.05],glass_cone:[29.4,.63,.52],coke_ovens:[22,.72,.85]};
  for(const building of plan.items){
    const spec=stacks[building.key];if(!spec)continue;
    building.places.forEach(([x,y,base,angle,scale=1],i)=>{
      const p=plan.pose({x,y,angle:angle*Math.PI/180}),c=Math.cos(p.angle),s=Math.sin(p.angle);
      const coke=building.key==='coke_ovens',v=coke?1.2:0;
      for(const u of coke?[-11,11]:[0]){
        vents.push({key:building.key+'/'+i,mapped:true,x:p.x+scale*(u*c-v*s),y:p.y+scale*(u*s+v*c),z:base+spec[0]*scale,
          r:spec[1]*scale,life:12,dx:1.05,lift:.94,dark:spec[2]});
      }
    });
  }
  for(const vent of vents){
    if(!vent.funnel){
      const moved=vent.key===plan.coreHall?plan.modules?.hall:vent.key==='blast_furnace/0'?plan.modules?.furnace:null;
      const [x,y]=vent.mapped?[vent.x,vent.y]:(moved?.world??plan.map)(vent.x,vent.y);vent.origin=[x,y,vent.z];
    }
    vent.stage=construction.stage.get(vent.key);
  }
  const per=21,n=per*vents.length,geometry=new T.InstancedBufferGeometry();
  const quad=new T.PlaneGeometry(1,1);
  geometry.index=quad.index;geometry.setAttribute('position',quad.attributes.position);geometry.setAttribute('uv',quad.attributes.uv);
  const centres=new T.InstancedBufferAttribute(new Float32Array(n*3),3);
  const data=new T.InstancedBufferAttribute(new Float32Array(n*4),4);
  geometry.setAttribute('centre',centres);geometry.setAttribute('puff',data);geometry.instanceCount=n;
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 centre;attribute vec4 puff;varying vec2 tex;varying vec4 v;
      void main(){tex=uv;v=puff;vec4 mv=modelViewMatrix*vec4(centre,1.);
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
  return (t,step)=>{
    vents.forEach((vent,i)=>{
      if(vent.stage>step){
        for(let j=0;j<per;j++)data.setZ(i*per+j,0);
        return;
      }
      for(let j=0;j<per;j++){
        const f=T.MathUtils.euclideanModulo(t/vent.life+j/per+i*.123,1),age=f*vent.life;
        const k=i*per+j,phase=j*2.4+i;
        const [vx,vy,vz]=vent.funnel?vent.funnel(t-age):vent.origin;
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

export function atmosphere(scene,renderer,world,effects,plan,construction) {
  const shift={value:0},cover={value:0},bridge={value:0},wet={value:0},mist={value:0};
  const input=makeSky(scene,shift,cover),pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromEquirectangular(input).texture;
  scene.environmentIntensity=.57;input.dispose();pmrem.dispose();
  const forge=new T.Group();effects.add(forge);
  const water=canal(world,shift,cover,plan,bridge,wet,mist),plumes=smoke(effects,plan,construction),sparks=furnaceSparks(forge);
  let step=0;
  const update=(t,light,cloud,rain,foggy)=>{shift.value=light;cover.value=cloud;wet.value=rain;mist.value=Number(foggy);water(t);plumes(t,step);if(forge.visible)sparks(t);};
  update.stage=n=>{step=n;bridge.value=Number(n>=construction.stage.get('rail-bridge'));forge.visible=n>=construction.stage.get('blast_furnace/0');};
  return update;
}
