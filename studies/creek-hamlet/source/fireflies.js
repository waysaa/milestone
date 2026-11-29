import * as T from 'three';
import {random} from '../../../src/random.ts';

// Each small group keeps to its own patch of vegetation as the camera moves.
export function fireflies(parent,sites,seed){
  const rng=random(seed^0xa20c71),positions=[],phases=[];
  const patchCount=Math.min(18,sites.length);
  let sampled=0;
  for(let i=0;i<patchCount;i++){
    const [x,y,z]=sites[Math.floor((i+rng())*sites.length/patchCount)];
    const count=2+Math.floor(rng()*3);
    for(let j=0;j<count;j++){
      const px=x+(rng()-.5)*2.8,py=y+.40+rng()*.72,pz=z+(rng()-.5)*2.8,phase=rng()*50;
      // Keep seven out of each ten candidates, spread across all clearings.
      sampled++;
      if(Math.round(sampled*.7)===Math.round((sampled-1)*.7))continue;
      positions.push(px,py,pz);phases.push(phase);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('phase',new T.Float32BufferAttribute(phases,1));
  const uniforms={time:{value:0},strength:{value:0}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,vertexShader:`
    attribute float phase; uniform float time; varying float pulse;
    void main(){
      float t=time*(.42+.06*sin(phase))+phase;
      vec3 p=position+vec3(.48*sin(t),.17*sin(t*1.64),.41*cos(t*.87));
      vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
      pulse=smoothstep(-.32,.92,sin(t*1.71+phase));
      float scale=projectionMatrix[1][1]/max(gl_Position.w,.1);
      gl_PointSize=clamp(150.*scale,1.15,4.4);
    }`,fragmentShader:`
    uniform float strength; varying float pulse;
    void main(){float r=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(.79,1.,.34,(1.-smoothstep(.12,1.,r))*pulse*strength);}
    `});
  const swarm=new T.Points(geometry,material);
  swarm.name='林缘萤火';swarm.visible=false;parent.add(swarm);
  return (time,hour,rain)=>{
    const darkness=T.MathUtils.smoothstep(-Math.sin((hour-6)*Math.PI/12),.03,.48);
    uniforms.time.value=time;uniforms.strength.value=.80*darkness*(1-rain);
    swarm.visible=uniforms.strength.value>.012&&positions.length>0;
  };
}
