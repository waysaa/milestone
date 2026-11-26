import {streetTypes,streetSample} from './borough-streets.js';
import * as T from 'three';
import {vec} from './mesh.js';
import {avenues,streets,southStreets,portAvenues,portStreets,boulevard,lakeBlock,causeways,submergedStreet} from './island-plan.js';
import {surveyed,promenade} from './survey.js';
import {airportRoad,stationRoad,quayRoad,coastDrive,gardenRoad,highway,highwayHeight,seasideCycle} from './regional-routes.js';
import {bridgeHeight} from './south-bay.js';
import {roadClearance} from './street-clearance.js';
import {deck} from './transit.js';

export function streetLamp(mesh,x,z,bearing=0,base=0,height=4.9,arm=1.15){
  const dx=Math.sin(bearing),dz=Math.cos(bearing),lx=x+dx*arm,lz=z+dz*arm,top=base+height;
  mesh.column(x,base+.28,z,.21,.56,'#435e62');
  mesh.column(x,base+height*.48,z,.115,height*.96,'#435e62');
  mesh.beam(vec(x,top-.35,z),vec(lx,top+.12,lz),.14,'#b5b9a9');
  mesh.box(lx,top+.16,lz,.48,.13,1.00,'#435e62',bearing);
  return {dx,dz,lx,lz,top};
}

export function streetlights(mesh,scene,inlet=null,growth=null){
  const fixtures=[];
  let step=0;
  function gridStep(x,z,xx,zz){
    step=growth?.edgeStep({from:{x,z},to:{x:xx,z:zz}})??0;
    if(step===1)step=growth.paveFirstStreet;
  }
  // The bearing points from the curb toward the carriageway.
  function lamp(x,z,bearing,base=0,height=4.9,arm=1.15,roadY=.20){
    if(roadClearance(x,z)<.25)return;
    const {dx,dz,lx,lz,top}=streetLamp(growth?growth.at(step):mesh,x,z,bearing,base,height,arm);
    fixtures.push({step,lens:[lx,top+.036,lz,bearing],pool:[lx+dx*.85,roadY+.026,lz+dz*.85,bearing,height]});
  }
  for(const [xs,zs] of [[avenues,streets],[avenues,southStreets],[portAvenues,portStreets]]){
    for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){
      const x=xs[i],z=zs[j],side=(i+j)%2?1:-1;
      if(i+1<xs.length&&z!==boulevard&&!submergedStreet(inlet,x,z,xs[i+1],z)){
        gridStep(x,z,xs[i+1],z);
        const cx=x+(xs[i+1]-x)*.32;
        const [px,pz]=surveyed(cx,z+side*2.95),[tx,tz]=surveyed(cx,z);
        lamp(px,pz,Math.atan2(tx-px,tz-pz),.2);
      }
      if(j+1<zs.length&&!submergedStreet(inlet,x,z,x,zs[j+1])){
        gridStep(x,z,x,zs[j+1]);
        const cz=z+(zs[j+1]-z)*.63;
        if(zs===streets&&lakeBlock(x,cz)||promenade(x,z,x,zs[j+1]))continue;
        const [px,pz]=surveyed(x+side*2.94,cz),[tx,tz]=surveyed(x,cz);
        lamp(px,pz,Math.atan2(tx-px,tz-pz),.2);
      }
    }
  }
  for(let x=-231,i=0;x<257;x+=19,i++){
    if([...avenues,...portAvenues].some(v=>Math.abs(v-x)<3))continue;
    const side=i%2?1:-1;
    const axis=x<121?avenues:portAvenues,next=axis.findIndex(v=>v>x);
    if(x<avenues[0])step=growth?.stage('bridge-west')??0;
    else if(x>121&&x<202)step=growth?.stage('bridge-east')??0;
    else if(next>0)gridStep(axis[next-1],boulevard,axis[next],boulevard);
    lamp(x,boulevard+side*3.26,side>0?Math.PI:0,deck(x),6,1.55,deck(x)+.18);
  }
  for(const x of causeways)for(const [z,side] of [[103,1],[121,-1],[139,1]]){
    gridStep(x,88,x,152);
    lamp(x+side*2.47,z,-side*Math.PI/2,bridgeHeight(z)+.18,4.7,.95,bridgeHeight(z)+.2);
  }
  function pathLamps(path,start,end,spacing,offset,height,surface){
    step=growth?.regional.get(path)??0;
    for(let d=start,i=0;d<end;d+=spacing,i++){
      const side=i%2?1:-1,p=path.sample(d,offset*side),road=path.sample(d);
      const floor=surface(p.x);
      lamp(p.x,p.z,Math.atan2(road.x-p.x,road.z-p.z),floor,height,height*.24,surface(road.x));
    }
  }
  for(const road of [airportRoad,stationRoad,quayRoad,coastDrive,gardenRoad]){
    pathLamps(road,10,road.length-6,19,2.87,4.9,()=>.21);
  }
  pathLamps(highway,highway.distanceAt(-250,350),highway.distanceAt(445,360),31,4.85,7.5,highwayHeight);
  step=growth?.stage('pier-south')??0;
  for(let d=7;d<seasideCycle.length-3;d+=17){
    const p=seasideCycle.sample(d,2.15);
    lamp(p.x,p.z,p.yaw+Math.PI/2,0,3.25,.62,.22);
  }
  if(growth)for(const edge of growth.links.values()){
    const s=edge.street;
    if(s?.type!=='avenue'||!Number.isFinite(edge.step))continue;
    step=edge.step;
    const d=s.length*.54,p=streetTypes.avenue;
    const [x,z]=streetSample(s,d,p.width/2+p.walk*.65),[tx,tz]=streetSample(s,d);
    lamp(x,z,Math.atan2(tx-x,tz-z),.17,5.3,1.35);
  }
  fixtures.sort((a,b)=>a.step-b.step);
  const lensMat=new T.MeshStandardMaterial({color:'#f6e8c2',emissive:'#ffd797',emissiveIntensity:0});
  const heads=new T.InstancedMesh(new T.BoxGeometry(.43,.14,.91),lensMat,fixtures.length);
  const glow=new T.ShaderMaterial({
    uniforms:{intensity:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 disk; void main(){disk=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 disk; uniform float intensity;void main(){float r=dot(disk,disk);gl_FragColor=vec4(.95,.61,.26,intensity*pow(max(0.,1.-r),3.));}',
  });
  const lights=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),glow,fixtures.length);
  const pose=new T.Object3D();
  fixtures.forEach(({lens:[x,y,z,yaw]},i)=>{
    pose.position.set(x,y,z);pose.rotation.y=yaw;pose.updateMatrix();heads.setMatrixAt(i,pose.matrix);
  });
  fixtures.forEach(({pool:[x,y,z,yaw,h]},i)=>{
    pose.position.set(x,y,z);pose.rotation.y=yaw;pose.scale.set(h*1.7,1,h*1.08);
    pose.updateMatrix();lights.setMatrixAt(i,pose.matrix);
  });
  scene.add(heads,lights);
  heads.computeBoundingSphere();lights.computeBoundingSphere();
  const setDusk=dusk=>{lensMat.emissiveIntensity=dusk?2.4:0;lights.visible=dusk;glow.uniforms.intensity.value=dusk?.27:0;};
  setDusk.stage=value=>{heads.count=lights.count=fixtures.filter(f=>f.step<=value).length;};
  return setDusk;
}
