import * as T from 'three';

// Two separate circuits, each tangent to the berth. Each waits before setting out again.
function circuit(points){
  return new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true,'centripetal');
}
const inner=circuit([[-14,9.8],[-19.2,10.0],[-23,11.5],[-25,15.5],[-22,19.8],[-6,22],[20,23],[43,24],[56,22],[62,17],[59,12],[45,13.5],[24,14.2],[8,14.1],[1,13.4],[-7.4,10.4]]);
const outer=circuit([[10,2.7],[7.8,3.4],[5.9,4.3],[6.2,6.2],[9.1,6.6],[14,4.3],[19,-.8],[29,-14],[42,-25],[49,-24],[51,-17],[45,-6],[34,1],[22,2.6],[13,2.7]]);
const tracks={
  Homeward:{curve:inner,period:172,offset:.915,scale:1.34},
  Outbound:{curve:outer,period:226,offset:.175,scale:.90}
};
const dwell=7;
function pathDistance(t,period){
  const s=T.MathUtils.euclideanModulo(t,period+dwell);
  if(s<dwell)return 0;
  const u=(s-dwell)/period;
  // A short cosine ramp avoids abrupt starts at the mooring.
  const ramp=.025;
  if(u<ramp)return (u-ramp/Math.PI*Math.sin(Math.PI*u/ramp))/(1-ramp)*.5;
  if(u>1-ramp)return 1-pathDistance(dwell+(1-u)*period,period);
  return (u-ramp/2)/(1-ramp);
}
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
export function createVoyages(scene,model){
  const delta=new T.Vector3(),p=new T.Vector3();
  return Object.entries(tracks).map(([name,{curve,period,offset,scale}])=>{
    const boat=model.getObjectByName(name),wake=makeWake();
    const sails=model.getObjectByName(name+'_canvas');
    boat.add(sails);
    const cloth=sails.material.clone();
    // Sun through thin flax still illuminates the shaded side of the sail.
    cloth.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          float throughCloth = .16 + .65 * max(0.,-dot(normal,directionalLights[0].direction));
          outgoingLight += diffuseColor.rgb * directionalLights[0].color * throughCloth * .47;
        #endif
        #include <opaque_fragment>
      `);
    };
    sails.material=cloth;
    scene.add(wake);boat.scale.setScalar(scale);
    function update(time){
      const t=time+period*offset+dwell;
      const u=pathDistance(t,period);
      curve.getPointAt(u,boat.position);curve.getTangentAt(u,delta);
      boat.rotation.order='YXZ';
      boat.rotation.y=-Math.atan2(delta.z,delta.x);
      boat.position.y=.09+.057*Math.sin(time*1.23+offset*7);
      boat.rotation.x=.022*Math.sin(time*.83+offset*7);
      boat.rotation.z=.009*Math.sin(time*1.17+offset);
      const pos=wake.geometry.attributes.position;
      for(let i=0;i<pos.count/2;i++){
        const age=i/(pos.count/2-1);
        const past=pathDistance(t-age*10,period);
        curve.getPointAt(past,p);curve.getTangentAt(past,delta);
        const w=(.64+age*1.82)*scale;
        const stern=3.00*scale;
        for(let side=0;side<2;side++){
          const k=side===0?-w:w;
          pos.setXYZ(i*2+side,p.x-stern*delta.x+delta.z*k,.032,p.z-stern*delta.z-delta.x*k);
        }
      }
      pos.needsUpdate=true;wake.material.uniforms.time.value=time;
    }
    return {name,boat,update};
  });
}
