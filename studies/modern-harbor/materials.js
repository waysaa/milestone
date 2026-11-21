import * as T from 'three';
import {generator} from './mesh.js';

function texture(canvas) {
  const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
const schemes=[
  ['#41a1c8','#8ddced','#e1f7ef','#44879e'],['#549dce','#a5ddee','#eff9ff','#587f9d'],
  ['#3da6ac','#8ddacb','#d6f4dc','#4f9996'],['#68a8c2','#b4e0e1','#fff0ce','#899d9c'],
  ['#52a9a0','#a5d9b8','#ebf5d9','#61988e'],['#6594bf','#a4d1e2','#e8eceb','#577d9c']
];
function facadeTexture(index,residential=false){
  const rand=generator(310+index+(residential?91:0)),set=schemes[index%schemes.length];
  const c=document.createElement('canvas'),e=document.createElement('canvas');c.width=e.width=192;c.height=e.height=192;
  const g=c.getContext('2d'),light=e.getContext('2d');
  light.fillStyle='#000';light.fillRect(0,0,192,192);
  const cols=residential?5:8,rows=6,cw=192/cols,ch=192/rows;
  g.fillStyle=residential?['#ffd99c','#fff3d3','#f6b08d','#bce2c7'][index%4]:set[3];g.fillRect(0,0,192,192);
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const x=col*cw+(residential?cw*.17:1.4),y=row*ch+(residential?ch*.18:2.2);
    const w=cw-(residential?cw*.34:2.8),h=ch-(residential?ch*.36:5);
    const gradient=g.createLinearGradient(0,y,0,y+h);
    gradient.addColorStop(0,set[rand()>.70?2:1]);gradient.addColorStop(1,set[rand()>.14?0:3]);g.fillStyle=gradient;g.fillRect(x,y,w,h);
    g.fillStyle='rgba(27,46,61,.26)';g.fillRect(x,y,w,2);
    if(residential){
      if(rand()>.67){g.fillStyle='rgba(255,238,185,.70)';g.fillRect(x,y,w,1+rand()*h*.45);}
      g.fillStyle='rgba(34,72,87,.48)';g.fillRect(x+w*.57,y+h*.20,w*.38,h*.74);
      g.fillStyle='#ddd5bd';g.fillRect(x+w*.53,y,1.65,h);
      g.fillStyle='rgba(68,77,60,.36)';g.fillRect(x-1,y+h+1.6,w+2.1,2);
      g.fillStyle='#faeacf';g.fillRect(x-1.2,y+h,w+2.5,2);
    }
    else {g.fillStyle='rgba(218,237,240,.55)';g.fillRect(x,y,1.2,h);}
    if(rand()>.54){light.fillStyle=rand()>.43?'#ffce88':'#ffe7be';light.fillRect(x+1,y+1,w-2,h-2);}
  }
  const mat=new T.MeshStandardMaterial({map:texture(c),emissiveMap:texture(e),emissive:0xffe5c4,emissiveIntensity:0,roughness:residential?.67:.31,metalness:residential?.015:.16});
  return mat;
}
export const roofColors=['#e48251','#50acb5','#e6ae52','#c96351','#719ec2'];
function tiledRoof(base){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),rand=generator(417);
  g.fillStyle=base;g.fillRect(0,0,128,128);
  for(let row=0;row<12;row++)for(let col=-1;col<10;col++){
    const x=(col+(row%2)*.5)*12.8,y=row*128/12;
    g.fillStyle='rgba(62,53,46,'+(.09+rand()*.10)+')';g.fillRect(x,y,1.2,10.7);g.fillRect(x,y+9.2,12.8,1.6);
    g.fillStyle='rgba(255,244,201,.24)';g.fillRect(x+2,y+.6,1.4,8.2);
  }
  return new T.MeshStandardMaterial({map:texture(c),roughness:.79});
}
export function materials(){
  const glass=schemes.map((_,i)=>facadeTexture(i)),home=[0,1,2,3].map(i=>facadeTexture(i,true));
  return {glass,home,houseRoofs:new Map(roofColors.map(color=>[color,tiledRoof(color)])),roofs:['#e3eddf','#fff0d1','#aed9c2','#b7dfe5'].map(c=>new T.MeshStandardMaterial({color:c,roughness:.83})),lights:[...glass,...home]};
}
