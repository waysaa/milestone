import {winterPaint} from './winter-surface.js';
import * as T from 'three';
import {random} from '../../../src/random.ts';

// Sample the actual terrain triangles so each tip stays attached on a slope.
// One draw call, with the same unlit blade silhouette as the ancient meadow.
export function meadowGrass(land,seed,meadow){
  const rng=random(seed^0x6711b7),vertices=[],colors=[],tint=new T.Color(),base=new T.Color('#98a772');
  const geo=land.geometry,pos=geo.attributes.position,index=geo.index;
  for(let i=0;i<(index?.count??pos.count);i+=3){
    const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
    const x=pos.getX(a),y=pos.getY(a),z=pos.getZ(a);
    if(Math.abs(x)>205||Math.abs(z)>165)continue;
    const bx=pos.getX(b)-x,bz=pos.getZ(b)-z,cx=pos.getX(c)-x,cz=pos.getZ(c)-z;
    const by=pos.getY(b)-y,cy=pos.getY(c)-y;
    // Mean retained ancient candidates per square metre, before its patch mask.
    const area=Math.abs(bx*cz-cx*bz)*.5,count=Math.floor(area*1.69+rng());
    for(let k=0;k<count;k++){
      let u=rng(),v=rng();if(u+v>1){u=1-u;v=1-v;}
      const px=x+bx*u+cx*v,h=y+by*u+cy*v,pz=z+bz*u+cz*v;
      const margin=Math.min((205-Math.abs(px))/22,(165-Math.abs(pz))/18);
      if(margin<1&&(margin<=0||rng()>margin))continue;
      if(Math.sin(px*.30+pz*.22)+Math.cos(pz*.19-px*.34)<-.65||!meadow(px,h,pz))continue;
      const high=.055+.14*rng(),w=.10+rng()*.07;
      vertices.push(px,h-.015,pz,px+w,h-.012,pz+.025,px+w*.9,h+high,pz+.05);
      tint.copy(base).multiplyScalar(.72+rng()*.33);
      for(let n=0;n<3;n++)colors.push(tint.r,tint.g,tint.b);
    }
  }
  const blades=new T.BufferGeometry();blades.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  blades.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mesh=new T.Mesh(blades,winterPaint(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'grass'));
  mesh.name='野地亮草';mesh.raycast=()=>{};return mesh;
}
