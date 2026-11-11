import type {Sprite} from './pixelAssets';
export function spriteBounds(s:Sprite,p:{x:number;y:number},width:number,flip=false){
 const r=width/s.baseW,ax=(s.ax-s.x)*r,ay=(s.ay-s.y)*r;
 return{left:p.x-(flip?s.w*r-ax:ax),right:p.x+(flip?ax:s.w*r-ax),top:p.y-ay,bottom:p.y+(s.h*r-ay)};
}
export function spriteVisible(s:Sprite,p:{x:number;y:number},width:number,view:{width:number;height:number},flip=false){
 const b=spriteBounds(s,p,width,flip);return b.right>=-2&&b.left<=view.width+2&&b.bottom>=-2&&b.top<=view.height+2;
}
