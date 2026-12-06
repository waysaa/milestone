import {elevation} from './elevations.js';
import {postHall} from './city-architecture.js';
import * as T from 'three';
import {vec,ring,cap} from './mesh.js';
import {tree,palm} from './planting.js';

const galleryPane=new T.MeshStandardMaterial({color:'#719392',roughness:.23,metalness:.38});
const timberSeat='#aa865f',ivory='#f3e6c9', steel='#476670', copper='#b96440', jade='#529b8d';
const wheelRing=new T.TorusGeometry(1,.105,6,20);
const slab=new T.BoxGeometry(1,1,1);
const shops=[
  ['面包房','BAKERY','#b96946'],['花房','FLORIST','#628568'],['海角书店','BOOKS','#466b80'],
  ['咖啡社','COFFEE','#98684c'],['唱片行','RECORDS','#84658a'],['单车铺','CYCLES','#458b91'],
  ['鲜果市集','PRODUCE','#799249'],['面馆','NOODLES','#b65b48'],['海湾影院','CINEMA','#964e44'],
  ['海岬美术馆','GALLERY','#885d49'],['星海科学馆','SCIENCE','#3d7886'],['城市图书馆','LIBRARY','#567a70'],
  ['南湾航站','FERRIES','#487888'],['中央市场','MARKET HALL','#a56841'],['社区医院','HOSPITAL','#407c7b'],['南湾学园','SCHOOL','#926646']
];
let signs;
function sign(m,x,y,z,w,h,id){
  if(!signs){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
    const ctx=canvas.getContext('2d');
    shops.forEach(([name,en,color],i)=>{
      const u=i%2*512,v=Math.floor(i/2)*128;
      ctx.fillStyle=color;ctx.fillRect(u,v,512,128);ctx.fillStyle='#fff3d6';ctx.textAlign='center';
      ctx.font='bold 62px sans-serif';ctx.fillText(name,u+256,v+73);
      ctx.font='24px sans-serif';ctx.fillText(en,u+256,v+109);
    });
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    signs=new T.MeshStandardMaterial({map,roughness:.8});
  }
  const g=new T.PlaneGeometry(w,h).toNonIndexed(),uv=g.attributes.uv;
  for(let k=0;k<uv.count;k++)uv.setXY(k,(id%2+.01+uv.getX(k)*.98)/2,1-(Math.floor(id/2)+.02+(1-uv.getY(k))*.96)/8);
  g.translate(x,y,z);m.surface(g,signs);
}
function glass(m,mats,x,z,w,d,y,h,style=2){
  const profile=ring(x,z,w,d,.06);
  elevation(m,mats.glass[style],profile,profile,y,y+h);cap(m,profile,y+h,mats.roofs[1]);
}
function vault(m,x,y,z,rx,ry,depth,colors){
  // Longitudinal glass panels and separate ribs reveal the curved section in silhouette.
  const n=20;
  for(let i=0;i<n;i++){
    const a=i*Math.PI/n,b=(i+1)*Math.PI/n;
    const x1=x+rx*Math.cos(a),x2=x+rx*Math.cos(b),y1=y+ry*Math.sin(a),y2=y+ry*Math.sin(b);
    const q=new T.Quaternion().setFromAxisAngle(vec(0,0,1),Math.atan2(y2-y1,x2-x1));
    m.instance(slab,(x1+x2)/2,(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1)+.04,.15,depth,colors[i%colors.length],0,q);
    for(const k of [-.49,-.25,0,.25,.49])m.beam(vec(x1,y1+.12,z+depth*k),vec(x2,y2+.12,z+depth*k),.13,ivory);
  }
  // Glazed fanlights follow the exact roof section at both gables.
  for(const side of [-1,1]){
    const faceZ=z+side*(depth*.50+.018),pos=[],uv=[];
    for(let i=0;i<n;i++){
      const a=Math.PI*i/n,b=Math.PI*(i+1)/n;
      const p=(t,r)=>[x+rx*Math.cos(t)*r,y+ry*Math.sin(t)*r,faceZ];
      const points=[p(0,0),p(a,1),p(b,1)];if(side<0)points.reverse();
      for(const q of points){pos.push(...q);uv.push((q[0]-x)/rx,(q[1]-y)/ry);}
      if(i%2===0)m.beam(vec(...p(a,.32)).add(vec(0,0,side*.045)),vec(...p(a,.99)).add(vec(0,0,side*.045)),.077,ivory);
      for(const r of [.32,.64,.99])m.beam(vec(...p(a,r)).add(vec(0,0,side*.06)),vec(...p(b,r)).add(vec(0,0,side*.06)),.085,ivory);
    }
    const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)).setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();m.surface(g,galleryPane);
    m.box(x,y+.14,faceZ+side*.12,rx*2.03,.21,.19,ivory);
  }
}
function paving(m,x,z,w,d,color='#d9c9a7'){
  m.ground(x,.23,z,w,.40,d,'#b5b3a4');m.ground(x,.46,z,w-.45,.09,d-.45,color);
}
function bench(m,x,z){
  m.box(x,.86,z,2.3,.22,.68,'#a77650');m.box(x,1.17,z-.28,2.3,.58,.12,'#bd9168');
  for(const s of [-1,1])m.box(x+s*.77,.65,z,.18,.32,.50,steel);
}
function gallery(m,mats,x,z){
  for(let k=-1;k<=1;k++){
    const cx=x+k*7.2,cz=z+Math.abs(k)*2,y=6.1-Math.abs(k)*.7;
    glass(m,mats,cx,cz,7.0,15,.5,y);
    const a=vec(cx-3.65,y+1,cz),b=vec(cx+2.3,y+5.2,cz),c=vec(cx+3.65,y+1,cz);
    for(const side of [-1,1]){
      const faceZ=cz+side*7.59;
      const vertices=[cx-3.65,y+1,faceZ,cx+3.65,y+1,faceZ,cx+2.3,y+5.2,faceZ];
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.82,.48],2));
      if(side<0){
        const pos=g.attributes.position;
        pos.setXYZ(0,cx+3.65,y+1,faceZ);pos.setXYZ(1,cx-3.65,y+1,faceZ);
      }
      g.computeVertexNormals();m.surface(g,galleryPane);
    }
    m.beam(a,b,.32,copper,16.2);m.beam(b,c,.30,'#a3c9c3',16.2);
    for(let j=-3;j<=3;j++)m.box(cx+j*.94,y*.55+.45,cz+7.53,.12,y,.17,ivory);
  }
  sign(m,x,4.4,z+7.6,6.1,1.8,9);
  // A vermilion open tetrahedron stands on the street-facing sculpture court.
  const foot=vec(x-6,.65,z+11),tip=vec(x-5,5.2,z+10);
  for(const p of [vec(x-9,.65,z+10),vec(x-4,.65,z+12)]){m.beam(p,tip,.32,'#c35438');m.beam(p,foot,.32,'#c35438');}
}
function science(m,mats,x,z){
  glass(m,mats,x,z+2,22,11,.5,4.1,0);
  m.column(x-3,4.1,z-2,7,6.9,'#ddd7c2');
  const dome=new T.SphereGeometry(1,24,10,0,Math.PI*2,0,Math.PI/2);
  m.instance(dome,x-3,7.5,z-2,7.45,6.8,7.45,'#93b3bc');
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    for(let j=0;j<5;j++){
      const point=k=>vec(x-3+7.49*Math.cos(k)*Math.cos(a),7.5+6.85*Math.sin(k),z-2+7.49*Math.cos(k)*Math.sin(a));
      m.beam(point(j*Math.PI/10),point((j+1)*Math.PI/10),.12,ivory);
    }
  }
  // A clerestory drum and an oculus give the planetarium a readable section.
  for(let j=0;j<28;j++){
    const a=j*Math.PI/14,px=x-3+7.02*Math.cos(a),pz=z-2+7.02*Math.sin(a),turn=Math.PI/2-a;
    m.box(px,6.18,pz,1.26,1.36,.16,'#658790',turn);
    m.box(px,6.93,pz,1.61,.16,.26,ivory,turn);
  }
  m.column(x-3,14.18,z-2,1.20,.28,ivory);m.column(x-3,14.38,z-2,.86,.19,'#638d99');
  m.box(x+7,5.1,z-1,5.6,9.3,7.3,'#688d97');
  m.column(x+7,10.0,z-1,3.3,.5,'#edce8c');sign(m,x+2,3.4,z+7.54,9.0,2.0,10);
}
function library(m,mats,x,z){
  for(let n=0;n<3;n++){
    const bx=x-n*.85,bz=z-n,y=.52+n*3.3,w=23-n*3,d=15-n*2;
    glass(m,mats,bx,bz,w,d,y,3.18,4);
    m.box(bx,y+3.2,bz,w+1.45,.40,d+1.6,ivory);
    for(let j=-3;j<=3;j++)m.box(bx+j*w/9,y+1.6,bz+d*.50+.25,.21,3.1,.50,'#ad7657');
  }
  sign(m,x,2.75,z+7.9,7.8,1.5,11);bench(m,x+6,z+10);bench(m,x-6,z+10);
}
function greenhouse(m,mats,x,z){
  for(const k of [-1,0,1]){
    const cx=x+k*6.6,d=k?12:17,y=k?2.4:3.4;
    glass(m,mats,cx,z,6.35,d,.5,y-.5);
    vault(m,cx,y,z,3.28,k?2.8:4.4,d+.4,['#80bfb5','#a7d6be','#72afa7']);
  }
  for(const s of [-1,1]){
    for(const k of [-1,1])tree(m,x+s*12,z+k*7,.69,.5);
    m.box(x+s*10,.61,z+3,2.55,.14,10,'#b9c4a0');
    bench(m,x+s*9,z+9.7);
  }
  for(let i=-2;i<=2;i++){m.oval(x+i*4,.91,z+10,1.65,.48,1.1,'#689b57');m.oval(x+i*4,1.29,z+10,1.04,.29,.72,i%2?'#edaf70':'#d88184');}
}
function athletics(m,x,z){
  const oval=(w,d,h,color)=>m.instance(track,x,h,z,w,.09,d,color);
  oval(12.6,10.4,.57,'#c07858');
  for(let i=0;i<3;i++){oval(12.1-i*.65,9.9-i*.64,.68+i*.16,'#edd7b4');oval(11.96-i*.65,9.75-i*.64,.76+i*.16,'#bd7059');}
  oval(10.15,7.9,1.19,'#79a564');
  m.box(x,1.26,z,13.3,.06,7.6,'#ecdfbe');m.box(x,1.31,z,13.05,.05,7.35,'#80ac6b');m.box(x,1.35,z,.13,.05,7.4,ivory);
  for(const s of [-1,1]){
    for(const dz of [-1.3,1.3])m.column(x+s*6.4,1.88,z+dz,.07,1.1,ivory);
    m.box(x+s*6.4,2.42,z,.13,.13,2.7,ivory);
    for(let n=0;n<3;n++)m.box(x,1+n*.47,z+s*(10.6+n*.53),15,.50,.64,n%2?ivory:'#659296');
  }
}
const track=new T.CylinderGeometry(1,1,1,48);
function plaza(m,x,z){
  m.column(x,.65,z,8.5,.30,'#c8af91');m.column(x,.86,z,7.4,.18,ivory);m.column(x,1.02,z,6.8,.13,'#70b7b7');
  const tip=vec(x+1.5,19,z);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+.25,foot=vec(x+4*Math.cos(a),1.12,z+4*Math.sin(a)),knee=vec(x+1.8*Math.cos(a+.9),9,z+1.8*Math.sin(a+.9));
    m.beam(foot,knee,1.02,jade);m.beam(knee,tip,.62,'#c8b378');
  }
  for(const s of [-1,1]){
    bench(m,x+s*7,z+7);palm(m,x+s*10,z-7,.9);
    m.box(x+s*9.3,.59,z,1.15,.14,12.9,'#bbada0');
    for(const dz of [-4,4]){m.box(x+s*10.6,.72,z+dz,1.7,.45,3.8,ivory);m.oval(x+s*10.6,1.01,z+dz,.81,.47,1.74,'#839e64');}
  }
}
function retail(m,mats,x,z,id){
  const color=shops[id][2],h=id===8?8.1:3.6+(id%3)*1.55;
  m.box(x,h*.5+.5,z,6.7,h,8.2,['#e8c5a1','#e8ded0','#d99879','#bacebb'][id%4]);
  if(h>5)glass(m,mats,x,z,6.4,8.35,4.4,h-4.2,id%6);
  m.box(x,h+.57,z,6.99,.34,8.55,ivory);
  m.box(x,1.91,z+4.16,5.95,2.65,.16,'#486f74');
  for(const dx of [-2.7,0,2.7])m.box(x+dx,1.87,z+4.28,.14,2.55,.16,ivory);
  sign(m,x,3.75,z+4.26,6.13,1.03,id);
  for(let n=0;n<7;n++)m.box(x+(n-3)*.92,3.08,z+4.85,.93,.21,1.49,n%2?ivory:color);
  for(const side of [-1,1]){
    for(let k=0;k<3;k++){
      const pz=z-2.65+k*2.36;
      m.box(x+side*3.37,2.12,pz,.095,1.49,1.25,'#607e80');
      m.box(x+side*3.44,1.36,pz,.25,.14,1.47,'#c3b59e');
      m.box(x+side*3.44,2.20,pz,.11,1.29,.07,ivory);
    }
    m.box(x+side*3.24,h*.52+.48,z+4.17,.24,h,.34,'#e3cfb0');
  }
  m.box(x,h+.26,z+4.17,6.8,.20,.39,'#d9c4a5');
  m.box(x+.38,1.64,z+4.32,.84,2.05,.11,'#384f55');m.box(x+.66,1.61,z+4.40,.05,.34,.085,'#dfcfaa');
  for(let k=0;k<7;k++)m.box(x+(k-3)*.92,2.94,z+5.54,.92,.27,.14,k%2?ivory:color);
  // Rooflines and window displays identify each trade in the overhead and street views.
  if(id===0){
    vault(m,x,h+.75,z,3.42,1.5,8.45,['#b86e50','#ce865e']);
    m.column(x-1.9,h+2.1,z-2,.39,2.9,'#9f6352');
  }else if(id===1){
    for(const side of [-1,1])m.box(x+side*2.35,h+.83,z,1.21,.44,6.6,'#809869');
    for(let i=-2;i<=2;i++)m.oval(x+i*1.12,h+1.05,z-2.8,.67,.48,.56,'#839b70');
  }else if(id===2||id===4){
    const fascia=id===2?'#568086':'#996f79';
    m.box(x,h+.94,z-1,5.65,.94,5.8,fascia);m.box(x,h+1.47,z-1,5.85,.20,5.95,ivory);
    for(let k=-2;k<=2;k++)m.box(x+k*1.09,1.29,z+4.26,.72,.85,.15,['#c4aa71','#92af9c','#bd8070'][Math.abs(k)%3]);
    if(id===4){m.instance(wheelRing,x+1.6,h+1.25,z+3.95,1.22,1.22,1.22,'#674f58');}
  }else if(id===3){
    m.box(x,h+.71,z,6.1,.23,7.5,'#b69c7d');
    for(const dx of [-1.8,1.8]){
      m.column(x+dx,h+1.45,z,.08,1.6,steel);m.oval(x+dx,h+2.19,z,1.55,.38,1.55,'#d3a769');
      for(const dz of [-.8,.8])m.box(x+dx,h+.92,z+dz,.65,.37,.54,'#96795c');
    }
  }else if(id===5){
    for(const dx of [-1,1])m.instance(wheelRing,x+dx*.84,1.45,z+4.43,.64,.64,.64,ivory);
    m.beam(vec(x-.84,1.45,z+4.44),vec(x,2.1,z+4.44),.12,'#c38351');
    m.beam(vec(x,2.1,z+4.44),vec(x+.84,1.45,z+4.44),.12,'#c38351');
  }else if(id===6||id===7){
    for(const dx of [-1.35,1.35])m.box(x+dx,h+.82,z-1.0,2.3,.35,3.8,id===6?'#759ca2':'#bd8d69');
    m.column(x-2.25,h+1.11,z+2,.39,.94,'#84918c');
  }
  if(id===8){
    for(const dx of [-1.35,0,1.35])m.box(x+dx,h+1.07-Math.abs(dx)*.22,z+2.9,.48,2.58-Math.abs(dx)*.43,2.6,'#b26551');
    m.box(x,3.08,z+5.22,7.28,.55,2.3,'#af614b');
    for(let n=-4;n<=4;n++)m.oval(x+n*.77,3.13,z+6.39,.12,.12,.10,'#ffe3a0');
    m.box(x+2.2,7.1,z+4.45,1.15,6.4,.75,color);
    for(let n=0;n<5;n++)m.box(x+2.2,5+n,z+4.86,.65,.16,.1,'#f5ca78');
  }else if(id===0||id===3){
    for(const dx of [-1.7,1.7]){
      m.column(x+dx,1.23,z+6.2,.59,.15,ivory);m.column(x+dx,.88,z+6.2,.10,.70,steel);
      for(const side of [-1,1]){
        m.box(x+dx+side*.79,.85,z+6.2,.52,.17,.51,timberSeat);
        m.box(x+dx+side*.99,1.10,z+6.2,.10,.43,.50,timberSeat);
        m.column(x+dx+side*.79,.66,z+6.2,.09,.31,steel);
      }
    }
  }else if(id===1||id===6){
    for(let n=-1;n<=1;n++){m.box(x+n*1.43,.78,z+5.43,1.1,.49,.74,'#ac8159');m.oval(x+n*1.43,1.16,z+5.43,.49,.34,.38,['#d69367','#8cb572','#eab966'][n+1]);}
  }
}
export const marketCounters=[-8.4,-4.2,0,4.2,8.4];
export const marketCounterDepth=8;
function market(m,mats,x,z){
  glass(m,mats,x,z-2,20,12,.5,4.4,3);
  for(let k=-1;k<=1;k++)vault(m,x+k*6.7,4.95,z-2,3.43,2.7,12.75,['#c97e51','#df9c64']);
  sign(m,x,3.4,z+4.08,8.5,1.7,13);
  for(let i=-2;i<=2;i++){
    const px=x+marketCounters[i+2];
    m.box(px,1.12,z+marketCounterDepth,3.25,1.16,1.52,'#b99265');
    for(const dx of [-1.42,1.42])m.column(px+dx,1.95,z+marketCounterDepth,.065,2.6,ivory);
    m.box(px,3.19,z+marketCounterDepth,3.75,.24,2.75,i%2?'#658f84':'#d89459');
    m.box(px,1.73,z+8.20,3.42,.12,1.73,'#90704d');
    for(let j=-1;j<=1;j++){
      const cx=px+j*1.04,pz=z+8.38;
      m.box(cx,1.84,pz,.95,.18,.91,'#d1ab78');
      for(const side of [-1,1])m.box(cx+side*.44,1.97,pz,.065,.20,.91,'#b58d60');
      for(let k=0;k<6;k++){
        const bx=cx+(k%3-1)*.245,bz=pz+(Math.floor(k/3)-.5)*.33;
        const hue=['#92aa5b','#de9d54','#bd6652','#c9a667','#94aeb0'][(i+j+4)%5];
        m.oval(bx,2.04+(k%2)*.05,bz,.137,.12,.155,hue);
      }
    }
    for(const side of [-1,1]){
      m.box(px+side*1.55,1.24,z+8.79,.13,.94,.10,'#886a4c');
      m.box(px+side*.67,1.47,z+8.79,1.18,.13,.10,'#bd9568');
    }
    m.box(px+.87,2.21,z+8.96,.52,.44,.07,'#4c6459');
    m.box(px+.87,2.25,z+9,.35,.045,.04,'#deceac');
    for(let n=-3;n<=3;n++)m.box(px+n*.48,3.33,z+marketCounterDepth,.27,.05,2.76,'#f1d4a0');
  }
}
function terminal(m,mats,x,z){
  glass(m,mats,x,z,20,11,.51,4.45,1);
  for(let i=-2;i<=2;i++)vault(m,x+i*4.2,5,z,2.13,1.8,12.1,[ivory,'#bfd7d2']);
  sign(m,x,3.38,z+5.60,9,1.85,12);
  for(let i=-2;i<=2;i++)bench(m,x+i*3.8,z+9);
}
function hospital(m,mats,x,z){
  glass(m,mats,x,z-1,22,12,.5,8,0);
  m.box(x,8.64,z-1,22.7,.38,12.7,ivory);
  glass(m,mats,x-2,z-2,14,9,8.85,4.4,4);
  m.box(x+6,6.55,z+5.15,2.55,.78,.22,jade);m.box(x+6,6.55,z+5.17,.78,2.54,.24,jade);
  m.box(x,3.3,z+6.9,12,.36,4,'#8ab7ad');sign(m,x,5.04,z+5.12,7.8,1.55,14);
  for(const dx of [-5,5])m.column(x+dx,1.85,z+8.4,.18,2.87,steel);
}
function school(m,mats,x,z){
  glass(m,mats,x,z-4,21,8,.5,5.7,3);
  for(const dx of [-7,7]){
    glass(m,mats,x+dx,z+2,6,10,.5,5.7,3);
    m.box(x+dx,6.36,z+2,6.5,.35,10.5,'#bc7655');
  }
  m.box(x,6.36,z-4,21.6,.35,8.55,'#bc7655');
  m.box(x,2.4,z+7.1,8.9,.27,1.1,'#b18464');sign(m,x,3.14,z+7.17,5.6,1.24,15);
  for(const dx of [-4,4])m.column(x+dx,1.4,z+7.2,.14,1.85,'#b48c65');
  m.box(x,.53,z+2,6.1,.12,7.5,'#a2b595');tree(m,x+10,z+9,.7,.5);
}
function solarPark(m,mats,x,z,v=0){
  // Clean-tech photovoltaic array park with inverter pavilion & battery storage.
  const tilt=new T.Quaternion().setFromAxisAngle(vec(1,0,0),.42);
  const rows=v%2===0?3:4,cols=v%2===0?4:3;
  const xStep=v%2===0?5.6:7.0,zStep=v%2===0?5.1:4.2;
  const xStart=x-(cols-1)*xStep*.5,zStart=z-(rows-1)*zStep*.5+2.0;
  const cellTint=['#2c527a','#284a6b','#315b78'][v%3];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const px=xStart+c*xStep,pz=zStart+r*zStep;
    m.column(px,1.22,pz,.12,1.44,'#87969c');
    m.instance(slab,px,2.04,pz,v%2===0?4.75:5.9,.12,2.65,'#d4dcd9',0,tilt);
    m.instance(slab,px,2.14,pz+.04,v%2===0?4.45:5.6,.09,2.38,cellTint,0,tilt);
    for(const dx of [-1.45,0,1.45])m.instance(slab,px+dx,2.19,pz+.05,.06,.05,2.36,'#b7c9d4',0,tilt);
  }
  const side=v%2===0?-1:1;
  glass(m,mats,x+side*4.2,z-8.6,11.6,5.0,.5,3.7,(v+4)%6);
  m.box(x+side*4.2,4.38,z-8.6,12.6,.34,5.9,ivory);
  m.box(x+side*4.2,4.66,z-8.6,10.4,.22,4.1,'#799a61');
  for(const dx of [5.4,9.0]){
    m.column(x-side*dx,2.45,z-8.6,1.48,3.9,'#dce3df');
    m.column(x-side*dx,4.48,z-8.6,1.56,.22,v%2?copper:jade);
    m.column(x-side*dx,2.55,z-8.6,1.53,.28,'#4b8b94');
  }
  for(const [tx,tz] of [[-11.2,9.8],[11.2,9.8],[-11.2,-10.2]])tree(m,x+tx,z+tz,.76,.5);
}
function windFarm(m,mats,x,z,v=0){
  // Coastal wind-energy R&D meadow with sleek turbines & telemetry hall.
  m.box(x,.56,z,24.4,.12,24.4,'#9ab47c');
  m.box(x,.66,z+4.5,18.2,.08,1.55,'#d9ceb6');
  const turbines=v%2===0
    ?[[-6.2,-4.6,18.5,.35],[6.8,-6.4,22.5,1.15]]
    :[[0,-5.4,23.5,.75],[-7.4,2.8,16.5,1.65]];
  for(const [tx,tz,h,phase] of turbines){
    const cx=x+tx,cz=z+tz;
    m.column(cx,.78,cz,1.85,.44,'#c2bcb0');
    m.column(cx,1.0+h*.5,cz,.52,h,'#ece9df');
    m.column(cx,1.0+h*.22,cz,.68,h*.44,'#e3e0d6');
    const hubY=1.0+h;
    m.box(cx,hubY+.36,cz-.35,1.35,1.32,2.85,'#f3efe5');
    m.box(cx,hubY+.55,cz-.35,1.42,.26,2.35,v%2?'#4f849c':jade);
    m.oval(cx,hubY+.36,cz+1.18,.68,.68,.85,'#f3efe5');
    for(let b=0;b<3;b++){
      const a=phase+b*Math.PI*2/3;
      const tip=vec(cx+Math.cos(a)*7.6,hubY+.36+Math.sin(a)*7.6,cz+1.45);
      m.beam(vec(cx,hubY+.36,cz+1.42),tip,.34,'#f5f2ea',.16);
    }
  }
  const hx=v%2===0?-1.2:4.2;
  glass(m,mats,x+hx,z+7.6,12.2,6.0,.68,4.1,(v+1)%6);
  vault(m,x+hx,4.82,z+7.6,6.3,1.95,6.4,v%2?['#c47c54','#e0a16f']:['#5d9a94','#82b8af']);
  for(const [tx,tz] of [[-10.8,8.5],[10.4,8.2],[10.6,-1.2],[-10.6,-8.6]])tree(m,x+tx,z+tz,.86,.62);
}
function campusHall(m,mats,x,z,v=0){
  // West Bay University academic hall with varied masonry palettes & optional campanile.
  const masonry=['#b96c50','#d4c5a8','#6b847d','#9e745c'][v%4];
  const crown=['#52867e','#b96c50','#486676','#6c8a62'][v%4];
  const side=v%2===0?1:-1;
  glass(m,mats,x-side*1.2,z-5.6,20.4,7.8,.5,9.6,(v+1)%6);
  for(const dx of [-10.4,8.0])m.box(x+side*dx,5.3,z-5.6,1.65,9.6,8.25,masonry);
  for(const y of [3.7,6.9,10.18])m.box(x-side*1.2,y,z-5.6,21.4,.34,8.65,ivory);
  m.box(x-side*1.2,10.52,z-5.6,18.2,.34,6.4,crown);
  glass(m,mats,x-side*6.4,z+3.6,10.2,8.4,.5,5.6,(v+4)%6);
  m.box(x-side*6.4,6.32,z+3.6,11.0,.42,9.2,masonry);
  for(const dx of [-10.6,-6.4,-2.2])m.column(x+side*dx,3.3,z+8.15,.22,5.6,ivory);
  if(v%3===0){
    // Slender university clock/bell campanile on select halls only
    m.box(x+side*8.6,8.6,z+4.4,3.5,16.2,3.5,masonry);
    m.box(x+side*8.6,14.6,z+4.4,3.72,2.1,3.72,'#6b9aa0');
    m.box(x+side*8.6,16.95,z+4.4,4.0,.52,4.0,ivory);
    m.oval(x+side*8.6,17.95,z+4.4,1.55,1.25,1.55,crown);
  }else{
    // Glazed reading conservatory & library terrace on non-tower halls
    glass(m,mats,x+side*7.8,z+3.8,6.8,7.6,.5,4.6,(v+2)%6);
    vault(m,x+side*7.8,5.15,z+3.8,3.5,1.65,7.9,[crown,ivory]);
  }
  m.box(x+side*1.6,.58,z+4.8,5.8,.14,7.4,'#8fa96f');
  tree(m,x+side*1.6,z+4.8,1.05,.64);
  bench(m,x+side*1.8,z+9.6);bench(m,x-side*5.5,z+9.6);
}
function researchHub(m,mats,x,z,v=0){
  // Biophilic R&D center with varied louver accents, sky-garden & atrium crown.
  const side=v%2===0?1:-1;
  const louvre=['#d9d6c8','#c29265','#7a9ca3','#c87a58'][v%4];
  glass(m,mats,x-side*3.8,z-3.2,13.6,10.4,.5,10.8,v%6);
  glass(m,mats,x+side*5.4,z+2.8,11.0,9.4,.5,7.2,(v+4)%6);
  for(const y of [4.1,7.7,11.38])m.box(x-side*3.8,y,z-3.2,14.4,.32,11.1,ivory);
  for(const y of [4.1,7.78])m.box(x+side*5.4,y,z+2.8,11.8,.32,10.1,ivory);
  for(let k=-5;k<=5;k++)m.box(x-side*3.8+k*1.2,5.9,z+2.18,.14,10.4,.34,louvre);
  if(v%2===0){
    const dome=new T.SphereGeometry(1,20,8,0,Math.PI*2,0,Math.PI/2);
    m.instance(dome,x-side*3.8,11.54,z-3.2,4.2,2.9,4.2,'#7aaab2');
  }else{
    vault(m,x-side*3.8,11.55,z-3.2,5.6,2.4,9.6,[louvre,'#8ebcb8']);
  }
  m.box(x+side*5.4,8.04,z+2.8,10.2,.24,8.6,'#74965b');
  for(const [dx,dz] of [[3.2,.8],[7.4,4.6],[7.4,.8]])tree(m,x+side*dx,z+dz,.44,8.16);
  m.box(x-side*4.2,.60,z+6.8,10.4,.18,5.6,'#cfc5ad');
  m.box(x-side*4.2,.71,z+6.8,9.4,.08,4.7,'#57a8b4');
  m.box(x-side*4.2,.80,z+6.8,2.2,.12,5.6,'#b38b5e');
  tree(m,x+side*10.4,z-8.4,.82,.5);tree(m,x-side*10.8,z+8.8,.78,.5);
}
function amphitheater(m,mats,x,z,v=0){
  // Waterfront cultural park with concentric stone-and-cedar amphitheater & tensile sail stage.
  m.box(x,.56,z,24.4,.12,24.4,'#8fa96f');
  m.column(x,.94,z-5.6,6.4,.76,'#c8b698');
  m.column(x,1.36,z-5.6,5.8,.12,'#aa8156');
  vault(m,x,1.42,z-7.4,6.4,5.2,5.4,v%2?['#df9d6c','#f3e5cc']:['#f1e8d6','#8ec2ba']);
  for(const s of [-1,1])m.column(x+s*7.4,3.4,z-5.2,.18,5.6,steel);
  for(let tier=0;tier<5;tier++){
    const r=6.8+tier*1.55,y=1.08+tier*.52;
    const segs=13;
    for(let k=0;k<segs;k++){
      const a=.18+k*(Math.PI-.36)/(segs-1);
      const px=x+Math.cos(a)*r,pz=z-3.0+Math.sin(a)*r;
      const yaw=-a+Math.PI/2;
      m.box(px,y-.22,pz,2.1,.46,1.15,'#d4c7ac',yaw);
      m.box(px,y+.08,pz,2.05,.12,.92,'#ad835a',yaw);
    }
  }
  for(const [tx,tz] of [[-10.4,-8.4],[10.4,-8.4],[-10.6,2.5],[10.6,2.5],[-8.8,9.8],[8.8,9.8],[0,10.8]]){
    tree(m,x+tx,z+tz,.84,.62);
  }
}
function ecoLogistics(m,mats,x,z,v=0){
  // Clean contemporary vertical-farm glasshouse tower + automated zero-emission logistics bay.
  const side=v%2===0?1:-1;
  const roofAccent=[['#e6e2d4','#589892'],['#e8d5b8','#c47a52'],['#dce4e8','#4f7c96']][v%3];
  glass(m,mats,x-side*5.4,z-1.2,10.6,14.8,.5,12.2,(v+2)%6);
  for(const y of [3.4,6.6,9.8])m.box(x-side*5.4,y,z-1.2,10.8,.36,15.0,'#769e58');
  for(let k=-3;k<=3;k++){
    m.box(x-side*5.4,6.6,z-1.2+k*2.15,10.95,12.1,.18,'#b3895d');
  }
  for(let k=-1;k<=1;k++){
    vault(m,x-side*5.4,12.75,z-1.2+k*4.7,5.2,1.65,4.1,['#9ccbc2','#d8ebe5']);
  }
  glass(m,mats,x+side*6.0,z-1.4,9.8,14.6,.5,5.4,(v+3)%6);
  vault(m,x+side*6.0,5.95,z-1.4,5.0,2.2,15.0,roofAccent);
  for(const dx of [2.6,6.0,9.4]){
    m.box(x+side*dx,2.05,z+6.02,2.45,3.1,.22,'#44676e');
    m.box(x+side*dx,3.78,z+6.65,2.85,.22,1.45,roofAccent[1]);
  }
  for(const [tx,tz] of [[-11.0,9.6],[11.2,-10.2],[-11.0,-10.2]])tree(m,x+tx,z+tz,.78,.5);
}
const places={postHall:(m,mats,x,z)=>postHall(m,x,z),gallery,science,library,greenhouse,terminal,market,hospital,school,
  solarPark,windFarm,campusHall,researchHub,amphitheater,ecoLogistics};
export const civicSites=new Map([
  ['1,0','postHall'],['2,1','gallery'],['3,1','plaza'],['4,1','science'],['5,3','greenhouse'],['1,4','athletics'],
  ['0,3','hospital'],['4,4','school'],['2,2','library'],['4,0','terminal'],['3,3','market']
]);
export function civicBlock(m,mats,b){
  const {i,j,x,z,w,d}=b,site=civicSites.get([i,j].join(','));
  if(site){
    paving(m,x,z,w-6.6,d-6.6,site==='athletics'||site==='greenhouse'?'#a5ba78':'#dfd1b7');
    if(places[site])places[site](m,mats,x,z);
    else if(site==='athletics')athletics(m,x,z);else plaza(m,x,z);
    return true;
  }
  if((j===2 || j===3) && i>0 && i<6){
    paving(m,x,z,w-6.6,d-6.6);
    for(const s of [-1,1]){
      tree(m,x+s*(w*.5-5.8),z+5,.72,.5);
      if(j===3)bench(m,x+s*8,z+11);
    }
    for(const k of [-1,0,1]){
      retail(m,mats,x+k*8.1,z+3,(i*3+j+k+1)%9);
      retail(m,mats,x+k*8.1,z-8,(i+j*2+k+1)%9);
    }
    return true;
  }
  return false;
}

export {gallery,science,library,greenhouse,hospital,school,athletics,plaza,terminal,market,retail,bench,
  solarPark,windFarm,campusHall,researchHub,amphitheater,ecoLogistics};
