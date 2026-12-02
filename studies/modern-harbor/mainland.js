import {farmSites} from './island-plan.js';
import {elevation} from './elevations.js';
import {paveAirfield} from './airfield.js';
import * as T from 'three';
import {vec,generator,ring,cap,weathering} from './mesh.js';
import {tree} from './planting.js';
import {ribbon} from './survey.js';
import {pavingCoverage} from '../creek-hamlet/source/paved-strip.js';
import {roadClearance} from './street-clearance.js';
import {roadHeight,corridor,railway,highway,highwayHeight,airportRoad,gardenRoad,stationRoad,westRamp,eastRamp,coastDrive,quayRoad} from './regional-routes.js';

const steel='#526b70',porcelain='#eee8d8',timber='#ab855d',glass='#82b2bb',asphalt='#586669';
const box=new T.BoxGeometry(1,1,1),octagon=new T.CylinderGeometry(1,1,1,8);
const signs=new Map();
function panel(m,text,x,y,z,w,h,angle=0){
  if(!signs.has(text)){
    const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d');
    g.fillStyle='#365861';g.fillRect(0,0,512,96);
    g.fillStyle='#fcf1d5';g.font='bold 54px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,51,478);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    signs.set(text,new T.MeshStandardMaterial({map,roughness:.8,side:T.DoubleSide}));
  }
  const g=new T.PlaneGeometry(w,h);
  g.rotateY(angle);g.translate(x,y,z);m.surface(g,signs.get(text));
}
function hallGlass(m,mats,x,z,w,d,y,h,style){
  const loop=ring(x,z,w,d,.075);elevation(m,mats.glass[style],loop,loop,y,y+h);cap(m,loop,y+h,mats.roofs[0]);
}
function bench(m,x,z){
  m.box(x,.91,z,2.15,.24,.69,timber);m.box(x,1.22,z+.31,2.15,.47,.14,timber);
  for(const s of [-1,1])m.box(x+s*.75,.63,z,.17,.42,.52,steel);
}
function passengerStation(m,mats){
  const x=-6,z=390;
  m.box(x,.20,375,49,.39,5.7,'#d8ccba');
  for(let i=-5;i<=5;i++)m.box(x+i*4.1,.406,375,.07,.018,5.5,'#baac9a');
  for(const s of [-1,1]){
    const pz=z+s*4.85;
    m.box(x,.63,pz,66,1.12,3.3,'#c3c8bb');m.box(x,1.24,pz-s*1.40,65,.08,.24,'#dfb967');
    for(let i=-4;i<=4;i++){
      const px=x+i*6.9;
      if(px>=-3&&px<=14)continue;
      m.column(px,3.16,pz+s*.67,.11,3.85,steel);
      m.beam(vec(px,4.26,pz+s*.67),vec(px,5.17,pz-s*1.32),.11,ivoryTrim);
      m.box(px,5.16,pz,6.80,.22,3.82,i%3?'#b6c5c0':'#b0c9ca');
    }
  }
  hallGlass(m,mats,x,380.8,39,6.2,.46,5.7,3);
  for(let i=-5;i<=5;i++){
    const px=x+i*3.42;
    // Raised copper-clad monitor roofs illuminate each bay of the train hall.
    m.box(px,6.65,380.8,3.60,.39,7.5,'#ae8566');
    m.box(px,7.17,381,2.57,.80,4.35,'#729ba0');
    m.box(px,7.71,381,2.89,.29,4.68,'#d6bb93');
    m.box(px,3.31,377.62,.21,5.5,.32,'#ae8566');
  }
  m.box(x,3.48,376.9,21.3,.36,2.95,ivoryTrim);
  panel(m,'海岬中央站  CENTRAL',x,4.88,377.59,15.2,1.5,Math.PI);
  // Glazed footbridge joins both platforms with stair towers on the land side.
  m.box(x+16,5.27,390,3.35,.53,13.7,porcelain);
  for(const side of [-1,1])m.box(x+16+side*1.57,6.35,390,.16,1.80,13.67,glass);
  m.box(x+16,7.43,390,3.72,.35,14.15,'#82989a');
  for(const side of [-1,1]){
    for(let k=0;k<17;k++){
      const top=1.24+k*.267;
      m.box(-.36+k*.647,(top+1.15)/2,390+side*5.55,.66,top-1.15,1.45,'#b6c3bb');
    }
    for(const k of [-1,1])m.beam(vec(-.36,2.20,390+side*5.55+k*.71),vec(10,6.51,390+side*5.55+k*.71),.075,steel);
  }
  m.column(x-16,6.42,380.6,1.69,11.8,'#c7b697');
  m.box(x-16,11.18,378.98,2.66,2.63,.18,steel);
  m.oval(x-16,11.18,378.85,1.16,1.16,.13,porcelain);
  m.box(x-16,11.46,378.68,.095,.64,.10,steel);m.box(x-15.67,11.20,378.66,.71,.095,.10,steel);
  m.instance(octagon,x-16,12.71,380.6,2.05,.41,2.05,'#a38066');
  for(let i=-3;i<=3;i++)bench(m,x+i*5.1,374.05);
  for(const side of [-1,1]){
    m.box(x+side*20,.56,374.82,3.14,.40,3.5,'#bdac99');tree(m,x+side*20,374.82,.83,.75);
    for(let i=0;i<5;i++)m.box(x+side*(5.0+i*2.5),2.07,377.54,1.36,2.65,.17,'#698482');
  }
  for(let i=-5;i<=5;i++){
    const a=i*Math.PI/6;
    m.box(x-16+.92*Math.sin(a),11.18+.92*Math.cos(a),378.69,.08,.21,.055,steel,-a);
  }
  // The clear-span station arch exposes the train through glazed gables and lattice ribs.
  for(let i=0;i<16;i++){
    const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
    const p=(t,xx)=>vec(xx,6.52+3.26*Math.sin(t),381.04+3.75*Math.cos(t));
    const left=p(a,x),right=p(b,x);
    const rot=new T.Quaternion().setFromAxisAngle(vec(1,0,0),-Math.atan2(right.y-left.y,right.z-left.z));
    m.instance(box,x,(left.y+right.y)/2,(left.z+right.z)/2,26,.17,Math.hypot(right.y-left.y,right.z-left.z)+.04,i%4===1?'#9db7b7':'#afc4bf',0,rot);
    for(let k=-3;k<=3;k++)m.beam(p(a,x+k*4.24),p(b,x+k*4.24),.16,'#e0d7bd');
  }
  for(const s of [-1,1])for(let k=-3;k<=3;k++){
    const zz=381.04+k*.9,h=3.1*Math.sqrt(1-(k*.9/3.75)**2);
    m.box(x+s*12.97,6.5+h*.5,zz,.18,h,.87,'#82a3a6');
  }
  for(const [cx,w,height,sign] of [[-39,9,8.6,'站前旅馆'],[24,9,4.6,'车站书屋']]){
    m.box(cx,.24,376,13.0,.40,7.5,'#d0c5af');
    hallGlass(m,mats,cx,377.2,w,6.25,.43,height,4);
    m.box(cx,height+.59,377.2,w+.58,.32,6.67,'#d9c2a1');
    for(let n=-2;n<=2;n++)m.box(cx+n*1.62,2.8,374,.14,4.6,.22,'#b38d68');
    m.box(cx,3.4,373.74,7.64,.25,1.36,'#9db7ac');
    panel(m,sign,cx,4.10,374.02,5.18,.99,Math.PI);
  }
  panel(m,'1   海岬中央   2',x,3.94,393.99,7.1,.87);
}
const ivoryTrim='#ede4cb';
export function airportPavement(m){
  paveAirfield(m);
  for(const s of [-1,1])for(let i=0;i<20;i++)m.oval(214+i*11.1,.38,260+s*5.06,.21,.16,.21,'#a8dfcd');
}
function airport(m,mats,includeRunway=true){
  if(includeRunway)airportPavement(m);
  hallGlass(m,mats,337,317,60,10.1,.44,6.2,1);
  for(let i=-4;i<=4;i++){
    const cx=337+i*6.65;
    m.box(cx,3.34,311.83,.19,5.8,.24,porcelain);
    // Folded canopies over the landside concourse and the glazed gate frontage.
    const q=new T.Quaternion().setFromAxisAngle(vec(1,0,0),-.13+(i%2)*.018);
    m.instance(box,cx,7.17,316,6.74,.35,16.7,i%3?porcelain:'#c6d5cf',0,q);
    m.box(cx,7.52,316,1.37,.25,10.39,'#97b7bd');
    m.beam(vec(cx,3.31,321.6),vec(cx,6.20,324.4),.16,steel);
  }
  panel(m,'海岬机场  CAPE AIRPORT',337,4.82,322.14,21.1,1.75);
  for(const x of [310.1,331,349,367]){
    m.box(x,3.1,308.3,1.78,1.82,6.9,'#b7c4ba');m.box(x,3.35,308.3,1.84,.64,6.55,glass);
    const tip=x===310.1?312.90:x===349?344.65:x-3.5;
    const zz=x===310.1?304.55:305.52,reach=Math.abs(x-tip);
    // The cab approaches the forward door from the side, clear of the nose.
    m.box((tip+x)/2,2.40,zz,reach,1.22,1.20,'#bcc6c1');
    m.box((tip+x)/2,2.57,zz-.62,Math.max(.22,reach-.33),.49,.09,glass);
    for(let j=0;j<4;j++)m.box(tip+Math.sign(x-tip)*(.05+j*.092),2.40,zz,.066,1.30,1.27,'#657276');
    m.column(x,1.35,307.3,.34,2.45,steel);
  }
  // Tower with a splayed, octagonal glazed control room and antenna array.
  m.column(294,6.99,314,1.20,13.1,'#d2caba');
  m.instance(octagon,294,13.05,314,2.51,1.0,2.51,'#9caaa2');
  m.instance(octagon,294,14.47,314,2.73,2.20,2.73,'#557f8d');
  m.instance(octagon,294,15.80,314,3.05,.52,3.05,porcelain);
  for(let k=0;k<8;k++){const a=k*Math.PI/4;m.column(294+2.6*Math.cos(a),14.47,314+2.6*Math.sin(a),.10,2.20,porcelain);}
  m.column(294,17.6,314,.09,3.36,steel);m.oval(295.1,16.42,314,.66,.63,.66,porcelain);
  for(let i=0;i<3;i++){
    const x=256+i*12;
    m.box(x,2.63,300,10.6,4.9,12,'#d6d3bd');
    m.box(x,5.24,300,11.2,.38,12.55,'#a4b7b4');
    m.box(x,2.37,293.94,8.2,4.13,.13,'#7a949a');
    for(let j=-2;j<=2;j++)m.box(x+j*1.55,2.37,293.85,.09,4.0,.12,'#acb9af');
  }
  m.box(337,.26,324.35,61,.45,3.1,'#cbbfa7');
  for(let i=0;i<6;i++){bench(m,312+i*8.1,324.62);}
  for(let i=-6;i<=6;i++){
    const xx=337+i*4.4;
    m.box(xx,3.15,322.14,.17,5.36,.27,'#c5cebd');
    m.box(xx,1.72,322.23,2.35,2.74,.18,'#648b95');
    m.box(xx,1.72,322.38,.10,2.70,.12,porcelain);
    if(i%2===0){
      m.column(xx,2.12,325.79,.14,3.58,steel);
      m.beam(vec(xx,3.12,325.79),vec(xx,4.50,323.44),.12,steel);
    }
  }
  m.box(337,4.25,324.6,57.4,.24,3.9,'#b6caca');
  for(let i=0;i<9;i++){
    const xx=311+i*6.5;
    m.box(xx,3.30,311.45,.17,5.70,.23,ivoryTrim);
    m.box(xx,6.32,311.53,6.22,.26,.33,steel);
    m.beam(vec(xx-2.97,1.12,311.47),vec(xx+2.96,6.24,311.47),.105,'#a9bcb8');
  }
  // The raised central roof peels up over the departures hall. Repeated ribs support the eaves.
  for(let i=0;i<14;i++){
    const t=i/14,u=(i+1)/14;
    const xx=t=>323.1+t*28.0,yy=t=>7.9+3.8*Math.sin(Math.PI*t)**.75+t*1.1;
    const q=new T.Quaternion().setFromAxisAngle(vec(0,0,1),Math.atan2(yy(u)-yy(t),xx(u)-xx(t)));
    m.instance(box,(xx(t)+xx(u))/2,(yy(t)+yy(u))/2,316.8,Math.hypot(xx(u)-xx(t),yy(u)-yy(t))+.06,.23,16.3,i%5===2?'#a7c4c4':ivoryTrim,0,q);
    const h=yy(t)-6.96;
    m.box(xx(t)+.4,6.95+h/2,324.76,.80,h,.15,'#88adb5');
    m.beam(vec(xx(t),7,324.9),vec(xx(t),yy(t),324.9),.13,steel);
    m.beam(vec(xx(t),yy(t),308.73),vec(xx(u),yy(u),308.73),.18,steel);
  }
  for(const x of [310.1,331,349,367]){
    for(let j=0;j<5;j++)m.box(x,3.12,305.6+j*1.12,1.85,.93,.11,ivoryTrim);
    panel(m,'G '+(1+Math.round((x-313)/18)),x,4.43,311.61,2.18,.92,Math.PI);
    for(const s of [-1,1])m.column(x+s*.74,1.24,305.48,.17,2.23,steel);
  }
  const tireAxle=new T.CylinderGeometry(1,1,1,14).rotateZ(Math.PI/2);
  for(let k=0;k<4;k++){
    const x=315+k*11.4;
    function tires(z,width,r){
      for(const s of [-1,1]){
        m.instance(tireAxle,x+s*width,.31+r,z,.16,r,r,'#394042');
        m.instance(tireAxle,x+s*(width+.092),.31+r,z,.045,r*.48,r*.48,'#889395');
      }
    }
    m.box(x,.87,293.25,1.14,.51,2.48,'#c99e50');
    m.box(x,1.18,293.90,1.09,.34,1.04,porcelain);
    m.box(x,1.45,293.38,1.00,.78,.083,glass);
    m.box(x,1.90,293.04,1.19,.125,.98,porcelain);m.column(x,2.04,293.0,.11,.17,'#dca34e');
    for(const s of [-1,1])for(const dz of [-.36,.36])m.box(x+s*.46,1.54,293.03+dz,.065,.63,.068,steel);
    tires(292.44,.52,.27);tires(294.01,.52,.24);
    for(let j=0;j<2;j++){
      const zz=290.82-j*2.13;
      m.box(x,.76,zz,1.37,.20,1.64,'#829499');m.box(x,.64,zz+1.0,.11,.10,.75,steel);
      tires(zz-.51,.62,.20);tires(zz+.50,.62,.20);
      for(const side of [-1,1]){
        m.box(x+side*.63,1.10,zz,.065,.065,1.51,porcelain);
        for(const dz of [-.70,.70])m.box(x+side*.63,1.06,zz+dz,.075,.62,.075,steel);
        m.box(x+side*.25,1.07,zz+.10,.46,.43,1.13,side<0?'#ac7959':'#607887');
      }
    }
  }
  m.box(375,.23,324.4,21,.43,4.29,'#d2c8ad');
  hallGlass(m,mats,383.2,320.8,12.6,8.7,.43,8.9,2);
  for(const y of [3.35,6.25,9.51])m.box(383.2,y,320.8,13.01,.25,9.1,porcelain);
  m.box(379.2,3.4,324.97,5.1,.24,1.7,'#9abbb4');panel(m,'空港旅馆',383.2,4.72,325.23,5.7,1.06);
  for(const x of [298,375]){
    m.column(x,6.26,302,.14,12,'#899995');m.box(x,12.34,302,2.75,.32,.75,porcelain);
  }
}
// Bake paint into the asphalt so dashes bend over the same crest as the road.
function roadFinish(divided){
  const c=document.createElement('canvas');c.width=256;c.height=256;
  const g=c.getContext('2d');
  g.fillStyle=asphalt;g.fillRect(0,0,256,256);
  if(divided){
    g.fillStyle='#bbb9a4';g.fillRect(121,0,14,256);
    g.fillStyle=porcelain;
    for(const x of [8,244])g.fillRect(x,0,4,256);
    for(const x of [61,191])g.fillRect(x,0,4,112);
  }else{
    g.fillStyle='#ebd6a1';g.fillRect(124,0,8,88);
  }
  const map=new T.CanvasTexture(c);map.wrapT=T.RepeatWrapping;map.repeat.y=1/(divided?7.5:5.8);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return new T.MeshStandardMaterial({map,roughness:.92});
}
export function roads(mesh,roadMesh=()=>mesh,highwayMesh=()=>roadMesh(highway),limit=Infinity){
  const highwayWidth=x=>9.3+2.2*(1-T.MathUtils.smoothstep(Math.abs(x+181),4,18));
  const pavement=roadFinish(true);
  // At-grade joins share a wearing surface. Roadways under the bridge remain
  // visible because their elevation is outside the grade tolerance.
  const wearing=pavingCoverage(.10),sidewalks=pavingCoverage();
  const route=highway.points.filter(([x])=>Math.abs(x)<=limit);
  let start=0;
  for(let i=1;i<route.length;i++){
    const batch=highwayMesh(route[start][0]);
    if(i===route.length-1||highwayMesh(route[i][0])!==batch){
      ribbon(batch,route,highwayWidth,highwayHeight,pavement,0,wearing,{start,end:i});
      start=i;
    }
  }
  for(let d=0;d<highway.length;d+=5){
    const p=highway.sample(d);if(highwayHeight(p.x)<1.6)continue;
    const m=highwayMesh(p.x),next=highway.sample(d+5);
    m.beam(vec(p.x,highwayHeight(p.x)-.70,p.z),vec(next.x,highwayHeight(next.x)-.70,next.z),.89,'#a5b0a8',.89);
    for(const side of [-1,1]){
      const a=highway.sample(d,side*4.60),b=highway.sample(d+5,side*4.60);
      if(Math.hypot(a.x+181,a.z-392)<9 || roadClearance(a.x,a.z,highway)<1.45 || roadClearance(b.x,b.z,highway)<1.45)continue;
      m.beam(vec(a.x,highwayHeight(a.x)+.62,a.z),vec(b.x,highwayHeight(b.x)+.62,b.z),.20,'#a5b0a8');
    }
    const track=railway.sample(railway.distanceAt(p.x,p.z));
    if(Math.round(d/5)%3===0 && Math.hypot(track.x-p.x,track.z-p.z)>4.05)m.column(p.x,highwayHeight(p.x)/2,p.z,.62,highwayHeight(p.x),'#b0baae');
  }
  const surface=roadFinish(false);
  for(const path of [quayRoad,coastDrive,airportRoad,gardenRoad,stationRoad,eastRamp,westRamp]){
    const m=roadMesh(path);
    ribbon(m,path.points,4.30,(x,z)=>roadHeight(path,x,z),surface,0,wearing);
    if(path===eastRamp||path===westRamp)continue;
    for(const side of [-1,1]){
      let border=[];
      const flush=()=>{if(border.length>1)ribbon(m,border,1.13,.29,'#d4c9b2',0,sidewalks);border=[];};
      for(let i=2;i<path.points.length-2;i++){
        const p=path.sample(path.length*i/(path.points.length-1),side*2.72);
        if(roadClearance(p.x,p.z,path)<1.45){flush();continue;}
        border.push([p.x,p.z]);
      }
      flush();
    }
  }
  for(const [x,z] of [[190,397],[-161,403]]){
    const d=highway.distanceAt(x,z),p=highway.sample(d),h=highwayHeight(p.x),m=highwayMesh(p.x);
    for(const s of [-1,1]){const f=highway.sample(d,s*5);m.column(f.x,h+2.75,f.z,.12,5.2,steel);}
    m.box(p.x,h+5.48,p.z,10.6,.17,.28,steel,p.yaw);
    panel(m,'机场  ↗   海岬  ↑',p.x,h+5.0,p.z,8.4,1.24,p.yaw);
  }
}
function tracks(m,limit=Infinity){
  const path=railway.points.filter(([x])=>Math.abs(x)<=limit);
  ribbon(m,path,5.9,.36,'#9c9f91');
  for(let d=0;d<railway.length;d+=1.48){
    const p=railway.sample(d);
    if(Math.abs(p.x)>limit)continue;
    m.box(p.x,.42,p.z,.25,.13,5.02,'#817d70',p.yaw+Math.PI/2);
    if(Math.round(d/1.48)%19===0){
      const side=railway.sample(d,3.15);
      m.column(side.x,3.53,side.z,.095,6.3,steel);m.box(p.x,6.67,p.z,6.47,.15,.15,steel,p.yaw);
    }
  }
  for(const s of [-1,1]){
    for(const k of [-.53,.53])ribbon(m,path,.133,.56,'#c7cbbf',s*1.36+k);
    ribbon(m,path,.052,6.56,'#6f7772',s*1.36);
  }
}
// Inside an island the intercity routes continue through paired tunnels.
export function tunnelPortals(m,path,limit,width){
  const displayed=path.points.filter(([x])=>Math.abs(x)<=limit);
  for(const end of [0,displayed.length-1]){
    const [x,z]=displayed[end],next=displayed[end===0?1:end-1];
    const a=Math.atan2(x-next[0],z-next[1]),height=path===railway?7.5:4.8;
    const px=x+6*Math.sin(a),pz=z+6*Math.cos(a);
    for(const sign of [-1,1]){
      m.box(px+sign*width*.55*Math.cos(a),height/2,pz-sign*width*.55*Math.sin(a),width*.14,height,14,'#9b9f91',a);
    }
    m.box(px,height+.35,pz,width*1.23,.8,14,'#b4b5a3',a);
    m.box(px+6.5*Math.sin(a),height*.5,pz+6.5*Math.cos(a),width,height,.6,'#303a36',a);
    m.oval(px+12*Math.sin(a),2.6,pz+12*Math.cos(a),width*.95,height+1.8,10,'#91a27d',a);
  }
}
function railYard(m){
  // Service tracks branch from the main line behind the station and enter the depot doors.
  m.box(-1,.13,409.1,92,.23,21,'#adad9e');
  for(const [line,z] of [[0,405],[1,411.5]]){
    const spur=corridor([[-96,391.4],[-78,392.1],[-60,396.4],[-44,z-1.2],[-31,z],[33,z]]);
    ribbon(m,spur.points,2.24,.38,'#9c9f91');
    for(let d=1;d<spur.length;d+=1.4){
      const p=spur.sample(d);m.box(p.x,.43,p.z,1.95,.10,.21,'#897e6f',p.yaw);
    }
    for(const sign of [-1,1])ribbon(m,spur.points,.11,.54,'#c7cbbf',sign*.53);
    const cx=17-line*3,w=29+line*6;
    for(const s of [-1,1]){
      m.box(cx,2.55,z+s*2.85,w,4.65,.32,'#b8aaa0');
      m.box(cx,3.50,z+s*2.86,w*.97,1.14,.38,'#739397');
      for(let dx=-12;dx<=12;dx+=4)m.box(cx+dx,2.76,z+s*2.92,.20,4.95,.43,'#cfc9b6');
      const q=new T.Quaternion().setFromAxisAngle(vec(1,0,0),s*.20);
      m.instance(box,cx,5.26,z+s*1.51,w+.63,.23,3.24,'#779699',0,q);
    }
    for(let dx=-9;dx<=9;dx+=6)m.box(cx+dx,5.76,z,3.6,.31,1.12,'#bed2cb');
    m.box(cx+w/2,2.53,z,.34,4.71,5.6,'#c4b6a5');
  }
  for(let i=0;i<5;i++){
    const x=-36+i*6.5;m.box(x,.86,416.5,4.5,1.3,1.9,i%2?'#b68c65':'#8eada1');
  }
  for(let x=-44;x<43;x+=8){m.column(x,1.02,419.5,.065,1.8,steel);m.box(x+4,1.47,419.5,8,.08,.08,steel);}
}
export function countryside(m,mats,farm=()=>m,rand=generator(6424),dry=()=>true){
  // Small woodland masses, fields and hamlets follow the road approaches beyond the dense city.
  for(const [x,z,rx,rz] of [[-306,291,32,15],[-403,281,44,19],[-241,316,31,15],[-266,419,32,13],[129,456,40,12],[393,469,29,12],[545,284,43,21],[-500,436,46,19]]){
    if(![-1,1].every(s=>[-1,1].every(t=>dry(x+s*rx,z+t*rz))))continue;
    const height=1.3+rand()*2.1,phase=rand()*Math.PI;
    const relief=(u,v)=>{
      const r=Math.hypot(u,v);
      const shoulder=Math.max(0,1-r*r);
      return height*shoulder*shoulder*(.87+.13*Math.sin(4*u+2*v+phase));
    };
    const rings=9,sectors=36,positions=[],colors=[],uv=[],indices=[];
    const color=new T.Color(),foot=new T.Color('#96b479'),crest=new T.Color('#75936d');
    for(let ring=0;ring<=rings;ring++)for(let j=0;j<sectors;j++){
      const a=j*2*Math.PI/sectors,r=ring/rings,u=r*Math.cos(a),v=r*Math.sin(a),h=relief(u,v);
      positions.push(x+rx*u,.035+h,z+rz*v);uv.push(u,v);
      color.copy(foot).lerp(crest,Math.min(.86,h/height));colors.push(color.r,color.g,color.b);
      if(ring<rings){
        const k=ring*sectors+j,next=ring*sectors+(j+1)%sectors;
        indices.push(k,next,k+sectors,next,next+sectors,k+sectors);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();m.surface(g,hillside);
    for(let i=0;i<135;i++){
      const a=rand()*Math.PI*2,r=Math.sqrt(rand()),u=Math.cos(a)*r,v=Math.sin(a)*r,tx=x+u*rx,tz=z+v*rz,y=relief(u,v);
      if(i%3===0)tree(m,tx,tz,.75+rand()*.48,y);
      else{
        const h=3.6+rand()*3.2;
        m.column(tx,y+.76,tz,.14,1.61,'#7e795e');
        m.instance(pine,tx,y+.8+h/2,tz,1.2+rand()*.65,h,1.3+rand()*.52,i%3?'#658969':'#79996b');
      }
    }
  }
  for(const [x,z] of farmSites){
    const m=farm(x,z);
    for(let i=0;i<4;i++){
      const cx=x+i%2*16,cz=z+Math.floor(i/2)*10;
      m.box(cx,.14,cz,15.3,.20,9.3,['#adb77c','#b8ae79','#9eae72','#c3b585'][i],.12);
      for(let j=-2;j<=2;j++)m.box(cx+j*2.8,.27,cz-j*.31,.34,.12,8.4,'#91a16c',.12);
    }
    hallGlass(m,mats,x-11,z+6,5.9,6.4,.3,3.3,4);m.box(x-11,3.72,z+6,6.5,.42,6.8,'#9d795e');
  }
}
// Foothills continue inland from the station and the greenbelt. The first
// contour stays level beside the railway; the distant ridges share the city haze.
function inlandHills(m){
  const p=[],uv=[],col=[],idx=[],nx=120,nz=36,low=new T.Color('#91a777'),high=new T.Color('#6d8b73');
  const top=new T.Color(),rand=generator(2643);
  const start=x=>465+23*Math.sin(x/137)+.065*Math.abs(x);
  function height(x,z){
    const inland=z-start(x),rise=T.MathUtils.smoothstep(inland,0,145);
    const ridges=18+9*Math.sin(x/66+z/97)+13*Math.cos(x/166-z/64)+6*Math.sin(z/34+x/49);
    return .018+rise*(12+ridges)*(.68+.32*Math.sin(inland/75));
  }
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=-1650+i*27.5,z=start(x)+j*19,h=height(x,z);
    p.push(x,h,z);uv.push(x/40,z/40);
    top.copy(low).lerp(high,Math.min(.93,h/48));
    top.multiplyScalar(1+.034*Math.sin(x/29+z/41)*Math.cos(z/38));col.push(top.r,top.g,top.b);
    if(i<nx&&j<nz){const k=j*(nx+1)+i;idx.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();m.surface(g,hillside);
  for(let grove=0;grove<85;grove++){
    const cx=-1000+rand()*2140,cz=start(cx)+15+rand()*210;
    const radius=12+rand()*15,tone=rand();
    for(let i=0;i<15;i++){
      const a=rand()*Math.PI*2,r=radius*Math.sqrt(rand()),x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r*.75;
      const h=3.5+rand()*2.8,y=height(x,z);
      if(tone>.73&&i%3){
        m.column(x,y+h*.22,z,.13,h*.44,'#847d65');
        m.instance(pine,x,y+h*.48,z,h*.25,h*.68,h*.24,'#728b6c',a);
        m.instance(pine,x,y+h*.78,z,h*.17,h*.50,h*.17,'#7f9977',a+.7);
      }else tree(m,x,z,h*.21,y);
    }
  }
}
const hillside=weathering(new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}),.07);
const pine=new T.ConeGeometry(1,1,7);
export function mainland(m,mats){
  inlandHills(m);countryside(m,mats);roads(m);tracks(m);railYard(m);passengerStation(m,mats);airport(m,mats);airfieldEquipment(m);
}

function airfieldEquipment(m){
  for(const x of [251,264]){
    m.column(x,2.29,316,4.5,3.95,'#d4d9cb');m.column(x,4.34,316,4.59,.28,'#e2e3cf');
    m.column(x,2.76,316,4.53,.41,'#96b7b0');
    for(let k=0;k<10;k++){const a=k*Math.PI/5;m.column(x+4.3*Math.cos(a),4.78,316+4.3*Math.sin(a),.055,.75,steel);}
    m.column(x+1.4,4.70,316,.65,.60,'#9aaea9');
  }
  for(const end of [208,434]){
    for(let n=0;n<4;n++){
      const x=end+(end<300?-1:1)*n*3.5;
      m.box(x,.48,260,.15,.15,4.1,'#b6aa8e');
      for(let dz=-2;dz<=2;dz++)m.oval(x,.60,260+dz,.14,.13,.15,'#f5d99a');
    }
  }
  m.column(276,2.64,271,.10,5.1,steel);
  for(let n=0;n<5;n++)m.oval(276+n*.49,5.12-n*.14,271,.45,.38-n*.048,.38-n*.048,n%2?porcelain:'#cb744f');
  for(let x=253;x<415;x+=7.5){m.column(x,.88,247,.075,1.58,steel);m.box(x+3.75,1.28,247,7.5,.10,.085,'#93a190');}
}

export {airport,passengerStation,railYard,inlandHills,tracks,airfieldEquipment};
