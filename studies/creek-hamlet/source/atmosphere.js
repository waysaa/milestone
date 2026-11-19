import * as T from 'three';
import ancientSites from './rain-sites.json';
const {sin,cos,PI}=Math,clamp=T.MathUtils.clamp;
const mix=T.MathUtils.lerp;
import {calendar} from './calendar.js';
export {seasons,weathers} from './calendar.js';
function uniforms(){return {uTime:{value:0},uWind:{value:.24},uSpring:{value:1},uAutumn:{value:0},uWet:{value:0}};}
const declarations='uniform float uTime,uWind,uSpring,uAutumn,uWet;\n';
function painted(original,kind,u,depth=false){
  const m=depth?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}):original.clone();
  m.customProgramCacheKey=()=>('hamlet-'+kind+(depth?'depth':'paint'));
  const plants=['tree','reed','crop','tuft'].includes(kind);
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,u);shader.vertexShader=declarations+shader.vertexShader;
    let motion='';
    if(plants){
      const weight=kind==='tree'?'smoothstep(.35,2.6,position.y)*.070':kind==='tuft'?'smoothstep(.20,.39,position.y)*.029':'smoothstep(.04,.76,position.y)*.095';
      motion=`vec4 site=vec4(position,1.);
#ifdef USE_INSTANCING
 site=instanceMatrix*site;
#endif
site=modelMatrix*site;float wind=(sin(uTime*1.75+site.x*.91+site.z*.58)+.43*sin(uTime*2.8+site.z*1.65))*(.23+uWind)*(${weight});transformed.x+=wind;transformed.z+=wind*.38;`;
    }
    if(kind==='fire')motion=`if(position.y>.12&&position.y<.9&&color.r>color.g*1.35&&color.g>color.b*2.0&&color.r>.60){float h=clamp((position.y-.12)*2.,0.,1.);transformed.y+=.080*sin(uTime*9.+position.x*13.)*h;transformed.x+=.045*h*sin(uTime*7.+position.z*6.);}`;
    if(kind==='water')motion='if(position.y>-.190)transformed.x+=.068*sin(uTime*1.45+position.z*4.1);';
    if(motion && !(depth&&kind==='fire'))shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+motion);
    if(kind==='riverbank'&&!depth){
      shader.vertexShader='varying vec3 bankPos; varying vec3 bankPigment;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bankPos=position; bankPigment=color.rgb;');
      shader.fragmentShader=declarations+'varying vec3 bankPos; varying vec3 bankPigment;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float green=smoothstep(.98,1.16,bankPigment.g/max(bankPigment.r,.001))*smoothstep(1.18,1.50,bankPigment.g/max(bankPigment.b,.001));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.19,.90,.74),green*uAutumn*.78);
        if(bankPos.y<-.34 && bankPigment.b>bankPigment.r*1.36 && bankPigment.g>bankPigment.r*1.6){
          float ripple=sin(bankPos.x*5.2+bankPos.z*9.2-uTime*1.7+.72*sin(bankPos.z*3.1+uTime*.53))*sin(bankPos.x*2.9-bankPos.z*4.2+uTime*.4);
          float band=sin(bankPos.z*2.1+.45*sin(bankPos.x*.79)+uTime*.42);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.258,.241),.21+.095*band);
          diffuseColor.rgb+=vec3(.095,.116,.096)*smoothstep(.60,.96,ripple);
        }`);
    }
    if(!depth && (plants||kind==='ground')){
      const mask=kind==='ground'?'smoothstep(.87,1.02,color.g/max(color.r,.001))*step(.14,position.y)':kind==='tuft'?'smoothstep(.85,1.04,color.g/max(color.r,.001))*smoothstep(.14,.25,position.y)': 'smoothstep(.82,1.00,color.g/max(.001,color.r))*smoothstep(1.14,1.65,color.g/max(.001,color.b))';
      const strength=kind==='ground'?'.66':'1.';
      shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
        float green=${mask};float value=dot(color.rgb,vec3(.24,.65,.11));
        vec3 springLeaf=vec3(value*1.04+.015,value*1.27+.015,value*.54+.018);
        vec3 summerLeaf=vec3(value*.66+.009,value*1.12+.011,value*.48+.012);
        float warm=.5+.5*sin(modelMatrix[3].x*1.3+position.x*1.6+position.y*.7);
        vec3 autumnLeaf=vec3(value*(1.46+.54*warm)+.026,value*(1.02-.45*warm)+.018,value*.29+.008);
        vColor.rgb=mix(vColor.rgb,mix(mix(summerLeaf,springLeaf,uSpring),autumnLeaf,uAutumn),green*${strength});
        vColor.rgb*=1.-uWet*${kind==='ground'?'.21':'.11'};
      `);
    }
    if(!depth&&kind==='water'){
      shader.vertexShader='varying vec3 riverPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nriverPoint=position;');
      shader.fragmentShader=declarations+'varying vec3 riverPoint;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float along=riverPoint.x*3.6-uTime*1.82;
        float rip=sin(along+sin(riverPoint.z*6.+along*.18)*1.7+riverPoint.z*11.);
        float crest=smoothstep(.72,.98,rip)*smoothstep(.14,.98,sin(riverPoint.z*17.+riverPoint.x*1.8-uTime*.53));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.71,.90,.99),uWet*.68);
        diffuseColor.rgb+=vec3(.071,.094,.071)*crest*step(-.20,riverPoint.y);
      `);
    }
  };
  return m;
}
function instanced(base,count,attrName,values,itemSize){
  const g=new T.InstancedBufferGeometry();g.index=base.index;for(const key in base.attributes)g.setAttribute(key,base.attributes[key]);
  g.setAttribute(attrName,new T.InstancedBufferAttribute(values,itemSize));g.instanceCount=count;return g;
}
function fxMaterial(uniforms,vertex,fragment){
  return new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,side:T.DoubleSide});
}
const fogEnd='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
function rain(group,u,sites){
  const attrs=new Float32Array(sites.length*4);
  for(let i=0;i<sites.length;i++)attrs.set([...sites[i],(i*.61803399)%1],4*i);
  const shared={clock:u.uTime,wet:u.uWet};
  const quad=new T.PlaneGeometry(1,1);
  const fall=instanced(quad,sites.length,'site',attrs,4);
  const drop=new T.Mesh(fall,fxMaterial(shared,`attribute vec4 site;uniform float clock,wet;varying float visibleDrop;
    void main(){float f=fract(site.w+clock*(.90+.63*site.w));float h=5.9*(1.-f);vec3 pos=site.xyz+vec3(-.23*h,h,.043*h);
    vec4 p=viewMatrix*vec4(pos,1.);p.xy+=vec2(position.x*(.010+.010*wet)-position.y*.046,position.y*(.20+.17*wet));
    visibleDrop=smoothstep(0.,.09,f)*(1.-smoothstep(.96,1.,f))*clamp(wet*1.6-site.w*.60,0.,1.);
    gl_Position=projectionMatrix*p;}`,`varying float visibleDrop;void main(){gl_FragColor=vec4(.66,.82,.90,.58*visibleDrop);`+fogEnd));
  // Expanding rings are centred on the same sampled roof, land or water surface as each streak.
  const spl=new T.Mesh(instanced(quad,sites.length,'site',attrs,4),fxMaterial(shared,`attribute vec4 site;uniform float clock,wet;varying vec2 uvRing;varying float opacity;
    void main(){float phase=fract(site.w+clock*(.90+.63*site.w));float p=clamp(phase/.29,0.,1.);
    vec3 pos=site.xyz+vec3(position.x,0.,position.y)*(.027+.22*p);pos.y+=.016;uvRing=position.xy*2.;
    opacity=(1.-p)*clamp(wet*1.6-site.w*.60,0.,1.);gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,`varying vec2 uvRing;varying float opacity;
    void main(){float r=length(uvRing);float ring=smoothstep(.65,.82,r)*(1.-smoothstep(.87,1.,r));gl_FragColor=vec4(.64,.80,.80,opacity*.67*ring);`+fogEnd));
  for(const obj of [drop,spl]){obj.frustumCulled=false;obj.renderOrder=5;group.add(obj);}
  return wet=>{const count=Math.floor(sites.length*clamp(wet*1.17,0,1));for(const obj of [drop,spl]){obj.visible=count>0;obj.geometry.instanceCount=count;}};
}
function smoke(group,u,chimneys){
  const origins=chimneys.map(p=>'vec3('+p.map(n=>n.toFixed(3)).join(',')+')');
  const count=24,g=instanced(new T.IcosahedronGeometry(1,0),count,'seed',Float32Array.from({length:count},(_,i)=>i),1);
  const material=fxMaterial({clock:u.uTime,wind:u.uWind},`attribute float seed;uniform float clock,wind;varying float alpha;
    void main(){bool hearth=seed<9.;float n=hearth?9.:15.;float id=hearth?seed:seed-9.;
    float age=fract(clock*(hearth?.32:.25)+id/n);vec3 start=hearth?${origins[0]}:${origins[1]??origins[0]};
    vec3 drift=vec3(age*age*(.49+wind*.90)+sin(age*6.+seed)*.06,age*(hearth?1.41:1.80),age*.14);
    vec3 p=start+drift+position*(.043+.12*age);alpha=.29*sin(3.14159*age);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`varying float alpha;void main(){gl_FragColor=vec4(.64,.60,.52,alpha);`+fogEnd);
  const o=new T.Mesh(g,material);o.frustumCulled=false;group.add(o);
}
function chimneyPlumes(group,u,origins){
  const n=12,attrs=Float32Array.from(origins.flatMap((p,i)=>Array.from({length:n},(_,j)=>[...p,j/n+i*.173]).flat()));
  const g=instanced(new T.PlaneGeometry(1,1),origins.length*n,'source',attrs,4);
  const material=fxMaterial({clock:u.uTime,wind:u.uWind},`attribute vec4 source;uniform float clock,wind;varying vec2 puff;varying float age,seed;
    void main(){seed=source.w;age=fract(seed+clock*.18);vec3 p=source.xyz;
    p.y+=age*(2.48+age*.69);p.x+=age*age*(1.34+1.60*wind)+.11*sin(age*6.+seed*13.);
    p.z+=age*.16+.11*sin(age*6.+seed*6.);vec4 v=viewMatrix*vec4(p,1.);
    puff=position.xy*2.;v.xy+=position.xy*(.24+age*1.03);gl_Position=projectionMatrix*v;}`,
    `varying vec2 puff;varying float age,seed;void main(){
    vec2 p=puff+vec2(.09*sin(puff.y*5.+seed*8.),.09*cos(puff.x*4.+age*8.));
    float a=(1.-smoothstep(.34,1.,length(p)))*sin(age*3.14159)*.37;
    gl_FragColor=vec4(mix(vec3(.49,.44,.39),vec3(.85,.82,.72),age),a);`+fogEnd);
  const clouds=new T.Mesh(g,material);clouds.frustumCulled=false;group.add(clouds);
}
function springFlowers(group,world){
  const trees=[],blossom=new T.IcosahedronGeometry(.046,0),dummy=new T.Object3D();
  world.traverse(o=>{if(o.isMesh && (o.userData.name||o.name).startsWith('8 •'))trees.push(o);});
  const pins=[];for(const tree of trees){
    const p=tree.geometry.attributes.position,c=tree.geometry.attributes.color,done=new Set();
    for(let i=0;i<p.count;i+=19){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),key=[x,y,z].map(v=>Math.round(v*7)).join(',');
      if(y<.90||c.getY(i)<c.getX(i)*.95||done.has(key))continue;
      done.add(key);pins.push(new T.Vector3(x,y+.036,z).applyMatrix4(tree.matrixWorld));
      if(done.size>=36)break;
    }
  }
  const flowers=new T.InstancedMesh(blossom,new T.MeshStandardMaterial({color:0xffddc9,roughness:1}),pins.length);
  pins.forEach((p,i)=>{dummy.position.copy(p);dummy.scale.set(1.1,.68,1);dummy.rotation.y=i;dummy.updateMatrix();flowers.setMatrixAt(i,dummy.matrix);});group.add(flowers);return flowers;
}
function duckWakes(group,ducks){
  const g=new T.RingGeometry(.82,1,24);g.rotateX(-PI/2);
  const wakes=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:0xb7ddd0,transparent:true,opacity:.36,depthWrite:false}),ducks.length*3);
  wakes.frustumCulled=false;group.add(wakes);const dummy=new T.Object3D();
  return time=>{let i=0;for(const a of ducks)for(let n=0;n<3;n++){
    const f=(time*.57+n/3+a.index*.21)%1,dist=.18+.62*f;
    dummy.position.set(a.root.position.x-sin(a.yaw)*dist,-.177,a.root.position.z-cos(a.yaw)*dist);
    dummy.rotation.y=a.yaw;const fade=sin(f*PI);dummy.scale.set((.10+.19*f)*fade,1,(.07+.13*f)*fade);
    dummy.updateMatrix();wakes.setMatrixAt(i++,dummy.matrix);
  }wakes.instanceMatrix.needsUpdate=true;};
}
const palette=[
  [0xffe2ab,0xf4f8ed,0xc2d2b0,0xeee6d2,2.42,1.49,.26],
  [0xf4eddb,0xdde6ef,0xb3b5a4,0xd5d8cf,1.17,1.82,.50],
  [0xd0dae5,0xc2d6df,0x889e9c,0xbccbc7,.71,1.63,.72],
  [0xc0d0e1,0xa8c0d1,0x71878e,0x97acb0,.36,1.34,1.0]
].map(row=>row.map((v,i)=>i<4?new T.Color(v):v));
const clearRiver=[0xffedce,0xe0eef9,0xb4a698,0xe0e0ce].map(hex=>new T.Color(hex)).concat([2.70,1.30,.30]);
const targetSky=new T.Color(),targetSun=new T.Color(),back=new T.Color();
const amber=new T.Color(0xffac68),moon=new T.Color(0xaac4ed),evening=new T.Color(0xa3b7dc),night=new T.Color(0x454e68);
export function atmosphere(session,life,site){
  const {world,sun,hemi,sky}=session;const u=uniforms(),group=new T.Group(),materialCache=new Map();
  function forKind(mesh,kind){
    if(!materialCache.has(kind))materialCache.set(kind,painted(mesh.material,kind,u));
    mesh.material=materialCache.get(kind);
    if(['tree','reed','crop'].includes(kind)){
      if(!materialCache.has('d'+kind))materialCache.set('d'+kind,painted(mesh.material,kind,u,true));
      mesh.customDepthMaterial=materialCache.get('d'+kind);
    }
  }
  world.traverse(o=>{if(!o.isMesh)return;
    if(site){
      if(o===site.terrain||o.name.startsWith('Outer_riverbanks')||o.name.startsWith('Meadow_slopes'))forKind(o,'riverbank');
      else if(/^(Coppice_tree|Planting_)/.test(o.name))forKind(o,'tree');
      return;
    }
    const name=o.userData.name||o.name,tag=name.split(/\s|•/)[0];
    if(((Number(tag)>=164&&Number(tag)<=177)||['8','7','68','69','70','75','81','190','191'].includes(tag)))forKind(o,'tree');else if(['15','189','193'].includes(tag))forKind(o,'reed');
    else if(['61','3','4','63','5','6','62','64','65','66','67','71'].includes(tag))forKind(o,'crop');else if(tag==='12')forKind(o,'fire');
    else if(name.startsWith('Water'))forKind(o,'water');
    else if(name.includes('bank stones'))forKind(o,'tuft');else if(name.includes('meadow, paths'))forKind(o,'ground');
  });
  world.add(group);group.name='Village atmosphere';const drawRain=rain(group,u,site?.sites??ancientSites);if(site)chimneyPlumes(group,u,site.smoke);
  else smoke(group,u,[[-3.34,.86,.36],[4.86,2.54,-2.51],[-23.68,3.03,1.92]]);
  const blossom=springFlowers(group,world),wake=duckWakes(group,life.actors.filter(a=>a.type==='82'));
  const flames=(site?.lamps??[[-3.34,.63,.36]]).map(point=>{const light=new T.PointLight(0xffa04c,2.5,3.2,2);light.position.set(...point);group.add(light);return light;});
  const rainIntensity=[0,0,.36,.96];
  return {
    get wet(){return u.uWet.value;},
    apply(t,env,settings,dt,instant){
      u.uTime.value=t;
      const {day,season,weather,hour}=calendar(env,settings,site?10.3:8.5);
      const daylight=clamp((sin((hour-6)/24*PI*2)+.18)/.76,0,1);
      const dusk=(1-daylight)*clamp(daylight*4.8,0,1);
      const rate=instant?1:1-Math.exp(-dt*1.9),p=site&&weather===0?clearRiver:palette[weather];
      u.uWind.value=mix(u.uWind.value,p[6],rate);u.uWet.value=mix(u.uWet.value,rainIntensity[weather],rate);
      u.uSpring.value=mix(u.uSpring.value,season===0?1:0,rate);u.uAutumn.value=mix(u.uAutumn.value,season>=2?1:0,rate);
      blossom.visible=u.uSpring.value>.49;drawRain(u.uWet.value);wake(t);
      targetSun.copy(p[0]).lerp(amber,dusk*.76).lerp(moon,(1-daylight)**3);
      targetSky.copy(p[1]).lerp(evening,1-daylight);
      sun.color.lerp(targetSun,rate);hemi.color.lerp(targetSky,rate);hemi.groundColor.lerp(p[2],rate);
      sun.intensity=mix(sun.intensity,p[4]*(.19+.81*daylight),rate);hemi.intensity=mix(hemi.intensity,p[5]*(.54+.46*daylight),rate);
      sky.intensity=.29+.36*daylight;
      sun.position.set(-13*cos((hour-6)*PI/12),8+14*daylight,9+4*sin(hour*.16));
      for(const flame of flames)flame.intensity=(1.2+.33*sin(t*9)+.19*cos(t*13))*(1+2*(1-daylight));
      back.copy(p[3]).lerp(night,1-daylight);
      if(!session.scene.background)session.scene.background=back.clone();else session.scene.background.lerp(back,rate);
      return {season,weather,minute:Math.floor(hour*60),day};
    },
    studio(){session.scene.background=null;hemi.color.setHex(0xfff8ed);hemi.groundColor.setHex(0xb7b2a3);hemi.intensity=1.63;sun.color.setHex(0xffedcf);sun.intensity=2.19;sun.position.set(-10,20,12);sky.intensity=.53;}
  };
}
