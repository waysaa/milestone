import {MathUtils} from 'three';

// Walk around the built waterfront: western landing, downtown, port, airport,
// station and the highway junctions. Off-map transport keeps its full route.
const frontage=[
  [-264,-113],[-231,-113],[-230,-69],[-135,-69],[-117,-97],[121,-97],
  [138,-67],[194,-67],[196,-118],[291,-118],[295,-69],[262,-29],
  [201,-29],[193,-52],[140,-52],[141,59],[126,93],[98,103],[98,141],
  [125,143],[140,181],[139,248],[171,275],[195,295],[210,252],[436,252],
  [430,318],[400,342],[350,340],[279,340],[205,370],[181,409],[133,414],[58,399],
  [-49,399],[-91,369],[-152,365],[-190,388],[-202,371],[-148,316],[-154,257],
  [-137,214],[-119,148],[-89,140],[-89,103],[-127,93],[-139,63],
  [-139,-53],[-228,-53],[-264,-58],
];
export const overviewTarget=[27,1,119];

export function constrainCityTarget(target,distance,maxDistance,boundary=frontage,center=overviewTarget){
  const [cx,,cz]=center;
  const scale=1-MathUtils.smoothstep(distance/maxDistance,.36,1);
  target.y=1+(MathUtils.clamp(target.y,0,65)-1)*scale;
  if(scale<.0001){target.x=cx;target.z=cz;return;}
  const x=cx+(target.x-cx)/scale,z=cz+(target.z-cz)/scale;
  let inside=false,best=Infinity,px=x,pz=z;
  for(let i=0,j=boundary.length-1;i<boundary.length;j=i++){
    const [ax,az]=boundary[j],[bx,bz]=boundary[i],dx=bx-ax,dz=bz-az;
    if((az>z)!==(bz>z)&&x<ax+(z-az)*dx/dz)inside=!inside;
    const t=MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
    const qx=ax+dx*t,qz=az+dz*t,d=(qx-x)**2+(qz-z)**2;
    if(d<best){best=d;px=qx;pz=qz;}
  }
  if(!inside){target.x=cx+(px-cx)*scale;target.z=cz+(pz-cz)*scale;}
}
