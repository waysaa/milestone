import * as T from 'three';
import {bindActor} from './residents.js';
import {constructionCommute} from './construction-commute.js';

const cube=new T.BoxGeometry(1,1,1);
const round=new T.SphereGeometry(.5,9,7);
const taper=new T.CylinderGeometry(.39,.51,1,9);
const fabric=new Map();
const clothes={
  ancient:['#8f593a','#684b34','#6b492e'],
  medieval:['#578077','#695246','#754c39'],
  sailing:['#446980','#665447','#b88958'],
  industrial:['#5a7382','#455158','#4a5158'],
  modern:['#7c9394','#435864','#e2b847']
};
function joint(parent,x,y,z){
  const group=new T.Group();group.position.set(x,y,z);parent.add(group);return group;
}
function mesh(parent,shape,x,y,z,w,h,d,color){
  if(!fabric.has(color))fabric.set(color,new T.MeshStandardMaterial({color,roughness:.86,flatShading:true}));
  const item=new T.Mesh(shape,fabric.get(color));item.position.set(x,y,z);item.scale.set(w,h,d);
  item.castShadow=item.receiveShadow=true;parent.add(item);return item;
}

// The early settlement supplies the original resident's authored body regions.
// All other crews use the same joint hierarchy and a silhouette specific to their era.
function figure(parent,era,source){
  if(source){
    const copy=source.clone(true);parent.add(copy);
    const rig=bindActor(copy.getObjectByProperty('isMesh',true),'villager');
    rig.root.rotation.set(0,0,0);
    return {body:rig.b,dispose:()=>rig.body.skeleton.dispose()};
  }
  const [shirt,trousers,hat]=clothes[era],skin='#bd8867',hair='#493829';
  const pelvis=joint(parent,0,.58,0),torso=joint(pelvis,0,.30,0),head=joint(torso,0,.40,0);
  const b={pelvis,torso,head};
  for(const s of [-1,1]){
    const leg=b['leg'+s]=joint(parent,s*.105,.58,s*.065);
    const boot=joint(leg,0,-.50,0);
    mesh(boot,round,0,0,.03,.17,.17,.29,'#493d35');
    mesh(boot,taper,0,.25,-.025,.165,.45,.17,trousers);
    mesh(leg,taper,-s*.005,-.09,-s*.020,.21,.34,.23,trousers);
    const shoulder=b['arm'+s]=joint(torso,s*.185,.275,0);
    mesh(shoulder,round,s*.012,-.065,0,.165,.23,.19,shirt);
    mesh(shoulder,taper,0,-.17,0,.125,.18,.14,skin);
    const elbow=b['elbow'+s]=joint(shoulder,0,-.251,0);
    mesh(elbow,taper,0,-.094,.002,.13,.19,.135,skin);
    const wrist=b['wrist'+s]=joint(elbow,0,-.192,.015);
    mesh(wrist,round,0,-.02,.014,.114,.133,.11,skin);
  }
  mesh(torso,taper,0,.107,0,.415,.40,.274,shirt);
  mesh(pelvis,taper,0,.128,0,.42,.31,.30,shirt);
  mesh(pelvis,taper,0,.17,0,.425,.059,.312,'#644a36');
  mesh(torso,round,0,.32,.008,.19,.17,.17,skin);
  mesh(head,round,0,.12,.016,.278,.34,.255,skin);
  mesh(head,round,0,.199,-.017,.287,.223,.26,hair);
  for(const s of [-1,1]){
    mesh(head,round,s*.133,.112,.015,.048,.085,.048,skin);
    mesh(head,cube,s*.054,.141,.129,.022,.017,.014,'#45382e');
  }
  mesh(head,round,0,.11,.139,.05,.067,.058,skin);
  if(era==='ancient'){
    mesh(head,round,.013,.194,-.14,.119,.128,.112,hair);
    mesh(torso,cube,-.05,.10,.13,.055,.39,.022,'#a78959').rotation.z=-.46;
  }else{
    mesh(head,round,0,.243,-.004,.30,.16,.278,hat);
    mesh(head,round,0,.2,.039,.305,.045,.331,hat);
    if(era==='modern'){
      mesh(torso,cube,0,.14,.13,.33,.056,.027,'#e6be47');
      mesh(torso,cube,.13,.21,.13,.035,.19,.025,'#ded394');
    }else{
      mesh(torso,cube,0,.13,.14,.223,.25,.027,'#8a644b');
      mesh(pelvis,taper,0,.065,.055,.33,.32,.24,'#8a644b');
    }
  }
  return {body:b};
}

export function constructionWorker(site,era,unit,width,depth,job,resident,routeHome){
  const worker=joint(site,width*.21,.04*unit,depth*.44);
  worker.rotation.y=-1.05;worker.scale.setScalar(unit);
  const {body:b,dispose}=figure(worker,era,resident);
  if(dispose)site.addEventListener('removed',dispose);
  const tool=joint(b.wrist1,0,-.025,.018);
  const garden=job==='garden',length=garden?.68:.43;
  const grip=mesh(tool,taper,0,0,length*.39,.047,length+.10,.047,'#97744d');
  grip.rotation.x=Math.PI/2;
  const tip=mesh(tool,garden?cube:round,0,0,length,garden?.27:.245,garden?.095:.165,garden?.103:.146,
    era==='ancient'?'#787467':'#57636a');
  if(!garden)mesh(tool,taper,0,0,length-.07,.070,.048,.066,'#a98a5a').rotation.x=Math.PI/2;

  function pose(lift,breath){
    b.pelvis.rotation.z=.035*(1-lift);
    b.torso.rotation.set(.17-.20*lift,.10-.10*lift,0);
    b.head.rotation.set(.10-.12*lift+.017*breath,-.11,.03);
    const shoulder=-.54-1.74*lift,elbow=-.98-.44*lift;
    b.arm1.rotation.set(shoulder,0,-.055);
    b.elbow1.rotation.x=elbow;
    b.wrist1.rotation.x=.075*lift;
    tool.rotation.x=(garden?1.00:.38)-2.57*lift-b.torso.rotation.x-shoulder-elbow-b.wrist1.rotation.x;
    b['arm-1'].rotation.set(-.88-.08*lift,.12,.05);
    b['elbow-1'].rotation.x=-.77+.08*lift;
  }
  // Measure the head at impact on the posed character, including the scale of
  // the donor model. The bench and wedge meet the stroke on slopes and quays.
  pose(0,0);
  const contact=site.worldToLocal(tip.getWorldPosition(new T.Vector3()));
  const top=Math.max(.07*unit,contact.y-.074*unit);
  const bench=joint(site,contact.x,0,contact.z);
  bench.rotation.y=worker.rotation.y;
  if(garden){
    mesh(bench,round,0,top*.45,0,.68*unit,top,.52*unit,'#826144');
  }else{
    const deck=Math.max(.12*unit,top-.18*unit);
    for(const s of [-1,1]){
      const leg=mesh(bench,taper,s*.32*unit,deck*.47,0,.102*unit,deck,.24*unit,'#765539');
      leg.rotation.z=-s*.10;
    }
    mesh(bench,cube,0,deck,0,.94*unit,.096*unit,.33*unit,'#a47b50');
    mesh(bench,taper,0,top-.09*unit,0,.31*unit,.18*unit,.27*unit,era==='industrial'?'#626969':'#b29462');
  }
  const commute=routeHome && constructionCommute(site.parent,site,worker,unit,routeHome,(distance,moving)=>{
    const swing=moving?Math.sin(distance*Math.PI*2/.98):0;
    b.pelvis.rotation.z=0;b.torso.rotation.set(.03,0,0);b.head.rotation.set(0,0,0);
    for(const s of [-1,1]){
      b['leg'+s].rotation.x=-s*.40*swing;
      b['arm'+s].rotation.set(s*.39*swing,0,0);
      b['elbow'+s].rotation.x=-.16;b['wrist'+s].rotation.x=0;
    }
  });
  function animate(time,onDuty,elapsed){
    if(commute && onDuty!==undefined){
      tool.visible=commute(time,onDuty,elapsed);
      if(!tool.visible)return;
      b['leg-1'].rotation.x=b.leg1.rotation.x=0;
    }
    const cycle=(time+.23)%3.45;
    // Two blows of different lengths, then a short inspection before the next pair.
    const beat=cycle<1.31?cycle/1.31:cycle<2.37?(cycle-1.31)/1.06:1;
    const lift=T.MathUtils.smoothstep(beat,0,.52)*(1-T.MathUtils.smoothstep(beat,.62,.83));
    pose(lift,Math.sin(time*2.1));
  }
  return Object.assign(animate,{worker});
}
