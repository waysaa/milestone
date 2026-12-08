import {animateJoint} from './joints.js';
import * as T from 'three';
import {roadAlignment} from './road-alignment.js';
import {trimPaving,trimRailBank,unfoldGround} from './terrain-folds.js';
import {boroughPaving,pavedFaces} from './borough-streets.js';
import {railwayGeometry} from './rail-track.js';
import {pavingCoverage,stripSections} from '../creek-hamlet/source/paved-strip.js';
import {worksClearance,surveyedGround} from './process-districts.js';

// Survey bounds of the two authored rail bridges inside the larger track meshes.
export const railBridgeSpans={'rail-bridge':[34,62,-27,-15],'mineral-bridge':[44,81,62,70]};
const up=new T.Vector3(0,1,0);

// These historic buildings are baked into material-wide meshes. The back of
// the factory and the front of the terrace can move by different distances in
// a seed. Keep entire chimneys on their workshop foundation and take both
// faces of the retaining wall, its coping and telegraph line from one survey.
export function backlotSurvey(name,project){
  const rigid=(x,y)=>{
    const [cx,cy]=project(x,y),[tx,ty]=project(x+.1,y),angle=Math.atan2(ty-cy,tx-cx);
    const c=Math.cos(angle),s=Math.sin(angle);
    return (u,v)=>[cx+c*(u-x)-s*(v-y),cy+s*(u-x)+c*(v-y)];
  };
  if(name==='Freight_depot'){
    const west=rigid(-87,28),east=rigid(83,53),depot=rigid(84,-7);
    return (x,y)=>y>17?(x<0?west:east)(x,y):x>68&&y>-18?depot(x,y):project(x,y);
  }
  if(name==='Works_paving_and_terrace'||name==='Works_service_yard'){
    const service=name==='Works_service_yard';
    return (x,y)=>{
      const terrace=service?y>32:x>=-65&&x<=25&&y>=35.5&&y<70;
      const road=service&&y> -29&&y< -26;
      if(!terrace&&!road)return project(x,y);
      const axis=terrace?54:-27.5,[px,py]=project(x,axis);
      return [px,py+y-axis];
    };
  }
  return project;
}
function meshComponents(g,matrixWorld){
  const pos=g.attributes.position,idx=g.index,n=pos.count,parent=new Int32Array(n);
  const wx=new Float32Array(n),wy=new Float32Array(n),wz=new Float32Array(n);
  const v=new T.Vector3(),byPos=new Map();
  for(let i=0;i<n;i++)parent[i]=i;
  const find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;};
  const union=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a;};
  for(let i=0;i<n;i++){
    v.fromBufferAttribute(pos,i).applyMatrix4(matrixWorld);
    wx[i]=v.x;wy[i]=v.y;wz[i]=v.z;
    const key=Math.round(v.x*200)+','+Math.round(v.y*200)+','+Math.round(v.z*200);
    const prev=byPos.get(key);
    if(prev!==undefined)union(prev,i);else byPos.set(key,i);
  }
  const total=idx?idx.count:n;
  for(let i=0;i<total;i+=3){
    const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;
    union(a,b);union(b,c);
  }
  const groups=new Map();
  for(let i=0;i<n;i++){
    const r=find(i);
    let c=groups.get(r);
    if(!c){c={verts:[],minY:Infinity,sumX:0,sumZ:0};groups.set(r,c);}
    c.verts.push(i);
    if(wy[i]<c.minY)c.minY=wy[i];
    c.sumX+=wx[i];c.sumZ+=wz[i];
  }
  for(const c of groups.values()){
    c.cx=c.sumX/c.verts.length;c.cz=c.sumZ/c.verts.length;
    let bx=0,bz=0,bn=0;
    for(const i of c.verts)if(wy[i]<=c.minY+.15){bx+=wx[i];bz+=wz[i];bn++;}
    c.bx=bn?bx/bn:c.cx;c.bz=bn?bz/bn:c.cz;
  }
  return {list:[...groups.values()],wx,wy,wz};
}

// Keep every baked tree in Greywick_valley_and_tree_line rigid around its trunk
// root so survey shear/stretch along street transitions never flattens crowns.
export function projectRigidTreeLine(root,plan,project){
  const meshes=[];
  root.traverse(node=>{if(node.isMesh)meshes.push(node);});
  const woodNode=meshes.find(n=>n.material.name==='wood');
  const woodData=woodNode?meshComponents(woodNode.geometry,woodNode.matrixWorld):null;
  const shiftFor=(rx,ry)=>{
    const clearance=plan.process?worksClearance(rx,ry):0;
    let dy=plan.river.relief(rx,ry)*(1-clearance);
    if(clearance)dy-=surveyedGround(rx,ry)*clearance;
    const [px,py,lift=0]=project(rx,ry);
    return {rx,ry,dx:px-rx,dy:dy+lift,dz:-py+ry,kept:!plan.process||ry>-206||Math.abs(rx)>355};
  };
  const cell=4,grid=new Map(),trunks=[];
  if(woodData){
    for(const c of woodData.list){
      if(c.verts.length<36)continue;
      const t=shiftFor(c.bx,-c.bz);
      trunks.push(t);
      const key=Math.floor(t.rx/cell)+','+Math.floor(t.ry/cell);
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(t);
    }
  }
  const nearestTrunk=(x,y)=>{
    const gx=Math.floor(x/cell),gy=Math.floor(y/cell);
    let best=null,bestD=9;
    for(let ix=gx-1;ix<=gx+1;ix++)for(let iy=gy-1;iy<=gy+1;iy++){
      const bucket=grid.get(ix+','+iy);if(!bucket)continue;
      for(const t of bucket){
        const d=(x-t.rx)**2+(y-t.ry)**2;
        if(d<bestD){bestD=d;best=t;}
      }
    }
    return best;
  };
  const v=new T.Vector3();
  for(const node of meshes){
    const g=node.geometry,pos=g.attributes.position,inv=node.matrixWorld.clone().invert();
    const {list,wx,wy,wz}=node===woodNode?woodData:meshComponents(g,node.matrixWorld);
    const keepVert=plan.process&&g.index?new Uint8Array(pos.count):null;
    for(const c of list){
      const t=nearestTrunk(c.cx,-c.cz)??shiftFor(c.bx,-c.bz);
      for(const i of c.verts){
        if(keepVert)keepVert[i]=t.kept?1:0;
        v.set(wx[i]+t.dx,wy[i]+t.dy,wz[i]+t.dz).applyMatrix4(inv);
        pos.setXYZ(i,v.x,v.y,v.z);
      }
    }
    if(keepVert&&g.index){
      const keep=[],indices=g.index;
      for(let i=0;i<indices.count;i+=3){
        const a=indices.getX(i),b=indices.getX(i+1),c=indices.getX(i+2);
        if(keepVert[a]&&keepVert[b]&&keepVert[c])keep.push(a,b,c);
      }
      g.setIndex(keep);
    }
    pos.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
  }
}

function projectRigidComponents(g,matrixWorld,inv,project){
  const pos=g.attributes.position,v=new T.Vector3();
  const {list,wx,wy,wz}=meshComponents(g,matrixWorld);
  for(const c of list){
    const rx=c.bx,ry=-c.bz,[px,py,lift=0]=project(rx,ry);
    const dx=px-rx,dz=-py+ry;
    for(const i of c.verts){
      v.set(wx[i]+dx,wy[i]+lift,wz[i]+dz).applyMatrix4(inv);
      pos.setXYZ(i,v.x,v.y,v.z);
    }
  }
}

export function fitValley(model,plan,construction){
  const groups=[],joints=[];
  const crane=model.getObjectByName('Canal_loading_crane');
  crane.removeFromParent();
  model.updateMatrixWorld(true);
  for(const root of [...model.children]){
    if(root.name.startsWith('IW_')){
      root.removeFromParent();continue;
    }
    if(['Machine_hall_and_boiler_island','G_R_E_Y_W_I_C_K'].includes(root.name)&&plan.family!==4){
      root.removeFromParent();continue;
    }
    if(root.name==='Greywick_valley_and_tree_line'){
      projectRigidTreeLine(root,plan,plan.map);
      continue;
    }
    const landscape=root.name==='Canal_banks';
    const stageKey={
      Interdistrict_mineral_railway:'mineral-bridge',
      Railway_yard_and_canal_bridge:'rail-bridge',Borough_carriageways_and_tram_reservation:'road_bridge/0',
      Machine_hall_and_boiler_island:plan.coreHall,Blast_furnaces_and_hot_blast_stoves:'blast_furnace/0',
      Works_paving_and_terrace:plan.coreHall,Works_service_yard:plan.coreHall,Lock_and_quay:'works-quay',
      Freight_depot:'grain_silos/0',G_R_E_Y_W_I_C_K:plan.coreHall,EAST__JUNCTION:'central_station/0'
    }[root.name];
    const fixedStage=construction.stage.get(stageKey);
    const movedWorks={Machine_hall_and_boiler_island:plan.modules?.hall,
      Blast_furnaces_and_hot_blast_stoves:plan.modules?.furnace,G_R_E_Y_W_I_C_K:plan.modules?.hall}[root.name];
    const project=movedWorks?.world??(root.name==='Interdistrict_mineral_railway'?plan.rail.bedSurvey:backlotSurvey(root.name,plan.map));
    root.traverse(node=>{
      if(!node.isMesh)return;
      const material=node.material.name;
      if((root.name==='District_roads_and_intersections'&&['asphalt','ballast'].includes(material))||
          (['Borough_carriageways_and_tram_reservation','Garden_streets_and_pipe_foundry_yard','Outlying_streets_yards_and_foundations'].includes(root.name)&&material==='asphalt')){
        node.visible=false;return;
      }
      if(['asphalt','pave','ballast'].includes(material))node.castShadow=false;
      const g=node.geometry,pos=g.attributes.position,v=new T.Vector3(),inv=node.matrixWorld.clone().invert();
      // The authored track packet includes long approaches and turning loops.
      // Keep only the span and its abutments in the bridge's model portrait.
      const bridgeBounds=['Railway_yard_and_canal_bridge','Interdistrict_mineral_railway'].includes(root.name)&&railBridgeSpans[stageKey];
      if(bridgeBounds){
        const faces=[],ordinals=new Set(),[left,right,low,high]=bridgeBounds;
        const inside=new Uint8Array(pos.count);
        for(let i=0;i<pos.count;i++){
          v.fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld);
          inside[i]=v.x>=left&&v.x<=right&&-v.z>=low&&-v.z<=high;
        }
        const index=g.index,total=index?.count??pos.count;
        for(let i=0;i<total;i+=3){
          const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
          if(inside[a]&&inside[b]&&inside[c]){faces.push(a,b,c);ordinals.add(i/3);}
        }
        node.userData.civilFaces=new Map([[fixedStage,faces]]);
        node.userData.stepAtFace=face=>ordinals.has(face)?fixedStage:undefined;
      }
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
          order.push([bridge?construction.stage.get(bridge):bins.get(key),i,bridge]);
        }
        order.sort((a,b)=>a[0]-b[0]);
        const source=index.array.slice();
        order.forEach(([,from],j)=>index.array.set(source.subarray(from,from+3),j*3));
        index.needsUpdate=true;
        const breaks=[];for(let j=0;j<order.length;j++)if(!j||order[j][0]!==order[j-1][0])breaks.push([order[j][0],j*3]);
        const faces=new Map();
        for(let j=0;j<order.length;j++){
          const [step,,owner]=order[j];if(!owner)continue;
          if(!faces.has(step))faces.set(step,[]);
          faces.get(step).push(index.getX(j*3),index.getX(j*3+1),index.getX(j*3+2));
        }
        node.userData.civilFaces=faces;
        node.userData.stepAtFace=face=>order[face]?.[2]?order[face][0]:undefined;
        groups.push(step=>{const after=breaks.find(([s])=>s>step);g.setDrawRange(0,after?.[1]??index.count);node.visible=g.drawRange.count>0;});
      }else if(!landscape){
        if(stageKey==='works-quay')node.userData.civilStep=fixedStage;
        groups.push(step=>{node.visible=step>=(fixedStage??1);});
      }
      const rigidPlant=(root.name==='Garden_streets_and_pipe_foundry_yard'&&material==='leaf')||
        (['Works_paving_and_terrace','River_wharves_coal_tips_and_district_streets'].includes(root.name)&&material==='grass');
      const survey=node.material.name==='valley'?new Float32Array(pos.count*2):null;
      if(rigidPlant){
        projectRigidComponents(g,node.matrixWorld,inv,project);
      }else for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld);
        if(survey){survey[2*i]=v.x;survey[2*i+1]=-v.z;}
        if(landscape){
          const clearance=plan.process?worksClearance(v.x,-v.z):0;
          v.y+=plan.river.relief(v.x,-v.z)*(1-clearance);
          if(clearance)v.y-=surveyedGround(v.x,-v.z)*clearance;
        }
        const [x,y,lift=0]=project(v.x,-v.z);v.x=x;v.y+=lift;v.z=-y;v.applyMatrix4(inv);
        pos.setXYZ(i,v.x,v.y,v.z);
      }
      if(survey){g.setAttribute('valleySurvey',new T.BufferAttribute(survey,2));unfoldGround(g,node.matrixWorld);}
      if(root.name==='Works_paving_and_terrace'&&material==='pave'||
        root.name==='Borough_carriageways_and_tram_reservation'&&['ballast','pave'].includes(material))trimPaving(g,node.matrixWorld);
      g.attributes.position.needsUpdate=true;if(landscape)g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    });
  }
  for(const [i,[x,y,heading]] of [[34,11,0],[63,4,Math.PI]].entries()){
    const root=crane.clone(true),site=plan.pose({x,y,angle:heading});
    root.position.set(site.x,0,-site.y);root.rotation.y=site.angle;model.add(root);
    const built=construction.stage.get('works-quay');
    root.traverse(part=>{
      if(part.isMesh)part.userData.civilStep=built;
      if(part.userData.joint){
        part.updateMatrix();part.matrixAutoUpdate=false;
        joints.push({part,rest:part.matrix.clone(),phase:i*9.4});
      }
    });
    groups.push(step=>{root.visible=step>=built;});
  }
  const stage=step=>groups.forEach(sync=>sync(step));
  stage.animate=time=>{
    for(const {part,rest,phase} of joints){
      part.matrix.multiplyMatrices(rest,animateJoint(part.userData.joint,time+phase));
      part.matrixWorldNeedsUpdate=true;
    }
  };
  return stage;
}

function clearRoadCrossings(model,sections){
  const bank=model?.getObjectByName('Interdistrict_mineral_railway');
  if(!bank)return;
  const roads=pavingCoverage();
  for(const {quad,height} of sections){
    const [a,b,c,d]=quad.map(([x,y])=>[x,height,-y]);
    roads([a,b,c]);roads([a,c,d]);
  }
  const oldPaving=new Map([
    ['District_roads_and_intersections',['pave']],
    ['Outlying_streets_yards_and_foundations',['ballast','pave']],
  ]);
  for(const [name,materials] of oldPaving)model.getObjectByName(name)?.traverse(node=>{
    if(!node.isMesh||!materials.includes(node.material.name))return;
    const {index,attributes:{position}}=node.geometry,p=new T.Vector3();
    for(let i=0;i<index.count;i+=3){
      const face=[0,1,2].map(j=>p.fromBufferAttribute(position,index.getX(i+j)).applyMatrix4(node.matrixWorld).toArray());
      const [a,b,c]=face,ys=face.map(v=>v[1]);
      const area=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
      if(area>1e-7&&Math.max(...ys)<.32&&Math.max(...ys)-Math.min(...ys)<.025)roads(face);
    }
  });
  bank.traverse(node=>{
    if(!node.isMesh||node.material.name!=='ballast')return;
    // A regional variant can put a real carriageway beneath the original
    // sloping bank. Preserve its rail deck and clear the ground-level span.
    const g=node.geometry,stepAtFace=node.userData.stepAtFace;
    const origins=trimRailBank(g,node.matrixWorld,roads);
    if(!stepAtFace)return;
    const index=g.index,faces=new Map();
    for(let i=0;i<origins.length;i++){
      const step=stepAtFace(origins[i]);if(step===undefined)continue;
      if(!faces.has(step))faces.set(step,[]);
      faces.get(step).push(index.getX(i*3),index.getX(i*3+1),index.getX(i*3+2));
    }
    node.userData.civilFaces=faces;
    node.userData.stepAtFace=i=>stepAtFace(origins[i]);
  });
}

export function terminalWorks(scene,plan,construction,paint,model){
  const gantries=[],lockGates=[];
  const blocks=[],piers=[];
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
  function batch(transforms,material,level,selectable=false){
    if(!transforms.length)return;
    const mesh=new T.InstancedMesh(geometry,material,transforms.length);
    transforms.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.receiveShadow=true;mesh.castShadow=true;scene.add(mesh);
    if(selectable)mesh.userData.civilStep=level;
    blocks.push([mesh,level]);return mesh;
  }
  const railways=[],railCoverage=new Map();
  function railFaces(name){
    if(!railCoverage.has(name))railCoverage.set(name,pavingCoverage(.06));
    return railCoverage.get(name);
  }
  function drawRailway({lines,key,level}){
    for(const [name,g] of railwayGeometry(lines,railFaces)){
      const mesh=new T.Mesh(g,paint.get(name));mesh.receiveShadow=mesh.castShadow=true;
      const bounds=railBridgeSpans[key];
      if(bounds){
        const [left,right,low,high]=bounds,pos=g.attributes.position,indices=g.index.array,faces=[],ordinals=new Set();
        const inside=i=>pos.getX(i)>=left&&pos.getX(i)<=right&&-pos.getZ(i)>=low&&-pos.getZ(i)<=high;
        for(let i=0;i<indices.length;i+=3)if(inside(indices[i])&&inside(indices[i+1])&&inside(indices[i+2])){faces.push(indices[i],indices[i+1],indices[i+2]);ordinals.add(i/3);}
        mesh.userData.civilFaces=new Map([[level,faces]]);
        mesh.userData.stepAtFace=face=>ordinals.has(face)?level:undefined;
      }
      scene.add(mesh);blocks.push([mesh,level]);
    }
  }
  function supports(points){
    let next=3;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      for(;next<length;next+=8){
        const t=next/length,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,h=a[2]+(b[2]-a[2])*t-.8;
        if(h>.05)beam(piers,[x-1,y,.02+h/2],[x+1,y,.02+h/2],1.3,h);
      }
      next-=length;
    }
  }
  railways.push({lines:plan.trains.lines,key:'rail-bridge',level:construction.stage.get('rail-bridge')});
  const railStage=construction.stage.get('mineral-bridge'),extensions=[...plan.rail.extensions,...plan.rail.turns];
  railways.push({lines:[{points:plan.rail.trunk,bedWidth:3.4},...extensions.map(points=>({points}))],key:'mineral-bridge',level:railStage});
  for(const points of extensions)supports(points);
  batch(piers,paint.get('stone'),railStage);
  const gravel=paint.get('ballast');
  if(plan.process){
    const d=plan.process;
    const solid=name=>{const material=paint.get(name).clone();material.vertexColors=false;return material;};
    const iron=solid('iron'),oxide=solid('oxide'),teal=solid('teal'),cablePaint=solid('black');
    const railStart=Math.max(...Object.values(d.stops).map(s=>construction.stage.get(s.platform)),construction.stage.get('process-bridge')??0);
    for(const id of ['a','c']){
      const stop=d.stops[id];
      const carrier=new T.Mesh(new T.BoxGeometry(5.55,.48,1.03),oxide);
      const cable=new T.Mesh(new T.CylinderGeometry(.057,.057,1,7),cablePaint);
      const hook=new T.Mesh(new T.TorusGeometry(.21,.065,7,14,5.3),iron);
      const [tx,ty]=stop.anchor,[sx,sy]=stop.stock;
      carrier.rotation.y=Math.atan2(ty-sy,tx-sx)+Math.PI/2;
      for(const part of [carrier,cable,hook]){part.castShadow=true;scene.add(part);}
      gantries.push({id,stop,carrier,cable,hook,when:construction.stage.get(stop.gantry)});
    }
    if(d.barge.lock){
      const walls=[],frames=[],when=construction.stage.get('process-lock');
      const {gates,walls:path}=d.barge.lock;
      for(let i=1;i<path.length;i++)beam(walls,[...path[i-1],-1.68],[...path[i],-1.68],1.1,3.8);
      for(const [a,b] of gates){
        const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
        for(const [x,y] of [a,b]){
          beam(frames,[x-.56,y,1.42],[x+.56,y,1.42],1.35,10.8);
          beam(frames,[x-.9,y,6.98],[x+.9,y,6.98],1.75,.57);
        }
        beam(frames,[...a,6.56],[...b,6.56],.84,1);
        const gate=new T.Mesh(new T.BoxGeometry(len,3.25,.50),teal);
        gate.rotation.y=Math.atan2(b[1]-a[1],b[0]-a[0]);
        gate.position.set((a[0]+b[0])/2,-1.92,-(a[1]+b[1])/2);scene.add(gate);
        gate.userData.civilStep=when;blocks.push([gate,when]);lockGates.push(gate);
      }
      batch(walls,paint.get('stone'),when,true);batch(frames,paint.get('iron'),when,true);
    }
    const paths=[...d.edges.map(e=>e.points),...d.sidings];
    railways.push({lines:paths.map(points=>({points})),level:railStart});
    piers.length=0;
    for(const points of paths)supports(points);
    batch(piers,paint.get('stone'),railStart);
    if(d.bridge.length){
      const truss=[],left=d.bridge[0],right=d.bridge.at(-1),dx=right[0]-left[0],dy=right[1]-left[1],dist=Math.hypot(dx,dy);
      const sections=Math.max(5,Math.ceil(dist/7));
      const point=(t,side,h)=>[left[0]+dx*t-dy/dist*side,left[1]+dy*t+dx/dist*side,left[2]+h];
      for(const side of [-2.25,2.25]){
        beam(truss,point(0,side,0),point(1,side,0),.46,.75);
        beam(truss,point(0,side,5.2),point(1,side,5.2),.43,.52);
        for(let i=0;i<sections;i++){
          const a=i/sections,b=(i+1)/sections;
          beam(truss,point(a,side,0),point(a,side,5.2),.31,.31);
          beam(truss,point(a,side,i%2?5.2:0),point(b,side,i%2?0:5.2),.28,.35);
          beam(truss,point(a,-2.25,5.2),point(a,2.25,5.2),.22,.27);
        }
      }
      batch(truss,paint.get('teal'),construction.stage.get('process-bridge'),true);
    }
  }
  for(const rail of railways.sort((a,b)=>a.level-b.level))drawRailway(rail);
  const districtPaving=boroughPaving(plan,construction),yardPaving=[];
  function strip(a,b,width,height,material,step){
    const cuts=stripSections([a,b],width/2);
    if(cuts.length<2)return;
    const [start,end]=cuts,sections=material===gravel?yardPaving:districtPaving;
    sections.push({step,height:height+.035,material,quad:[start.left,start.right,end.right,end.left]});
  }
  for(const yard of plan.yards){
    const when=Math.min(...yard.parts.map(id=>construction.stage.get(id)));
    const p=(u,v)=>plan.map(yard.x+u,yard.y+yard.bank*v);
    // Shoulder strips leave a working road in front of each production row.
    for(const [v,w] of [[12,17],[34,24],[54,15]])strip(p(-yard.width/2,v),p(yard.width/2,v),w,.025,gravel,when);
  }
  const streets=[];
  function street(points,width,top,paint,when){
    streets.push({points,width,top,paint,when});
  }
  for(const road of plan.connections){
    const when=Math.min(...plan.yards.filter(y=>y.side===road.side).flatMap(y=>y.parts.map(id=>construction.stage.get(id))));
    street(road.points,3.7,.125,paint.get('asphalt'),when);
  }
  for(const estate of plan.estates){
    const when=Math.min(...estate.parts.map(id=>construction.stage.get(id)));
    street(roadAlignment(estate.road,plan.map).points,3.7,.11,paint.get('asphalt'),when);
    for(const [a,b,w] of [[[-29,18],[24,18],22],[[-28,38],[24,38],15],[[-28,29],[28,29],2.7]]){
      strip(plan.map(...estate.at(...a)),plan.map(...estate.at(...b)),w,.027,gravel,when);
    }
  }
  if(plan.process){
    for(const m of Object.values(plan.modules)){
      const {box:b}=m,when=construction.stage.get(m.id);
      strip([b.x-b.c*b.w,b.y-b.s*b.w],[b.x+b.c*b.w,b.y+b.s*b.w],2*b.h,.047,gravel,when);
      strip(m.road[0],m.road[1],4.15,.10,paint.get('pave'),when);
    }
    for(const path of [plan.process.lane,plan.process.approach,...plan.process.haulRoads]){
      street(path,3.45,.25,paint.get('pave'),construction.stage.get(plan.process.works[0]));
    }
    for(const {box:b,key,raw} of plan.process.aprons){
      const index=plan.items.find(it=>it.key===key).places.findIndex(p=>p[0]===raw[0]&&p[1]===raw[1]);
      const w=b.w+1.4,h=b.h+1.35;
      const id=key+'/'+index;
      strip([b.x-w*b.c,b.y-w*b.s],[b.x+w*b.c,b.y+w*b.s],2*h,.185,gravel,construction.stage.get(id));
    }
  }
  function addPaving(vertices,material,when){
    if(!vertices.length)return;
    const g=new T.BufferGeometry(),uv=[];
    for(let i=0;i<vertices.length;i+=3)uv.push(vertices[i]/4,vertices[i+2]/4);
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(vertices.length).fill(.9),3));g.computeVertexNormals();
    const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;scene.add(mesh);blocks.push([mesh,when]);
  }
  const stepPaint=new Map();
  for(const s of districtPaving)if(s.surface)s.material=paint.get(s.surface);
  for(const {points,width,top,paint:material,when} of streets){
    const cuts=stripSections(points,width/2);
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i];districtPaving.push({step:when,height:top,material,quad:[a.left,a.right,b.right,b.left]});
    }
  }
  clearRoadCrossings(model,districtPaving);
  const packetKey=section=>{
    const key=section.step+'/'+section.material.uuid;stepPaint.set(key,section);return key;
  };
  const claim=pavingCoverage(),packets=new Map();
  for(const sections of [districtPaving,yardPaving]){
    for(const section of sections.sort((a,b)=>a.step-b.step)){
      const {height,quad}=section,key=packetKey(section);
      let out=packets.get(key);if(!out)packets.set(key,out=[]);
      const q=quad.map(([x,y])=>[x,height,-y]);
      for(const tri of [[q[0],q[1],q[2]],[q[0],q[2],q[3]]]){
        for(const poly of claim(tri)){
          for(let j=1;j+1<poly.length;j++){
            const a=poly[0],b=poly[j],c=poly[j+1];
            const area=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
            if(Math.abs(area)>1e-6)out.push(...a,...(area>0?b:c),...(area>0?c:b));
          }
        }
      }
    }
  }
  for(const [packet,vertices] of packets){
    const {step,material}=stepPaint.get(packet);addPaving(vertices,material,step);
  }
  const stage=step=>{
    blocks.forEach(([o,when])=>{o.visible=step>=when;});
    for(const g of gantries)for(const part of [g.carrier,g.cable,g.hook])part.visible=step>=g.when;
  };
  stage.movingParts=step=>gantries.filter(g=>g.when===step).flatMap(g=>[g.carrier,g.cable,g.hook]);
  stage.animate=(time,step)=>{
    if(!plan.process)return;
    const d=plan.process,ready=step>=construction.stage.get(d.motorId),train=d.service(ready?time:0);
    for(const g of gantries){
      if(step<g.when)continue;
      const active=ready&&train.stopped&&train.from===g.id;
      const pose=active?d.freight(time,true):null,[x,y]=g.stop.stock;
      const h=active?pose.z+1.09:5.72;
      const tx=pose?.x??x,ty=pose?.y??y;
      g.carrier.position.set(tx,7.56,-ty);g.cable.position.set(tx,(7.37+h)/2,-ty);g.cable.scale.y=7.37-h;
      g.hook.position.set(tx,h+.05,-ty);
    }
    if(lockGates.length){
      const boat=d.barge.at(time);
      for(const gate of lockGates){
        const dist=Math.abs(boat.y+gate.position.z);
        const lift=step>=construction.stage.get(d.boatId)?1-T.MathUtils.smoothstep(dist,12,26):0;
        gate.position.y=-1.92+lift*6.36;
      }
    }
  };
  return stage;
}
