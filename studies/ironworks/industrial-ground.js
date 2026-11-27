import * as T from 'three';

const up=new T.Vector3(0,1,0);
export function fitValley(model,plan,construction){
  const groups=[];
  model.updateMatrixWorld(true);
  for(const root of [...model.children]){
    if(root.name.startsWith('IW_')||root.name==='Mineral_return_loops'){
      root.removeFromParent();continue;
    }
    if(root.name==='Machine_hall_and_boiler_island'&&plan.family!==4){
      root.removeFromParent();continue;
    }
    const landscape=['Canal_banks','Greywick_valley_and_tree_line'].includes(root.name);
    const stageKey={
      Interdistrict_mineral_railway:'mineral-bridge',Railway_turning_loops:'rail-bridge',
      Railway_yard_and_canal_bridge:'rail-bridge',Borough_carriageways_and_tram_reservation:'road_bridge/0',
      Machine_hall_and_boiler_island:plan.coreHall,Blast_furnaces_and_hot_blast_stoves:'blast_furnace/0',
      Works_paving_and_terrace:plan.coreHall,Works_service_yard:plan.coreHall,Lock_and_quay:'works-quay',
      Freight_depot:'grain_silos/0',G_R_E_Y_W_I_C_K:plan.coreHall,EAST__JUNCTION:'central_station/0'
    }[root.name];
    const fixedStage=construction.stage.get(stageKey);
    root.traverse(node=>{
      if(!node.isMesh)return;
      const g=node.geometry,pos=g.attributes.position,v=new T.Vector3(),inv=node.matrixWorld.clone().invert();
      // All mixed regional mesh pieces come from the Blender survey. Order their
      // triangles by the local building they serve so inactive roads and yards can
      // be excluded from both the GPU draw range and object picking.
      const mixed=!landscape&&fixedStage===undefined;
      const index=g.index,order=[];
      if(mixed&&index){
        const bins=new Map();
        for(let i=0;i<index.count;i+=3){
          v.set(0,0,0);
          for(let k=0;k<3;k++){const j=index.getX(i+k);v.x+=pos.getX(j)/3;v.z+=pos.getZ(j)/3;}
          v.applyMatrix4(node.matrixWorld);
          const bx=Math.round(v.x/15),by=Math.round(-v.z/15),key=bx+','+by;
          const x=v.x,y=-v.z;
          let bridge;
          if(root.name==='District_roads_and_intersections'){
            if(Math.abs(x-68)<14&&Math.abs(y-80)<5)bridge='north-bridge';
            else if(Math.abs(x-48)<14&&Math.abs(y+152)<5)bridge='estuary-bridge';
          }else if(root.name.startsWith('River_wharves')&&Math.abs(x-58)<3&&Math.abs(y+126)<32)bridge='estuary-quay';
          if(!bins.has(key))bins.set(key,construction.nearest(bx*15,by*15));
          order.push([bridge?construction.stage.get(bridge):bins.get(key),i]);
        }
        order.sort((a,b)=>a[0]-b[0]);
        const source=index.array.slice();
        order.forEach(([,from],j)=>index.array.set(source.subarray(from,from+3),j*3));
        index.needsUpdate=true;
        const breaks=[];for(let j=0;j<order.length;j++)if(!j||order[j][0]!==order[j-1][0])breaks.push([order[j][0],j*3]);
        node.userData.stepAtFace=face=>breaks.findLast(([,start])=>start<=face*3)?.[0];
        groups.push(step=>{const after=breaks.find(([s])=>s>step);g.setDrawRange(0,after?.[1]??index.count);node.visible=g.drawRange.count>0;});
      }else if(!landscape){
        if(fixedStage!==undefined)node.userData.stepAtFace=()=>fixedStage;
        groups.push(step=>{node.visible=step>=(fixedStage??1);});
      }
      const survey=node.material.name==='valley'?new Float32Array(pos.count*2):null;
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld);
        if(survey){survey[2*i]=v.x;survey[2*i+1]=-v.z;}
        if(landscape)v.y+=plan.river.relief(v.x,-v.z);
        const [x,y]=plan.map(v.x,-v.z);v.x=x;v.z=-y;v.applyMatrix4(inv);
        pos.setXYZ(i,v.x,v.y,v.z);
      }
      if(survey)g.setAttribute('valleySurvey',new T.BufferAttribute(survey,2));
      pos.needsUpdate=true;if(landscape)g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    });
  }
  return step=>groups.forEach(sync=>sync(step));
}

export function terminalWorks(scene,plan,construction,paint){
  const blocks=[],plates=[],steel=[],wood=[],piers=[],paving=[];
  const transforms=new T.Object3D(),forward=new T.Vector3(),side=new T.Vector3(),normal=new T.Vector3(),basis=new T.Matrix4();
  function beam(parts,a,b,width,depth){
    forward.set(b[0]-a[0],b[2]-a[2],a[1]-b[1]);const length=forward.length();
    if(length<.001)return;
    forward.divideScalar(length);side.crossVectors(forward,up).normalize();normal.crossVectors(side,forward);
    basis.makeBasis(forward,normal,side);
    transforms.position.set((a[0]+b[0])/2,(a[2]+b[2])/2,-(a[1]+b[1])/2);
    transforms.quaternion.setFromRotationMatrix(basis);transforms.scale.set(length,depth,width);transforms.updateMatrix();parts.push(transforms.matrix.clone());
  }
  const geometry=new T.BoxGeometry(1,1,1);
  geometry.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count*3).fill(.9),3));
  function batch(transforms,material,level){
    if(!transforms.length)return;
    const mesh=new T.InstancedMesh(geometry,material,transforms.length);
    transforms.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.receiveShadow=true;mesh.castShadow=true;scene.add(mesh);
    blocks.push([mesh,level]);
  }
  function track(points){
    let nextTie=.3,nextPier=3;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
      if(l<.001)continue;
      const at=(s,offset,h)=>[a[0]+dx*s/l-dy*offset/l,a[1]+dy*s/l+dx*offset/l,a[2]+(b[2]-a[2])*s/l+h];
      for(const o of [-.735,.735])beam(steel,at(0,o,-.075),at(l,o,-.075),.13,.15);
      beam(plates,at(0,0,-.56),at(l,0,-.56),3.23,.49);
      for(;nextTie<l;nextTie+=.85)beam(wood,at(nextTie,-1.17,-.235),at(nextTie,1.17,-.235),.23,.18);
      for(;nextPier<l;nextPier+=8){
        const [x,y,h]=at(nextPier,0,-.80);
        if(h>.05)beam(piers,[x-1,y,.02+h/2],[x+1,y,.02+h/2],1.3,h);
      }
      nextTie-=l;nextPier-=l;
    }
  }
  for(const path of [...plan.rail.extensions,...plan.rail.turns])track(path);
  const railStage=construction.stage.get('mineral-bridge');
  for(const [parts,mat] of [[steel,'steel'],[plates,'ballast'],[wood,'wood'],[piers,'stone']])batch(parts,paint.get(mat),railStage);
  const gravel=paint.get('ballast');
  function strip(a,b,w,z,mat,when){
    paving.length=0;beam(paving,[...a,z],[...b,z],w,.07);batch(paving,mat,when);
  }
  for(const yard of plan.yards){
    const when=Math.min(...yard.parts.map(id=>construction.stage.get(id)));
    const p=(u,v)=>plan.map(yard.x+u,yard.y+yard.bank*v);
    // Shoulder strips leave a working road in front of each production row.
    for(const [v,w] of [[12,17],[34,24],[54,15]])strip(p(-yard.width/2,v),p(yard.width/2,v),w,.025,gravel,when);
  }
  for(const road of plan.connections){
    const when=Math.min(...plan.yards.filter(y=>y.side===road.side).flatMap(y=>y.parts.map(id=>construction.stage.get(id))));
    paving.length=0;
    for(let i=1;i<road.points.length;i++)beam(paving,[...road.points[i-1],.08],[...road.points[i],.08],3.7,.09);
    batch(paving,paint.get('asphalt'),when);
  }
  for(const estate of plan.estates){
    const when=Math.min(...estate.parts.map(id=>construction.stage.get(id)));
    const pts=estate.road.map(p=>plan.map(...p));
    for(let i=1;i<pts.length;i++)strip(pts[i-1],pts[i],3.7,.075,paint.get('asphalt'),when);
    for(const [a,b,w] of [[[-29,18],[24,18],22],[[-28,38],[24,38],15],[[-28,29],[28,29],2.7]]){
      strip(plan.map(...estate.at(...a)),plan.map(...estate.at(...b)),w,.027,gravel,when);
    }
  }
  return step=>blocks.forEach(([o,when])=>{o.visible=step>=when;});
}

// Fit the same production survey at opening and completion, including both return loops.
export function overviewSurvey(town,plan){
  const projectedBounds=[],right=new T.Vector3(),vertical=new T.Vector3(),direction=new T.Vector3(5,80,99).normalize();
  right.crossVectors(up,direction).normalize();vertical.crossVectors(direction,right);
  const p=new T.Vector3(),rotation=new T.Matrix4().makeRotationY(plan.angle);
  function add(point){
    point.applyMatrix4(rotation);projectedBounds.push([point.dot(right),point.dot(vertical),point.dot(direction)]);
  }
  for(const {item,center,size,locations} of town.assets.values()){
    if(item.key==='tree'||item.group==='人物')continue;
    for(const instance of locations)for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
      p.set(x*size.x,y*size.y,z*size.z).add(center).applyMatrix4(instance.matrix);add(p);
    }
  }
  for(const path of [plan.rail.points,...plan.rail.turns])for(const [x,y,z] of path)add(p.set(x,z,-y));
  return (aspect,fov)=>{
    const h=Math.tan(fov*Math.PI/360)*.92,w=h*aspect;
    let xLo=Infinity,xHi=-Infinity,yLo=Infinity,yHi=-Infinity;
    for(const [x,y,z] of projectedBounds){
      xHi=Math.max(xHi,x+w*z);xLo=Math.min(xLo,x-w*z);
      yHi=Math.max(yHi,y+h*z);yLo=Math.min(yLo,y-h*z);
    }
    const center=right.clone().multiplyScalar((xHi+xLo)/2).addScaledVector(vertical,(yHi+yLo)/2);
    const toGround=(4-center.y)/direction.y;center.addScaledVector(direction,toGround);
    const distance=Math.max((xHi-xLo)/(2*w),(yHi-yLo)/(2*h),407/(2*h)*Math.max(1,2.17/aspect))-toGround;
    return {center,distance};
  };
}
