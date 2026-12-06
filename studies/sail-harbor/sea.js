import {rainRingsGLSL} from '../creek-hamlet/source/rain-field.js';
import * as T from 'three';
import {Water} from 'three/addons/objects/Water.js';

const noise = `
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
`;

export function makeSky(){
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,toneMapped:false,
    uniforms:{high:{value:new T.Color()},low:{value:new T.Color()},cloud:{value:new T.Color()}},
    // Both the main and the reflected sky stay at infinity as the overview pulls back.
    vertexShader:`varying vec3 ray;void main(){
      ray=position;
      vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=clip.xyww;
    }`,
    fragmentShader:`varying vec3 ray; uniform vec3 high,low,cloud;
    ${noise}
    void main(){
      vec3 d=normalize(ray); float h=max(0.,d.y);
      vec3 c=mix(low,high,1.-exp(-h*7.5)); vec2 p=d.xz/max(.032,h)*.51;
      float f=.54*noise2(p)+.29*noise2(p*2.1)+.17*noise2(p*4.3);
      c=mix(c,cloud,smoothstep(.57,.74,f)*smoothstep(.005,.07,h)*.72);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const sky=new T.Mesh(new T.SphereGeometry(455,40,24),material);
  sky.frustumCulled=false;sky.renderOrder=-100;
  return sky;
}

export function makeSea(coastDistance,extent=740){
  const water=new Water(new T.PlaneGeometry(extent,extent),{
    textureWidth:1024,textureHeight:576,clipBias:.001, fog:true
  });
  water.rotation.x=-Math.PI/2;
  water.receiveShadow=true;
  const m=water.material;
  Object.assign(m.uniforms,{shallow:{value:new T.Color()},deep:{value:new T.Color()},glint:{value:1},wet:{value:0}});
  m.fragmentShader=`
  uniform sampler2D mirrorSampler;
  uniform float time,glint,wet;
  uniform vec3 eye,sunDirection,sunColor,shallow,deep;
  varying vec4 mirrorCoord,worldPosition;
  #include <common>
  #include <packing>
  #include <bsdfs>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
  #include <fog_pars_fragment>
  ${noise}
  ${rainRingsGLSL}
  vec2 slope(vec2 p,vec2 k,float amp,float freq,float speed,float bend){
    float phase=freq*dot(p,k)+time*speed+bend;
    // Fade waves smaller than one screen pixel when the camera looks out to sea.
    return k*amp*cos(phase)*(1.-smoothstep(.45,2.1,fwidth(phase)));
  }
  void main(){
    vec2 p=worldPosition.xz;
    vec3 v=normalize(eye-worldPosition.xyz);
    float t=time;
    float swell=sin(dot(p,vec2(.27,.16))+t*.40);
    float crossWave=sin(dot(p,vec2(-.38,.32))-t*.52);
    float gust=noise2(p*.25+vec2(t*.024,0.));
    vec2 grad=slope(p,vec2(.47,.88),.058,1.45,-1.0,swell)
        +slope(p,vec2(-.27,.96),.047,2.18,-1.18,crossWave)
        +slope(p,vec2(.78,.63),.038,4.26,-1.48,swell+gust*3.)
        +slope(p,vec2(-.55,.83),.049,7.7,-2.08,2.*crossWave+gust*3.)
        +slope(p,vec2(.15,.98),.034,13.5,-2.58,3.*swell+gust*5.);
    grad+=slope(p,vec2(.66,.75),.041,19.,-3.1,4.*crossWave+gust*8.);
    grad*=1.+wet*.55;
    vec3 n=normalize(vec3(-grad.x,1.,-grad.y));
    ${coastDistance ?? `float x=clamp(p.x,-54.,18.);
    float shore=-1.8+.093*x+1.35*cos((x+4.)*.23)+.029*pow(max(0.,x+2.),2.);
    float dist=length(vec2(max(0.,p.x-18.),max(0.,p.y+shore)));`}
    float shelf=exp(-dist*.16);
    float sand=noise2(p*.63+grad*.13);
    float lace=abs(sin(p.x*2.4+p.y*1.4+swell+t*.46)+.65*sin(p.y*3.8+crossWave-t*.48));
    float caustic=pow(max(0.,1.-lace),8.)*(1.-smoothstep(.5,1.8,fwidth(lace)));
    vec3 bed=mix(deep,shallow,shelf*(.90+.10*sand));
    bed+=shallow*(sand*.23+caustic*.31)*shelf*shelf;
    float shadow=getShadowMask();
    bed*=mix(.70,1.,shadow);
    vec2 uv=mirrorCoord.xy/mirrorCoord.w;
    vec2 shift=n.xz*vec2(.051,.095)*clamp(20./length(eye-worldPosition.xyz),.32,1.7);
    vec3 mirror=texture2D(mirrorSampler,clamp(uv+shift,.002,.998)).rgb;
    float fresnel=.13+.47*pow(1.-max(0.,dot(n,v)),3.2);
    vec3 c=mix(bed,mirror,fresnel);
    float windStreak=smoothstep(.055,.14,grad.y)*smoothstep(.45,.81,gust);
    c+=vec3(.035,.065,.066)*windStreak;
    float spec=max(0.,dot(n,normalize(v+sunDirection)));
    float nvar=clamp(length(fwidth(n))*2.2,0.,1.);
    float sharpGlint=pow(spec,mix(520.,64.,nvar))*mix(1.95,.32,nvar);
    c+=sunColor*glint*shadow*(sharpGlint+pow(spec,110.)*.22);
    c+=vec3(.028,.055,.054)*max(0.,grad.y+.03)*gust;
    c+=rainRings(p,time,wet)*(.08*sunColor+.02);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;
  return water;
}
