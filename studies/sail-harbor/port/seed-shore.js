import * as T from 'three';
import {coastalScenery,mainlandSurface,placeMainlandTrees,waterfrontGround} from './coastal-terrain.js';

export function placePortModel(mesh,row){
  const yaw=T.MathUtils.degToRad(row.heading);
  mesh.position.fromArray(row.position);
  // Imported compass headings beyond 90° can decompose into half-turns on X and Z.
  // Walking clones and rolling hulls need world-up yaw as their first rotation.
  if(row.clothes||row.hull)mesh.rotation.set(0,yaw,0,'YXZ');
  else mesh.rotation.y=yaw;
}

// Roads and coursed quay stone share each surveyed joint. The rounded waterline
// blends into a transverse station at the back of the promenade.
export function streetProjection(survey,ward){
  const {wards,geography:g}=survey;
  const at=(i,u,v)=>{
    const [,,x,y,a]=wards[i],c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);
    return [x+u*c-v*s,-y-u*s-v*c];
  };
  const shore=survey.shore.front[ward],stations=Array.from({length:181},(_,i)=>shore.point(i/180));
  // Ruled transverse sections join the rounded waterline to the landward
  // street. Offset curves would fold inward at the tight end of a river quay.
  const depth=9.75;
  return (u,v)=>{
    if(Math.abs(Math.abs(u)-18)<.002)u=Math.sign(u)*18;
    const side=u<0?-1:1,other=ward+side,t=T.MathUtils.smoothstep(Math.abs(u),11,18);
    const connected=other>=0&&other<wards.length&&!(g.family===2&&Math.min(ward,other)===g.joint);
    const own=at(ward,u,depth),end=at(ward,side*18,depth),next=connected?at(other,-side*18,depth):end;
    const k=T.MathUtils.clamp((u+18)*5,0,180),j=Math.min(179,Math.floor(k));
    return own.map((n,i)=>{
      const front=T.MathUtils.lerp(stations[j][i],stations[j+1][i],k-j);
      return T.MathUtils.lerp(front,n+t*(next[i]-end[i])*.5,v/depth);
    });
  };
}
export function dressShore(model,survey,seed){
  const sections=[],banks=[];
  const {geography}=survey;
  model.updateMatrixWorld(true);
  for(const mesh of [...model.children]){
    if(!mesh.isMesh||/^(port_|Trade_|Post_coach|Factor_coach)/.test(mesh.name))continue;
    const match=/^(?:quay|walk)_(\d)$/.exec(mesh.name),ward=match?Number(match[1]):null;
    if(mesh.name==='Inland_fields'){model.remove(mesh);continue;}
    if(mesh.name==='Mainland'){
      const source=mesh.geometry;mesh.geometry=mainlandSurface(survey,banks);source.dispose();continue;
    }
    const geo=mesh.geometry,attr=geo.attributes.position;
    if(mesh.name==='Shore'){
      const ground=waterfrontGround(survey,banks);model.remove(mesh);model.add(ground);
      sections.push({piece:ground,band:'ground'});continue;
    }
    const link=/^Shore_link_(\d)$/.exec(mesh.name);
    if(link){
      const ward=Number(link[1]);
      if(geography.family===2&&ward===geography.joint){model.remove(mesh);continue;}
      sections.push({piece:mesh,ward,band:'link'});
    }
    if(mesh.name==='Mainland_groves'){placeMainlandTrees(geo,survey);continue;}
    if(ward!==null){
      const index=geo.index.array,groups=new Map(),u=new Float32Array(attr.count),v=new Float32Array(attr.count);
      for(let i=0;i<attr.count;i++)[u[i],v[i]]=survey.oldLocal(ward,attr.getX(i),attr.getZ(i));
      for(let i=0;i<index.length;i+=3){
        const a=index[i],b=index[i+1],c=index[i+2],along=(u[a]+u[b]+u[c])/3,depth=(v[a]+v[b]+v[c])/3;
        const col=Math.max(-4,Math.min(4,Math.round(along/4.25)));
        const band=depth<.4?'lip':depth<4?'front':depth<9.8?'lane':depth<18?'terrace':'rear';
        const key=band+'/'+col;
        if(!groups.has(key))groups.set(key,[]);groups.get(key).push(a,b,c);
      }
      for(const [key,indices] of groups){
        const part=new T.BufferGeometry();
        for(const [k,a] of Object.entries(geo.attributes))part.setAttribute(k,a);
        part.setIndex(indices);const piece=new T.Mesh(part,mesh.material);
        piece.name=mesh.name+'/'+key;piece.castShadow=true;piece.receiveShadow=true;model.add(piece);
        const [band,col]=key.split('/');sections.push({piece,ward,band,col:Number(col)});
      }
      mesh.visible=false;
    }
    const project=ward===null?null:streetProjection(survey,ward);
    for(let i=0;i<attr.count;i++){
      const x=attr.getX(i),z=attr.getZ(i);
      const rise=ward===null?geography.relief(x,z):0;
      let p;
      if(link){
        const j=Number(link[1]),a=survey.rigid(j,x,z),b=survey.rigid(j+1,x,z);
        const near=Math.abs(survey.oldLocal(j,x,z)[0]-17.52),far=Math.abs(survey.oldLocal(j+1,x,z)[0]+17.52);
        p=a.map((v,k)=>T.MathUtils.lerp(v,b[k],near/Math.max(.001,near+far)));
      }else p=ward===null?survey.map(x,z):survey.rigid(ward,x,z);
      if(ward!==null){
        const [u,v]=survey.oldLocal(ward,x,z);
        if(v<9.75)p=project(u,v);
      }
      attr.setXYZ(i,p[0],attr.getY(i)+rise,p[1]);
    }
    attr.needsUpdate=true;geo.computeBoundingBox();geo.computeBoundingSphere();
  }
  coastalScenery(model,survey,banks,seed);
  return sections;
}
export function openQuays(sections,visible,data){
  const use=Array.from({length:6},()=>({cols:new Set(),near:0,far:0,rear:false,open:false}));
  for(const r of [...data.items,...data.upperStreet]){
    if(!visible.has(r.id)||r.hull||r.clothes)continue;
    const [u,v]=data.local(r.ward,r.position[0],r.position[2]),w=use[r.ward],col=Math.max(-4,Math.min(4,Math.round(u/4.25)));
    w.open=true;w.near=Math.min(w.near,col);w.far=Math.max(w.far,col);
    if(v>3)w.cols.add(col);if(v>9)w.rear=true;
  }
  for(const dock of data.terminals.docks){
    if(!visible.has(dock.apron.id))continue;
    const end=dock.naval?4:-4,w=use[dock.ward];
    w.open=true;w.cols.add(end);w.near=Math.min(w.near,end);w.far=Math.max(w.far,end);
  }
  const repair=data.terminals.workyard;
  if(repair&&visible.has(repair.rows[0].id)){
    const w=use[repair.ward];
    w.open=true;w.near=Math.min(w.near,-3);w.far=4;w.cols.add(2);
  }
  const lastWard=data.geography.family===2?[data.geography.joint,5]:[5];
  let first=0;
  for(const last of lastWard){
    const active=use.flatMap((w,i)=>w.open&&i>=first&&i<=last?[i]:[]);
    first=last+1;
    if(!active.length)continue;
    const start=active[0],end=active.at(-1);
    for(let i=start;i<=end;i++){
      const w=use[i];w.open=true;if(i>start)w.near=-4;if(i<end)w.far=4;
    }
  }
  for(const {piece,ward,band,col} of sections){
    if(band==='ground'){piece.userData.openQuays(use);continue;}
    const w=use[ward];
    if(band==='link'){
      const next=use[ward+1];
      piece.visible=w.rear&&next.rear&&w.far===4&&next.near===-4;
      continue;
    }
    piece.visible=w.open&&col>=w.near&&col<=w.far&&(band==='front'||band==='lip'||(band==='lane'?w.cols.has(col)||w.rear:w.rear));
  }
  return use;
}

// Planking is fitted from the keel upwards. One side is still open so that
// the original Blender ribs are legible from the shipwright's work platform.
export function fitShipyard(ribs,stocks){
  stocks.position.y-=.19;ribs.position.y+=.14;
  const center=-2.45;
  for(const mesh of [stocks,ribs]){
    mesh.geometry=mesh.geometry.clone();
    mesh.geometry.scale(2.5,1.32,1.45);mesh.geometry.translate(center,0,0);
  }
  const timber=new T.MeshStandardMaterial({color:0x98623f,roughness:.94,side:T.DoubleSide});
  const dark=new T.MeshStandardMaterial({color:0x634535,roughness:1});
  function beam(a,b,width,height){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),direction=end.clone().sub(start);
    const part=new T.Mesh(new T.BoxGeometry(direction.length(),height,width),dark);
    part.position.copy(start).lerp(end,.5);part.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),direction.normalize());
    part.castShadow=part.receiveShadow=true;ribs.add(part);
  }
  // The launch bed follows the incline through the waterline. Closely spaced
  // transverse sleepers support both runners and the keel blocks onshore.
  const bedHeight=x=>-.08+(x-3)*.19;
  for(let x=-9.0;x<=3.1;x+=.48){
    beam([x,bedHeight(x)-.18,-1.48],[x,bedHeight(x)-.18,1.48],.24,.21);
  }
  for(const side of [-1,1]){
    beam([-9.2,bedHeight(-9.2),side*.80],[3.0,bedHeight(3),side*.80],.19,.19);
    const vertices=[];
    function plank(t,y){
      const fullness=Math.max(.035,1-Math.pow(Math.abs(t),2.65));
      return [center+t*5.2,.44+y*.29+Math.pow(Math.abs(t),3)*.75,side*fullness*(.50+Math.sqrt(y+.15)*.52)];
    }
    for(let row=0;row<(side===1?3:5);row++)for(let k=0;k<14;k++){
      if(side===1&&row===2&&k<5)continue;
      const lo=-1+k/7,hi=lo+1/7;
      const a=plank(lo,row),b=plank(hi,row),c=plank(hi,row+.91),d=plank(lo,row+.91);
      vertices.push(...a,...b,...d,...b,...c,...d);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();
    const planks=new T.Mesh(geo,timber);planks.castShadow=planks.receiveShadow=true;ribs.add(planks);
  }
  beam([center-5.25,.76,0],[center+5.25,.76,0],.22,.19);
  for(const x of [-5.5,-3.3,-.9,1.2]){
    for(const side of [-1,1])beam([x,-.05,side*1.98],[x,.98,side*1.26],.15,.16);
  }
}
