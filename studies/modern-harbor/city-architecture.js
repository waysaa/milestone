import {elevation} from './elevations.js';
import * as T from 'three';
import {vec,facade,cap} from './mesh.js';
import {tree} from './planting.js';

const cream='#eadbbb',slate='#556975',brick='#ab624c',copper='#638d83',glass='#476b75';
// A pitched roof with closed gables, normalized to a one-unit footprint.
const triangle=new T.Shape();
triangle.moveTo(-.5,0);triangle.lineTo(.5,0);triangle.lineTo(0,1);triangle.closePath();
const gable=new T.ExtrudeGeometry(triangle,{depth:1,bevelEnabled:false}).translate(0,0,-.5);

export function mewsHouse(m,x,z,w,d,h,index){
  const wall=['#d8b491','#e2d5b8','#c58e70','#b1bcb1'][index%4];
  m.box(x,.56+h*.5,z,w,h,d,wall);
  m.instance(gable,x,h+.56,z,w+.48,w*.44,d+.42,index%2?slate:'#905c4f');
  m.box(x+w*.31,h+1.74,z-d*.24,.52,2.8,.79,brick);
  for(const side of [-1,1]){
    const front=z+side*(d/2+.04);
    for(const dx of [-.24,.24]){
      m.box(x+dx*w,h*.78,front,.22*w,1.03,.12,glass);
      m.box(x+dx*w,h*.78-.54,front+side*.08,.25*w,.14,.26,cream);
    }
    m.box(x-w*.20,1.57,front,w*.28,1.65,.14,glass);
    m.box(x+w*.25,1.55,front,w*.21,2.01,.18,copper);
  }
  m.box(x+w*.29,2.81,z+d*.5+.28,w*.36,.19,1.08,slate);
}
export function brickCourt(m,x,z,w,d){
  const bw=w*.24,depth=d*.72,back=z-d*.31;
  m.box(x,3.89,back,w*.82,6.7,d*.19,brick);
  for(const s of [-1,1]){
    const cx=x+s*w*.315;
    m.box(cx,4.13,z+d*.11,bw,7.1,depth,brick);
    m.instance(gable,cx,7.68,z+d*.11,bw+.5,2.12,depth+.40,slate);
    m.box(cx+s*bw*.24,8.81,z-2,.84,2.95,.87,'#955742');
    for(const sign of [-1,1])for(let floor=0;floor<3;floor++)for(let k=-2;k<=2;k++){
      const xx=cx+sign*(bw*.50+.05),y=1.85+floor*2.25,zz=z+d*.11+k*depth*.17;
      m.box(xx,y,zz,.12,1.37,1.12,glass);
      m.box(xx+sign*.06,y+.72,zz,.18,.22,1.37,cream);
    }
    const front=z+d*.11+depth*.5;
    for(let floor=0;floor<3;floor++)for(const dx of [-.23,.23]){
      const px=cx+dx*bw,y=1.85+floor*2.25;
      m.box(px,y,front+.05,bw*.27,1.45,.12,glass);
      m.box(px,y+.12,front+.13,bw*.27,.09,.09,'#b6b7a9');
      m.box(px,y-.76,front+.17,bw*.32,.16,.32,cream);
    }
    m.box(cx,7.65,front+.12,bw+.26,.23,.32,'#c49678');
    m.oval(cx,8.36,front+.06,.40,.40,.12,cream);
    m.box(cx,1.65,front+.1,1.19,2.18,.19,'#436b68');
    m.box(cx,2.87,front+.60,2.85,.20,1.24,copper);
    for(const dx of [-1.23,1.23])m.column(cx+dx,1.69,front+1.06,.095,2.22,cream);
    for(const k of [-1,0,1]){
      const xx=cx-s*bw*.56,zz=z+d*.11+k*depth*.28;
      m.box(xx,.81,zz,.81,.4,2.53,'#bdb49e');
      m.oval(xx,1.18,zz,.54,.44,1.28,'#74905d');
    }
  }
  m.box(x,7.42,back,w*.83,.36,d*.20,slate);
  m.box(x,.62,z,w*.32,.12,d*.68,'#c3b69b');
  tree(m,x,.11*d+z,.71,.68);
}
// Streamline apartments: a curving corner loggia wraps beneath projecting floor plates.
export function oceanFlats(m,mats,x,z,w,d){
  const loop=(cx,cz,rx,rz)=>Array.from({length:32},(_,i)=>{
    const a=-i*Math.PI/16;
    return [cx+Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.65*rx,
      cz+Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.65*rz];
  });
  for(let i=0;i<4;i++){
    const y=.55+i*3.1,rx=w*(.397-i*.03),rz=d*(.321-i*.014),cx=x-i*.48;
    const pane=loop(cx,z,rx,rz),balcony=loop(cx,z,rx+.86,rz+.9);
    elevation(m,mats.glass[4],pane,pane,y,y+2.8);
    facade(m,mats.roofs[1],balcony,balcony,y+2.76,y+3.1);
    cap(m,balcony,y+3.1,mats.roofs[1]);
    for(const k of [-2,-1,0,1,2])m.box(cx+k*rx*.32,y+1.55,z+rz-.05,.18,2.5,.28,copper);
    const railing=loop(cx,z,rx+.68,rz+.70);
    for(let j=0;j<railing.length;j++){
      const [ax,az]=railing[j],[bx,bz]=railing[(j+1)%railing.length];
      m.beam(vec(ax,y+3.70,az),vec(bx,y+3.70,bz),.10,copper);
      if(j%2===0)m.column(ax,y+3.41,az,.064,.60,copper);
    }
  }
  for(const sign of [-1,1]){
    m.box(x-2,13.20,z+sign*3.12,5.31,.38,1.1,'#c7b59c');
    for(let k=-2;k<=2;k++)m.oval(x-2+k*.96,13.52,z+sign*3.12,.69,.43,.51,'#799062');
  }
  // A shaded communal roof deck, glazed stair lantern, and a tiled walk
  // join the curved loggias to the garden entrance.
  m.box(x+.8,13.08,z+.44,4.45,.16,3.60,'#b19475');
  for(const dx of [-1.91,1.91])for(const dz of [-1.41,1.41])
    m.column(x+.8+dx,13.93,z+.44+dz,.075,1.65,slate);
  for(let j=0;j<8;j++)m.box(x-1.38+j*.62,14.83,z+.44,.33,.14,3.66,cream);
  m.box(x,.61,z+d*.384,2.38,.08,d*.21,'#c0b295');
  for(const s of [-1,1]){
    m.box(x+s*2.55,.83,z+d*.39,1.50,.44,2.89,'#baa98e');
    for(let j=-1;j<=1;j++)m.oval(x+s*2.55,1.16,z+d*.39+j*.78,.63,.47,.63,'#6d8b64');
  }
  m.column(x-3.82,13.55,z,1.39,1.2,'#d9c7a8');m.column(x-3.82,14.32,z,1.55,.34,copper);
  for(const s of [-1,1])tree(m,x+s*w*.39,z+d*.37,.63,.55);
}
export function workshopLofts(m,x,z,w,d){
  const bw=w*.81,bd=d*.60,h=4.65,roofY=h+.58;
  m.box(x,h/2+.58,z,bw,h,bd,'#a96951');
  for(let i=0;i<4;i++){
    const bx=x+(i-1.5)*bw/4,rise=2.3,span=bw/4;
    const a=vec(bx-span/2,roofY,z),b=vec(bx+span/2,roofY+rise,z);
    const angle=Math.atan2(rise,span);
    const q=new T.Quaternion().setFromAxisAngle(vec(0,0,1),angle);
    m.instance(roofSlab,bx,roofY+rise/2,z,Math.hypot(rise,span),.24,bd+.36,copper,0,q);
    m.box(b.x,roofY+rise*.48,z,.17,rise,bd,glass);
    for(let j=-3;j<=3;j++){
      const zz=z+j*bd*.139;
      m.beam(vec(a.x,roofY+.12,zz),vec(b.x,roofY+rise+.12,zz),.075,'#9eb2a7');
      m.box(b.x+.092,roofY+rise*.5,zz,.075,rise,.10,cream);
    }
    for(const s of [-1,1]){
      const f=z+s*bd*.5;
      m.beam(vec(a.x,roofY,f),vec(b.x,roofY+rise,f),.17,cream);
      for(let k=0;k<4;k++){
        const t=(k+.5)/4;
        m.box(a.x+t*span,roofY+t*rise/2,f,span/4,t*rise,.17,glass);
      }
      m.box(bx,2.78,f+s*.06,span*.74,3.27,.15,glass);
      m.box(bx,2.7,f+s*.16,span*.76,.14,.12,cream);
    }
  }
  for(const s of [-1,1]){
    const px=x+s*(bw*.5+.075);
    for(let j=-2;j<=2;j++){
      const zz=z+j*bd*.17;
      m.box(px,3.06,zz,.16,2.48,1.72,glass);m.box(px+s*.12,3.39,zz,.10,.11,1.74,cream);
      m.box(px+s*.14,2.99,zz,.10,2.42,.078,cream);
    }
  }
  m.box(x,.61,z+bd*.55,bw*.89,.13,1.34,'#b3a89c');
  m.box(x,.61,z+bd*.68,1.80,.13,bd*.28,'#b3a89c');
  m.column(x-bw*.51,5.29,z-bd*.44,.66,9.6,brick);
  m.column(x-bw*.51,10.11,z-bd*.44,.78,.35,slate);
}
const roofSlab=new T.BoxGeometry(1,1,1);

// A low postal hall bracketed by stepped limestone wings and a harbor clock.
export function postHall(m,x,z){
  for(const s of [-1,1]){
    const cx=x+s*7.3;
    m.box(cx,3.82,z,9.9,6.6,12.4,'#c4ac92');
    m.box(cx,7.32,z,10.15,.4,12.7,copper);
    m.box(cx,7.73,z,8.48,.44,10.85,'#b9b19e');
    m.box(cx,8.15,z-.6,6.1,.54,3.15,'#739693');
    for(let j=-2;j<=2;j++)m.box(cx+j*1.12,8.46,z-.6,.11,.12,3.29,cream);
    for(const side of [-1,1])for(let n=-1;n<=1;n++){
      m.box(cx+n*2.7,3.91,z+side*6.25,1.66,4.77,.14,glass);
      m.box(cx+n*2.7,4.52,z+side*6.35,1.7,.15,.21,cream);
      m.box(cx+n*2.7,3.90,z+side*6.35,.10,4.77,.19,'#ac9976');
      m.box(cx+n*2.7-1.16,3.88,z+side*6.32,.27,5.7,.34,cream);
      m.box(cx+n*2.7,1.48,z+side*6.45,1.92,.2,.49,cream);
    }
  }
  for(const [w,y,h] of [[7.2,.52,9.4],[5.65,9.92,4.0],[3.85,13.92,4.6],[2.7,18.52,2.4]]){
    m.box(x,y+h/2,z+.4,w,h,w*1.22,cream);
    m.box(x,y+h-.15,z+.4,w+.26,.28,w*1.22+.25,copper);
  }
  for(const s of [-1,1]){
    for(const side of [-1,1]){
      m.box(x+s*2.97,5.62,z+.4+side*4.48,.35,9.57,.35,'#c7ab79');
      m.box(x+s*1.77,11.8,z+.4+side*3.49,.37,3.24,.21,'#b8a37e');
      m.box(x+s*1.17,11.63,z+.4+side*3.49,.18,2.79,.21,'#b8a37e');
    }
    m.oval(x,16.1,z+.4+s*2.41,1.22,1.22,.12,slate);
    m.oval(x,16.1,z+.4+s*2.52,1.05,1.05,.10,'#f3e6bd');
    m.box(x,16.46,z+.4+s*2.62,.11,.73,.08,slate);
    m.box(x+.25,16.1,z+.4+s*2.63,.57,.11,.08,slate);
    for(let n=0;n<12;n++){
      const a=n*Math.PI/6;
      m.oval(x+.88*Math.sin(a),16.1+.88*Math.cos(a),z+.4+s*2.62,.055,.070,.05,slate);
    }
  }
  for(const side of [-1,1]){
    m.box(x,2.39,z+.4+side*4.49,3.12,3.68,.19,glass);
    m.box(x,4.49,z+.4+side*5.13,5.5,.32,2.23,copper);
    for(const dx of [-2.12,2.12])m.column(x+dx,2.46,z+.4+side*5.97,.17,3.95,cream);
    for(let k=0;k<3;k++)m.box(x,.52+k*.09,z+.4+side*(7.51-k*.43),6.35-k*.16,.13,.52,'#caba9a');
  }
  m.column(x,22.79,z+.4,.16,4.28,'#aa9269');
}
