import {roadNetwork,lanePosition} from './road-network.js';
import {boulevard} from './island-plan.js';

let cells;
function streetCells(){
  const map=new Map(),size=12;
  for(const e of roadNetwork()){
    if(!e.forward)continue;
    const half=e.express?4.65:e.path?2.15:e.from.z===boulevard&&e.to.z===boulevard?3.04:1.96;
    const count=Math.ceil(e.length/2);
    let [ax,az]=lanePosition(e,0,true);
    for(let i=1;i<=count;i++){
      const [bx,bz]=lanePosition(e,e.length*i/count,true);
      const pad=half+3,segment={ax,az,dx:bx-ax,dz:bz-az,half,path:e.path};
      for(let x=Math.floor((Math.min(ax,bx)-pad)/size);x<=Math.floor((Math.max(ax,bx)+pad)/size);x++)
        for(let z=Math.floor((Math.min(az,bz)-pad)/size);z<=Math.floor((Math.max(az,bz)+pad)/size);z++){
          const key=x+','+z;if(!map.has(key))map.set(key,[]);map.get(key).push(segment);
        }
      ax=bx;az=bz;
    }
  }
  return map;
}
// Distance to the nearest carriageway edge, including adjacent junction branches.
export function roadClearance(x,z,except){
  cells??=streetCells();
  let clearance=Infinity;
  for(const s of cells.get(Math.floor(x/12)+','+Math.floor(z/12))||[]){
    if(s.path===except)continue;
    const dx=x-s.ax,dz=z-s.az,t=Math.min(1,Math.max(0,(dx*s.dx+dz*s.dz)/(s.dx*s.dx+s.dz*s.dz)));
    clearance=Math.min(clearance,Math.hypot(dx-t*s.dx,dz-t*s.dz)-s.half);
  }
  return clearance;
}
export function parcelClear(p,width,depth){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  // Frontages rotate with their own street and must also clear the cross street.
  const nx=Math.ceil(width/1.8),nz=Math.ceil(depth/1.8);
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const u=(i/nx-.5)*width,v=(j/nz-.5)*depth;
    if(roadClearance(p.x+s*u+c*v,p.z+c*u-s*v)<.30)return false;
  }
  return true;
}
