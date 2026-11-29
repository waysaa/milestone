import {winterPaint} from '../creek-hamlet/source/winter-surface.js';
import * as T from 'three';
import {officeFinishes,housingFinishes} from './elevations.js';
import {generator} from './mesh.js';

function texture(canvas) {
  const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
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
  return {glass:officeFinishes,home:housingFinishes,houseRoofs:new Map(roofColors.map(color=>[color,winterPaint(tiledRoof(color),'roof')])),roofs:['#d4dace','#dfd6c2','#99b3a5','#abbec2'].map(c=>winterPaint(new T.MeshStandardMaterial({color:c,roughness:.83}),'roof'))};
}
