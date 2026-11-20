import * as T from 'three';

export function makeWake(){
  const rows=49;
  const geo=new T.BufferGeometry(), pos=new Float32Array(rows*6),uv=[],idx=[];
  for(let i=0;i<rows;i++){
    uv.push(0,i/(rows-1),1,i/(rows-1));
    if(i+1<rows){const a=2*i;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  geo.setIndex(idx);geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time:{value:0},strength:{value:1}},
    vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q;uniform float time,strength;void main(){
      float lateral=abs(q.x*2.-1.);
      float folded=.78+.06*sin(q.y*24.+time*.9)+.04*sin(q.y*38.-time*.66);
      float arms=exp(-pow((lateral-folded)*11.,2.))+.25*exp(-pow((lateral-.48)*10.,2.));
      float flecks=.53+.47*sin(q.y*112.+sin(q.x*36.+q.y*15.)*2.+time*1.45);
      float churn=exp(-lateral*lateral*5.)*exp(-q.y*8.)*.7;
      float a=(arms*.88+churn)*(.30+.70*flecks)*pow(1.-q.y,1.2)*smoothstep(0.,.04,q.y);
      gl_FragColor=vec4(.72,.90,.85,a*strength);
      #include <colorspace_fragment>
    }`});
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;return mesh;
}
