import {Box3,Ray,Vector3} from 'three';

// Project the full silhouettes, including roof ridges, crane jibs and the quay toe.
// The back of a shipyard faces the inland road; the district view looks across the water.
export function harborFrame(works,lots,objects,subject,obstacles=[]){
  const targets=subject?[subject]:lots.filter(e=>e.harborYard);
  const frames=targets.map(e=>objects.get(e.id)).filter(Boolean).map(o=>new Box3().setFromObject(o,true));
  const launch=targets.find(e=>e.harborRole==='slip');
  if(launch){
    const tip=launch.launchWay?.at(-1)??works.quay;
    const water=new Vector3(tip.x,tip.y??0,tip.z).addScaledVector(new Vector3(Math.sin(launch.yaw),0,Math.cos(launch.yaw)),subject?1.8:4.8);
    frames.push(new Box3().setFromPoints([water,...(launch.launchWay??[]).map(p=>new Vector3(p.x,p.y,p.z))]));
  }
  if(!frames.length)return null;
  const back=new Vector3();
  if(subject){
    const preferred=subject.yaw+(subject.harborRole==='heavy'?.32:-.42);
    const box=frames[0],center=box.getCenter(new Vector3()),size=box.getSize(new Vector3());
    const across=new Vector3(Math.cos(subject.yaw),0,-Math.sin(subject.yaw));
    const eyes=[-.29,0,.29].flatMap(offset=>[-.24,.2].map(level=>{
      const eye=center.clone().addScaledVector(across,Math.max(size.x,size.z)*offset);eye.y+=size.y*level;return eye;
    }));
    const ray=new Ray(),hit=new Vector3(),candidate=new Vector3();let best=Infinity;
    for(const pitch of [.67,.88,1.13])for(const offset of [0,-.44,.44,-.85,.85,-1.35,1.35,-1.92,1.92]){
      const angle=preferred+offset;candidate.set(Math.sin(angle),pitch,Math.cos(angle)).normalize();
      let score=Math.abs(offset)*.26+(pitch-.67)*.71;
      for(const eye of eyes)for(const obstacle of obstacles)if(ray.set(eye,candidate).intersectBox(obstacle,hit))score+=2;
      if(score<best){best=score;back.copy(candidate);}
    }
  }else{
    back.set(works.quay.x-works.center.x,.01,works.quay.z-works.center.z);
    if(back.lengthSq()<.1)back.set(0,0,-works.side);
    back.y=0;back.normalize().applyAxisAngle(new Vector3(0,1,0),-.19);back.y=.88;
  }
  back.normalize();
  const right=new Vector3(back.z,0,-back.x).normalize(),up=new Vector3().crossVectors(back,right);
  const projection=new Box3(),point=new Vector3(),v=new Vector3();
  for(const {min,max} of frames)for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
    v.set(x,y,z);projection.expandByPoint(point.set(v.dot(right),v.dot(up),v.dot(back)));
  }
  const size=projection.getSize(new Vector3()),middle=projection.getCenter(new Vector3());
  const center=right.multiplyScalar(middle.x).addScaledVector(up,middle.y).addScaledVector(back,middle.z);
  return {center,direction:back,width:Math.max(subject?8:16,size.x*(subject?1.58:1.10)),height:Math.max(subject?4.8:8,size.y*(subject?1.36:1.15))};
}
