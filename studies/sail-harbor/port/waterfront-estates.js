import {Mesh,Vector3} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const depots=new Map();
export function portYardModel(row,build){
  if(!depots.has(row.name)){
    let material,offset=0;const joints=[];
    const parts=row.yardParts.map(([frontModel,x,z,sx=1,sy=1,sz=1])=>{
      const source=build({frontModel});
      material=source.material;
      const geometry=source.geometry.clone(),box=geometry.boundingBox,center=box.getCenter(new Vector3());
      for(const j of source.geometry.userData.joints??[]){
        const [a,b,c]=j.pivot;
        joints.push({...j,start:j.start+offset,end:j.end+offset,pivot:[(a-center.x)*sx+x,(b-box.min.y)*sy,(c-center.z)*sz+z]});
      }
      offset+=geometry.attributes.position.count;
      geometry.translate(-center.x,-box.min.y,-center.z);
      geometry.scale(sx,sy,sz);geometry.translate(x,0,z);
      return geometry;
    });
    const geometry=mergeGeometries(parts);
    for(const part of parts)part.dispose();
    geometry.computeBoundingBox();
    const center=geometry.boundingBox.getCenter(new Vector3());
    geometry.translate(-center.x,0,-center.z);geometry.computeBoundingSphere();
    geometry.userData.joints=joints.map(j=>({...j,pivot:[j.pivot[0]-center.x,j.pivot[1],j.pivot[2]-center.z]}));
    depots.set(row.name,new Mesh(geometry,material));
  }
  return depots.get(row.name).clone(false);
}

// Run a loaded cart downhill from the depot to the receiving street. Its
// return journey is empty until it stops beside its own loading doors again.
export function estateHaulage(estate,objects,ground,build){
  const cart=objects.get(estate.cart.id),load=build({frontModel:estate.cargo});
  load.scale.setScalar(.47);load.position.set(-.11,.72,0);cart.add(load);
  let path,lengths,total,run,period,offset=0;
  function survey(next,time){
    const phase=period?((time+estate.cart.id*.83+offset)%period+period)%period:0;
    const oldRun=run;
    path=next;lengths=[0];
    for(let i=1;i<path.length;i++)lengths.push(lengths[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
    total=lengths.at(-1);run=total/1.68;period=run*2+11;
    if(oldRun){const mapped=phase<3?phase:phase<oldRun+3?3+(phase-3)*run/oldRun:phase<oldRun+7?phase-oldRun+run:run+7+(phase-oldRun-7)*run/oldRun;
      offset=mapped-time-estate.cart.id*.83;}
  }
  survey(estate.road,0);
  return (time,visible)=>{
    if(!visible.has(estate.cart.id))return;
    if(path!==estate.road)survey(estate.road,time);
    const phase=((time+offset+estate.cart.id*.83)%period+period)%period,loaded=phase<run+3;
    const distance=loaded?Math.max(0,total-Math.max(0,phase-3)*1.68):Math.min(total,Math.max(0,phase-run-7)*1.68);
    let i=1;while(i<path.length-1&&lengths[i]<distance)i++;
    const a=path[i-1],b=path[i],t=(distance-lengths[i-1])/(lengths[i]-lengths[i-1]||1);
    const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
    const bearing=Math.atan2(a[1]-b[1],b[0]-a[0]);
    let turn=loaded?Math.PI:0;
    if(!loaded&&phase<run+7)turn=Math.PI*(1-(phase-run-3)/4);
    if(phase>2*run+7)turn=Math.PI*(phase-2*run-7)/4;
    cart.position.set(x,ground(x,z)+.035,z);cart.rotation.y=bearing+turn;
    load.visible=loaded;
  };
}

// Completed stationary tools on one pier share a draw call. Keep their
// individual meshes on the picking layer so inspection still resolves the
// original physical object. Vessels, loads and working cranes stay animated.
export function groupFinishedBerths(model,terminals,objects){
  const berths=(terminals.waterfronts??[]).flatMap(f=>f.stations).flatMap(station=>{
    const fittings=station.rows.filter(r=>r!==station.crane&&!['vehicle','vessel'].includes(r.constructionKind))
      .map(r=>objects.get(r.id)).filter(o=>!o.userData.dynamicPort);
    return [...Map.groupBy(fittings,o=>o.material).values()].map(group=>({fittings:group,combined:null,active:false}));
  });
  return (visible,underConstruction,changed)=>{
    for(const berth of berths){
      const {fittings}=berth;if(!fittings.length)continue;
      if(changed&&fittings.some(o=>changed.has(o.userData.id))&&berth.combined){
        berth.combined.removeFromParent();berth.combined.geometry.dispose();berth.combined=null;berth.active=false;
        for(const o of fittings)o.layers.set(0);
      }
      const active=fittings.every(o=>visible.has(o.userData.id)&&!underConstruction(o.userData.id));
      if(active===berth.active)continue;
      if(active&&!berth.combined){
        const parts=fittings.map(o=>{
          o.updateMatrix();
          return o.geometry.clone().applyMatrix4(o.matrix);
        });
        const geometry=mergeGeometries(parts);
        for(const p of parts)p.dispose();
        geometry.computeBoundingSphere();
        const mesh=new Mesh(geometry,fittings[0].material);
        mesh.castShadow=true;mesh.receiveShadow=true;mesh.raycast=()=>{};
        model.add(mesh);berth.combined=mesh;
      }
      for(const o of fittings)o.layers.set(active?1:0);
      berth.combined.visible=active;berth.active=active;
    }
  };
}
