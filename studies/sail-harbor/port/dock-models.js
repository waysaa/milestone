import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const oak=0x885b3d,tar=0x54483b,rope=0xb49769,iron=0x484e4a,brass=0xc49f56;
const chalk=0xd8ccac,blue=0x34596b,red=0xae5443;
const stone=[0xb2ab96,0xc4b99e,0xbdb49f],wood=[0xaa8255,0xb69366,0xa7835e];
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,side:T.DoubleSide});

// Merge the fittings into one selectable mesh with vertex-coloured materials,
// as in the authored port catalog. Each berth remains its own building step.
export function dockModel(row,dock){
  const parts=[],up=new T.Vector3(0,1,0);
  function shape(geo,x,y,z,color,rotate=0){
    geo.rotateY(rotate);geo.translate(x,y,z);
    geo.deleteAttribute('uv');
    const rgb=new T.Color(color),colors=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(geo);
  }
  function box(x,y,z,w,h,d,col,angle=0){shape(new T.BoxGeometry(w,h,d),x,y,z,col,angle);}
  function post(x,y,z,r1,r2,h,col,n=10){shape(new T.CylinderGeometry(r2,r1,h,n),x,y+h/2,z,col);}
  function beam(a,b,r,col,n=7){
    const start=new T.Vector3(...a),finish=new T.Vector3(...b),v=finish.clone().sub(start);
    const geo=new T.CylinderGeometry(r,r,v.length(),n);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize()));
    shape(geo,...start.lerp(finish,.5).toArray(),col);
  }
  function banner(x,y,z,w,h,col){
    const points=[];
    for(let i=0;i<=10;i++){
      const t=i/10,sag=.17*Math.sin(t*Math.PI)*h;
      const edge=z+t*.2+Math.sin(t*8)*t*.24;
      points.push(x+w*t,y-sag,edge,x+w*t,y-h*(1-.14*t)-sag,edge+.10*t);
    }
    const g=new T.BufferGeometry(),index=[];
    for(let k=0;k<20;k+=2)index.push(k,k+1,k+2,k+2,k+1,k+3);
    g.setIndex(index);g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();shape(g,0,0,0,col);
  }
  function bollard(x,z,height){
    post(x,height,z,.24,.22,.39,iron);post(x,height+.36,z,.30,.27,.11,iron);
  }
  function crate(x,y,z,w){
    box(x,y+w*.43,z,w,w*.86,w*.82,0xad8250);
    for(const s of [-1,1]){
      box(x+s*w*.34,y+w*.43,z,.10,w*.88,w*.85,tar);
      for(const h of [.09,.76])box(x,y+w*h,z+s*w*.414,w,.09,.07,oak);
      beam([x-w*.4,y+.12,z+s*w*.42],[x+w*.4,y+w*.75,z+s*w*.42],.066,wood[1]);
    }
  }
  function cask(x,y,z){
    const ring=[[0,.40],[.17,.49],[.6,.54],[1.04,.48],[1.18,.40]];
    shape(new T.LatheGeometry(ring.map(([h,r])=>new T.Vector2(r,h)),12),x,y,z,oak);
    post(x,y+1.15,z,.40,.40,.04,wood[0],12);
    for(const h of [.16,.6,1.02])post(x,y+h,z,h===.6?.55:.49,h===.6?.55:.49,.075,iron,12);
  }
  function pier(){
    const len=dock.armLength;
    // Pegged timber decking with closely spaced piles, cross bracing and a contrasting wale.
    box(0,.97,len/2,3.91,.65,len,tar);
    for(let z=.25,i=0;z<len;z+=.5,i++)box(0,1.34,z,4,.16,.49,wood[(i*7+Math.floor(i/5))%3]);
    for(const sign of [-1,1]){
      box(sign*2,1.18,len/2,.13,.24,len,oak);
      for(let z=.55;z<len;z+=4.1){
        post(sign*1.83,-1,z,.24,.21,2.63,tar);
        post(sign*1.83,1.53,z,.24,.24,.16,wood[2]);
        if(z+4.1<len)beam([sign*1.82,-.25,z],[sign*1.82,1.03,z+4.1],.12,oak);
      }
      for(const t of [.21,.76,.95])bollard(sign*1.48,len*t,1.42);
    }
  }
  function navalPier(){
    const len=dock.armLength;
    box(0,.04,len/2,3.9,2.45,len,0x969684);
    for(const sign of [-1,1]){
      for(let j=0;j<16;j++){
        const z=(j+.5)*len/16;
        box(sign*1.97,.76,z,.11,.54,len/16-.05,stone[(j+1)%3]);
        box(sign*2.02,1.24,z,.38,.34,len/16-.04,stone[j%3]);
        if(j%2===0){
          post(sign*2.12,-.74,z,.18,.17,2.24,tar);
          post(sign*2.12,1.19,z,.19,.19,.10,rope);
        }
      }
      for(const t of [.21,.76,.95])bollard(sign*1.48,len*t,1.42);
    }
    for(let j=0;j<28;j++)box(0,1.33,(j+.5)*len/28,3.7,.18,len/28-.013,stone[Math.floor(j/3)%3]);
    for(const z of [3.7,11.2,24.3]){
      box(1.92,.72,z,.10,.64,.88,oak);
      for(let n=0;n<4;n++)box(2.05,.35+n*.23,z,.24,.11,.65,wood[1]);
    }
  }
  function watchPost(){
    post(0,0,0,2.04,1.78,.49,stone[1],8);
    post(0,.45,0,1.76,1.49,3.72,stone[0],8);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      box(1.46*Math.sin(a),2.66,1.46*Math.cos(a),.30,1,.18,tar,a);
    }
    post(0,4.1,0,1.66,1.73,.29,stone[2],8);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      post(1.48*Math.cos(a),4.38,1.48*Math.sin(a),.095,.082,1.68,oak);
    }
    post(0,6.04,0,1.97,.38,1.28,blue,8);post(0,7.29,0,.10,.07,1.72,oak);
    banner(.07,8.96,0,1.85,.72,red);
  }
  function cargoCrane(){
    post(0,0,0,1.09,.92,.39,stone[0],12);
    post(0,.36,0,.64,.52,.75,iron);
    for(const z of [-.79,.79]){
      box(-.05,2.18,z,.46,2.8,.26,oak);
      beam([-.87,1.34,z],[.18,4.63,z],.16,wood[2]);
      beam([-.60,2.35,z],[4.65,5.73,0],.14,oak);
      beam([-.03,4.81,z],[4.65,5.73,0],.09,tar);
    }
    beam([-.2,2.68,-1.05],[-.2,2.68,1.05],.12,iron);
    for(const z of [-1.02,-.26]){
      const wheel=new T.TorusGeometry(1.37,.106,6,24);
      shape(wheel,-.28,2.70,z,wood[1]);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        beam([-.28,2.70,z],[-.28+1.33*Math.cos(a),2.70+1.33*Math.sin(a),z],.07,oak);
      }
    }
    for(let i=0;i<21;i++){
      const a=i*2*Math.PI/21;
      const tread=new T.BoxGeometry(.29,.09,.86);tread.rotateZ(a-Math.PI/2);
      shape(tread,-.28+1.35*Math.cos(a),2.7+1.35*Math.sin(a),-.63,wood[i%3]);
    }
    beam([-.28,3.9,-.65],[.05,5.05,0],.039,rope);beam([.05,5.05,0],[4.65,5.86,0],.044,rope);
    post(4.65,5.56,0,.18,.18,.35,brass);
  }
  function workPontoon(){
    box(0,.85,4.62,24,.73,3.4,tar);
    for(let k=0;k<48;k++)box(-11.75+k*.5,1.24,4.62,.49,.16,3.45,wood[k%3]);
    for(const x of [-10.7,-4.2,1.4,8.3]){
      for(const z of [3.06,6.14])post(x,-.63,z,.17,.16,2.26,tar);
    }
    for(const x of [-6.5,5.8]){
      const len=x<0?8:11;
      for(const sign of [-1,1])bollard(x+sign*len*.33,5.81,1.32);
    }
    for(let n=0;n<9;n++)box(9.1,1.40-n*.018,.03+n*.36,1.72,.16,.36,wood[n%3]);
  }
  function apron(){
    const length=28;
    box(0,.23,2.25,length,2.16,11.5,dock.naval?0x999a8c:0xaaa087);
    for(let course=0;course<3;course++){
      const w=length/12;
      for(let j=0;j<12;j++)box(-14+(j+.5)*w,.16+course*.40,8.03,w-.043,.367,.17,stone[(j+course*2)%3]);
    }
    for(let i=0;i<14;i++)box(-13+i*2,1.36,2.25,1.99,.12,11.48,stone[(Math.floor(i/3)+i)%3]);
    for(const x of [-12,-5,1,5,12])bollard(x,7.45,1.42);
    for(let j=1;j<dock.access.length;j++){
      const [ax,az]=dock.access[j-1],[bx,bz]=dock.access[j];
      const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
      box((ax+bx)/2,1.28,(az+bz)/2,1.94,.28,len+.16,wood[j%3],Math.atan2(dx,dz));
      post(ax,-.47,az,.17,.17,1.63,tar);
    }
  }
  function sheers(){
    for(const side of [-1,1]){
      beam([side*1.55,0,-2.2],[0,8.2,1.85],.23,oak);
      beam([side*1.45,0,3],[0,7.72,1.7],.049,rope);
      beam([side*1.42,0,-2.8],[0,7.9,1.85],.048,rope);
    }
    for(const h of [7.5,7.68,7.86])post(0,h,1.6,.32,.32,.11,rope);
    beam([0,7.95,1.87],[0,2.45,1.87],.05,tar);
    post(0,2.22,1.87,.22,.20,.38,brass);box(0,2,1.87,.2,.22,.43,iron);
  }
  function signal(){
    post(0,0,0,.72,.64,.53,stone[1]);post(0,.48,0,.19,.085,9.15,oak);
    beam([-2.75,6.8,0],[2.75,6.8,0],.095,oak);
    for(const s of [-1,1]){
      beam([s*1.26,.15,.50],[0,7.7,0],.034,rope);
      beam([s*2.60,6.80,0],[0,8.7,0],.035,rope);
    }
    banner(.08,9.48,.05,3.4,1.43,blue);
    for(let i=0;i<5;i++)banner(-2.60+i*1.13,6.71,.04,.75,1.1,[red,chalk,blue,brass,chalk][i]);
  }
  function warehouse(customs){
    const w=customs?6.9:10.4,d=4.4,h=customs?3.35:3.55;
    box(0,.13,0,w,.26,d,stone[0]);
    for(const x of [-w*.46,0,w*.46])for(const z of [-1.9,1.9]){
      box(x,h/2,z,.23,h,.23,tar);
      beam([x,h-.83,z],[x+(x>0?-.75:.75),h-.05,z],.08,oak);
    }
    for(const z of [-1.9,1.9])box(0,h-.13,z,w,.21,.2,oak);
    box(0,1.25,-1.97,w,2.5,.17,customs?chalk:wood[2]);
    for(let i=0;i<3;i++)crate((i-1)*w*.31,.25,-.64,.95+i*.10);
    for(const side of [-1,1]){
      const length=Math.hypot(d/2+.35,1.35);
      for(let i=0;i<12;i++){
        const g=new T.BoxGeometry(w/12+.016,.13,length);
        g.rotateX(side*Math.atan2(1.35,d/2+.35));
        shape(g,(-5.5+i)*w/12,h+.68,side*(d/2+.35)/2,customs?blue:i%3===1?chalk:red);
      }
    }
    box(0,h+1.37,0,w+.12,.17,.19,customs?iron:oak);
  }
  switch(row.dockModel){
    case 'apron':apron();break;
    case 'navalPier':navalPier();break;
    case 'cargoPier':pier();break;
    case 'watchPost':watchPost();break;
    case 'workPontoon':workPontoon();break;
    case 'cargoCrane':cargoCrane();break;
    case 'sheers':sheers();break;
    case 'navalFlag':signal();break;
    case 'transitShed':warehouse(false);break;
    case 'customs':warehouse(true);break;
    case 'crates':
      for(const x of [-.72,.72])for(const z of [-1.43,0,1.43])crate(x,0,z,1.35);
      crate(.72,1.16,0,1.23);crate(.72,1.16,1.44,1.23);break;
    case 'barrels':
      for(const x of [-.61,.61])for(const z of [-1.26,0,1.26])cask(x,0,z);
      break;
    case 'capstan':
      post(0,0,0,.85,.77,.19,stone[0]);post(0,.18,0,.51,.32,.73,oak);post(0,.87,0,.52,.49,.24,iron);
      for(let k=0;k<3;k++)box(0,.98,0,2.44,.12,.14,wood[1],k*Math.PI/3);
      break;
  }
  const geo=mergeGeometries(parts);
  for(const g of parts)g.dispose();
  geo.computeBoundingBox();row.size=geo.boundingBox.getSize(new T.Vector3()).toArray();
  return new T.Mesh(geo,material);
}

// The crane's jib sweeps from the ship's hold back to the landing. Lift clear
// of the bulwarks before slewing and lower the sling only when above the deck.
export function workingHoist(crane,reverse){
  const cable=new T.Mesh(new T.CylinderGeometry(.033,.033,1,6),new T.MeshStandardMaterial({color:tar}));
  const sling=new T.Group(),timber=new T.MeshStandardMaterial({color:0xad875d}),band=new T.MeshStandardMaterial({color:iron});
  const load=new T.Mesh(new T.BoxGeometry(1.04,.81,.85),timber);
  load.castShadow=true;sling.add(load);
  for(const sign of [-1,1]){
    const strap=new T.Mesh(new T.BoxGeometry(.088,.84,.87),band);strap.position.x=sign*.32;sling.add(strap);
    const cord=new T.Mesh(new T.CylinderGeometry(.033,.033,.71,6),cable.material);
    cord.position.set(sign*.16,.69,0);cord.rotation.z=sign*.48;sling.add(cord);
  }
  crane.add(cable,sling);
  const bearing=crane.rotation.y;
  return (t,working)=>{
    const p=working?(t/22+(reverse?.42:0))%1:.49;
    sling.visible=working;
    const swing=T.MathUtils.smoothstep(p,.18,.38)-T.MathUtils.smoothstep(p,.68,.88);
    const rise=T.MathUtils.smoothstep(p,0,.16)-T.MathUtils.smoothstep(p,.40,.48)+
      T.MathUtils.smoothstep(p,.50,.66)-T.MathUtils.smoothstep(p,.90,.99);
    crane.rotation.y=bearing+(reverse?1:-1)*swing*Math.PI/2;
    const y=.51+(1-swing)*.77+2.0*rise,top=5.63;
    sling.position.set(4.65,y,0);cable.position.set(4.65,(top+y+1.02)/2,0);cable.scale.y=top-y-1.02;
  };
}
