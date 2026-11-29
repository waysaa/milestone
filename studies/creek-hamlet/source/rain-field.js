import * as T from 'three';

function stormSpan(camera){
  return camera.isOrthographicCamera
    ? Math.max(10,1.75*Math.hypot(camera.right-camera.left,camera.top-camera.bottom)/camera.zoom)
    : Math.max(78,camera.near*7);
}

// Tile a deterministic volume in world space around the eye. Every viewing ray
// samples the same storm, even when a map-wide view places the eye far above it.
export function rainField(parent, surfaceFloor=-3) {
  const count=7200, positions=new Float32Array(count*6), tips=new Float32Array(count*2);
  let seed=79;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<count;i++){
    const start=[random(),random(),random()];
    positions.set(start,i*6);positions.set(start,i*6+3);tips[i*2+1]=1;
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setAttribute('tip',new T.BufferAttribute(tips,1));
  const uniforms={clock:{value:0},wet:{value:0},span:{value:80},floorY:{value:surfaceFloor}};
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,vertexShader:`
    attribute float tip;
    uniform float clock,wet,span,floorY;
    varying float alpha;
    void main(){
      vec3 wind=vec3(1.9,-13.,.65)*(.74+.38*wet);
      vec3 offset=mod(position*span+wind*clock-cameraPosition+span*.5,span)-span*.5;
      vec3 world=cameraPosition+offset;
      vec4 eye=viewMatrix*vec4(world,1.);
      float depth=-eye.z/span;
      float edge=1.-smoothstep(.38,.49,max(max(abs(offset.x),abs(offset.y)),abs(offset.z))/span);
      alpha=(.32+.25*wet)*edge*smoothstep(.018,.105,depth)*smoothstep(floorY-.5,floorY+.3,world.y);
      world+=tip*wind*.029*clamp(span/78.,.50,4.);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.74,.83,.89,alpha);}`});
  const drops=new T.LineSegments(geometry,material);
  drops.name='Map rainfall';drops.frustumCulled=false;drops.visible=false;drops.renderOrder=5;
  drops.onBeforeRender=(_renderer,_scene,camera)=>{
    // In orthographic views the parallel rays originate across the entire lens.
    // Include its diagonal at the current zoom so even its corners stay inside.
    uniforms.span.value=stormSpan(camera);
  };
  parent.add(drops);
  return (time,intensity)=>{
    drops.visible=intensity>.008;
    uniforms.clock.value=time;uniforms.wet.value=intensity;
    geometry.setDrawRange(0,2*Math.round(count*intensity));
  };
}

export function snowField(parent,surfaceFloor=-3){
  const count=4600,positions=new Float32Array(count*3);
  let seed=2309;
  for(let i=0;i<positions.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;positions[i]=seed/4294967296;
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  const uniforms={clock:{value:0},density:{value:0},span:{value:80},floorY:{value:surfaceFloor},pixels:{value:1}};
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,vertexShader:`
    uniform float clock,density,span,floorY,pixels;
    varying float alpha;
    void main(){
      float id=position.x;
      float sway=clock*(.84+id*.62)+position.z*31.;
      vec3 drift=vec3(clock*(.28+.42*density)+sin(sway)*.58,-clock*(.76+id*.92),cos(sway*.74)*.68);
      vec3 offset=mod(position*span+drift-cameraPosition+span*.5,span)-span*.5;
      vec3 world=cameraPosition+offset;
      vec4 eye=viewMatrix*vec4(world,1.);
      float depth=-eye.z/span;
      float edge=1.-smoothstep(.36,.48,max(max(abs(offset.x),abs(offset.y)),abs(offset.z))/span);
      alpha=(.66+.24*position.y)*edge*smoothstep(.015,.095,depth)*smoothstep(floorY-.3,floorY+.4,world.y);
      gl_PointSize=pixels*(1.2+1.5*position.y+1.5*(1.-smoothstep(.04,.46,depth)));
      gl_Position=projectionMatrix*eye;
    }`,fragmentShader:`varying float alpha;void main(){
      float flake=1.-smoothstep(.17,.5,length(gl_PointCoord-.5));
      gl_FragColor=vec4(.94,.97,1.,alpha*flake);
    }`});
  const flakes=new T.Points(geometry,material);
  flakes.name='Map snowfall';flakes.frustumCulled=false;flakes.visible=false;flakes.renderOrder=5;
  flakes.onBeforeRender=(renderer,_scene,camera)=>{
    uniforms.span.value=stormSpan(camera);uniforms.pixels.value=renderer.getPixelRatio();
  };
  parent.add(flakes);
  return (time,intensity)=>{
    flakes.visible=intensity>0;
    uniforms.clock.value=time;uniforms.density.value=intensity;
    geometry.setDrawRange(0,Math.round(count*intensity));
  };
}

// Small impact rings sit on the water in world coordinates. Drop unresolved
// rings at overview distances to avoid sparkling along the distant shoreline.
export const rainRingsGLSL=`
float rainRings(vec2 world,float time,float wet){
  vec2 grid=world*1.15;
  float footprint=max(fwidth(grid.x),fwidth(grid.y));
  if(wet<.01||footprint>.32)return 0.;
  vec2 cell=floor(grid);
  float seed=fract(sin(dot(cell,vec2(53.7,96.1)))*4375.63);
  float phase=fract(time*(.83+.67*seed)+seed*7.8);
  vec2 center=.33+.34*fract(seed*vec2(18.1,29.3));
  float radius=length(fract(grid)-center);
  float ring=1.-smoothstep(.018,.052+min(.05,footprint),abs(radius-.31*phase));
  return ring*(1.-phase)*smoothstep(0.,.12,phase)*step(seed,wet)*(1.-smoothstep(.09,.32,footprint));
}`;
