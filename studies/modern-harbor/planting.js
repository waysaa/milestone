import * as T from 'three';
import {vec,generator} from './mesh.js';
const foliage=['#608454','#799554','#769c63','#528565','#95a260','#639267','#8f9b55'];
let rand=generator(381);
export function withPlantSeed(seed,build){
  const previous=rand;rand=generator(seed);
  try{return build();}finally{rand=previous;}
}
function crown(seed){
  const g=new T.IcosahedronGeometry(1,2),p=g.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const clusters=Math.sin(x*6.4+seed)*Math.cos(z*7.3-y*3.4)+Math.sin(y*8.7+z*3.4+seed)*.6;
    const r=1+.105*clusters,shade=.80+.16*y+.14*clusters;
    p.setXYZ(i,x*r,y*r,z*r);colors.push(shade*(1+.05*y),shade,shade*(1-.06*y));
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
const crowns=[crown(1.7),crown(4.6),crown(8.2)];
export function tree(m,x,z,size=1,y=0){
  const variety=rand(),angle=rand()*Math.PI*2,wide=.88+.25*rand();
  const c=foliage[Math.floor(rand()*foliage.length)],s=size;
  m.column(x,y+1.36*s,z,.155*s,2.72*s,'#776d59');
  if(variety<.19){
    // Narrow upright crowns leave light between the buildings on smaller lots.
    m.instance(crowns[0],x,y+3.12*s,z,1.00*s,2.17*s,.92*s,'#547861',angle);
    m.instance(crowns[1],x+.14*s,y+4.56*s,z,.68*s,1.29*s,.65*s,'#688664',angle+.7);
    return;
  }
  const umbrella=variety>.74,top=umbrella?3.75:3.12,lift=umbrella?.81:1.26;
  for(let i=0;i<4;i++){
    const theta=angle+i*2.39,r=(i===3?.19:.92)*s*wide;
    const px=x+Math.cos(theta)*r,pz=z+Math.sin(theta)*r,py=y+(top+(i===3?.87:rand()*.41))*s;
    if(i!==3)m.beam(vec(x,y+1.81*s,z),vec(px,py-.43*s,pz),.135*s,'#776d59');
    m.instance(crowns[i%3],px,py,pz,(1.29+rand()*.27)*s*wide,lift*s,(1.27+rand()*.30)*s*wide,c,theta);
  }
}
const palmTrunk=new T.CylinderGeometry(.82,1,1,8);
const frondMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82});
export function palm(m,x,z,size=1,y=0,angle=0){
  const top=vec(x+.42*size,y+5.3*size,z+.16*size),foot=vec(x,y,z);
  const dir=top.clone().sub(foot),q=new T.Quaternion().setFromUnitVectors(vec(0,1,0),dir.clone().normalize());
  m.instance(palmTrunk,(top.x+x)/2,(top.y+y)/2,(top.z+z)/2,.23*size,dir.length(),.23*size,'#aa8954',0,q);
  const p=[],uv=[],colors=[];
  for(let leaf=0;leaf<10;leaf++){
    const a=angle+leaf*2.40,len=(2.55+(leaf%3)*.38)*size;
    const color=new T.Color(['#759753','#59845a','#8d9d58','#659361'][leaf%4]);
    const point=(t,side,raised)=>{
      const w=Math.sin(t*Math.PI)**.8*.47*size*side;
      return [top.x+Math.cos(a)*len*t-Math.sin(a)*w,top.y+size*(1.75*Math.sin(t*Math.PI)-1.20*t+.14*raised),top.z+Math.sin(a)*len*t+Math.cos(a)*w];
    };
    for(let j=0;j<7;j++)for(const side of [-1,1]){
      const a0=j/7,b=(j+1)/7;
      for(const v of [point(a0,0,1),point(b,0,1),point(b,side,0),point(a0,0,1),point(b,side,0),point(a0,side,0)]){
        p.push(...v);uv.push(0,0);const k=side<0?.84:1;colors.push(color.r*k,color.g*k,color.b*k);
      }
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();m.surface(g,frondMat);
}
