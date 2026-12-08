import * as T from 'three';
import {elevation,houseWindowPanels} from './elevations.js';
import {ring,vec,roofSlab} from './mesh.js';
import {tree,flowerBed,pottedBloom} from './planting.js';
import {transformedMeshes} from './survey.js';

const wood='#97744f',trim='#eee7d5',glass='#567b83',stone='#a49e87',soil='#897559';
const slate=['#485766','#b66549','#557e74','#8e5c4c','#5e6b73','#c17c4e'];
const metal=['#5f8880','#4c6678','#b56b4d','#768a7e','#8d6352','#56787e'];
const siding=['#ece2c8','#b9cbbd','#d4c4a7','#d2d8ca','#c4cbd1'];
const brick=['#a77159','#b68b70','#958474','#ba987f'];
const clay=['#bd6b4b','#4f6473','#588277','#c88352','#8d5c4e','#63737a'];
const pitchedRoofs=['#be6848','#475a68','#548076','#c67c4f','#5c6966','#8e5949','#4d6c7a','#9f7651','#6b7f6e','#7a574f'];
const flatRoofs=['#dfd8c4','#cbbba0','#b4c2bc','#d4c4a9','#a8b7b3','#c8b298'];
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

function houseBody(m,x,z,w,d,h,wall,bottom=0,flushSides=false){
  m.box(x,bottom+h*.5,z,w,h,d,wall);
  m.box(x,bottom+.22,z,flushSides?w-.02:w+.17,.45,d+.16,stone);
  m.box(x,bottom+h-.12,z,flushSides?w-.02:w+.14,.19,d+.15,trim);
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
  const cottage=['orchardCottage','longhouse','barnHome','porchHouse','gablePair',
    'aframeCabin','courtyardFarm','conservatoryCottage','saltboxHome',
    'medTerracottaCottage','jpCedarCottage','jpCourtyardMachiya','bioGreenRoofHome','decoBrickCottage','decoBayHome'].includes(kind);
  const reach=Math.min(d*.63,9.8);
  const bedZ=d/2-1.08;
  if(cottage){
    picketFence(m,edge,back+reach/2,reach,false);
    picketFence(m,side*w*.22,back,w*.45,true);
    const bedW=Math.min(2.6,Math.max(1.4,w*.26));
    const bedX=side*(w/2-bedW/2-.48);
    // Lush stone-curbed turf strip + volumetric 3D cottage flowerbed
    m.box(bedX,.055,bedZ,bedW+.46,.11,1.52,'#a89d86');
    m.box(bedX,.082,bedZ,bedW+.26,.09,1.32,'#628c4b');
    flowerBed(m,bedX,bedZ,bedW,.98,.11,v+2,'cottage');
    // Opposite front wing: cozy timber garden bench & flanking terracotta/ceramic flower pots
    const oppX=-side*Math.min(w/2-1.25,Math.max(Math.abs(entry)+1.45,w*.26));
    if(Math.abs(oppX-entry)>1.25){
      m.box(oppX,.30,bedZ,1.15,.09,.40,wood);
      for(const a of [-.42,.42])m.box(oppX+a,.15,bedZ,.09,.30,.34,stone);
      pottedBloom(m,oppX-side*.82,bedZ,.02,.30,v+5,'#c47852');
    }
  }else{
    m.box(edge,.33,back+reach/2,.34,.66,reach,stone);
    m.box(edge,.74,back+reach/2,.58,.52,reach,'#7d946d');
    const bedW=Math.min(w*.30,3.6);
    const bedX=side*(w/2-bedW/2-.55);
    m.box(bedX,.055,bedZ,bedW+.48,.11,1.55,'#c7c1b4');
    m.box(bedX,.085,bedZ,bedW+.26,.09,1.34,'#5a8a4c');
    flowerBed(m,bedX,bedZ,bedW,.88,.11,v+1,'modern');
    const oppX=-side*Math.min(w/2-1.35,Math.max(Math.abs(entry)+1.55,w*.26));
    if(Math.abs(oppX-entry)>1.35){
      m.box(oppX,.22,bedZ,1.32,.44,.46,'#c8c2b4');
      m.box(oppX,.46,bedZ,1.26,.07,.42,wood);
      m.column(oppX-side*.86,.34,bedZ,.07,.68,'#4d5962');
      m.column(oppX-side*.86,.62,bedZ,.058,.12,'#fff0c2');
    }
  }
  // Flanking doorway guardian flower pots (clear of the front threshold curb & walkway)
  for(const s of [-1,1]){
    const px=entry+s*.92;
    if(Math.abs(px)<w/2-.55)pottedBloom(m,px,d/2-.96,.03,.28,v+(s>0?3:7),cottage?'#c67850':'#d2cabd');
  }
  const threshold=d/2-.44;
  for(const sign of [-1,1]){
    const end=sign*(w/2-.49),start=entry+sign*1.28,len=Math.abs(end-start);
    if(len>1.7&&v%3!==1)m.box((start+end)/2,.30,threshold,len,.6,.34,cottage?'#b9ac91':'#a6b595');
  }
}
function treeAt(m,x,z,scale){
  tree(m,x,z,scale,0);
}
function planter(m,x,z,w,d){
  flowerBed(m,x,z,w,d,0,Math.round(Math.abs(x*13+z*17+w*5)),'modern');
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
  // Structural variation by variant: roof dormer or timber garden pergola on rear deck
  if(v%3===0){
    houseBody(m,x-1.35,-.65,1.55,1.65,1.35,trim,3.55);
    pitched(m,gable,x-1.35,-.65,1.82,1.95,4.90,.82,metal[v%4],Math.PI/2);
  }else if(v%3===1){
    m.box(2.42,1.58,1.24,1.68,1.45,.92,'#7aa4a6');
    pitched(m,shed,2.42,1.24,1.88,1.15,2.30,.46,trim);
  }
}
function longhouse(m,v){
  houseBody(m,-.25,-.85,8.65,3.82,2.82,['#aa8968','#c4b292','#9e876e'][v%3]);
  pitched(m,gable,-.25,-.85,4.48,9.24,2.82,1.48+(v%2)*.42,metal[v%4],Math.PI/2);
  for(const x of [-3.0,-1.1,2.43])windowBay(m,x,1.65,1.11,1.32,1.1);
  houseDoor(m,.64,1.11);porch(m,-.3,1.9,7.92,1.72,2.41,slate[v%4]);
  for(const x of [-2.3,-.8,1.25])m.box(x,1.19,2.68,.12,2.38,.12,wood);
  for(const xx of [-2.75,0,2.7])windowBay(m,xx,1.55,-2.81,1.46,1.07,-1);
  for(const xx of [-4.64,4.11])m.box(xx,1.68,-.65,.17,1.2,1.44,glass);
  for(let i=0;i<5;i++)m.box(-.25,.67+i*.42,-2.79,8.57,.055,.10,'#a17e5e');
  chimney(m,2.92,-1.11,4.64);
  if(v%2===1){
    // Raised central clerestory gable dormer over the living hall
    houseBody(m,-.25,-.85,3.25,2.45,1.35,siding[v%5],2.92);
    pitched(m,gable,-.25,-.85,3.62,2.85,4.27,1.15,slate[v%4]);
    windowBay(m,-.25,3.62,.42,1.95,.96);
  }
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
  if(v%3===0){
    // Rooftop cupola lantern on the barn ridge
    houseBody(m,-.65,-.85,1.65,1.65,1.15,trim,6.45);
    pitched(m,hip,-.65,-.85,1.98,1.98,7.60,.82,metal[v%4]);
  }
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
  if(v%2===0){
    // Projecting front roof dormer + stone chimney
    houseBody(m,-.2,.35,2.25,1.85,1.15,wall,3.35);
    pitched(m,gable,-.2,.35,2.58,2.18,4.50,.92,clay[v%4]);
    windowBay(m,-.2,3.92,1.32,1.35,.82);
    chimney(m,-2.85,-1.85,5.35);
  }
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
  m.instance(roofSlab,x,y+h+.1,z,w+.36,.23,d+.36,flatRoofs[v%flatRoofs.length]);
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
    houseBody(m,x,z,2.87,5.7,h,brick[(v+i)%4],0,true);
    m.instance(roofSlab,x,h+.16,z,2.89,.32,5.92,pitchedRoofs[(v+i*3)%pitchedRoofs.length]);
    m.box(x,h+.52,z+2.74,2.85,.64,.23,siding[(v+i)%5]);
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
    houseBody(m,x,-.57,2.84,5.70,h,brick[(v+n)%4],0,true);
    pitched(m,gable,x,-.57,2.84,5.80,h,1.84,pitchedRoofs[(v+n*3)%pitchedRoofs.length]);
    for(let tier=0;tier<4;tier++){
      const width=2.84-tier*.64,y=h+tier*.47+.23;
      m.box(x,y,front,width,.48,.30,brick[(v+n)%4]);
      m.box(x,y+.24,front,width+.08,.10,.38,trim);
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
// === 12 NEW DISTINCT MODERN RESIDENTIAL DESIGNS ===
function aframeCabin(m,v){
  // Steep Nordic cedar A-frame sweeping near the ground with glass gable, dormer & stone chimney!
  m.box(0,.22,-.35,7.4,.44,6.4,'#a89274');
  m.box(0,.62,-.65,6.2,.36,5.6,wood);
  pitched(m,gable,0,-.65,6.95,6.25,.76,5.42,pitchedRoofs[v%pitchedRoofs.length]);
  // Front A-frame gable sits at z = -.65 + 6.25/2 + .012 = 2.487; place openings cleanly at z = 2.54
  houseDoor(m,-1.32,2.54,.92,'#3f5d5b',.44);
  windowBay(m,.78,1.72,2.54,2.15,1.65);
  windowBay(m,0,3.82,2.54,1.68,1.18);
  windowBay(m,0,1.72,-3.84,2.15,1.55,-1);windowBay(m,0,3.72,-3.84,1.55,1.12,-1);
  // Projecting side shed dormer on +X & massive stone hearth stack on -X
  houseBody(m,2.05,-.55,2.05,2.55,1.82,siding[v%5],1.85);
  pitched(m,shed,2.05,-.55,2.35,2.85,3.67,.68,metal[v%metal.length]);
  m.box(3.10,2.76,-.55,.12,1.10,1.45,glass);
  chimney(m,-2.85,-1.15,5.95);
  m.box(0,.14,3.18,5.4,.28,.64,'#b59876');
}
function courtyardFarm(m,v){
  // L-shaped stone-and-timber farmhouse wrapping a sunny cobbled garden courtyard & pergola
  const roof=pitchedRoofs[(v+1)%pitchedRoofs.length];
  houseBody(m,-1.45,-.75,4.65,5.45,3.25,['#c4b9a3','#d9cfb8','#b5aa94'][v%3]);
  pitched(m,gable,-1.45,-.75,5.25,6.05,3.25,2.15,roof);
  houseBody(m,2.48,-1.78,3.18,3.10,2.85,siding[v%5]);
  pitched(m,gable,2.48,-1.78,3.58,3.60,2.85,1.55,roof,Math.PI/2);
  m.box(2.10,.10,1.25,3.55,.20,2.95,'#cfc4ad');
  for(const x of [.75,3.35])for(const z of [.05,2.45])m.box(x,1.35,z,.16,2.65,.16,wood);
  for(let i=0;i<5;i++)m.box(2.05,2.72,.05+i*.58,3.1,.14,.16,wood);
  houseDoor(m,1.95,-.18,.98,'#4f6d5c');
  windowBay(m,-1.45,1.72,2.04,1.95,1.32);
  windowBay(m,-1.45,1.72,-3.52,1.95,1.32,-1);windowBay(m,2.48,1.58,-3.38,1.55,1.22,-1);
  sideWindows(m,-1.45,-.75,4.65,5.45,1.72);
  chimney(m,-2.85,-2.15,5.55);
  planter(m,3.35,1.25,.65,2.15);
}
function conservatoryCottage(m,v){
  // Charming pitched cottage joined to a full glazed glasshouse sunroom wing!
  const roof=pitchedRoofs[(v+2)%pitchedRoofs.length];
  houseBody(m,-1.55,-.75,4.85,5.25,3.25,siding[v%5]);
  pitched(m,hip,-1.55,-.75,5.55,5.95,3.25,1.85,roof);
  m.instance(roofSlab,-1.55,5.10,-.75,2.48,.10,2.68,roof);
  // Glazed botanical sunroom conservatory on +X
  m.box(2.15,.52,-.55,3.05,1.04,4.45,brick[v%4]);
  m.box(2.15,2.15,-.55,2.88,2.25,4.28,'#78a7a9');
  for(const x of [.76,2.15,3.54])for(const z of [-2.65,-.55,1.55])m.box(x,2.15,z,.12,2.35,.12,trim);
  pitched(m,gable,2.15,-.55,3.22,4.55,3.28,1.22,'#88b5b6');
  houseDoor(m,-1.55,1.94,.96,'#4d6e62');
  windowBay(m,-2.85,1.72,1.94,1.25,1.22);
  windowBay(m,-1.55,1.72,-3.42,2.05,1.32,-1);
  m.box(-4.01,1.72,-.75,.12,1.15,1.65,trim);m.box(-4.08,1.74,-.75,.07,.96,1.45,glass);
  chimney(m,-3.05,-1.95,5.45);
  planter(m,2.15,2.15,2.75,.85);
}
function saltboxHome(m,v){
  // Coastal New-England saltbox house with asymmetric sweeping cat-slide roof & rooftop widow's walk!
  const wall=['#e6dfd0','#c8d4cf','#d9cbb0','#c9cfd6'][v%4];
  const roof=pitchedRoofs[(v+3)%pitchedRoofs.length];
  // Main 2-story front volume + lower 1-story rear lean-to separated cleanly from side walls
  houseBody(m,-.15,.30,6.95,3.65,3.85,wall);
  houseBody(m,-.15,-2.48,6.78,1.76,2.48,wall);
  // Both shed slopes meet cleanly at ridge z = -.58, y = 6.00!
  pitched(m,shed,-.15,.90,2.96,7.45,3.85,2.15,roof,-Math.PI/2);
  pitched(m,shed,-.15,-2.08,3.00,7.45,2.45,3.55,roof,Math.PI/2);
  // Rooftop white widow's walk railing deck at the ridge!
  m.box(-.15,6.04,-.58,3.65,.18,1.35,trim);
  for(const sx of [-1.75,0,1.75])for(const sz of [-1.18,.02])m.box(-.15+sx,6.46,sz,.10,.76,.10,trim);
  for(const sz of [-1.18,.02])m.box(-.15,6.82,sz,3.65,.10,.10,trim);
  houseDoor(m,-.15,2.18,1.02,'#3c5a69');
  for(const x of [-2.25,1.95]){windowBay(m,x,1.52,2.18,1.35,1.25);windowBay(m,x,3.12,2.18,1.25,1.05);}
  for(const x of [-1.85,1.55])windowBay(m,x,1.38,-3.40,1.45,1.15,-1);
  sideWindows(m,-.15,.30,6.95,3.65,1.55);sideWindows(m,-.15,.30,6.95,3.65,3.12);
  porch(m,-.15,2.75,2.25,1.15,2.45,metal[v%metal.length]);
  chimney(m,-.15,-.58,6.85);
}
function cantileverVilla(m,v,mats){
  // Dramatic modernist cantilevered white-and-timber upper volume over glazed pavilion & lap pool!
  modernWing(m,mats,-1.45,-1.25,4.95,4.65,0,3.15,v);
  // Bold upper volume overhanging over the pool terrace
  modernWing(m,mats,.45,-.85,7.85,4.25,3.38,2.95,v+1);
  m.box(3.75,1.68,.85,.28,3.35,.28,'#4e5a5f');
  m.box(.65,.12,1.82,7.55,.24,3.15,'#d4c7ac');
  m.box(1.85,.26,1.92,4.45,.12,2.15,'#ebe7d6');
  m.box(1.85,.34,1.92,4.15,.06,1.88,'#5bb6bd');
  // Warm cedar soffit cleanly recessed under the cantilever & glass balcony rail
  m.box(2.25,3.24,-.85,4.15,.22,4.05,wood);
  m.box(.45,6.65,1.28,7.65,.65,.12,'#89aba9');
  houseDoor(m,-1.85,1.12,.98,'#3a5b64');
}
function mediterraneanVilla(m,v){
  // Sunlit whitewashed stucco coastal villa with colonnaded ground loggia, varied tile hip roofs & terrace!
  const wall=['#f1e8d6','#ebd9be','#efe4cc'][v%3];
  const roof=pitchedRoofs[(v*3)%pitchedRoofs.length];
  houseBody(m,0,-1.05,7.45,4.85,3.55,wall);
  houseBody(m,-1.55,-1.25,4.25,4.15,2.65,wall,3.55);
  pitched(m,hip,0,-1.05,8.15,5.55,3.55,1.55,roof);
  m.instance(roofSlab,0,5.10,-1.05,3.65,.10,2.48,roof);
  pitched(m,hip,-1.55,-1.25,4.85,4.75,6.20,1.45,roof);
  m.instance(roofSlab,-1.55,7.65,-1.25,2.18,.10,2.12,roof);
  // Ground-floor colonnaded loggia + sun-deck rail on top of loggia roof
  for(const x of [-3.1,-1.05,1.05,3.1])m.box(x,1.45,2.25,.34,2.85,.34,wall);
  m.box(0,2.92,1.85,7.35,.26,1.45,wall);
  m.box(0,3.36,2.48,7.25,.62,.14,'#a67c5c');
  houseDoor(m,-1.55,1.42,1.05,'#4d7873');
  for(const x of [1.65,-2.55])windowBay(m,x,1.72,1.42,1.35,1.45);
  windowBay(m,-1.55,4.85,.88,2.15,1.35);
  for(const x of [-1.85,1.65])windowBay(m,x,1.72,-3.52,1.55,1.35,-1);
  windowBay(m,-1.55,4.85,-3.38,1.85,1.25,-1);
  sideWindows(m,0,-1.05,7.45,4.85,1.72);sideWindows(m,-1.55,-1.25,4.25,4.15,4.85);
  planter(m,2.65,2.55,1.65,.78);
}
function steppedHillVilla(m,v,mats){
  // Cascading modernist terraces with lush planted green roof gardens & warm timber screens
  modernWing(m,mats,-.25,-2.05,7.85,3.15,0,6.25,v);
  modernWing(m,mats,-.45,.25,7.25,2.95,0,3.25,v+1);
  // Green planted roof deck on middle tier!
  m.box(-.45,3.52,.25,6.65,.32,2.35,'#729158');
  for(const x of [-2.45,-.45,1.55])m.oval(x,3.92,.25,.78,.48,.68,'#60804d');
  m.box(-.45,3.78,1.68,7.15,.68,.12,'#88a9a6');
  // Timber slatted pergola sun-deck in front
  m.box(.45,.12,2.28,6.25,.24,1.65,'#c9b899');
  houseDoor(m,-1.85,1.76,1.02,'#446760');
  chimney(m,-3.35,-2.15,7.85);
}
function pavilionVilla(m,v,mats){
  // Octagonal glass-and-cedar living pavilion with lantern roof joined to bedroom wing & lotus pool!
  m.column(-1.35,1.72,-.25,2.75,3.45,'#729da1');
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4;
    m.box(-1.35+2.64*Math.cos(a),1.72,-.25+2.64*Math.sin(a),.22,3.45,.22,wood);
  }
  m.column(-1.35,3.55,-.25,3.25,.24,trim);
  pitched(m,hip,-1.35,-.25,6.05,6.05,3.67,1.62,metal[v%4]);
  m.column(-1.35,5.55,-.25,1.25,.58,'#85b0b2');
  m.column(-1.35,5.92,-.25,1.55,.16,metal[v%4]);
  modernWing(m,mats,2.25,-1.55,3.45,4.15,0,3.25,v);
  m.box(1.95,.14,1.65,3.85,.28,2.45,'#cfc2a6');
  m.box(1.95,.32,1.65,3.15,.06,1.85,'#64b3b6');
  houseDoor(m,1.85,.56,.96,'#47685f');
}
function greenTerraceFlats(m,v,mats){
  // Cascading stepped mid-rise eco-apartments with lush planted sky-terraces resting on every step!
  for(let fl=0;fl<4;fl++){
    const d=6.2-fl*.95,z=-.75-fl*.45,y=fl*2.75;
    modernWing(m,mats,0,z,8.25,d,y,2.55,v+fl);
    const terraceZ=z+d/2-.36;
    m.box(0,y+2.84,terraceZ,8.05,.38,.72,'#c7baa2');
    for(let k=-3;k<=3;k++)m.oval(k*1.12,y+3.22,terraceZ,.55,.42,.38,['#6b8a55','#7d9b60'][Math.abs(k+fl)%2]);
  }
  houseDoor(m,-2.25,2.42,1.15,'#3d625a');
}
function artDecoCorner(m,v,mats){
  // Streamlined Art Deco cream-and-terracotta apartment block with rounded glass corner & vertical fins!
  const wall=['#ece0c6','#dfd0b4','#e5d9c3'][v%3];
  houseBody(m,-.75,-.65,6.65,5.55,9.45,wall);
  // Curved Art Deco corner tower on front-right staying cleanly within streetEdge 2.85!
  m.column(2.35,5.35,1.12,1.65,10.7,wall);
  for(const y of [2.4,5.2,8.0,10.65])m.column(2.35,y,1.12,1.82,.22,'#c47858');
  for(const y of [1.5,4.3,7.1,9.5])m.column(2.35,y,1.12,1.70,1.25,'#6f999d');
  // Vertical Art Deco facade fins + stepped penthouse crown
  for(const x of [-3.45,-1.55,.35])m.box(x,4.95,2.18,.32,9.35,.32,'#c47858');
  for(const y of [1.8,4.6,7.4]){
    for(const x of [-2.5,-.6])windowBay(m,x,y,2.18,1.38,1.55);
    for(const x of [-2.4,-.5,1.4])windowBay(m,x,y,-3.46,1.35,1.48,-1);
    sideWindows(m,-.75,-.65,6.65,5.55,y);
  }
  houseBody(m,-.45,-.85,4.65,3.85,1.85,'#c47858',9.45);
  houseDoor(m,-.65,2.20,1.25,'#3c5a63');
}
function skybridgeFlats(m,v,mats){
  // Twin slender urban apartment towers connected by a glazed aerial skybridge above an open court!
  modernWing(m,mats,-2.75,-.45,3.25,5.65,0,9.85,v);
  modernWing(m,mats,2.75,-.45,3.25,5.65,0,8.25,v+1);
  // Glazed aerial skybridge connecting floors 2-3
  m.box(0,5.85,-.35,2.65,2.35,2.55,'#7ba4a8');
  m.box(0,4.65,-.35,2.75,.28,2.75,trim);
  m.box(0,7.08,-.35,2.75,.28,2.75,trim);
  // Open planted courtyard below skybridge
  m.box(0,.12,.35,2.65,.24,4.85,'#cbc0aa');
  planter(m,0,.85,1.45,1.45);
  houseDoor(m,-2.75,2.42,1.05,'#456468');
  houseDoor(m,2.75,2.42,1.05,'#456468');
}
function mansardBrownstone(m,v){
  // Three-bay Parisian/Bostonian brownstone rowhouses with projecting bay windows, stone stoops & steep mansard!
  const cols=['#9e6e58','#8c6a5a','#a87e64','#857163'];
  for(let i=0;i<3;i++){
    const x=(i-1)*2.92,h=6.6+(i+v)%2*.45,wall=cols[(v+i)%4],roof=pitchedRoofs[(v+i*3+2)%pitchedRoofs.length];
    houseBody(m,x,-.65,2.86,5.45,h,wall,0,true);
    // Steep mansard roof with dormer window!
    m.box(x,h+.92,-.65,2.70,1.85,5.15,roof);
    m.instance(roofSlab,x,h+1.90,-.65,2.50,.18,4.85,roof);
    m.box(x,h+.92,1.98,1.12,1.25,.52,trim);
    windowBay(m,x,h+.95,2.24,.78,.86);
    // Projecting 2-story bay window + raised stone entry stoop
    m.box(x+.58,3.65,2.32,1.38,4.25,.56,wall);
    windowBay(m,x+.58,2.25,2.62,1.05,1.28);
    windowBay(m,x+.58,4.75,2.62,1.05,1.28);
    houseDoor(m,x-.72,2.14,.84,'#3c5650',.36);
    m.box(x-.72,.22,2.52,1.08,.44,.82,stone);
    for(const y of [1.95,4.75])windowBay(m,x,y,-3.42,1.48,1.25,-1);
    if(i===0)for(const y of [2.1,4.75])for(const z of [-2.0,.7]){m.box(x-1.45,y,z,.12,1.2,1.24,trim);m.box(x-1.52,y+.02,z,.07,.98,1.06,glass);}
    if(i===2)for(const y of [2.1,4.75])for(const z of [-2.0,.7]){m.box(x+1.45,y,z,.12,1.2,1.24,trim);m.box(x+1.52,y+.02,z,.07,.98,1.06,glass);}
  }
}

// === 18 ADDITIONAL DISJOINT REGIONAL RESIDENTIAL DESIGNS (TOTAL 30 REGIONAL + 17 CLASSIC = 47) ===
function medTerracottaCottage(m,v){
  // Whitewashed coastal stone cottage with arched front loggia, varied tile hip roof & olive planters
  const wall=['#f2ead9','#ebe0c9','#f0e5d0'][v%3],roof=pitchedRoofs[(v*3+1)%pitchedRoofs.length];
  houseBody(m,-.15,-.85,6.8,4.6,3.25,wall);
  pitched(m,hip,-.15,-.85,7.45,5.25,3.25,1.45,roof);
  m.instance(roofSlab,-.15,4.70,-.85,3.35,.10,2.35,roof);
  for(const x of [-2.8,-.95,.95,2.6])m.box(x,1.42,2.15,.32,2.84,.32,wall);
  m.box(-.15,2.88,1.82,6.75,.28,1.25,wall);
  houseDoor(m,-.95,1.48,1.02,'#46737a');
  windowBay(m,1.45,1.72,1.48,1.55,1.35);
  for(const x of [-1.65,1.35])windowBay(m,x,1.72,-3.19,1.45,1.28,-1);
  sideWindows(m,-.15,-.85,6.8,4.6,1.72);
  planter(m,2.45,2.45,1.45,.75);
}
function jpCedarCottage(m,v){
  // Japanese modern dark-charred cedar (shou sugi ban) house with sweeping low-pitch eaves & engawa deck!
  const wall=['#4f443c','#5b4e44','#685a4e'][v%3],roof=pitchedRoofs[(v*3+4)%pitchedRoofs.length];
  houseBody(m,-.2,-.75,7.4,4.8,3.15,wall);
  pitched(m,hip,-.2,-.75,8.45,5.85,3.15,1.42,roof);
  m.instance(roofSlab,-.2,4.57,-.75,3.85,.10,2.55,roof);
  // Warm pale cedar engawa wooden veranda & slatted screen
  m.box(-.2,.24,2.12,7.35,.48,1.25,'#c6a477');
  for(let k=-3;k<=3;k++)m.box(k*.42,1.72,1.72,.08,2.45,.12,'#c6a477');
  houseDoor(m,1.65,1.68,1.05,'#876849',.42);
  windowBay(m,-1.95,1.75,1.68,2.15,1.55);
  for(const x of [-1.85,1.45])windowBay(m,x,1.72,-3.19,1.65,1.35,-1);
  sideWindows(m,-.2,-.75,7.4,4.8,1.72);
}
function jpCourtyardMachiya(m,v){
  // Narrow 2-story Japanese machiya townhouse with upper cedar lattice (koshi) & stepped tiled eaves!
  const roof=pitchedRoofs[(v*3+5)%pitchedRoofs.length];
  houseBody(m,0,-.65,6.4,5.4,5.45,'#dfd7c6');
  pitched(m,gable,0,-.65,6.15,7.15,5.45,1.45,roof,Math.PI/2);
  // Lower projecting tile entrance canopy (hisashi)
  m.box(0,2.65,2.35,6.65,.18,1.05,roof);
  for(let k=-6;k<=6;k++)m.box(k*.42,4.15,2.12,.09,1.85,.12,'#8d6644');
  houseDoor(m,-1.45,2.08,1.05,'#6b4b32');
  windowBay(m,1.25,1.52,2.08,1.85,1.25);
  for(const y of [1.65,4.15])for(const x of [-1.45,1.45])windowBay(m,x,y,-3.39,1.45,1.22,-1);
  sideWindows(m,0,-.65,6.4,5.4,1.65);sideWindows(m,0,-.65,6.4,5.4,4.15);
  planter(m,-2.65,2.45,.85,.85);
}
function bioGreenRoofHome(m,v){
  // Earth-sheltered biophilic timber cottage with lush living sloped meadow roof & glazed garden face!
  houseBody(m,0,-.65,7.2,5.2,3.05,'#c9b28c');
  pitched(m,shed,0,-.65,5.85,7.85,2.85,2.25,'#6f8e56',-Math.PI/2);
  for(const [fx,fz] of [[-2.2,-.6],[0,-1.2],[2.1,-.4],[-1.1,.4],[1.4,.5]])m.oval(fx,4.25,fz,.85,.42,.75,'#5e7e4c');
  houseDoor(m,-1.55,1.98,1.02,'#466c5c');
  windowBay(m,1.25,1.65,1.98,2.85,1.85);
  for(const x of [-1.65,1.65])windowBay(m,x,1.62,-3.29,1.75,1.35,-1);
  sideWindows(m,0,-.65,7.2,5.2,1.65);
  m.box(0,.16,2.55,6.4,.22,1.15,'#b89b72');
}
function decoBrickCottage(m,v){
  // Warm red-brick Arts-and-Crafts / English coastal cottage with twin steep dormers & brick chimney!
  const wall=brick[v%4],roof=pitchedRoofs[(v*3+2)%pitchedRoofs.length];
  houseBody(m,-.2,-.75,6.8,5.1,3.35,wall);
  pitched(m,gable,-.2,-.75,5.65,7.35,3.35,2.15,roof,Math.PI/2);
  for(const dx of [-1.8,1.4]){
    houseBody(m,dx,.95,1.65,1.55,1.25,trim,3.55);
    pitched(m,gable,dx,.95,1.85,1.75,4.80,.78,roof);
    windowBay(m,dx,4.15,1.76,.95,.82);
  }
  houseDoor(m,-.2,1.84,1.02,'#3c5a54');
  for(const x of [-2.1,1.7])windowBay(m,x,1.65,1.84,1.35,1.25);
  for(const x of [-1.85,1.45])windowBay(m,x,1.65,-3.34,1.45,1.25,-1);
  sideWindows(m,-.2,-.75,6.8,5.1,1.65);
  chimney(m,-3.35,-.75,6.05);
}
function decoBayHome(m,v){
  // Two-story brick-and-cream coastal cottage with projecting 2-story polygonal bay window & porch!
  const roof=pitchedRoofs[(v*3+6)%pitchedRoofs.length];
  houseBody(m,-.3,-.75,6.6,5.2,4.65,brick[(v+1)%4]);
  pitched(m,hip,-.3,-.75,7.25,5.85,4.65,1.65,roof);
  m.instance(roofSlab,-.3,6.30,-.75,3.15,.10,2.55,roof);
  houseBody(m,1.45,2.15,2.45,1.05,4.45,trim);
  windowBay(m,1.45,1.55,2.70,1.65,1.28);windowBay(m,1.45,3.55,2.70,1.65,1.22);
  houseDoor(m,-1.65,1.90,1.02,'#445e66');
  porch(m,-1.65,2.48,2.15,1.15,2.45,metal[v%metal.length]);
  for(const y of [1.58,3.55])for(const x of [-1.75,1.15])windowBay(m,x,y,-3.39,1.45,1.22,-1);
  sideWindows(m,-.3,-.75,6.6,5.2,1.58);sideWindows(m,-.3,-.75,6.6,5.2,3.55);
}
function nordicFjordVilla(m,v,mats){
  // Nordic folded zinc/copper & pale-pine gabled fjord villa with full-height glazed living atrium!
  const roof=pitchedRoofs[(v*3+3)%pitchedRoofs.length];
  houseBody(m,-1.55,-.75,4.55,5.45,3.85,'#d9c5a0');
  pitched(m,gable,-1.55,-.75,5.05,5.95,3.85,2.35,roof);
  houseBody(m,2.42,-1.06,3.28,4.50,3.25,'#44515a');
  pitched(m,gable,2.42,-1.06,3.68,4.90,3.25,1.75,roof);
  windowBay(m,-1.55,2.15,2.04,3.15,2.55);
  windowBay(m,2.42,1.75,1.24,2.15,1.75);
  windowBay(m,-1.55,2.05,-3.52,2.35,1.75,-1);windowBay(m,2.42,1.75,-3.36,1.65,1.45,-1);
  sideWindows(m,-1.55,-.75,4.55,5.45,1.95);
  houseDoor(m,.25,1.65,1.02,'#3c565e');
  m.box(.25,.16,2.45,6.8,.28,1.55,'#be9f76');
  chimney(m,-3.25,-1.55,6.45);
}
function nordicPinePavilion(m,v,mats){
  // Low-slung pale-pine & glass Scandinavian coastal courtyard villa with broad cantilevered metal roof!
  modernWing(m,mats,-1.25,-1.45,5.85,4.25,0,3.25,v);
  modernWing(m,mats,2.35,.25,3.25,4.65,0,3.85,v+1);
  // Broad overhanging Scandinavian roof canopy cleanly above both wings
  m.instance(roofSlab,.35,4.20,-.55,8.45,.26,6.85,pitchedRoofs[(v+4)%pitchedRoofs.length]);
  for(const [px,pz] of [[-3.7,2.4],[-.5,2.4],[-3.7,-3.4]])m.box(px,2.1,pz,.20,4.0,.20,wood);
  m.box(-1.25,.14,1.65,4.85,.28,2.45,'#c7aa7e');
  houseDoor(m,-1.25,.72,1.02,'#466066');
  planter(m,-2.85,2.15,1.35,1.35);
}
function medArchVilla(m,v){
  // Sunlit Santorini / Amalfi whitewashed villa with arched upper loggia, cobalt-blue shutters & plunge pool!
  const capTint=flatRoofs[(v+2)%flatRoofs.length];
  houseBody(m,0,-1.15,7.4,4.8,3.65,'#f4eee1');
  houseBody(m,1.45,-1.25,4.2,4.2,2.65,'#f4eee1',3.65);
  m.instance(roofSlab,0,3.75,-1.15,7.6,.22,5.0,capTint);
  m.instance(roofSlab,1.45,6.40,-1.25,4.4,.22,4.4,capTint);
  // Cobalt-blue or copper Mediterranean roof domelet + pool
  m.column(1.45,6.95,-1.25,1.45,1.15,v%2?'#477696':'#52867d');
  m.box(-.85,.14,1.95,6.8,.28,2.45,'#e2d7c0');
  m.box(-1.65,.30,1.95,3.45,.08,1.75,'#55b0bc');
  houseDoor(m,1.45,1.30,1.04,'#3c6b8a');
  windowBay(m,-1.85,1.85,1.30,1.85,1.45);windowBay(m,1.45,4.95,.90,2.25,1.35);
  for(const x of [-1.85,1.65])windowBay(m,x,1.85,-3.59,1.65,1.35,-1);
  windowBay(m,1.45,4.95,-3.39,1.85,1.25,-1);
  sideWindows(m,0,-1.15,7.4,4.8,1.85);sideWindows(m,1.45,-1.25,4.2,4.2,4.95);
}
function bioCanopyVilla(m,v,mats){
  // Tropical Singapore biophilic villa with elevated timber-louvre upper box & lush tree-filled canopy deck!
  modernWing(m,mats,-.85,-1.15,6.45,4.65,0,3.25,v);
  modernWing(m,mats,.65,-.85,6.85,4.45,3.65,2.95,v+1);
  // Lush green sky-garden deck around the upper volume
  m.box(-.25,3.52,.85,7.85,.32,2.45,'#729158');
  for(const x of [-2.85,-.95,.95,2.85])m.oval(x,4.05,1.45,.88,.62,.78,'#5b7c4a');
  m.box(.65,6.85,-.85,6.25,.35,3.85,'#6b8c54');
  houseDoor(m,-1.45,1.22,1.02,'#3e6358');
}
function decoSunburstVilla(m,v){
  // Streamlined 1930s white Art Deco coastal villa with curved glass corner tower & horizontal speed bands!
  const accent=['#4f8387','#b8694c','#567b6d','#5c718c'][v%4];
  houseBody(m,-.45,-1.05,6.8,4.9,5.85,'#efe7d5');
  m.column(2.45,3.35,.85,1.55,6.65,'#efe7d5');
  for(const y of [1.8,3.6,5.8,6.65])m.column(2.45,y,.85,1.68,.18,accent);
  m.box(-.45,6.05,-1.05,7.1,.28,5.15,accent);
  houseDoor(m,-1.55,1.46,1.08,'#3a6166');
  windowBay(m,-1.85,4.25,1.46,2.45,1.35);windowBay(m,.45,1.75,1.46,1.65,1.35);
  for(const y of [1.75,4.25])for(const x of [-1.95,1.05])windowBay(m,x,y,-3.54,1.65,1.32,-1);
  sideWindows(m,-.45,-1.05,6.8,4.9,1.75);sideWindows(m,-.45,-1.05,6.8,4.9,4.25);
  m.box(-.25,.14,2.15,6.2,.28,1.55,'#d4cab4');
}
function decoBrickManor(m,v){
  // Grand red-brick & limestone Georgian-coastal manor villa with classical portico & varied hip roof!
  const roof=pitchedRoofs[(v*3+7)%pitchedRoofs.length];
  houseBody(m,0,-1.05,7.6,5.2,5.45,brick[v%4]);
  pitched(m,hip,0,-1.05,8.25,5.85,5.45,1.95,roof);
  m.instance(roofSlab,0,7.40,-1.05,3.65,.12,2.45,roof);
  for(const x of [-1.25,1.25])m.column(x,1.65,2.25,.20,3.25,trim);
  m.box(0,3.35,1.95,3.15,.32,1.15,trim);
  houseDoor(m,0,1.62,1.12,'#354f54');
  for(const x of [-2.45,2.45]){windowBay(m,x,1.65,1.62,1.32,1.45);windowBay(m,x,4.15,1.62,1.32,1.35);}
  windowBay(m,0,4.15,1.62,1.35,1.35);
  for(const y of [1.65,4.15])for(const x of [-2.35,0,2.35])windowBay(m,x,y,-3.69,1.32,1.32,-1);
  sideWindows(m,0,-1.05,7.6,5.2,1.65);sideWindows(m,0,-1.05,7.6,5.2,4.15);
  chimney(m,-3.25,-1.05,7.55);chimney(m,3.25,-1.05,7.55);
}
function nordicTimberFlats(m,v,mats){
  // 4-story Nordic cross-laminated timber (CLT) apartment block with varied pitched gable & cedar balconies!
  const roof=pitchedRoofs[(v*3+8)%pitchedRoofs.length];
  houseBody(m,0,-.55,8.1,5.4,8.65,'#d9c39b');
  pitched(m,gable,0,-.55,5.95,8.55,8.65,2.35,roof,Math.PI/2);
  for(const y of [2.8,5.6,8.2]){
    m.box(0,y,2.35,7.8,.22,.92,'#a87f54');
    m.box(0,y+.45,2.78,7.8,.62,.10,'#425059');
  }
  for(const y of [1.6,4.2,7.0]){
    for(const x of [-2.6,0,2.6]){windowBay(m,x,y,2.18,1.55,1.45);windowBay(m,x,y,-3.29,1.55,1.42,-1);}
    sideWindows(m,0,-.55,8.1,5.4,y);
  }
  houseDoor(m,-2.6,2.20,1.12,'#3c545c');
}
function nordicSawtoothRow(m,v){
  // Three Nordic zinc/copper & birch-wood rowhouses with crisp sawtooth studio skylights!
  for(let i=0;i<3;i++){
    const x=(i-1)*2.88,h=6.4+(i+v)%2*.55,roof=pitchedRoofs[(v+i*3+1)%pitchedRoofs.length];
    houseBody(m,x,-.55,2.83,5.55,h,i%2?'#44525a':'#d8c8a8',0,true);
    pitched(m,shed,x,-.55,2.85,5.75,h,1.65,roof);
    houseDoor(m,x-.62,2.26,.85,'#4e6e68');
    windowBay(m,x+.58,1.55,2.26,1.05,1.35);
    for(const y of [3.8,5.7])windowBay(m,x,y,2.26,1.72,1.25);
    for(const y of [1.65,3.8,5.65])windowBay(m,x,y,-3.36,1.55,1.22,-1);
    if(i===0)for(const y of [1.8,4.3])for(const z of [-1.9,.8]){m.box(x-1.44,y,z,.12,1.18,1.24,trim);m.box(x-1.51,y+.02,z,.07,.98,1.06,glass);}
    if(i===2)for(const y of [1.8,4.3])for(const z of [-1.9,.8]){m.box(x+1.44,y,z,.12,1.18,1.24,trim);m.box(x+1.51,y+.02,z,.07,.98,1.06,glass);}
  }
}
function medLoggiaFlats(m,v){
  // Warm cream & coastal Mediterranean mid-rise apartments with shaded colonnade balconies & varied tile roof!
  const roof=pitchedRoofs[(v*3+9)%pitchedRoofs.length];
  houseBody(m,0,-.65,8.2,5.5,8.85,'#eee3cd');
  pitched(m,hip,0,-.65,8.85,6.15,8.85,1.85,roof);
  m.instance(roofSlab,0,10.70,-.65,3.85,.12,2.65,roof);
  const slabs=[2.95,5.9,8.7];
  for(let k=0;k<slabs.length;k++){
    const y=slabs[k],low=k?slabs[k-1]+.12:0,high=y-.12;
    m.box(0,y,2.35,8.1,.24,.95,'#e5d6b8');
    for(const x of [-3.6,-1.2,1.2,3.6])m.box(x,(low+high)*.5,2.68,.28,high-low,.28,'#eee3cd');
  }
  for(const y of [1.6,4.5,7.4]){
    for(const x of [-2.4,0,2.4]){windowBay(m,x,y,2.14,1.35,1.45);windowBay(m,x,y,-3.44,1.42,1.42,-1);}
    sideWindows(m,0,-.65,8.2,5.5,y);
  }
  houseDoor(m,0,2.16,1.18,'#42707a');
}
function medTerraceRow(m,v){
  // Three sunlit ochre/terracotta/cream stepped coastal townhouses with varied pitched hip roofs!
  const cols=['#f0e4cc','#e6c396','#dba07b'];
  for(let i=0;i<3;i++){
    const x=(i-1)*2.88,h=6.2+(i%3)*.85,roof=pitchedRoofs[(v+i*3+4)%pitchedRoofs.length];
    houseBody(m,x,-.55,2.83,5.55,h,cols[(v+i)%3],0,true);
    pitched(m,hip,x,-.55,2.94,5.75,h,1.15,roof);
    houseDoor(m,x-.62,2.26,.85,'#45737a');
    for(const y of [1.6,3.8,5.6]){windowBay(m,x+.45,y,2.26,1.25,1.25);windowBay(m,x,y,-3.36,1.42,1.22,-1);}
    if(i===0)for(const y of [1.8,4.2])for(const z of [-1.9,.8]){m.box(x-1.44,y,z,.12,1.18,1.24,trim);m.box(x-1.51,y+.02,z,.07,.98,1.06,glass);}
    if(i===2)for(const y of [1.8,4.2])for(const z of [-1.9,.8]){m.box(x+1.44,y,z,.12,1.18,1.24,trim);m.box(x+1.51,y+.02,z,.07,.98,1.06,glass);}
  }
}
function jpTimberGridFlats(m,v,mats){
  // Sleek Japanese exposed-concrete & vertical cedar-louvre mid-rise residential block!
  modernWing(m,mats,0,-.55,8.1,5.4,0,9.45,v);
  for(const y of [3.1,6.2,9.3])m.box(0,y,2.45,8.2,.24,.88,'#cbc7bc');
  for(let k=-6;k<=6;k++)m.box(k*.62,4.75,2.82,.10,9.15,.16,'#b38659');
  houseDoor(m,-2.45,2.20,1.15,'#6b4f36');
}
function jpSteppedConcreteRow(m,v,mats){
  // Asymmetric Japanese modernist stepped concrete & warm cedar urban townhouses!
  modernWing(m,mats,-2.15,-.45,3.85,5.55,0,8.65,v);
  modernWing(m,mats,2.15,-.65,3.85,5.25,0,6.45,v+1);
  m.box(2.15,6.85,-.65,3.45,.32,4.65,'#729158');
  m.box(-2.15,4.25,2.45,3.65,.22,.72,'#b88d62');
  houseDoor(m,-2.15,2.38,1.02,'#5e4632');
  houseDoor(m,2.15,2.04,1.02,'#5e4632');
}

const designs={orchardCottage,longhouse,barnHome,porchHouse,gablePair,poolVilla,patioVilla,
  butterflyVilla,hipVilla,rowHouses,galleryFlats,gableRow,courtFlats,lanternLofts,
  aframeCabin,courtyardFarm,conservatoryCottage,saltboxHome,cantileverVilla,mediterraneanVilla,
  steppedHillVilla,pavilionVilla,greenTerraceFlats,artDecoCorner,skybridgeFlats,mansardBrownstone,
  medTerracottaCottage,jpCedarCottage,jpCourtyardMachiya,bioGreenRoofHome,decoBrickCottage,decoBayHome,
  nordicFjordVilla,nordicPinePavilion,medArchVilla,bioCanopyVilla,decoSunburstVilla,decoBrickManor,
  nordicTimberFlats,nordicSawtoothRow,medLoggiaFlats,medTerraceRow,jpTimberGridFlats,jpSteppedConcreteRow,
  orchard,allotment,villageGreen,rainGarden,pergolaCourt};
const entrances={orchardCottage:[0,3.59],longhouse:[.64,2.75],barnHome:[-.65,2.28],
  porchHouse:[-.18,3.18],gablePair:[1.1,2.73],poolVilla:[-2.32,.11],patioVilla:[.3,-1.29],
  butterflyVilla:[-.63,1.62],hipVilla:[2.04,2.59],rowHouses:[-.66,2.72],galleryFlats:[-2.27,2.56],
  gableRow:[-.65,2.45],courtFlats:[-.05,-1.56],lanternLofts:[3.35,2.63],
  aframeCabin:[-1.32,3.25],courtyardFarm:[1.85,2.65],conservatoryCottage:[-1.55,2.45],saltboxHome:[-.15,3.25],
  cantileverVilla:[-1.85,2.85],mediterraneanVilla:[-1.55,2.45],steppedHillVilla:[-1.85,2.95],pavilionVilla:[1.85,2.75],
  greenTerraceFlats:[-2.25,2.55],artDecoCorner:[-.65,2.45],skybridgeFlats:[-2.75,2.55],mansardBrownstone:[-.72,2.85],
  medTerracottaCottage:[-.95,2.65],jpCedarCottage:[1.65,2.75],jpCourtyardMachiya:[-1.45,2.75],bioGreenRoofHome:[-1.55,3.05],
  decoBrickCottage:[-.2,2.45],decoBayHome:[-1.65,3.05],nordicFjordVilla:[.25,3.15],nordicPinePavilion:[-1.25,2.75],
  medArchVilla:[1.45,3.05],bioCanopyVilla:[-1.45,2.45],decoSunburstVilla:[-1.55,2.85],decoBrickManor:[0,2.75],
  nordicTimberFlats:[-2.6,2.85],nordicSawtoothRow:[-3.5,2.55],medLoggiaFlats:[0,2.85],medTerraceRow:[-3.5,2.55],
  jpTimberGridFlats:[-2.45,2.85],jpSteppedConcreteRow:[-2.15,2.85]};

// Furthest street-facing roof, porch or terrace in each authored model.
const streetEdge={orchardCottage:3.65,longhouse:2.88,barnHome:2.50,porchHouse:3.30,gablePair:2.95,
  poolVilla:3.47,patioVilla:2.65,butterflyVilla:3,hipVilla:2.83,rowHouses:2.86,galleryFlats:2.58,
  gableRow:2.62,courtFlats:3.25,lanternLofts:3.10,
  aframeCabin:3.40,courtyardFarm:2.90,conservatoryCottage:2.75,saltboxHome:3.35,
  cantileverVilla:3.45,mediterraneanVilla:2.95,steppedHillVilla:3.15,pavilionVilla:3.05,
  greenTerraceFlats:3.15,artDecoCorner:2.85,skybridgeFlats:2.85,mansardBrownstone:2.95,
  medTerracottaCottage:2.85,jpCedarCottage:2.95,jpCourtyardMachiya:2.95,bioGreenRoofHome:3.20,
  decoBrickCottage:2.65,decoBayHome:3.15,nordicFjordVilla:3.30,nordicPinePavilion:3.00,
  medArchVilla:3.25,bioCanopyVilla:2.75,decoSunburstVilla:3.05,decoBrickManor:2.95,
  nordicTimberFlats:2.95,nordicSawtoothRow:2.75,medLoggiaFlats:2.95,medTerraceRow:2.75,
  jpTimberGridFlats:2.95,jpSteppedConcreteRow:2.95};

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
    m.box(x,ward==='town'?.052:.033,(z+d/2)/2,1.15,ward==='town'?.060:.065,d/2-z,ward==='town'?'#bbb099':'#c6baa0');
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
      // Lush urban townhouse stoop planters, pocket lawns, and entry flower pots!
      const stoopZ=d/2-.74;
      for(const s of [-1,1]){
        const edgeX=s*(w/2-.32),startX=x+s*.95,span=Math.abs(edgeX-startX);
        if(span>=1.25){
          const cx=(edgeX+startX)/2,bw=Math.min(2.6,span*.78);
          m.box(cx,.065,stoopZ,span-.16,.09,1.12,'#c7c1b4');
          m.box(cx,.088,stoopZ,span-.34,.08,.92,'#5a8a4b');
          flowerBed(m,cx,stoopZ,bw,.68,.11,v+(s>0?1:4),'modern');
        }else if(span>=.62){
          pottedBloom(m,x+s*.88,stoopZ,.055,.28,v+(s>0?2:5));
        }
      }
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
