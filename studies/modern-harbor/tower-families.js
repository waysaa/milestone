import {BufferGeometry,Float32BufferAttribute,MeshStandardMaterial,DoubleSide} from 'three';
import {ring,cap,vec} from './mesh.js';
import {elevation} from './elevations.js';
import {skyline,skyGate,gardenTower} from './districts.js';
import {exchangeTower} from './harbor-blocks.js';

const sailCladding=new MeshStandardMaterial({color:'#e5e5da',roughness:.82,side:DoubleSide});

// Tensile panels bow forward between the mast and the curved outer rib. The
// open slots between courses reveal the glazed atrium and its balconies.
function atriumSail(mesh,mast,z,height,breadth){
  const vertices=[];
  function point(t,u){
    const edge=breadth(t),bow=Math.sin(u*Math.PI);
    return [mast+edge*(.08+.84*u),3.3+(height-4)*t,z+5.0-2.5*t+.85*bow];
  }
  for(let j=0;j<12;j++){
    const low=.08+j*.071,high=low+.061;
    for(let k=0;k<8;k++){
      const u=k/8,v=(k+1)/8;
      const a=point(low,u),b=point(low,v),c=point(high,v),d=point(high,u);
      vertices.push(...a,...b,...c,...a,...c,...d);
    }
  }
  const shape=new BufferGeometry();
  shape.setAttribute('position',new Float32BufferAttribute(vertices,3));shape.computeVertexNormals();
  mesh.surface(shape,sailCladding);
}

export function buildTower(m,mats,x,z,kind,v){
  const h=39+v*1.13,glass=mats.glass[v%6],roof=mats.roofs[v%4];
  const styles=['chevron','lens','drum','setback'];
  if(styles.includes(kind))return skyline(m,mats,x,z,15,14,h,styles.indexOf(kind),v);
  if(kind==='skyGate')return skyGate(m,mats,x,z);
  if(kind==='gardenTower')return gardenTower(m,mats,x,z);
  if(kind==='exchangeTower')return exchangeTower(m,mats,x,z,14,15,h);
  const floor=(cx,cz,w,d,b,top,r=0,dx=0,dz=0,taper=1,turn=0)=>{
    const base=ring(cx,cz,w,d,.14,r),end=ring(cx+dx,cz+dz,w*taper,d*taper,.14,r+turn);
    elevation(m,glass,base,end,b,top);cap(m,end,top+.01,roof);
  };
  floor(x,z,20,19,.35,3.3);
  switch(kind){
    case 'gulfSail': {
      const mast=x-6,breadth=t=>1.8+12.4*(1-t)+7*Math.sin(Math.PI*t);
      floor(mast,z,3.2,5,3.3,h*1.10);
      for(let i=0;i<12;i++){
        const t=i/12,u=(i+1)/12;
        const a=breadth(t),b=breadth(u);
        floor(mast+a*.49,z,a,9.6-5*t,3.3+(h-4)*t,3.3+(h-4)*u,0,(b-a)/2,0,b/a);
        m.beam(vec(mast+a,3.3+(h-4)*t,z+4.7-2.4*t),vec(mast+b,3.3+(h-4)*u,z+4.7-2.4*u),.52,'#f1e9d6');
        if(i%3===1)m.beam(vec(mast,3.3+(h-4)*(t-.07),z+4.7-2.4*t),vec(mast+a,3.3+(h-4)*u,z+4.7-2.4*u),.44,'#ece7d4');
      }
      atriumSail(m,mast,z,h,breadth);
      m.beam(vec(mast,3.3,z+5.05),vec(mast,h*1.15,z+2.65),.55,'#e8e6da');
      m.beam(vec(mast,h*.68,z+1.2),vec(mast-3.25,h*.78,z+4.7),.76,'#d1cbb6');
      m.column(mast-3.25,h*.78,z+4.7,2.8,.60,'#dfdcca');
      m.column(mast-3.25,h*.78+.32,z+4.7,2.48,.08,'#8b9f90');break;
    }
    case 'skyPark':
      for(const dx of [-7,0,7])floor(x+dx,z,4.7,10,3.3,h*.74,0,1,0,.87);
      m.box(x,h*.75,z,21,2.3,10,'#b8ab92');m.oval(x,h*.77,z,11,.75,4.9,'#849a72');
      for(const dx of [-7,-4,3,7])m.oval(x+dx,h*.77+1,z+1,.85,1.3,.85,'#647e58');
      break;
    case 'bambooCrown':
      for(let j=0;j<8;j++)floor(x,z,11-j*.46,11-j*.46,3.3+j*h*.108,3.3+(j+1)*h*.108,0,0,0,1.20);
      floor(x,z,5,5,h*.91,h,0,0,0,.44);m.column(x,h+1.9,z,.14,4,'#cabba0');break;
    case 'skyWindow':
      floor(x,z,17,10,3.3,h*.66,0,0,0,.80);
      for(const side of [-1,1])floor(x+side*5.45,z,3.2,8,h*.66,h,0,side*1.2,0,.82);
      m.box(x,h,z,15.7,1.7,7.2,'#a7c0c2');break;
    case 'silverTwins':
      for(const dx of [-5,5]){
        for(let i=0;i<7;i++){const w=7.5-i*.66;floor(x+dx,z,w,w,3.3+h*i*.117,3.3+h*(i+1)*.117,i*Math.PI/8);}
        m.column(x+dx,h*.94,z,.22,h*.18,'#dedcc9');
      }
      m.box(x,h*.49,z,8,2.7,3.2,'#a5b7b6');break;
    case 'pyramidSpire':
      for(let j=0;j<8;j++){const r=8-j*.86;for(let k=0;k<3;k++){
        const a=k*2*Math.PI/3;floor(x+r*.48*Math.cos(a),z+r*.48*Math.sin(a),r,r,3.3+j*h*.12,3.3+(j+1)*h*.12,a);
      }}
      m.column(x,h*1.06,z,.16,h*.16,'#cac8b8');break;
    case 'terraceFalls':
      for(let j=0;j<9;j++){const dx=2.3*Math.sin(j*.8);floor(x+dx,z,12,10,3.3+j*h*.10,3.3+(j+1)*h*.10);
        m.box(x+dx-1,3.3+(j+1)*h*.10,z+.8,15,.55,12,'#c1bc9f');
        m.box(x+dx-6,3.65+(j+1)*h*.10,z+.8,2.7,.45,8,'#738957');}
      break;
    case 'crossedGate':
      for(const side of [-1,1])floor(x+side*6,z-side*3,7,8,3.3,h*.82,0,-side*3,side*3,.88);
      floor(x,z,13,7,h*.82,h*.94,0,1.2,0,1);break;
    case 'helix':
      for(let j=0;j<9;j++)floor(x,z,13,12,3.3+j*h/9,3.3+(j+1)*h/9,j*.105,0,0,1,.105);
      break;
    case 'sail':
      floor(x-5,z,5,13,3.3,h);floor(x+2,z,12,13,3.3,h-7,0,-5,0,.16);
      m.beam(vec(x+8,3.3,z+6),vec(x-3,h-7,z+1),.59,'#dedfcd');break;
    case 'needle':
      floor(x,z,14,14,3.3,h*.58,0,0,0,.82);floor(x,z,11.5,11.5,h*.58,h,0,0,0,.17);
      m.column(x,h+3,z,.22,6,'#cbcac4');break;
    case 'bundle':
      for(const [dx,dz,f] of [[-4,-4,.74],[4,-4,.86],[-4,4,.64],[4,4,1]])floor(x+dx,z+dz,7.6,7.6,3.3,h*f);
      break;
    case 'lantern':
      floor(x,z,7,8,3.3,h*.68);floor(x,z,17,16,h*.56,h*.7,0,0,0,1.12);
      floor(x,z,19,18,h*.7,h*.90,0,0,0,.83);floor(x,z,8,8,h*.90,h);break;
    case 'terraces':
      for(let j=0;j<5;j++){
        const side=j%2?1:-1;floor(x+side*1.8,z,16-j*.9,13,3.3+j*h/5,3.3+(j+1)*h/5);
        m.box(x+side*1.8,3.3+(j+1)*h/5,z,17-j*.9,.42,14,'#e2d6be');
      }
      break;
    // === 20 THEME-SPECIFIC REGIONAL SKYSCRAPERS (5 COASTAL THEMES x 4) ===
    // 1. NORDIC TIMBER & ZINC GLASS TOWERS
    case 'nordicDiagrid':
      floor(x,z,14.5,14.5,3.3,h*.95,0,0,0,.92);
      for(let j=0;j<6;j++){
        const y0=3.3+j*(h*.92)/6,y1=3.3+(j+1)*(h*.92)/6;
        for(const s of [-1,1]){
          m.beam(vec(x-7.2,y0,z+s*7.2),vec(x+7.2,y1,z+s*7.2),.42,'#c7a070');
          m.beam(vec(x+7.2,y0,z+s*7.2),vec(x-7.2,y1,z+s*7.2),.42,'#c7a070');
        }
      }
      m.box(x,h*.97,z,13.5,1.2,13.5,'#3d4b52');break;
    case 'nordicSlopedCrown':
      floor(x,z,15,13,3.3,h*.78);
      for(let j=0;j<5;j++)floor(x-j*1.1,z,15-j*2.4,13,h*.78+j*h*.055,h*.78+(j+1)*h*.055);
      m.beam(vec(x-7.5,h*1.05,z+6.5),vec(x+7.5,h*.78,z+6.5),.65,'#d4b488');
      m.beam(vec(x-7.5,h*1.05,z-6.5),vec(x+7.5,h*.78,z-6.5),.65,'#d4b488');break;
    case 'nordicFjordFin':
      floor(x,z,16,11.5,3.3,h*.96);
      for(let i=-3;i<=3;i++)m.box(x+i*2.4,3.3+h*.47,z+6.0,.35,h*.94,1.0,'#c69e6e');
      m.box(x,h*.98,z,16.8,1.1,12.2,'#44545c');break;
    case 'nordicCopperStep':
      for(let j=0;j<4;j++){
        const w=16.5-j*2.8,b=3.3+j*h*.23,top=3.3+(j+1)*h*.23;
        floor(x,z,w,w*.86,b,top);
        m.box(x,top+.3,z,w+.8,.55,w*.86+.8,'#547e74');
      }
      m.column(x,h+2.2,z,.24,4.5,'#547e74');break;
    // 2. MEDITERRANEAN WHITE STONE & TERRACOTTA TOWERS
    case 'medStoneArcadeTower':
      for(const dx of [-6,-2,2,6])m.box(x+dx,5.2,z+8.5,.85,9.5,.85,'#efe5d1');
      floor(x,z,15.5,14,3.3,h*.92);
      for(let j=1;j<=6;j++)m.box(x,3.3+j*h*.14,z,16.4,.55,14.8,'#f0e6d2');
      m.box(x,h*.94,z,16.2,1.6,14.6,'#c26c4c');break;
    case 'medTerracottaCrown':
      floor(x,z,14.5,14.5,3.3,h*.84);
      floor(x,z,10.5,10.5,h*.84,h*.96);
      m.box(x,h*.85,z,15.6,.75,15.6,'#c56e4d');
      m.column(x,h*1.01,z,4.8,3.6,'#c56e4d');break;
    case 'medLouverPrism':
      floor(x,z,15.5,12.5,3.3,h*.94,Math.PI/12);
      for(let j=1;j<=9;j++)m.box(x,3.3+j*h*.095,z,16.8,.32,13.6,'#efe4ce',Math.PI/12);
      m.box(x,h*.96,z,15.8,.95,12.8,'#bd6a4b',Math.PI/12);break;
    case 'medBellSpireTower':
      floor(x,z,13.5,13.5,3.3,h*.82);
      for(const [dx,dz] of [[-5,-5],[5,-5],[-5,5],[5,5]])m.box(x+dx,h*.88,z+dz,1.1,6.5,1.1,'#efe5d1');
      m.box(x,h*.96,z,12.4,1.2,12.4,'#c26b4a');
      m.column(x,h*1.03,z,3.6,3.8,'#568780');break;
    // 3. JAPANESE METABOLIST & CEDAR-CONCRETE TOWERS
    case 'jpMetabolistCapsules':
      floor(x,z,8.5,8.5,3.3,h*1.02);
      for(let j=0;j<7;j++){
        const a=j*Math.PI/3,yy=7+j*(h*.88)/7;
        m.box(x+5.4*Math.cos(a),yy,z+5.4*Math.sin(a),6.8,4.2,5.6,'#e4dfd3',a);
        m.box(x+5.4*Math.cos(a),yy+2.2,z+5.4*Math.sin(a),7.0,.25,5.8,'#7c6248',a);
      }
      break;
    case 'jpCedarMonolith':
      floor(x,z,14.8,14.8,3.3,h*.96);
      for(let i=-4;i<=4;i++){
        m.box(x+i*1.65,3.3+h*.46,z+7.6,.22,h*.92,.48,'#b5885b');
        m.box(x+i*1.65,3.3+h*.46,z-7.6,.22,h*.92,.48,'#b5885b');
      }
      m.box(x,h*.98,z,16.4,.65,16.4,'#3e494f');break;
    case 'jpEngawaPagoda':
      for(let j=0;j<5;j++){
        const w=16.5-j*1.6,b=3.3+j*h*.19,top=3.3+(j+1)*h*.19;
        floor(x,z,w,w,b,top);
        m.box(x,top+.25,z,w+2.8,.45,w+2.8,'#434e54');
        m.box(x,top-.15,z,w+2.4,.22,w+2.4,'#b98e62');
      }
      break;
    case 'jpSplitAtrium':
      for(const dx of [-5.2,5.2])floor(x+dx,z,6.2,13.5,3.3,h*.96);
      for(let j=1;j<=4;j++)m.box(x,3.3+j*h*.20,z,5.4,1.8,6.5,'#c7a477');
      m.box(x,h*.98,z,17.5,.85,14.2,'#444e54');break;
    // 4. SINGAPORE BIOPHILIC SKY-GARDEN TOWERS
    case 'bioForestSpire':
      for(let j=0;j<6;j++){
        const w=15.5-j*1.1,b=3.3+j*h*.16,top=3.3+(j+1)*h*.16;
        floor(x,z,w,w,b,top,j*.16);
        m.box(x,top+.2,z,w+1.8,.48,w+1.8,'#d8d2bf',j*.16);
        for(const s of [-1,1])m.oval(x+s*(w*.48),top+1.35,z+s*(w*.25),1.9,1.8,1.9,'#5f824d');
      }
      break;
    case 'bioGreenBridgeTwins':
      for(const dx of [-5.6,5.6])floor(x+dx,z,6.8,11.5,3.3,h*.96);
      for(const f of [.42,.76]){
        m.box(x,h*f,z,12.5,2.2,8.5,'#d4ceb9');
        for(const dx of [-3,0,3])m.oval(x+dx,h*f+2.1,z,1.8,1.9,1.8,'#648752');
      }
      break;
    case 'bioWindFunnel':
      floor(x,z,16.5,12.5,3.3,h*.42);
      for(const dx of [-5.5,5.5])floor(x+dx,z,5.5,12.5,h*.42,h*.74);
      floor(x,z,16.5,12.5,h*.74,h*.94);
      m.box(x,h*.43,z,6.8,.6,11.5,'#729158');
      for(const dz of [-3,0,3])m.oval(x,h*.43+1.5,z+dz,1.6,1.8,1.6,'#597a48');
      m.oval(x,h*.96+1.2,z,6.8,1.8,4.8,'#658852');break;
    case 'bioHangingTerraces':
      for(let j=0;j<6;j++){
        const dz=(j%2?1.8:-1.8),b=3.3+j*h*.16,top=3.3+(j+1)*h*.16;
        floor(x,z+dz,15.2-j*.7,11.5,b,top);
        m.box(x,top+.25,z+dz,16.4-j*.7,.5,12.6,'#c8bfa8');
        m.oval(x-5.2,top+1.4,z+dz,2.1,1.6,2.1,'#628450');
        m.oval(x+5.2,top+1.4,z+dz,2.1,1.6,2.1,'#6f9158');
      }
      break;
    // 5. NORTH AMERICAN ART-DECO & BRICK SETBACK TOWERS
    case 'decoChryslerSpire':
      floor(x,z,16.5,16.5,3.3,h*.56);
      floor(x,z,12.2,12.2,h*.56,h*.78);
      floor(x,z,8.2,8.2,h*.78,h*.92);
      for(let j=0;j<4;j++)m.box(x,h*.92+j*1.9,z,7.2-j*1.6,1.8,7.2-j*1.6,'#e3dcc8');
      m.column(x,h*1.08,z,.28,7.5,'#d9d2be');break;
    case 'decoBrassSetback':
      for(let j=0;j<4;j++){
        const w=16.5-j*2.4,b=3.3+j*h*.23,top=3.3+(j+1)*h*.23;
        floor(x,z,w,w*.9,b,top);
        m.box(x,top+.22,z,w+.7,.5,w*.9+.7,'#b97c52');
        for(const s of [-1,1])m.box(x+s*(w*.48),b+(top-b)*.5,z+w*.46,.55,top-b,.55,'#9e6148');
      }
      break;
    case 'decoStreamlineTower':
      floor(x,z,15.2,12.8,3.3,h*.88);
      m.column(x+6.2,3.3+h*.44,z+4.8,3.8,h*.88,'#ede3cb');
      for(let j=1;j<=6;j++)m.column(x+6.2,3.3+j*h*.135,z+4.8,4.1,.55,'#b96c4d');
      m.column(x,h*.94,z,4.8,4.5,'#ede3cb');break;
    case 'decoClockPylon':
      floor(x,z,14.5,14.5,3.3,h*.86);
      for(const [dx,dz] of [[-7,-7],[7,-7],[-7,7],[7,7]])m.box(x+dx,3.3+h*.45,z+dz,1.8,h*.92,1.8,'#dfd2b8');
      floor(x,z,10.5,10.5,h*.86,h*1.02);
      m.column(x,h*.94,z+5.4,2.4,.35,'#f3ead2');break;
  }
}
