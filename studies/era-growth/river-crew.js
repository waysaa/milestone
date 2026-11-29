import * as T from 'three';
import {solveLeg} from '../creek-hamlet/source/worker-motion.js';
import {ancientSeats} from './river-motion.js';

const rounded=new T.SphereGeometry(1,10,7);
const reedHat=new T.ConeGeometry(1,1,12);
const band=new T.CylinderGeometry(1,1,1,12);
const plank=new T.BoxGeometry(1,1,1);
const colors=new Map();
function fitting(parent,geometry,color,position,size){
  if(!colors.has(color))colors.set(color,new T.MeshStandardMaterial({color,roughness:.95}));
  const mesh=new T.Mesh(geometry,colors.get(color));
  mesh.position.set(...position);mesh.scale.set(...size);mesh.castShadow=true;parent.add(mesh);return mesh;
}
export function dressResident(a,seed,index){
  const n=(Math.imul(seed^0x7353,1597334677)+index*17)>>>0,look=n%6;
  const hair=['#3d2b24','#544039','#684832'][Math.floor(n/7)%3];
  const hide=['#90694a','#8b573b','#6c7257','#aa8254'][Math.floor(n/3)%4];
  const head=a.b.head;
  if(look===0)fitting(head,reedHat,'#b49661',[0,.19,0],[.235,.15,.22]);
  if(look===1||look===4)fitting(head,rounded,hair,[0,.10,-.127],[.103,look===4?.19:.091,.094]);
  if(look===2||look===5)fitting(head,band,hide,[0,.107,0],[.142,.049,.143]);
  if(look===3)fitting(head,rounded,hair,[0,.196,-.036],[.08,.073,.078]);
  if(look%2)fitting(a.b.torso,rounded,hide,[-.106,.18,0],[.14,.10,.16]);
  if(look%3===0)fitting(a.b.pelvis,rounded,'#845e39',[.145,.018,-.045],[.081,.093,.054]);
  const height=.94+.035*(n%5);a.root.scale.multiply(new T.Vector3(1+.033*(look-2),height,1));
}
export function craftTools(a){
  const tools={};
  for(const key of ['pestle','mallet','shuttle','hoe']){
    const grip=new T.Group();a.b.wrist1.add(grip);tools[key]=grip;grip.visible=false;
    if(key==='shuttle'){
      fitting(grip,rounded,'#ad8760',[0,-.06,.11],[.041,.05,.18]);
      fitting(grip,band,'#c7ad81',[0,-.06,.10],[.05,.09,.052]);
    }else{
      fitting(grip,band,'#997958',[0,-.18,.02],[.028,.54,.028]);
      fitting(grip,rounded,key==='mallet'?'#77756b':'#836b50',[0,-.43,.03],
        key==='hoe'?[.073,.039,.145]:key==='mallet'?[.112,.062,.068]:[.052,.086,.052]);
    }
  }
  return (order,active)=>{
    const output=order?.dest?.asset??'',motion=order?.motion;
    const key=active&&order?.action==='make'&&(motion==='weave'?'shuttle':motion==='harvest'?'hoe':
      /mill|grain|mortar|nut|flour/i.test(output)?'pestle':/stone|bone|wood|repair/i.test(output)?'mallet':null);
    for(const [name,o] of Object.entries(tools))o.visible=name===key;
  };
}
function handPaddle(parent,innerHand,outerHand){
  const paddle=new T.Group();paddle.name='Rowing paddle';parent.add(paddle);
  const shaft=fitting(paddle,band,'#886346',[0,0,0],[.021,1,.021]);
  fitting(paddle,rounded,'#a77e4d',[0,.95,0],[.083,.205,.027]);
  const inner=new T.Vector3(),outer=new T.Vector3(),axis=new T.Vector3();
  return {paddle,pose(){
    parent.worldToLocal(innerHand.getWorldPosition(inner));
    parent.worldToLocal(outerHand.getWorldPosition(outer));
    axis.subVectors(outer,inner);
    const grip=axis.length();
    paddle.position.copy(outer);paddle.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,axis.normalize());
    const handle=grip+.13;
    shaft.position.y=(.88-handle)*.5;shaft.scale.y=.88+handle;
  }};
}

export function seatRower(a,hull,asset){
  const {aft,seat:seatHeight,deck,yaw,reach=.24}=ancientSeats[asset];
  const seat=new T.Group();
  seat.rotation.y=-(yaw??0);seat.position.set(yaw?aft:0,seatHeight,yaw?0:-aft);
  hull.add(seat);
  const scale=hull.scale.x;
  seat.scale.setScalar(1/scale);
  if(asset==='reed-freighter')fitting(hull,plank,'#a88957',[0,.265,-1.16],[.57,.09,.24]);
  const stroke=handPaddle(a.root,a.b['wrist-1'],a.b.wrist1);
  const {paddle}=stroke;
  const seatOffset=-.55*a.root.scale.y;
  function board(){
    seat.add(a.shell);a.root.position.set(0,seatOffset,0);a.root.rotation.set(0,0,0);
    a.boat=hull;a.showTools?.(null,false);a.parcel.visible=a.fishingPole.visible=false;paddle.visible=true;
    a.hold=0;a.workOrder=a.route=a.homeRoute=null;a.offDuty=a.resting=false;a.root.visible=true;
    row(0);
  }
  board();
  a.crew={board,dock:null,ashore(people,dock,height){
    people.add(a.shell);a.root.position.set(dock.front.x,height,dock.front.z);
    a.root.rotation.set(0,0,0);paddle.visible=false;a.boat=null;
    a.here=dock;a.crew.dock=dock;a.crew.approach=null;
  }};
  hull.userData.skipper=a;
  function row(moving){
    const swing=moving?Math.sin(moving):0;
    a.b.root.position.set(0,0,0);a.b.pelvis.rotation.set(0,0,0);
    a.b.torso.rotation.set(.08+swing*.07,swing*.14,0);a.b.head.rotation.set(-.05,0,0);
    const ankle=.10+((deck-seatHeight)*scale-seatOffset)/a.root.scale.y;
    for(const side of [-1,1]){
      solveLeg(a.b,side,reach,ankle,0);
      a.b['arm'+side].rotation.set((side===1?-.52:-1.29)+swing*.25,0,side===1?.37:-.08);
      a.b['elbow'+side].rotation.set((side===1?-.62:-1.03)-swing*.14,0,side===1?0:.28);
      a.b['wrist'+side].rotation.set(0,0,0);
    }
    stroke.pose();a.job.label=moving?'掌桨行船':'靠泊候航';
  }
  return row;
}

// The river boats have a dedicated sculler seated on their aft thwart.
// Local +Z on the porter faces the boat's -X bow.
export function riverBoatman(hull,porter,meta){
  const body=porter.clone(true),bounds=meta.hullBounds??meta.bounds;
  const height=meta.model.endsWith('ferry.glb')?.53:meta.model.endsWith('creel.glb')?.46:.48;
  const seat=height*.58+.042,deck=height*.23;
  body.rotation.y=-Math.PI/2;
  body.position.set((bounds[3]-bounds[0]-.075)*.14,seat+.037-.79,0);
  hull.add(body);
  const joints={};
  body.traverse(p=>{
    if(p.userData.porterPart)joints[p.userData.porterPart+p.userData.porterSide]=p;
    if(p.userData.porterTorso)joints.torso=p;
    if(p.isMesh)p.castShadow=true;
  });
  const hands=[-1,1].map(side=>{
    const hand=new T.Object3D();hand.position.y=-.27;joints['forearm'+side].add(hand);return hand;
  });
  const paddle=handPaddle(body,...hands),forward=.30,drop=seat+.037-deck-.077;
  const leg=Math.hypot(forward,drop),upper=.362,lower=.351;
  const hip=-Math.atan2(forward,drop)-Math.acos((upper**2+leg**2-lower**2)/(2*upper*leg));
  const knee=Math.PI-Math.acos((upper**2+lower**2-leg**2)/(2*upper*lower));
  for(const side of [-1,1]){
    joints['thigh'+side].rotation.x=hip;
    joints['shin'+side].rotation.x=knee;
    joints['shoe'+side].rotation.x=-hip-knee;
  }
  function row(stroke){
    const wave=stroke?Math.sin(stroke):0;
    for(const side of [-1,1]){
      joints['upperArm'+side].rotation.set((side===1?-.50:-1.30)+.24*wave,0,side===1?.41:-.07);
      joints['forearm'+side].rotation.set((side===1?-.61:-1.06)-.16*wave,0,side===1?0:.32);
    }
    joints.torso.rotation.set(.085+.11*wave,.18*wave,0);
    paddle.pose();
  }
  row(0);return row;
}
