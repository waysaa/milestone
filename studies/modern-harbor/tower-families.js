import {ring,cap,vec} from './mesh.js';
import {elevation} from './elevations.js';
import {skyline,skyGate,gardenTower} from './districts.js';
import {exchangeTower} from './harbor-blocks.js';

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
  }
}
