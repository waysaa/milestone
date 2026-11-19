import * as THREE from 'three';

// The ferry and the stone bridge occupy the middle reach. Coasters turn in
// deeper water on the east, while mill barges work the shorter upstream pounds.
function banks(x){
  let t=THREE.MathUtils.clamp((Math.abs(x)-14)/18,0,1);
  t=t*t*(3-2*t);
  const north=4.70-.38*Math.sin(x*.33)-.19*Math.sin(x*.63)-t*1.10*Math.sin(x*.19);
  return [north,north+4.95+t*(x>0?7.1:3.0)];
}

function fairway(west,east,inner,outer,turn,stops,period,layover){
  const mid=(inner+outer)/2,lanes=[];
  for(let x=west+turn;x<east-turn;x+=2)lanes.push([x,inner]);
  for(let k=0;k<=12;k++){
    const a=k*Math.PI/12;
    lanes.push([east-turn+turn*Math.sin(a),mid-(outer-inner)*.5*Math.cos(a)]);
  }
  for(let x=east-turn-2;x>west+turn;x-=2)lanes.push([x,outer]);
  for(let k=0;k<12;k++){
    const a=k*Math.PI/12;
    lanes.push([west+turn-turn*Math.sin(a),mid+(outer-inner)*.5*Math.cos(a)]);
  }
  const curve=new THREE.CatmullRomCurve3(lanes.map(([x,f])=>{
    const [near,far]=banks(x);
    return new THREE.Vector3(x,0,near+(far-near)*f);
  }),true,'centripetal');
  curve.arcLengthDivisions=800;
  // Use arc distance so the quay stops correspond to fixed physical berths.
  const samples=curve.getSpacedPoints(1000);
  const stations=stops.map(([x,lane])=>{
    const [n,s]=banks(x),berth=new THREE.Vector3(x,0,n+(s-n)*lane);
    let nearest=0;
    for(let j=1;j<1000;j++)if(samples[j].distanceToSquared(berth)<samples[nearest].distanceToSquared(berth))nearest=j;
    return nearest/1000;
  }).sort((a,b)=>a-b);
  return {curve,stations,period,layover};
}
const west=fairway(-62,-24,.255,.72,2.25,[[-54,.255],[-27.5,.255]],99,4.0);
const east=fairway(31.1,76,.617,.825,2.45,[[35.2,.825],[72,.825]],115,4.5);

const central=fairway(3.0,18.6,.455,.70,1.42,[[7.6,.455],[17.0,.70]],51,3.5);

const harbour=fairway(58.9,81.3,.194,.359,1.8,[[62.1,.194],[77.7,.194]],71,5);
export const freightServices=[
  {model:10,key:'barge',reach:west,phase:64,beam:1.78},
  {key:'rush',reach:west,phase:14.5,beam:1.10},
  {model:54,key:'skiff',reach:east,phase:78,beam:1.25},
  {key:'salt',reach:east,phase:20.5,beam:1.40},
  {key:'bread',reach:central,phase:13,beam:.97},
  {model:145,key:'hides',reach:harbour,phase:9,beam:1.10}
];

export function freightPose(service,time){
  const {reach,phase}=service,{curve,stations,period,layover}=reach;
  let t=(time+phase)%period;
  for(let i=0;i<stations.length;i++){
    const start=stations[i],end=stations[(i+1)%stations.length]+(i===stations.length-1?1:0);
    const duration=(end-start)*(period-stations.length*layover);
    if(t<=duration+layover||i===stations.length-1){
      const travel=THREE.MathUtils.clamp(t-layover,0,duration),ramp=Math.min(1.3,duration/4);
      let distance=travel-ramp/2;
      if(travel<ramp)distance=travel**2/(2*ramp);
      else if(travel>duration-ramp)distance=duration-ramp-(duration-travel)**2/(2*ramp);
      const u=(start+(end-start)*distance/(duration-ramp))%1;
      return {position:curve.getPointAt(u),direction:curve.getTangentAt(u),loaded:t<layover*.5?i===1:i===0,
        speed:Math.min(1,travel/ramp,(duration-travel)/ramp)};
    }
    t-=duration+layover;
  }
}

function wake(beam){
  const verts=[],indices=[];
  for(const side of [-1,1]){
    const first=verts.length/3;
    for(let j=0;j<=10;j++){
      const f=j/10,x=1.33+f*3.4,z=side*(beam*.38+f*.93+.053*Math.sin(f*10));
      verts.push(x,0,z,x,0,z+side*.088*(1-f));
      if(j)indices.push(first+2*j-2,first+2*j-1,first+2*j,first+2*j,first+2*j-1,first+2*j+1);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(indices);
  return new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xbbd7cb,side:THREE.DoubleSide,transparent:true,depthWrite:false,opacity:.48}));
}

export function wardMechanisms(root){
  const parts=[];
  root.traverse(node=>{
    if(node.userData.wardMotion)parts.push({node,motion:node.userData.wardMotion,origin:node.position.clone()});
  });
  if(!parts.length)return null;
  return time=>{
    const lift=.5-.5*Math.cos(time*Math.PI/8);
    for(const {node,motion,origin} of parts){
      if(motion==='mill')node.rotation.z=time*.31;
      if(motion==='craneWheel')node.rotation.z=2.3*lift;
      if(motion==='hoist')node.position.y=origin.y+2.12*lift;
      if(motion==='fall')node.scale.y=1-2.12*lift/4.81;
    }
  };
}

export function wardLife(models,world){
  const machinery=wardMechanisms(world),hulls=new Map();
  world.traverse(node=>{if(node.userData.freightBoat)hulls.set(node.userData.freightBoat,node);});
  const fleet=freightServices.filter(service=>!service.model||models.has(service.model)).map(service=>{
    const root=service.model?models.get(service.model):hulls.get(service.key);
    const trail=wake(service.beam);
    world.add(trail);
    const cargo=root.children.find(n=>n.userData.freightLoad);
    return {service,root,trail,cargo};
  });
  return {
    actors:fleet.map(({root},index)=>({type:'ship',index,root})),
    tick(time){
      for(const {service,root,trail,cargo} of fleet){
        const {position,direction,speed,loaded}=freightPose(service,time);
        if(cargo)cargo.visible=loaded;
        const yaw=Math.atan2(direction.z,-direction.x),phase=time*1.46+service.phase;
        root.position.set(position.x,-.388+.016*Math.sin(phase),position.z);
        root.rotation.set(.008*Math.sin(.79*phase),yaw,.006*Math.cos(phase),'YXZ');
        trail.position.set(position.x,-.353,position.z);trail.rotation.y=yaw;
        trail.visible=speed>.015;trail.material.opacity=.48*speed*(.9+.1*Math.sin(phase));
      }
      machinery?.(time);
    }
  };
}
