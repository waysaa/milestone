import * as T from 'three';
// The upper landing joins the quay street. Its masonry face rises from the riverbed.
export function quayLanding(plan,e){
  const t=plan.terrain,root=new T.Group(),geometry=new T.BoxGeometry(1,1,1);
  const stone=new T.MeshStandardMaterial({roughness:.92}),blocks=[],matrix=new T.Object3D(),tint=new T.Color();
  const angle=e.side===-1?e.yaw:e.yaw-Math.PI,dir={x:Math.cos(angle),z:-Math.sin(angle)};
  const inland={x:Math.sin(angle)*e.side,z:Math.cos(angle)*e.side};
  const place=(u,v,y,length,depth,height,color)=>blocks.push({u,v,y,length,depth,height,color});
  const level=t.quayRise+.05;
  for(let row=0;row<3;row++){
    const n=15+row%2,len=12/n;
    for(let i=0;i<n;i++)place((i+.5)*len-6,.63,row*.31+level-.78,len-.018,.52,.31,
      ['#ab977e','#ae9e85','#bcaa91','#beac92'][(i+row)%4]);
  }
  for(let j=0;j<3;j++)for(let i=0;i<13;i++){
    place((i-6)*.91,1.02+j*.85,level-.085,.90,.85,.19,['#c6b79f','#c0af96','#c5b399'][(i+j)%3]);
  }
  const wall=new T.InstancedMesh(geometry,stone,blocks.length);
  for(const [index,b] of blocks.entries()){
    matrix.position.set(e.x+dir.x*b.u+inland.x*b.v,b.y,e.z+dir.z*b.u+inland.z*b.v);
    matrix.rotation.y=angle;matrix.scale.set(b.length,b.height,b.depth);matrix.updateMatrix();
    wall.setMatrixAt(index,matrix.matrix);wall.setColorAt(index,tint.set(b.color));
  }
  wall.castShadow=wall.receiveShadow=true;root.add(wall);return root;
}

// The authored cradle ends on dry footing. The final pair of greased oak ways follows
// the surveyed bank all the way down to the submerged skids, using the same rail gauge.
export function launchRails(lot){
  const path=lot.launchWay,marks=[],across=new T.Vector3(Math.cos(lot.yaw),0,-Math.sin(lot.yaw));
  const pt=(p,u,dy)=>new T.Vector3(p.x,p.y+dy,p.z).addScaledVector(across,u);
  const pair=(a,b,w,h,color)=>marks.push({a,b,w,h,color});
  let traveled=0,nextTie=.19;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],length=Math.hypot(b.x-a.x,b.z-a.z);if(length<.001)continue;
    for(const gauge of [-.84,.84]){
      pair(pt(a,gauge,-.073),pt(b,gauge,-.073),.14,.135,'#7a583c');
      pair(pt(a,gauge,.006),pt(b,gauge,.006),.043,.024,'#685e51');
    }
    while(nextTie<traveled+length){
      const u=(nextTie-traveled)/length;
      const tie=pt(a,0,-.18).lerp(pt(b,0,-.18),u);
      pair(tie.clone().addScaledVector(across,-1.19),tie.clone().addScaledVector(across,1.19),.18,.13,'#66503b');nextTie+=.426;
    }
    traveled+=length;
  }
  const root=new T.Group(),mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.93}),marks.length);
  const m=new T.Object3D(),zAxis=new T.Vector3(0,0,1),dir=new T.Vector3(),color=new T.Color();
  for(const [i,{a,b,w,h,color:tint}] of marks.entries()){
    dir.subVectors(b,a);m.scale.set(w,h,dir.length()+.006);m.position.copy(a).lerp(b,.5);
    m.quaternion.setFromUnitVectors(zAxis,dir.normalize());m.updateMatrix();mesh.setMatrixAt(i,m.matrix);mesh.setColorAt(i,color.set(tint));
  }
  mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);return root;
}
