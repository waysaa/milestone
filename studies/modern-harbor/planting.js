import * as T from 'three';
import {vec,generator} from './mesh.js';
const foliage=['#569642','#79ab39','#82b94a','#418e51','#70ad52','#5a9d44','#a3bb41'];
const rand=generator(381);
const sample=a=>a[Math.floor(rand()*a.length)];
export function tree(m,x,z,size=1,y=0){
  m.column(x,y+1.5*size,z,.25*size,3*size,'#756f56');
  const c=sample(foliage),wide=.81+rand()*.44,top=2.9+rand()*.8;
  const leaf=new T.Color(c),angle=rand()*6;
  for(let i=0;i<4;i++){
    const a=angle+i*1.57,r=size*(i===3?.28:.83);
    const color=leaf.clone().offsetHSL((rand()-.5)*.022,0,(rand()-.45)*.046);
    m.oval(x+Math.cos(a)*r,y+(top+(i===3?.92:rand()*.37))*size,z+Math.sin(a)*r,1.44*size*wide,(1.36+rand()*.42)*size,1.52*size*wide,color,a);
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
    const color=new T.Color(['#68ad40','#40934a','#8abc41','#51a24f'][leaf%4]);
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
