import * as T from 'three';
import {stripSections} from '../../creek-hamlet/source/paved-strip.js';
import {outsideApron} from './quay-approach.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const oak=0x885b3d,tar=0x54483b,rope=0xb49769,iron=0x484e4a,brass=0xc49f56;
const chalk=0xd8ccac,blue=0x34596b,red=0xae5443;
const stone=[0xb2ab96,0xc4b99e,0xbdb49f],wood=[0xaa8255,0xb69366,0xa7835e];
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,side:T.DoubleSide});

// Merge the fittings into one selectable mesh with vertex-coloured materials,
// as in the authored port catalog. Each berth remains its own building step.
export function dockModel(row,dock){
  const parts=[],joints=[],up=new T.Vector3(0,1,0);
  function joint(start,mode,x,y,z){
    joints.push({start,end:parts.length,mode,pivot:[x,y,z]});
  }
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
    g.setIndex(index);g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();shape(g,0,0,0,col);joint(parts.length-1,'flag',x,y,z);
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
    post(0,.36,0,.64,.52,.75,iron);joint(0,'base',0,0,0);
    for(const z of [-.79,.79]){
      box(-.05,2.18,z,.46,2.8,.26,oak);
      beam([-.87,1.34,z],[.18,4.63,z],.16,wood[2]);
      beam([-.60,2.35,z],[4.65,5.73,0],.14,oak);
      beam([-.03,4.81,z],[4.65,5.73,0],.09,tar);
    }
    beam([-.2,2.68,-1.05],[-.2,2.68,1.05],.12,iron);
    const start=parts.length;for(const z of [-1.02,-.26]){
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
    joint(start,'treadwheel',-.28,2.7,-.63);
    beam([-.28,3.9,-.65],[.05,5.05,0],.039,rope);beam([.05,5.05,0],[4.65,5.86,0],.044,rope);
    post(4.65,5.56,0,.18,.18,.35,brass);
  }
  function quayDerrick(){
    post(0,0,0,1.04,.89,.44,stone[1],10);joint(0,'base',0,0,0);
    post(0,.4,0,.45,.23,6.45,oak,10);
    for(const h of [1.14,2.36,6.40])post(0,h,0,.39-h*.014,.39-h*.014,.15,iron);
    beam([0,1.68,0],[4.65,5.76,0],.22,wood[1]);
    for(const side of [-1,1]){
      beam([0,6.7,side*.20],[4.65,5.76,side*.10],.058,rope);
      beam([-1.25,.23,side*.92],[0,2.55,side*.23],.15,oak);
      box(-.75,.82,side*.83,.25,1.37,.21,tar);
    }
    beam([-.75,1.31,-1.16],[-.75,1.31,1.16],.29,wood[1],12);
    for(const side of [-1,1]){
      beam([-.75,1.31,side*1.17],[-.33,1.76,side*1.17],.066,iron);
      beam([-.33,1.76,side*1.17],[-.33,1.76,side*1.44],.083,wood[1]);
    }
    beam([-.75,1.41,0],[0,6.7,0],.044,rope);
    post(4.65,5.57,0,.16,.16,.32,brass);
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
    const sections=stripSections(dock.access,.97);
    const vertices=[],indices=[],colors=[],tint=new T.Color();
    function face(corners,color){
      for(const polygon of outsideApron(corners)){
        const base=vertices.length/3;tint.setHex(color);
        for(const p of polygon){vertices.push(...p);colors.push(tint.r,tint.g,tint.b);}
        for(let i=1;i+1<polygon.length;i++)indices.push(base,base+i,base+i+1);
      }
    }
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i];
      const height=(p,y)=>[p[0],y,p[1]];
      const l=height(a.left,1.45),r=height(a.right,1.45),L=height(b.left,1.45),R=height(b.right,1.45);
      face([l,L,R,r],wood[i%3]);
      for(const side of ['left','right'])face([height(a[side],1.15),height(b[side],1.15),height(b[side],1.45),height(a[side],1.45)],tar);
      const [x,z]=a.point;
      if(Math.abs(x)>14.2||z< -3.7||z>8.2)post(x,-.47,z,.17,.17,1.63,tar);
    }
    if(vertices.length){
      const g=new T.BufferGeometry();g.setIndex(indices);
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();parts.push(g);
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
  function pitchedRoof(x,y,z,w,d,rise,col){
    for(const side of [-1,1]){
      const panel=new T.BoxGeometry(w,.16,Math.hypot(d/2,rise));
      panel.rotateX(side*Math.atan2(rise,d/2));
      shape(panel,x,y+rise/2,z+side*d/4,col);
    }
    box(x,y+rise,z,w+.1,.17,.19,oak);
  }
  function customs(){
    const w=6.9,h=3.35;
    box(0,.13,0,w,.26,4.4,stone[0]);
    for(const x of [-3.18,0,3.18])for(const z of [-1.9,1.9]){
      box(x,h/2,z,.23,h,.23,tar);
      beam([x,h-.83,z],[x+(x>0?-.75:.75),h-.05,z],.08,oak);
    }
    for(const z of [-1.9,1.9])box(0,h-.13,z,w,.21,.2,oak);
    box(0,1.25,-1.97,w,2.5,.17,chalk);
    for(let i=0;i<3;i++)crate((i-1)*w*.31,.25,-.64,.95+i*.10);
    pitchedRoof(0,h,0,w,5.1,1.35,blue);
  }
  function timberHall(){
    // Long spars lie under an open lean-to. Leave a wide working bay at the front.
    box(0,.12,0,10.2,.24,4.44,stone[1]);
    for(const x of [-4.7,0,4.7]){
      for(const [z,h] of [[-1.77,4.48],[1.82,2.84]])box(x,h/2,z,.27,h,.27,oak);
      beam([x,4.48,-1.95],[x,2.77,2.02],.20,wood[0]);
      beam([x,.35,-1.77],[x,2.2,1.82],.12,wood[0]);
      box(x,.48,.03,.54,.42,3.82,tar);
    }
    for(const z of [-1.77,1.82])box(0,z<0?4.40:2.79,z,10.3,.23,.22,oak);
    for(const x of [-3.52,3.52]){
      const panel=new T.BoxGeometry(3.51,.19,4.69);
      panel.rotateX(Math.atan2(1.71,3.97));shape(panel,x,3.68,0,0x756e55);
      for(const u of [-1.25,1.25])beam([x+u,4.68,-2.06],[x+u,2.84,2.15],.067,oak);
    }
    for(const [z,y] of [[-.92,.91],[-.28,.91],[.36,.91],[1,.91],[-.61,1.45],[.03,1.45],[.67,1.45],[.33,2]]){
      beam([-4.9,y,z],[4.6-Math.abs(z)*.26,y,z],.32,wood[Math.round(y*2)%3],12);
    }
  }
  function clothLoft(){
    const madder=0xa65745,indigo=0x496b87,linen=0xdccbb1;
    function bolt(x,y,z,shade){
      beam([x,y,z-.57],[x,y,z+.57],.23,shade,14);
      beam([x,y,z+.54],[x,y,z+.59],.073,wood[0],12);
    }
    function fabric(x,y,z,width,length,shade){
      const cloth=new T.PlaneGeometry(width,length,12,5),points=cloth.attributes.position;
      for(let i=0;i<points.count;i++){
        const u=points.getX(i)/width+.5,down=.5-points.getY(i)/length;
        const fold=Math.cos(u*Math.PI*5);
        points.setXYZ(i,points.getX(i),points.getY(i)-.065*down*(1-fold),.075*fold+down*.095);
      }
      cloth.computeVertexNormals();shape(cloth,x,y,z,shade);
    }
    box(0,.24,0,9.4,.48,4.34,stone[0]);
    // Open the front bays beneath the loft so the bolts and inspection table can be seen from the quay.
    box(-1.1,2.12,-1.56,6.91,3.53,.77,chalk);
    for(const x of [-4.44,2.23])box(x,2.13,-.14,.21,3.5,3.4,chalk);
    box(-1.1,3.65,-.1,6.91,.52,3.79,chalk);
    for(const x of [-4.43,-2.28,.03,2.29]){
      box(x,2.14,1.83,.18,3.62,.20,tar);
      beam([x,2.86,1.83],[x+(x>0?-.54:.54),3.43,1.83],.078,oak);
    }
    box(-1.08,3.46,1.85,6.94,.20,.27,tar);
    for(const z of [-.53,.96])for(const x of [-3.96,1.81])box(x,.86,z,.19,.77,.19,oak);
    box(-1.08,1.23,.26,6.3,.19,2.1,wood[1]);
    beam([-4.23,2.99,1.12],[1.96,2.99,1.12],.075,oak);
    for(const [x,shade,length] of [[-3.4,madder,1.27],[-2.65,linen,.94],[-1.55,indigo,1.48],[-.72,linen,1.11]]){
      fabric(x,2.98-length/2,1.17,.69,length,shade);
    }
    for(const [x,y,shade] of [[.39,1.57,linen],[.92,1.57,madder],[1.45,1.57,indigo],[.65,1.99,indigo],[1.18,1.99,linen]]){
      bolt(x,y,.77,shade);
    }
    pitchedRoof(-1.1,3.91,-.09,7.25,4.36,1.83,red);
    // Recessed loading door, threshold and working tackle on the hoist tower.
    box(3.31,2.52,-1.5,2.48,4.96,.92,wood[2]);
    for(const x of [2.19,4.44])box(x,2.51,-.24,.22,4.98,3.47,wood[2]);
    box(3.31,1.12,-.24,2.48,2.23,3.46,wood[2]);
    box(3.31,4.67,-.24,2.48,.68,3.46,wood[2]);
    for(const x of [2.27,4.35])box(x,3.32,1.53,.21,2.32,.23,tar);
    box(3.31,2.24,1.55,2.45,.20,.82,oak);
    for(const x of [2.69,3.23,3.77])bolt(x,2.56,.72,linen);
    pitchedRoof(3.31,5.01,-.25,2.88,3.97,1.1,blue);
    beam([3.31,4.83,1.37],[3.31,4.83,3.06],.135,oak);
    beam([3.31,3.86,1.37],[3.31,4.78,2.82],.11,oak);
    beam([3.19,4.67,2.92],[3.43,4.67,2.92],.21,iron,12);
    post(3.31,1.51,2.96,.035,.035,3.11,rope);
    for(const sign of [-1,1])beam([3.31,1.54,2.96],[3.31+sign*.58,1.14,2.96],.035,rope);
    box(3.31,.81,2.96,1.53,.68,.96,linen);
    for(const x of [2.75,3.87])box(x,.81,2.96,.1,.72,1,tar);
  }
  function victualVault(){
    // Barrel vaults face the water. Their open ends show the casks in the bonded store.
    for(const x of [-2.46,2.46]){
      box(x,.13,0,4.78,.26,4.5,stone[0]);
      for(const sign of [-1,1])box(x+sign*2.15,.91,0,.5,1.78,4.46,stone[1]);
      const r=2.17,segments=11;
      for(let j=0;j<segments;j++){
        const a=(j+.5)*Math.PI/segments;
        const g=new T.BoxGeometry(.58,2*r*Math.tan(Math.PI/(segments*2))+.04,4.55);
        g.rotateZ(a);shape(g,x+r*Math.cos(a),1.78+r*Math.sin(a),0,stone[j%3]);
      }
      box(x,1.41,-1.99,4.1,2.72,.25,wood[0]);
      for(const u of [-1.24,0,1.24])cask(x+u,.24,.91);
      cask(x,.24,-.55);
    }
  }
  switch(row.dockModel){
    case 'apron':apron();break;
    case 'navalPier':navalPier();break;
    case 'cargoPier':pier();break;
    case 'watchPost':watchPost();break;
    case 'workPontoon':workPontoon();break;
    case 'cargoCrane':cargoCrane();break;
    case 'quayDerrick':quayDerrick();break;
    case 'sheers':sheers();break;
    case 'navalFlag':signal();break;
    case 'timberHall':timberHall();break;
    case 'clothLoft':clothLoft();break;
    case 'victualVault':victualVault();break;
    case 'customs':customs();break;
    case 'sparStack':
      for(const z of [-1.77,1.77])box(0,.16,z,2.64,.32,.42,tar);
      for(let layer=0;layer<3;layer++)for(let n=0;n<4-layer;n++){
        const x=(n-(3-layer)/2)*.52,y=.59+layer*.44;
        beam([x,y,-2.33+n*.05],[x,y,2.31-layer*.11],.27,wood[(n+layer)%3],10);
      }
      break;
    case 'baleStack':
      for(const [x,y,z] of [[-.68,.47,-.94],[.68,.47,-.94],[-.68,.47,.94],[.68,.47,.94],[0,1.38,.94]]){
        box(x,y,z,1.31,.87,1.78,0xcbb38d);
        for(const off of [-.51,.51])box(x,y,z+off,1.35,.92,.095,oak);
      }
      break;
    case 'barrels':
      for(const x of [-.61,.61])for(const z of [-1.26,0,1.26])cask(x,0,z);
      break;
    case 'capstan':
      post(0,0,0,.85,.77,.19,stone[0]);post(0,.18,0,.51,.32,.73,oak);post(0,.87,0,.52,.49,.24,iron);
      for(let k=0;k<3;k++)box(0,.98,0,2.44,.12,.14,wood[1],k*Math.PI/3);joint(1,'capstan',0,.18,0);
      break;
  }
  const geo=mergeGeometries(parts),offsets=[0];
  for(const p of parts)offsets.push(offsets.at(-1)+p.attributes.position.count);
  geo.userData.joints=joints.map(j=>({...j,start:offsets[j.start],end:offsets[j.end]}));
  for(const g of parts)g.dispose();
  geo.computeBoundingBox();row.size=geo.boundingBox.getSize(new T.Vector3()).toArray();
  return new T.Mesh(geo,material);
}

// The crane's jib sweeps from the ship's hold back to the landing. Lift clear
// of the bulwarks before slewing and lower the sling only when above the deck.
export function workingHoist(crane,reverse,freight){
  const cable=new T.Mesh(new T.CylinderGeometry(.033,.033,1,6),new T.MeshStandardMaterial({color:tar}));
  const sling=new T.Group(),timber=new T.MeshStandardMaterial({color:0xad875d}),band=new T.MeshStandardMaterial({color:iron});
  function piece(geometry,material,x,y,z,angle=0){
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);mesh.rotation.z=angle;mesh.castShadow=true;sling.add(mesh);
  }
  if(freight==='spars'){
    for(const [y,z] of [[-.12,-.16],[-.12,.16],[.13,0]])piece(new T.CylinderGeometry(.16,.19,2.45,9),timber,0,y,z,Math.PI/2);
    for(const x of [-.71,.71])piece(new T.CylinderGeometry(.34,.34,.09,10),cable.material,x,-.04,0,Math.PI/2);
  }else if(freight==='casks'){
    const profile=[[-.47,.32],[-.32,.40],[0,.44],[.32,.4],[.47,.32]];
    piece(new T.LatheGeometry(profile.map(([h,r])=>new T.Vector2(r,h)),12),timber,0,0,0);
    for(const y of [-.28,.27])piece(new T.CylinderGeometry(.42,.42,.07,12),band,0,y,0);
    piece(new T.CylinderGeometry(.32,.32,.035,12),timber,0,.47,0);
  }else{
    const cloth=new T.MeshStandardMaterial({color:0xdac1a2,roughness:1});
    piece(new T.BoxGeometry(1.35,.71,.91),cloth,0,0,0);
    for(const x of [-.39,.39])piece(new T.BoxGeometry(.083,.75,.95),cable.material,x,0,0);
  }
  for(const sign of [-1,1]){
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
    crane.userData.slew=(reverse?1:-1)*swing*Math.PI/2;
    crane.rotation.y=bearing+crane.userData.slew;crane.userData.drumTravel=rise*2.55;
    const y=.51+(1-swing)*.77+2.0*rise,top=5.63;
    sling.position.set(4.65,y,0);cable.position.set(4.65,(top+y+1.02)/2,0);cable.scale.y=top-y-1.02;
  };
}
