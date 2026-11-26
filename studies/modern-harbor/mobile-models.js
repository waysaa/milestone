import * as T from 'three';
import {roadVehicle} from './road-vehicles.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const box=new T.BoxGeometry(1,1,1),round=new T.CylinderGeometry(.5,.5,1,8),head=new T.IcosahedronGeometry(.5,0);
const scratch=new T.Object3D(),ink=new T.Color();
const alloyMetal='#aabbba';
const glass='#354f5b',tire='#35413e',cream='#f5e7c9';
function model(){
  const pieces=[];
  function part(x,y,z,w,h,d,color,shape=box,rz=0,rx=0,swing=0,orient=null){
    scratch.position.set(x,y,z);scratch.rotation.set(rx,0,rz);if(orient)scratch.quaternion.copy(orient);scratch.scale.set(w,h,d);scratch.updateMatrix();
    const g=shape.clone().applyMatrix4(scratch.matrix),n=g.attributes.position.count;
    const colors=new Float32Array(n*3);ink.set(color);
    for(let i=0;i<n;i++)ink.toArray(colors,i*3);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    g.setAttribute('stride',new T.Float32BufferAttribute(Array(n).fill(swing),1));
    pieces.push(g.index?g.toNonIndexed():g);
  }
  function rod(a,b,diameter,color){
    const v=new T.Vector3().subVectors(b,a),length=v.length();
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
    part((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,diameter,length,diameter,color,round,0,0,0,q);
  }
  return {part,rod,finish:()=>mergeGeometries(pieces)};
}
const ring=new T.TorusGeometry(1,.13,6,20).rotateY(Math.PI/2);
const xyz=(x,y,z)=>new T.Vector3(x,y,z);
function cycleWheel(part,rod,z,r,spokes){
  part(0,r,z,r,r*.89,r*.89,tire,ring);
  for(let i=0;i<spokes;i++){
    const angle=i*Math.PI/spokes,dy=Math.cos(angle)*r*.82,dz=Math.sin(angle)*r*.82;
    rod(xyz(0,r-dy,z-dz),xyz(0,r+dy,z+dz),spokes>4?.013:.039,alloyMetal);
  }
  part(0,r,z,r*.32,.11,r*.32,alloyMetal,round,Math.PI/2);
}
const paint=['#cc6245','#eee5cf','#547d91','#609c95','#c5a66c','#768194'];
export function vehicleModel(kind,index=0){
  if(kind!=='scooter')return roadVehicle(kind,index);
  const {part,rod,finish}=model(),color=paint[index%paint.length];
  for(const z of [-.54,.54])cycleWheel(part,rod,z,.247,3);
  part(0,.43,-.04,.39,.14,.96,color,face);
  part(0,.57,-.26,.46,.39,.78,color,face);part(0,.77,-.19,.38,.16,.69,glass,face);
  part(0,.81,.39,.38,.64,.22,color,face,0,-.26);
  part(0,1.11,.46,.29,.22,.25,cream,face);
  for(const s of [-1,1]){
    part(s*.18,.44,.49,.058,.38,.063,alloyMetal,box,0,-.14);
    part(s*.16,.82,-.02,.14,.40,.15,'#435864',limb,0,.58);
    part(s*.16,.58,.08,.13,.33,.15,'#435864',limb,0,-.24);
    rod(xyz(s*.16,1.26,-.13),xyz(s*.20,1.02,.045),.113,'#c18a50');
    rod(xyz(s*.20,1.02,.045),xyz(s*.208,1.14,.30),.088,'#ae8164');
  }
  part(0,1.14,.30,.51,.10,.12,glass);part(0,1.08,-.17,.41,.55,.37,'#c18a50',limb);
  part(0,1.48,-.13,.30,.335,.28,'#ae8164',face);part(0,1.56,-.15,.345,.26,.33,'#bb6850',face);
  part(0,.94,-.57,.46,.39,.43,'#d4a75b');part(0,1.12,-.57,.48,.055,.45,'#997749');
  return finish();
}
const limb=new T.CylinderGeometry(.44,.53,1,6);
const face=new T.SphereGeometry(.5,8,6);
export function personModel(role,index){
  const {part,finish}=model(),skin=['#d5a17d','#966b51','#e8b796','#b18465'][index%4];
  const cloth=['#507183','#bc795b','#608772','#c59e65','#736784','#baae8d'][index%6];
  const coat=role==='worker'?'#cf904c':role==='jogger'?'#659d96':cloth,legs=role==='jogger'?'#4a6e68':'#46565e';
  for(const s of [-1,1]){
    part(s*.098,.53,-.012,.168,.35,.19,legs,limb,0,.04,s);
    part(s*.10,.236,-.012,.128,.30,.14,role==='jogger'?skin:legs,limb,0,-.06,s*2);
    part(s*.10,.073,.046,.176,.135,.26,role==='jogger'?cream:tire,face,0,0,s*3);
    part(s*.214,.993,.001,.137,.265,.157,coat,limb,s*.075,0,s*4);
    part(s*.222,.804,.023,.103,.207,.118,skin,limb,0,-.15,s*5);
    part(s*.221,.688,.043,.111,.126,.105,skin,face,0,0,s*5);
  }
  part(0,.728,0,.35,.17,.255,legs,face);
  part(0,.945,0,.405,.48,.295,coat,limb);
  part(0,1.13,.003,.435,.19,.286,coat,face);
  part(0,1.235,0,.146,.13,.14,skin,limb);
  part(0,1.399,.016,.316,.341,.286,skin,face);
  part(0,1.49,-.02,.326,.205,.295,role==='worker'?'#e4b452':'#544b42',face);
  const hair=['#4c4139','#665040','#846953','#514841'][index%4];
  if(index%3===1){
    part(0,1.38,-.123,.29,.23,.14,hair,face);
    part(0,1.40,-.20,.17,.17,.15,hair,face);
  }else if(index%3===2){
    for(const s of [-1,1])part(s*.129,1.39,-.027,.077,.20,.17,hair,face);
  }
  if(role==='jogger'||(role==='student'&&index%2)){
    part(0,1.54,0,.32,.115,.29,coat,face);part(0,1.527,.119,.27,.037,.19,coat,face);
  }
  if(role==='commuter'){
    part(0,1.073,.143,.088,.16,.029,cream,box);
    part(.018,.981,.148,.033,.14,.028,'#645650',box);
  }
  if(role==='shopper'&&index%2){
    part(0,.722,0,.389,.28,.294,cloth,limb);
    part(.135,.97,.123,.045,.34,.044,'#b3a180',box,-.20);
  }
  if(role==='student'){
    for(const s of [-1,1])part(s*.125,1.054,.105,.047,.24,.046,'#9e7356',box,s*.12);
  }
  if(role==='student')part(0,.974,-.165,.294,.35,.153,'#ab7656',face);
  if(role==='shopper'&&index%4!==0)part(.225,.555,.043,.22,.23,.15,index%2?'#c8a273':'#9e8280',box,0,0,5);
  if(role==='commuter')part(.228,.565,.04,.112,.226,.295,'#565652',box,0,0,5);
  if(role==='worker')part(0,1.008,0,.411,.075,.30,'#eadca7',limb);
  return finish();
}
export function bikeModel(){
  const {part,rod,finish}=model();
  for(const z of [-.55,.55])cycleWheel(part,rod,z,.322,6);
  const rear=xyz(0,.322,-.55),crank=xyz(0,.37,-.03),seat=xyz(0,.80,-.21),stem=xyz(0,.82,.31);
  for(const [a,b] of [[rear,crank],[rear,seat],[crank,seat],[seat,stem],[crank,stem]])rod(a,b,.051,'#b46948');
  for(const s of [-1,1])rod(xyz(s*.048,.322,.55),stem,.035,alloyMetal);
  rod(stem,xyz(0,.99,.34),.04,alloyMetal);rod(xyz(-.22,.99,.34),xyz(.22,.99,.34),.041,glass);
  part(0,.875,-.23,.22,.09,.34,tire,face);
  part(0,1.17,-.12,.36,.52,.29,'#69898c',limb,0,.32);
  part(0,1.53,.005,.288,.322,.282,'#bd906e',face);part(0,1.63,-.012,.346,.20,.33,cream,face);
  for(const s of [-1,1]){
    const knee=xyz(s*.128,.59+s*.08,.14),foot=xyz(s*.131,.35+s*.11,.024);
    rod(xyz(s*.125,.91,-.19),knee,.126,glass);rod(knee,foot,.098,glass);
    part(foot.x,foot.y,foot.z+.04,.113,.083,.193,tire,face);
    const elbow=xyz(s*.20,1.12,.13);
    rod(xyz(s*.146,1.33,-.057),elbow,.098,'#69898c');rod(elbow,xyz(s*.20,.99,.34),.077,'#bd906e');
  }
  return finish();
}
const boatOutline=new T.Shape();
boatOutline.moveTo(0,-.50);
boatOutline.quadraticCurveTo(.43,-.38,.47,-.12);
boatOutline.lineTo(.47,.40);boatOutline.quadraticCurveTo(.44,.49,.34,.49);
boatOutline.lineTo(-.34,.49);boatOutline.quadraticCurveTo(-.44,.49,-.47,.40);
boatOutline.lineTo(-.47,-.12);boatOutline.quadraticCurveTo(-.43,-.38,0,-.50);
const monohull=new T.ExtrudeGeometry(boatOutline,{depth:.70,bevelEnabled:true,bevelSize:.025,bevelThickness:.14,bevelSegments:1,curveSegments:5}).rotateX(-Math.PI/2);
const lifeRing=new T.TorusGeometry(.29,.083,6,14).rotateY(Math.PI/2);
function ferryRails(rod,width,deck,tip){
  for(const side of [-1,1]){
    const tail=xyz(side*width,deck+.39,tip-1.35),bow=xyz(side*.13,deck+.39,tip);
    rod(tail,bow,.044,cream);
    for(const u of [0,.55,1]){
      const post=tail.clone().lerp(bow,u);
      rod(xyz(post.x,deck,post.z),post,.048,cream);
    }
  }
}
export function ferryModel(design='catamaran'){
  const {part,rod,finish}=model();
  if(design==='sunDeck'){
    part(0,-.09,0,3.46,1.06,8.36,'#485f67',monohull);
    part(0,.70,0,3.46,.19,8.35,'#dfd7bc',monohull);
    part(0,1.29,-.45,2.76,1.06,6.32,cream);
    part(0,1.46,-.45,2.81,.56,6.18,'#5b7884');
    for(let i=-2;i<=2;i++)part(0,1.46,i*1.13-.47,2.85,.58,.12,cream);
    part(0,1.91,-.40,3.12,.15,6.58,'#a98b66');
    part(0,2.43,1.67,2.16,.98,1.76,cream);
    part(0,2.58,1.69,2.20,.43,1.77,glass);
    part(0,2.95,1.66,2.32,.15,1.97,cream);
    for(const side of [-1,1]){
      for(let j=0;j<5;j++)part(side*1.38,2.23,-3.45+j*1.15,.075,.63,.075,cream);
      part(side*1.38,2.53,-1.15,.09,.085,4.74,cream);
      for(let j=0;j<3;j++)part(side*.75,2.12,-2.72+j*1.02,.83,.34,.41,'#b68058');
      part(side*1.41,1.39,1.20,1,1,1,'#d97a51',lifeRing);
      part(side*1.11,2.69,2.43,.10,.10,.20,side>0?'#719d78':'#be755c');
    }
    ferryRails(rod,1.12,.87,3.78);
    rod(xyz(0,2.98,1.16),xyz(0,3.56,1.03),.07,alloyMetal);
    return finish();
  }
  if(design==='launch'){
    part(0,-.055,0,2.67,.83,8.03,'#ae654d',monohull);
    part(0,.56,0,2.68,.20,8.02,cream,monohull);
    part(0,1.04,-.44,2.15,.84,5.33,'#689093',face);
    part(0,1.48,-.75,2.15,.17,4.13,cream);
    for(const side of [-1,1]){
      for(let i=-2;i<=1;i++)part(side*.96,1.16,i*.86,.10,.53,.11,cream,box,0,-.22);
      rod(xyz(side*.94,.69,2.02),xyz(side*.66,1.00,3.15),.06,cream);
      rod(xyz(side*.89,.75,-2.45),xyz(side*.89,1.44,-2.61),.064,alloyMetal);
    }
    part(0,1.10,1.36,1.77,.55,.08,glass,box,0,-.44);
    part(0,1.12,1.39,.065,.59,.10,cream,box,0,-.44);
    for(let i=0;i<3;i++)part(0,.84,-2.10-i*.48,1.55,.22,.28,'#aa825e');
    return finish();
  }
  for(const s of [-1,1]){
    part(s*1.19,-.10,0,1.00,1.02,8.33,'#367984',monohull);
    part(s*1.19,.67,0,1.02,.15,8.28,cream,monohull);
  }
  part(0,.78,-.02,3.42,.31,7.90,cream,monohull);
  part(0,1.56,-.28,3.06,.97,5.8,glass);part(0,2.09,-.28,3.28,.19,6.1,cream);
  for(let i=-2;i<=2;i++)part(0,1.58,i*1.10,3.10,.93,.12,cream);
  part(0,2.41,.75,2.38,.56,2.55,'#5f9199');part(0,2.75,.75,2.48,.16,2.65,cream);
  for(const s of [-1,1]){
    part(s*1.57,1.52,-.33,1,1,1,'#d97945',lifeRing);
    part(s*1.14,2.49,1.96,.10,.12,.15,s>0?'#719d78':'#be755c');
  }
  ferryRails(rod,1.03,1.02,3.48);
  part(0,2.93,.58,.09,.39,.09,alloyMetal);part(0,3.12,.58,.73,.10,.14,cream);
  return finish();
}
export function trainModel(line,end=0){
  const {part,finish}=model();
  part(0,.68,0,1.76,1.12,6.7,cream);part(0,1.18,0,1.80,.58,6.5,glass);
  part(0,1.55,0,1.68,.22,6.45,'#f2e7ce');part(0,.59,0,1.8,.19,6.63,line?'#db8a59':'#39a392');
  for(let j=-2;j<=2;j++)part(0,1.18,j*1.11,1.82,.64,.14,cream);
  if(end){
    part(0,1.14,end*3.35,1.55,.54,.08,glass);
    for(const side of [-1,1])part(side*.62,.71,end*3.38,.28,.16,.09,end>0?'#fff1bc':'#c94236');
  }
  return finish();
}
export function feederModel(){
  const {part,finish}=model();
  part(0,.77,-.5,5.28,1.35,15.9,'#556d76');
  part(0,.79,7.15,5.26,1.36,5.3,'#556d76',head);
  part(0,1.50,-.62,5.07,.19,15.6,'#b4ada0');
  part(0,2.52,-6.15,4.40,2.05,3.45,cream);
  part(0,3.79,-6.15,4.69,.59,2.88,glass);part(0,4.16,-6.15,4.88,.20,3.06,cream);
  part(-1.18,4.47,-6.5,.66,.66,.86,'#a25f4b');
  for(let i=0;i<2;i++)for(let j=0;j<3;j++){
    const x=-1.10+i*2.2,z=-2.54+j*3.55,levels=1+(i+j)%2;
    for(let k=0;k<levels;k++)part(x,2.15+k*1.1,z,2.03,1.07,3.32,['#ac6754','#65878a','#ba965e','#6a8297'][(i+j+k)%4]);
  }
  return finish();
}
export function intercityModel(end){
  const {part,finish}=model(),w=2.18,len=8.1;
  part(0,.84,0,w,1.35,len,'#e6e7d9');
  part(0,1.55,0,w*1.015,.66,len*.95,'#415d6d');part(0,1.96,0,w*.97,.24,len*.95,'#d3ded7');
  part(0,.82,0,w*1.025,.25,len*.98,'#bf7057');
  for(let i=-3;i<=3;i++)part(0,1.55,i*1.03,w*1.025,.65,.11,'#d5dbcc');
  for(const z of [-2.75,2.75])part(0,.28,z,1.75,.44,1.39,tire);
  if(end){
    part(0,.98,end*3.86,2.15,1.60,3.86,'#e6e7d9',face);
    part(0,1.43,end*4.28,1.71,.98,2.21,'#426375',face);
    for(const side of [-1,1])part(side*.55,.99,end*5.45,.39,.18,.12,end>0?'#ffe3a2':'#c94236');
  }
  return finish();
}
