import {rainRingsGLSL} from '../creek-hamlet/source/rain-field.js';
import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {generator,vec,weathering} from './mesh.js';
import {tree,palm} from './planting.js';
import {islands,coastPoint} from './island-plan.js';
import {transformedMeshes} from './survey.js';

export function land(m,outline,color){
  const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));
  const geo=new T.ShapeGeometry(shape);geo.rotateX(-Math.PI/2);
  m.surface(geo,weathering(new T.MeshStandardMaterial({color,roughness:1}),.12));
}
function yacht(mesh,x,z,yaw,design){
  const frame=new T.Matrix4().makeRotationY(yaw).setPosition(x,-1.25,z);
  const m=transformedMeshes(mesh,frame),timber='#af9068',shell='#ede1c7',pane='#55747f';
  if(design==='dayCat'){
    for(const side of [-1,1])m.oval(side*.74,.21,0,.32,.41,3.01,shell);
    m.box(0,.53,-.40,1.63,.18,4.39,timber);m.box(0,.80,-.75,1.20,.35,1.76,shell);
  }else{
    m.oval(0,.23,0,.94,.50,2.91,design==='runabout'?'#995f4d':shell);
    m.oval(0,.54,0,.88,.14,2.65,timber);
  }
  if(design==='sloop'||design==='dayCat'){
    const top=design==='sloop'?6.3:4.8,rig='#e8e5cf',mastZ=.32;
    m.column(0,(top+.60)/2,mastZ,.057,top-.60,rig);
    m.beam(vec(0,1.45,mastZ),vec(0,1.42,-2.07),.105,rig);
    m.oval(0,1.51,-.82,.17,.19,1.22,design==='sloop'?'#718ca0':'#b98a66');
    for(const end of [-2.57,2.53])m.beam(vec(0,top-.04,mastZ),vec(0,.66,end),.032,rig);
    if(design==='sloop'){
      m.oval(0,.85,-.18,.66,.38,1.32,shell);
      for(const side of [-1,1])for(const zz of [-.60,.12])m.oval(side*.61,.85,zz,.045,.13,.23,pane);
    }
  }else if(design==='cabinCruiser'){
    m.box(0,1.00,.19,1.47,.76,2.90,shell);m.box(0,1.40,.18,1.50,.47,2.54,pane);
    m.box(0,1.70,.15,1.66,.15,2.87,shell);m.box(0,1.92,.55,.92,.32,.83,pane);
    for(const side of [-1,1])for(const zz of [-.58,.38])m.box(side*.74,1.40,zz,.06,.48,.09,shell);
  }else{
    for(const zz of [-1.43,-.53])m.box(0,.73,zz,1.24,.33,.33,'#e3cba0');
    m.box(0,.95,.29,1.40,.55,.10,pane);m.oval(0,.72,1.15,.76,.13,1.21,shell);
    m.box(0,.56,-2.53,.42,.72,.48,'#485854');
  }
}
export function shoreStrip(m,loop,rows){
  const pos=[],colors=[],uv=[],indices=[];
  for(const p of loop)for(const [radius,y,tint] of rows){
    const [x,z]=coastPoint(p,p.width*radius);
    const color=new T.Color(tint);pos.push(x,y,z);colors.push(color.r,color.g,color.b);uv.push(x/8,z/8);
  }
  for(let i=0;i<loop.length;i++)for(let j=0;j<rows.length-1;j++){
    const a=i*rows.length+j,b=((i+1)%loop.length)*rows.length+j;
    indices.push(a,b,b+1,a,b+1,a+1);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
  m.surface(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}));
}
function shoreChart(islands){
  const c=document.createElement('canvas');c.width=2048;c.height=1536;
  const g=c.getContext('2d');g.scale(1,1);g.translate(1050,850);
  g.fillStyle='black';g.fillRect(-1050,-850,2048,1536);g.lineJoin='round';g.globalCompositeOperation='lighten';
  for(const loop of islands){
    g.beginPath();loop.forEach((p,i)=>{const [x,z]=coastPoint(p,p.width);if(i===0)g.moveTo(x,z);else g.lineTo(x,z);});g.closePath();
    for(let width=62;width>=2;width-=2){
      const value=Math.round(255*(1-width/64)**1.55);
      g.strokeStyle='rgb('+value+','+value+','+value+')';g.lineWidth=width;g.stroke();
    }
    g.fillStyle='white';g.fill();
  }
  const map=new T.CanvasTexture(c);map.flipY=false;map.generateMipmaps=false;map.minFilter=T.LinearFilter;return map;
}
const umbrellaPanels=[new T.MeshStandardMaterial({color:'#fff2cb',side:T.DoubleSide}),...['#f36b51','#339fbd','#e8a435'].map(color=>new T.MeshStandardMaterial({color,side:T.DoubleSide}))];
function umbrella(m,x,z,style,y=-.37){
  m.column(x,y+.90,z,.053,1.8,'#b29161');
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,b=(i+1)*Math.PI/4,g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([x,y+2.13,z,x+1.4*Math.cos(b),y+1.69,z+1.4*Math.sin(b),x+1.4*Math.cos(a),y+1.69,z+1.4*Math.sin(a)],3));
    g.computeVertexNormals();g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1],2));m.surface(g,umbrellaPanels[i%2?0:1+style%3]);
  }
  for(const side of [-1,1])m.box(x+side*.82,y+.28,z+1.47,.63,.32,1.8,'#faf0cd',-.15);
}
const roofCone=new T.ConeGeometry(1,1,6);
function beachKiosk(m,x,z,color){
  m.box(x,.34,z,5.1,.59,4.1,'#dbb782');
  for(const dx of [-1.76,1.76])for(const dz of [-1.39,1.39])m.column(x+dx,1.75,z+dz,.13,2.85,'#f7e5bd');
  m.box(x,1.18,z+.27,3.75,1.61,1.8,'#f9df9c');
  m.box(x,2.01,z+.27,4.1,.18,2.2,'#966d4d');
  m.instance(roofCone,x,3.72,z,3.35,1.65,2.56,color,.52);
  m.column(x,4.74,z,.075,.64,'#c5a160');m.box(x+.36,4.90,z,.75,.33,.075,'#f4be63');
}
function beachGuest(m,x,z,y,index){
  const clothes=['#e04f46','#f3be36','#219caf','#4a83bb','#f7e5c6'];
  m.box(x,y+.32,z,.31,.54,.23,'#b88b69');
  m.oval(x,y+.85,z,.27,.40,.22,clothes[index%5]);m.oval(x,y+1.39,z,.22,.24,.21,'#d6a47c');
  if(index%3===0)m.column(x,y+1.57,z,.3,.095,'#e9cb87');
}
export function westernStreets(m){
  for(const x of [-260,-235])for(const z of [-109,-62])m.box(x,.068,z,5.65,.14,5.65,'#687879');
  const roads=[[-244,-62,-260,-62],[-260,-62,-260,-109],[-260,-109,-235,-109],[-235,-109,-235,-62]];
  for(const [x,z,xx,zz] of roads){
    m.box((x+xx)/2,.08,(z+zz)/2,Math.abs(xx-x)||3.85,.16,Math.abs(zz-z)||3.85,'#687879');
  }
}
export function landingHouse(m,i){
    const x=-253+i%3*5.4,z=-69-Math.floor(i/3)*9;
    m.box(x,1.58,z,3.80,3.1,4.3,'#fee2a4');m.instance(roofCone,x,3.65,z,2.8,1.34,3.3,i%2?'#eda15c':'#5aaab6',.52);
}
export function coast(m,shores=islands,beach=null){
  const rand=generator(1443);
  for(const [i,loop] of shores.entries()){
    const grass=i===shores.length-1?'#91a777':'#94b075';
    land(m,loop.map(p=>coastPoint(p,0)),grass);
    shoreStrip(m,loop,[[0,0,grass],[.13,-.025,'#acc685'],[.25,-.13,'#ead78f'],[.61,-.40,'#ffe3a0'],[.93,-.91,'#f5da94'],[1.18,-1.42,'#bdddb0']]);
    if(i===0){
      loop.forEach((p,j)=>{
        const [x,z]=coastPoint(p,-2.9-rand()*2);
        if(Math.abs(z+62)<8||Math.abs(z+56)<4||(z>85&&(Math.abs(x+82)<4||Math.abs(x-88)<4)))return;
        if(j%4===0)palm(m,x,z,.79+rand()*.35,0,j);
        if(j%11===0&&z>60){palm(m,x-1.9,z-.63,.63,0,j+.6);tree(m,x+2.1,z-1.35,.63);}
        if(j%4===0&&(z>65||x>127||z< -96)){
          const [bx,bz]=coastPoint(p,p.width*.51);const furniture=beach?beach(j,bx,bz):m;umbrella(furniture,bx,bz,j);
          beachGuest(furniture,bx+1.85,bz+.63,-.4,j);
          if(j%8===0)beachGuest(furniture,bx+2.6,bz-.28,-.4,j+1);
        }
      });
    }else if(i===1){
      loop.filter((p,j)=>j%7===0&&Math.abs(p.z+60)>7).forEach((p,j)=>{const [x,z]=coastPoint(p,-3);palm(m,x,z,.78,0,j);});
    }else if(i===shores.length-1){
      loop.forEach((p,j)=>{
        if((p.x>-74&&p.x<24&&p.z<151)||Math.abs(p.x)>620||p.z>530||j%3 || Math.abs(p.x+82)<6 || Math.abs(p.x-88)<6 || (p.z<152 && Math.abs(p.x-34)<13))return;
        const [x,z]=coastPoint(p,-2.6);
        if(j%2)palm(m,x,z,.78,0,j);else tree(m,x,z,.94);
      });
    }else{
      const cx=loop.reduce((n,p)=>n+p.x,0)/loop.length,cz=loop.reduce((n,p)=>n+p.z,0)/loop.length;
      for(let k=0;k<(i===2?110:22);k++){
        const p=loop[Math.floor(rand()*loop.length)],t=.80*Math.sqrt(rand());
        const x=cx+(p.x-cx)*t,z=cz+(p.z-cz)*t;if(i===2&&x> -266&&x< -213&&z>-114&&z< -55)continue;
        tree(m,x,z,.65+rand()*.72);
      }
    }
  }
  if(beach)return;
  westernStreets(m);
  for(let i=0;i<8;i++)landingHouse(m,i);
  resortShore(m);
}
export function resortShore(m,part=()=>m,boats=['sloop','cabinCruiser','dayCat','runabout','sloop','cabinCruiser']){
  const beachColors=['#45aac0','#ed9461','#60b5a9','#ebb657'];
  for(const [i,x] of [-107,-28,5,28,81,111].entries()){
    const z= x> -45 && x<24 ?99:94.8;
    const m=part("kiosk",i);
    beachKiosk(m,x,z,beachColors[i%4]);
    for(let j=0;j<3;j++){beachGuest(m,x+2.9+j*.63,z+1.7+j%2,.04,i+j);}
  }
  for(let i=0;i<13;i++){
    const m=part("kayaks",0);
    const x=68+(i%7)*2.7,z=102+(i>6?2.2:0);
    m.oval(x,.26,z,.52,.15,1.55,beachColors[i%4],-.32);
  }
  // Low boardwalk between the sail-shaped hall and the public beach.
  const walk=part('boardwalk',0);
  walk.box(-57,.19,92,44,.38,3.5,'#ebc994');
  for(const x of [-76,-68,-61,-52,-40])palm(walk,x,94.5,.83,0,x);
  for(let i=0;i<3;i++){
    const m=part('marina',i),x=48+i*8;m.box(x,-.19,113,1.05,.51,18,'#caa57b');
    for(const s of [-1,1]){
      const index=i*2+(s+1)/2;
      yacht(part('yacht',index),x+s*2.0,117-i%2*3,.04*s,boats[index]);
    }
  }
}
export function sea(scene,shores=islands){
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),wet:{value:0},color:{value:new T.Color('#428e97')},tDiffuse:{value:null},textureMatrix:{value:new T.Matrix4()},time:{value:0},night:{value:0},cloud:{value:0},horizon:{value:new T.Color()},shoals:{value:shoreChart(shores)}};
  const reflector=new Reflector(new T.PlaneGeometry(7000,7000),{textureWidth:768,textureHeight:512,clipBias:.002,shader:{
    uniforms,vertexShader:`#include <fog_pars_vertex>
    uniform mat4 textureMatrix; varying vec4 reflected;varying vec3 world;
    void main(){world=(modelMatrix*vec4(position,1.)).xyz;reflected=textureMatrix*vec4(position,1.);vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader:`#include <fog_pars_fragment>
    uniform sampler2D tDiffuse,shoals;uniform float time,night,cloud,wet;uniform vec3 horizon;varying vec4 reflected;varying vec3 world;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    ${rainRingsGLSL}
    void main(){vec2 p=world.xz;float w=noise(p*vec2(.15,.73)+vec2(time*.16,-time*.22));
    float waves=sin(p.y*1.23+p.x*.19+time*1.6+w*4.)*.5+.5;vec2 uv=reflected.xy/reflected.w;
    float impacts=rainRings(p,time,wet);
    uv+=vec2((w-.5)*.008,(waves-.5)*.005)*(1.+wet*.65)+impacts*.0018;vec3 mirrored=texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
    float variation=noise(p*.055)*.6+noise(p*.017)*.4;
    vec2 chart=(p+vec2(1050.,850.))/vec2(2048.,1536.);float edgeDist=min(min(chart.x,1.-chart.x),min(chart.y,1.-chart.y));float depth=texture2D(shoals,clamp(chart,0.,1.)).r*smoothstep(0.,.025,edgeDist);
    vec3 deep=mix(vec3(.008,.094,.29),vec3(.021,.204,.44),variation);
    vec3 water=mix(deep,vec3(.052,.47,.60),smoothstep(.02,.53,depth));
    water=mix(water,vec3(.39,.76,.66),smoothstep(.47,.98,depth));
    float luminance=dot(water,vec3(.21,.72,.07));
    water=mix(water,luminance*vec3(.52,.75,.82),cloud*.81);
    water=mix(water,vec3(.019,.073,.145),night*.80);
    float view=1.-clamp(normalize(cameraPosition-world).y,0.,1.);
    vec3 result=mix(water,mirrored,.065+.28*view*view)+vec3(.018,.035,.040)*waves*smoothstep(.45,.77,w);
    float foam=(1.-smoothstep(.009,.038,abs(depth-(.88+.025*sin(time*1.1+p.x*.19+p.y*.12)))))*smoothstep(.33,.69,w);
    result=mix(result,vec3(.83,.96,.85),foam*(1.-night)*.41);
    result=mix(result,horizon,.21*cloud)+vec3(.077,.091,.095)*impacts*(1.-night*.8);
    gl_FragColor=vec4(result,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    }`}});reflector.material.fog=true;reflector.rotation.x=-Math.PI/2;reflector.position.y=-1.25;
  const renderReflection=reflector.onBeforeRender.bind(reflector);let last=-1000;
  reflector.onBeforeRender=(...args)=>{if(performance.now()-last>145){last=performance.now();renderReflection(...args);}};
  scene.add(reflector);return reflector;
}

// A slow observation wheel marks the neighborhood end of the promenade.
export function promenadeWheel(m,scene){
  const x=103,z=76,hub=12.0,r=9.9;
  for(const sz of [-1,1])for(const sx of [-1,1]){
    m.beam(vec(x+sx*6.5,.6,z+sz*3.8),vec(x,hub,z+sz*1.3),.54,'#cad7c9');
  }
  const parts=new T.Group();parts.position.set(x,hub,z);scene.add(parts);
  const trim=new T.MeshStandardMaterial({color:'#ede0c7',metalness:.16,roughness:.45});
  const vertices=[];
  for(let i=0;i<40;i++)for(const dz of [-.87,.87]){
    const a=i*Math.PI/20;vertices.push(0,0,0,r*Math.cos(a),r*Math.sin(a),dz);
  }
  const spokeMesh=new T.BufferGeometry();spokeMesh.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  const spokes=new T.LineSegments(spokeMesh,new T.LineBasicMaterial({color:'#bec5b6'}));parts.add(spokes);
  for(const dz of [-.87,.87]){
    const rim=new T.Mesh(new T.TorusGeometry(r,.18,6,88),trim);rim.position.z=dz;parts.add(rim);
  }
  const cabins=[],box=new T.BoxGeometry(1.12,1.12,1.8);
  for(let i=0;i<20;i++){
    const angle=i*Math.PI/10,pivot=new T.Group(),cab=new T.Mesh(box,i%2?trim:new T.MeshStandardMaterial({color:'#be8068'}));
    pivot.position.set(r*Math.cos(angle),r*Math.sin(angle),0);cab.position.y=-.71;pivot.add(cab);parts.add(pivot);cabins.push(pivot);
  }
  return time=>{const a=time*.045;parts.rotation.z=a;for(const cab of cabins)cab.rotation.z=-a;};
}
