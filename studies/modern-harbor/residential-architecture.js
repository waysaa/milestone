import * as T from 'three';
import {elevation,houseWindowPanels} from './elevations.js';
import {ring,vec,roofSlab} from './mesh.js';
import {tree} from './planting.js';
import {transformedMeshes} from './survey.js';

const wood='#97744f',trim='#eee7d5',glass='#567b83',stone='#a49e87',soil='#897559';
const slate=['#485766','#65747b','#555f61','#6f766b'];
const metal=['#708983','#647c84','#84918f','#879a8f'];
const siding=['#ece2c8','#b9cbbd','#d4c4a7','#d2d8ca','#c4cbd1'];
const brick=['#a77159','#b68b70','#958474','#ba987f'];
const clay=['#af7860','#aa8764','#8d7264','#af866d'];
const paneTint=new T.Color('#83a3a4');
const roofWhite='#dddcca',leaf='#668258';

function roofProfile(points){
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  shape.closePath();
  return new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
}
const gable=roofProfile([[-.5,0],[0,1],[.5,0]]);
const gambrel=roofProfile([[-.5,0],[-.35,.70],[0,1],[.35,.70],[.5,0]]);
const shed=roofProfile([[-.5,0],[-.5,1],[.5,0]]);
const hip=new T.CylinderGeometry(.45,1,1,4,1,false,Math.PI/4);
for(const g of [hip,gable,gambrel,shed])g.userData.roof=true;
hip.scale(Math.SQRT1_2,1,Math.SQRT1_2).translate(0,.5,0);

function houseBody(m,x,z,w,d,h,wall,bottom=0){
  m.box(x,bottom+h*.5,z,w,h,d,wall);
  m.box(x,bottom+.22,z,w+.17,.45,d+.16,stone);
  m.box(x,bottom+h-.12,z,w+.14,.19,d+.15,trim);
}
function windowBay(m,x,y,z,w,h,side=1){
  // The glass sits behind the projecting trim and sill.
  m.box(x,y,z,w,h,.16,trim);
  const half=side*(w-.17)*.5,low=y-(h-.18)*.5,high=y+(h-.18)*.5,face=z+side*.096;
  const room=Math.abs(Math.sin(17*x+9*y+z)*827.1)%1;
  m.windows.quad([x-half,low,face],[x+half,low,face],[x+half,high,face],[x-half,high,face],paneTint,room);
  m.box(x,y,z+side*.14,.075,h-.12,.08,trim);
  m.box(x,y-h*.5,z+side*.12,w+.18,.13,.38,trim);
}
function houseDoor(m,x,z,width=1,color='#47685f',floor=0){
  m.box(x,floor+1.02,z,width,2.04,.17,color);
  m.box(x,floor+1.47,z+.095,width*.60,.63,.07,glass);
}
function sideWindows(m,x,z,w,d,h){
  for(const side of [-1,1])for(const v of [-.24,.24]){
    m.box(x+side*(w/2+.02),h,z+d*v,.12,1.15,1.24,trim);
    m.box(x+side*(w/2+.103),h+.025,z+d*v,.07,.96,1.06,glass);
  }
}
function porch(m,x,z,w,d,height,roof=metal[0]){
  m.box(x,.12,z,w,.24,d,'#b19d7c');
  for(const side of [-1,1])m.box(x+side*(w/2-.22),height/2,z+d/2-.24,.18,height,.18,trim);
  m.instance(roofSlab,x,height+.08,z,w+.32,.24,d+.32,roof);
}
function chimney(m,x,z,top){
  m.box(x,top-.80,z,.63,1.8,.84,'#99816a');m.box(x,top+.12,z,.80,.19,1,'#73746b');
}
function pitched(m,g,x,z,w,d,eave,rise,color,angle=0){
  m.instance(g,x,eave,z,w,rise,d,color,angle);
  if(g===hip)return;
  const point=(u,y,v)=>vec(x+u*Math.cos(angle)+v*Math.sin(angle),y,z-u*Math.sin(angle)+v*Math.cos(angle));
  if(g===gable||g===gambrel){
    for(const side of [-1,1]){
      const end=point(0,eave,side*(d/2+.012));
      m.instance(g,end.x,eave,end.z,w-.38,rise-.17,.045,'#c4bda7',angle);
    }
    m.beam(point(0,eave+rise+.03,-d/2),point(0,eave+rise+.03,d/2),.12,color);
  }
  // Raised standing seams run from eave to ridge on both pitches.
  const sections=g===gambrel?[[-.5,0],[-.35,.70],[0,1],[.35,.70],[.5,0]]:
    g===gable?[[-.5,0],[0,1],[.5,0]]:[[-.5,1],[.5,0]];
  const seam=new T.Color(color).lerp(new T.Color('#dde1d8'),.16);
  const bays=Math.max(2,Math.round(d/1.25));
  for(let j=1;j<bays;j++)for(let i=1;i<sections.length;i++){
    const t=d*(j/bays-.5),[a,b]=sections[i-1],[c,f]=sections[i];
    m.beam(point(a*w,eave+b*rise+.035,t),point(c*w,eave+f*rise+.035,t),.061,seam);
  }
}
function picketFence(m,x,z,length,alongX){
  const run=(at,y,w,h,d,color)=>m.box(x+(alongX?at:0),y,z+(alongX?0:at),alongX?w:d,h,alongX?d:w,color);
  for(const y of [.40,.78])run(0,y,length,.11,.11,'#b4a789');
  const bays=Math.ceil(length/1.28);
  for(let i=0;i<=bays;i++)run(length*(i/bays-.5),.51,.12,1.02,.15,'#c1b391');
}
function yardEdges(m,w,d,v,entry,kind){
  const side=v%2?1:-1, edge=side*(w/2-.38),back=-d/2+.36;
  const cottage=['orchardCottage','longhouse','barnHome','porchHouse','gablePair'].includes(kind);
  const reach=Math.min(d*.63,9.8);
  if(cottage){
    picketFence(m,edge,back+reach/2,reach,false);
    picketFence(m,side*w*.22,back,w*.45,true);
    const bedZ=d/2-1.02,bedX=side*(w/2-1.49);
    m.box(bedX,.09,bedZ,1.72,.17,1.09,soil);
    for(const dx of [-.55,0,.55]){
      m.oval(bedX+dx,.41,bedZ,.38,.35,.37,'#76905d');
      m.oval(bedX+dx,.65,bedZ,.23,.17,.23,v%3===0?'#d2bc83':'#b5978e');
    }
  }else{
    m.box(edge,.33,back+reach/2,.34,.66,reach,stone);
    m.box(edge,.74,back+reach/2,.58,.52,reach,'#7d946d');
    planter(m,side*w*.27,d/2-.91,Math.min(w*.26,3.5),.62);
  }
  const threshold=d/2-.44;
  for(const sign of [-1,1]){
    const end=sign*(w/2-.49),start=entry+sign*.95,len=Math.abs(end-start);
    if(len>1.7&&v%3!==1)m.box((start+end)/2,.30,threshold,len,.6,.34,cottage?'#b9ac91':'#a6b595');
  }
}
function treeAt(m,x,z,scale){
  tree(m,x,z,scale,0);
}
function planter(m,x,z,w,d){
  m.box(x,.20,z,w,.4,d,'#aa9278');m.oval(x,.61,z,w*.48,.56,d*.48,leaf);
}

function orchardCottage(m,v){
  const x=-.85,z=-.65;
  houseBody(m,x,z,4.9,5.9,3.15,siding[v%5]);
  pitched(m,gable,x,z,5.55,6.48,3.15,2.65,slate[v%4]);
  houseBody(m,2.42,-1.12,1.75,3.9,2.2,'#b7a88a');
  pitched(m,shed,2.42,-1.12,2.03,4.22,2.2,.78,metal[v%4]);
  windowBay(m,x-.96,1.68,2.34,1.38,1.29);houseDoor(m,x+1,2.34);
  windowBay(m,x,3.80,2.61,.91,.84);chimney(m,-2.2,-1.85,5.84);
  windowBay(m,x,1.66,-3.67,1.71,1.25,-1);
  porch(m,x+.86,2.96,2.0,1.28,2.34);sideWindows(m,x,z,4.9,5.9,1.64);
}
function longhouse(m,v){
  houseBody(m,-.25,-.85,8.65,3.82,2.82,'#aa8968');
  pitched(m,gable,-.25,-.85,4.48,9.24,2.82,1.48,metal[v%4],Math.PI/2);
  for(const x of [-3.0,-1.1,2.43])windowBay(m,x,1.65,1.11,1.32,1.1);
  houseDoor(m,.64,1.11);porch(m,-.3,1.9,7.92,1.72,2.41,slate[v%4]);
  for(const x of [-2.3,-.8,1.25])m.box(x,1.19,2.68,.12,2.38,.12,wood);
  for(const xx of [-2.75,0,2.7])windowBay(m,xx,1.55,-2.81,1.46,1.07,-1);
  for(const xx of [-4.64,4.11])m.box(xx,1.68,-.65,.17,1.2,1.44,glass);
  for(let i=0;i<5;i++)m.box(-.25,.67+i*.42,-2.79,8.57,.055,.10,'#a17e5e');
  chimney(m,2.92,-1.11,4.64);
}
function barnHome(m,v){
  houseBody(m,-.65,-.85,5.7,6.1,3.4,['#9a7964','#97aaa1','#b29e7c','#b19b88'][v%4]);
  pitched(m,gambrel,-.65,-.85,6.27,6.64,3.4,3.35,slate[v%4]);
  for(const x of [-2.72,1.4])windowBay(m,x,1.83,2.26,1.02,1.42);
  houseDoor(m,-.65,2.26,1.53);windowBay(m,-.65,4.47,2.50,1.55,1.46);
  for(const x of [-3.45,2.14])m.box(x,1.72,2.24,.17,3.38,.22,trim);
  sideWindows(m,-.65,-.85,5.7,6.1,1.75);
  for(const xx of [-2.05,.82])windowBay(m,xx,1.68,-3.96,1.39,1.27,-1);
  windowBay(m,-.65,4.41,-4.20,1.18,1.04,-1);
  m.box(2.49,.14,-1.65,1.6,.28,2.43,wood);
  for(const zz of [-2.71,-.57])m.box(3.12,1.21,zz,.12,2.35,.12,wood);
  pitched(m,shed,2.56,-1.65,1.91,2.70,2.36,.64,metal[v%4]);
}
function porchHouse(m,v){
  const wall=siding[(v+2)%5];
  houseBody(m,-.2,-1.35,6.5,4.65,3.12,wall);
  pitched(m,hip,-.2,-1.35,7.23,5.38,3.12,1.64,clay[v%4]);
  m.box(-.2,4.75,-1.35,3.27,.12,2.46,clay[v%4]);
  for(const x of [-2.32,1.9])windowBay(m,x,1.70,1.02,1.39,1.32);
  houseDoor(m,-.18,1.02);porch(m,-.2,2.06,6.53,2.22,2.60,metal[v%4]);
  sideWindows(m,-.2,-1.35,6.5,4.65,1.73);
  for(const xx of [-1.90,1.38])windowBay(m,xx,1.70,-3.73,1.49,1.16,-1);
}
function gablePair(m,v){
  for(let i=0;i<2;i++){
    const x=-1.85+i*3.6,z=-1.03+i*.82,h=4.55+i*.54;
    houseBody(m,x,z,3.60,5.78,h,i?brick[v%4]:siding[v%5]);
    pitched(m,gable,x,z,3.91,6.24,h,1.75+i*.42,slate[(v+i)%4]);
    const front=z+2.94;
    houseDoor(m,x-.65,front,.85);windowBay(m,x+.70,1.39,front,1.08,1.12);
    windowBay(m,x,h-1.04,front,1.75,1.13);
    windowBay(m,x,1.56,z-2.94,1.5,1.28,-1);windowBay(m,x,h-1.04,z-2.94,1.15,1.1,-1);
    const side=i===0?-1:1;
    for(const y of [1.66,h-1.04])m.box(x+side*1.85,y,z-.45,.12,1.08,1.35,glass);
  }
}
function modernWing(m,mats,x,z,w,d,y,h,v){
  const loop=ring(x,z,w,d,.035);
  elevation(m,mats.home[v%4],loop,loop,y,y+h);
  m.instance(roofSlab,x,y+h+.1,z,w+.36,.23,d+.36,roofWhite);
}
function poolVilla(m,v,mats){
  modernWing(m,mats,-1.04,-1.8,7.1,3.73,0,3.08,v+1);
  modernWing(m,mats,-2.13,-1.67,3.5,4.36,3.34,2.81,v);
  m.box(.50,.12,1.78,7.52,.24,3.38,'#c6b697');
  m.box(1.03,.26,1.84,4.37,.12,2.23,'#e7e3ce');
  m.box(1.03,.337,1.84,4.04,.06,1.93,'#65b9bc');
  houseDoor(m,-2.32,.11);m.box(.71,3.53,-.20,2.63,.40,.15,trim);
  for(const x of [-.72,2.16])m.box(x,3.6,-.78,.13,.55,1.26,trim);
}
function patioVilla(m,v,mats){
  modernWing(m,mats,0,-2.69,8.32,2.72,0,3.17,v);
  modernWing(m,mats,-2.77,.37,2.76,3.43,0,4.54,v+1);
  m.box(.72,.10,.63,4.65,.20,3.62,'#d0bca1');
  for(const x of [-.68,2.27])for(const z of [-.86,2.35])m.box(x,1.37,z,.16,2.70,.16,wood);
  for(let i=0;i<7;i++)m.box(-.80+i*.55,2.78,.73,.21,.21,3.72,wood);
  houseDoor(m,.3,-1.29);planter(m,3.68,.71,.65,2.45);
}
function butterflyVilla(m,v,mats){
  modernWing(m,mats,-.2,-.85,7.78,4.86,0,3.06,v+1);
  pitched(m,shed,-2.24,-.85,4.10,5.66,3.28,1.45,metal[v%4]);
  pitched(m,shed,1.84,-.85,4.10,5.66,3.28,1.1,metal[v%4],Math.PI);
  houseDoor(m,-.63,1.62);m.box(1.88,.10,2.25,3.64,.19,1.47,'#b69a77');
}
function hipVilla(m,v){
  houseBody(m,-.57,-.8,6.94,5.48,4.05,siding[v%5]);
  pitched(m,hip,-.57,-.8,7.70,6.18,4.05,2.16,slate[v%4]);
  m.instance(roofSlab,-.57,6.21,-.8,3.49,.11,2.81,slate[v%4]);
  houseBody(m,2.12,1.02,2.9,3.06,2.86,trim);
  pitched(m,hip,2.12,1.02,3.34,3.56,2.86,1.01,slate[(v+1)%4]);
  for(const xx of [-2.23,.93])windowBay(m,xx,1.83,-3.61,1.51,1.33,-1);
  houseDoor(m,2.04,2.59);windowBay(m,-1.81,1.84,1.99,2.52,1.65);
  chimney(m,-2.95,-1.13,5.97);sideWindows(m,-.57,-.8,6.94,5.48,1.88);
}
function rowHouses(m,v){
  for(let i=0;i<3;i++){
    const x=(i-1)*2.92,z=-.53+(i===1?.32:0),h=6.2+(i+v)%3*.62;
    houseBody(m,x,z,2.91,5.7,h,brick[(v+i)%4]);
    m.instance(roofSlab,x,h+.16,z,3.02,.32,5.92,slate[(v+i)%4]);
    m.box(x,h+.52,z+2.74,2.88,.64,.23,siding[(v+i)%5]);
    houseDoor(m,x-.66,z+2.89,.80);
    windowBay(m,x+.58,1.45,z+2.89,1.13,1.27);
    for(const y of [3.52,h-.88])windowBay(m,x,y,z+2.89,1.76,1.21);
    for(const y of [1.60,3.70,h-.92])windowBay(m,x,y,z-2.89,1.38,1.14,-1);
  }
}
function galleryFlats(m,v,mats){
  modernWing(m,mats,-.40,-.92,7.94,4.61,0,8.6,v);
  modernWing(m,mats,-1.68,-1.32,4.44,3.54,8.87,2.6,v+1);
  for(const y of [2.80,5.62,8.42]){
    m.box(-.4,y,1.92,7.97,.23,1.22,'#c9c3aa');
    m.box(-.4,y+.52,2.49,7.97,.65,.14,'#97aaa0');
  }
  for(const x of [-4,3.19])m.box(x,4.17,2.44,.20,8.34,.20,wood);
  houseDoor(m,-2.27,1.42);
}
function gableRow(m,v){
  // Deep, narrow houses share party walls. The stepped street gables rise
  // above individual pitched roofs instead of hiding a common flat slab.
  for(let n=0;n<3;n++){
    const x=(n-1)*2.88,h=5.12+(n+v)%3*.48,front=2.29;
    houseBody(m,x,-.57,2.87,5.70,h,brick[(v+n)%4]);
    pitched(m,gable,x,-.57,2.87,5.80,h,1.84,slate[(v+n)%4]);
    for(let tier=0;tier<4;tier++){
      const width=2.89-tier*.64,y=h+tier*.47+.23;
      m.box(x,y,front,width,.48,.30,brick[(v+n)%4]);
      m.box(x,y+.24,front,width+.10,.10,.38,trim);
    }
    houseDoor(m,x-.65,front+.15,.8);
    windowBay(m,x+.57,1.43,front+.06,1.02,1.25);
    windowBay(m,x,h-1.22,front+.06,1.64,1.40);
    windowBay(m,x,h+.44,front+.17,.63,.78);
    windowBay(m,x,h-1.22,-3.46,1.42,1.30,-1);
  }
}
function courtFlats(m,v,mats){
  // Two unequal wings frame the open front court. Walkways link the
  // upper landings at the back, leaving the gap visible from above.
  modernWing(m,mats,-2.72,-.31,2.93,6.22,0,10.24,v);
  modernWing(m,mats,2.58,-.97,3.10,5.10,0,7.02,v+1);
  m.box(-.08,.11,.03,2.54,.22,5.88,'#c9bca6');
  for(const y of [3.45,6.88]){
    m.box(-.08,y,-2.37,2.77,.24,1.53,stone);
    m.box(-.08,y+.58,-1.67,2.77,.80,.12,'#859a95');
  }
  m.box(-.05,1.25,-1.93,1.99,2.50,.68,'#698282');houseDoor(m,-.05,-1.56);
  planter(m,.68,.48,.61,1.50);
  for(const y of [3.38,6.78,10.11]){
    m.box(-2.74,y,2.81,2.90,.21,.86,trim);
    m.box(-2.74,y+.46,3.19,2.84,.70,.12,'#93a39a');
  }
}
function lanternLofts(m,v,mats){
  // Brick mill conversion with three north-light roof bays and a tall
  // stair tower. The glazing is on the high face of each roof monitor.
  const wall=brick[(v+2)%4],h=7.05+v%3*.55;
  houseBody(m,-.67,-.50,6.94,5.75,h,wall);
  for(let j=0;j<3;j++){
    const z=-2.48+j*1.99;
    pitched(m,shed,-.67,z,2.00,7.14,h,1.40,metal[v%4],-Math.PI/2);
    m.box(-.67,h+.61,z-.99,6.88,1.05,.095,'#81a7a9');
    for(const x of [-2.83,-.67,1.49])m.box(x,h+.63,z-1.05,.12,1.06,.10,trim);
  }
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const x=-2.86+i*2.18,z=side>0?2.40:-3.41;
    windowBay(m,x,4.02,z,1.79,1.73,side);
    windowBay(m,x,h-1.02,z,1.79,1.30,side);
  }
  modernWing(m,mats,3.37,.67,1.53,3.64,0,h+2.36,v+1);
  houseDoor(m,3.35,2.53);m.box(3.37,2.28,2.63,1.82,.21,.91,trim);
  windowBay(m,-1.72,1.60,2.40,2.43,1.60);windowBay(m,.98,1.60,2.40,1.77,1.60);
}
function orchard(m,v){
  const mulched='#a39b6c';
  for(const [i,[x,z]] of [[-3,-2.9],[.1,-3.65],[3.2,-1.6],[-2.3,.76],[1.6,1.88]].entries()){
    m.column(x,.045,z,1.1,.09,mulched);treeAt(m,x,z,.86+((v+i)%4)*.10);
  }
  m.box(-1.58,.31,3.84,2.37,.23,.64,wood);
  for(const x of [-2.43,-.75])m.box(x,.16,3.84,.17,.30,.48,stone);
}
function allotment(m,v){
  for(let i=0;i<4;i++){
    const x=-3.6+i*2.12,z=i%2?.69:-.28;
    m.box(x,.095,z,1.76,.19,5.4,wood);m.box(x,.20,z,1.54,.11,5.16,soil);
    for(let j=0;j<5;j++)m.oval(x,.42,z-2+j,.59,.30,.36,['#718c57','#95a764','#8c9a65'][(i+v)%3]);
  }
  houseBody(m,-2.63,-4.09,2.34,1.49,1.81,'#a58e69');
  pitched(m,shed,-2.63,-4.09,2.59,1.74,1.81,.55,metal[v%4]);
}
function villageGreen(m,v){
  treeAt(m,-2.56,-1.18,1.28);treeAt(m,2.94,-2.81,.94);
  for(const x of [-1.8,1.8])for(const z of [1.14,3.45])m.box(x,1.35,z,.17,2.7,.17,wood);
  pitched(m,gable,0,2.29,4.43,3.05,2.71,1.19,metal[v%4]);
  m.box(0,.48,2.42,2.4,.22,.72,wood);m.box(0,.26,2.42,.95,.50,.44,stone);
}
const basin=new T.CylinderGeometry(1,1,1,22);
function rainGarden(m,v){
  for(const [x,z,w,d] of [[-.65,-.63,3.82,2.32],[1.48,.80,2.50,1.84]]){
    m.instance(basin,x,.055,z,w,.11,d,'#adae91',-.34);
    m.instance(basin,x,.13,z,w*.88,.09,d*.84,'#80a9a4',-.34);
  }
  for(let i=0;i<9;i++){
    const a=i*.66,x=-.6+3.63*Math.cos(a),z=-.52+2.09*Math.sin(a);
    m.oval(x,.53,z,.40,.53+(i%3)*.12,.27,'#8a9d66');
  }
  for(let i=0;i<4;i++)m.box(-2.8+i*1.33,.15,2.20+Math.sin(i)*.43,.94,.25,.75,stone,.15*i);
  treeAt(m,-3.42,-3.11,1.07);treeAt(m,3.63,-2.85,.75+v%3*.06);
}
function pergolaCourt(m,v){
  m.box(-.3,.08,-.55,5.71,.16,6.01,'#cfbf9f');
  for(const x of [-2.7,2.1])for(const z of [-3.02,1.91])m.box(x,1.56,z,.25,3.12,.25,wood);
  for(const x of [-2.7,2.1])m.box(x,3.19,-.55,.35,.29,5.95,wood);
  for(let j=0;j<8;j++)m.box(-.3,3.4,-3.30+j*.79,5.88,.18,.23,'#ab9067');
  for(let i=0;i<5;i++)m.oval(-2.27+i*.58,3.55,-2.64+i*.38,.86,.31,.74,'#849666');
  for(const x of [-2.06,1.46])m.box(x,.45,-.5,.58,.27,2.41,wood);
  planter(m,3.45,.3,1.08,4.10);treeAt(m,-3.95,3.16,.79+v%3*.10);
}
const designs={orchardCottage,longhouse,barnHome,porchHouse,gablePair,poolVilla,patioVilla,
  butterflyVilla,hipVilla,rowHouses,galleryFlats,gableRow,courtFlats,lanternLofts,orchard,allotment,villageGreen,rainGarden,pergolaCourt};
const entrances={orchardCottage:[0,3.59],longhouse:[.64,2.75],barnHome:[-.65,2.28],
  porchHouse:[-.18,3.18],gablePair:[1.1,2.73],poolVilla:[-2.32,.11],patioVilla:[.3,-1.29],
  butterflyVilla:[-.63,1.62],hipVilla:[2.04,2.59],rowHouses:[-.66,2.72],galleryFlats:[-2.27,2.56],
  gableRow:[-.65,2.45],courtFlats:[-.05,-1.56],lanternLofts:[3.35,2.63]};

// Furthest street-facing roof, porch or terrace in each authored model.
const streetEdge={orchardCottage:3.65,longhouse:2.88,barnHome:2.50,porchHouse:3.30,gablePair:2.95,
  poolVilla:3.47,patioVilla:2.65,butterflyVilla:3,hipVilla:2.83,rowHouses:2.86,galleryFlats:2.58,
  gableRow:2.62,courtFlats:3.25,lanternLofts:3.10};

function houseScale(ward,width,depth){
  return ward?Math.min(ward==='town'?1.83:1.57,width/(ward==='town'?9.9:10.1),depth/10.85)
    :Math.min(1.24,width/12.3,depth/12.3);
}
function entryOffset(entry,width,scale,v){
  return entry?Math.min(1.45,Math.max(0,(width/scale-13)*.18))*((v%3)-1):0;
}
export function residentialGate(kind,v,width,depth,ward){
  const entry=entrances[kind],scale=houseScale(ward,width,depth);
  return [entry?(entry[0]+entryOffset(entry,width,scale,v))*scale:0,depth/2];
}

export function buildResidence(mesh,mats,kind,v,frame,width,depth,ward=null,gathering=false){
  // Keep the garden boundary fixed to its frontage even on narrow legacy lots.
  const scale=houseScale(ward,width,depth);
  const transform=frame.clone().multiply(new T.Matrix4().makeScale(scale,scale,scale));
  const m=transformedMeshes(mesh,transform),w=width/scale,d=depth/scale;
  const entry=entrances[kind],dx=entryOffset(entry,width,scale,v);
  const setback=ward==='town'?.68:ward==='village'?1.15:2.1;
  const dz=ward&&entry ? Math.max(0,d/2-streetEdge[kind]-setback/scale)
    :entry?Math.min(2.20,Math.max(0,(d-13)*.25))*((Math.floor(v/3)%3)-1):0;
  if(ward==='town'&&entry){
    // Broad stoops and the paved strip join doors along this side of the street.
    const reach=Math.min(4.8,d*.34);
    m.box(0,.028,d/2-reach/2,w-.22,.055,reach,'#c8beb0');
  }
  if(ward==='villas'&&entry){
    const back=-d/2+.34,reach=Math.min(d*.64,Math.max(4,d/2+dz-2.9));
    m.box(0,.34,back,w-.44,.68,.29,'#c6bca7');
    for(const side of [-1,1]){
      const x=side*(w/2-.28);
      m.box(x,.37,back+reach/2,.28,.74,reach,'#bcb8a1');
      m.box(x,.78,back+reach/2,.40,.42,reach,'#718863');
    }
  }
  if(gathering&&kind==='villageGreen'){
    // A village shop and this forecourt share the street. The path continues
    // through the green to the pavilion; the orchard edge stays unpaved.
    m.box(0,.035,d*.19,w*.88,.07,d*.60,'#c6b49b');
    for(const side of [-1,1]){
      m.box(side*w*.35,.52,d*.28,.69,.20,2.55,wood);
      m.box(side*w*.35,.24,d*.28,.44,.48,1.87,stone);
    }
  }
  const building=dx||dz?transformedMeshes(mesh,transform.clone().multiply(new T.Matrix4().makeTranslation(dx,0,dz))):m;
  building.windows=houseWindowPanels();
  designs[kind](building,v,mats);
  building.windows.send(building);
  if(entry){
    const x=entry[0]+dx,z=entry[1]+dz;
    m.box(x,.033,(z+d/2)/2,1.15,.065,d/2-z,'#c6baa0');
    const side=v%2?1:-1;
    const back=-d/2+1.72;
    treeAt(m,side*(w/2-1.65),back,.71+(v%4)*.09);
    if(w>17||d>18)treeAt(m,-side*(w/2-1.85),back+.45,.90);
    if(d>17){
      const terraceZ=Math.min(-4.35+dz,-d/2+3.1);
      m.box(dx,.055,terraceZ,4.22,.11,2.18,'#b9ad91');
      m.box(dx+.45,.50,terraceZ,1.31,.13,.72,wood);
      m.box(dx+.45,.25,terraceZ,.31,.48,.25,stone);
    }
    if(ward!=='town')yardEdges(m,w,d,v,x,kind);
    else{
      m.box(0,.38,back,w-.33,.76,.27,'#aa9f90');
      if(d>12)m.box(side*(w/2-.22),.37,back+2.2,.25,.74,4.4,'#aa9f90');
    }
    return [x*scale,depth/2];
  }else{
    const side=v%2?1:-1;
    picketFence(m,side*(w/2-.37),-.10,d*.68,false);
    if(kind!=='orchard')treeAt(m,-side*(w/2-1.12),-d/2+1.27,.79);
    if(ward){
      const start=kind==='villageGreen'?2.6:Math.min(d*.24,3.4);
      m.box(0,.041,(start+d/2)/2,1.24,.076,d/2-start,'#c6baa0');
      return [0,depth/2];
    }
  }
}
