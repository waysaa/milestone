import * as T from 'three';
import {facade,cap,ring,vec} from './mesh.js';
import {elevation} from './elevations.js';
import {tree} from './planting.js';

const limestone='#d9c3a2',bronze='#997846',zinc='#536b77',brick='#a36750';
const slate=new T.MeshStandardMaterial({color:'#536574',roughness:.60,metalness:.18});
const patina=new T.MeshStandardMaterial({color:'#61877e',roughness:.52,metalness:.32});
const masonry=new T.MeshStandardMaterial({color:limestone,roughness:.84});
const taper=new T.ConeGeometry(1,1,8),hopper=new T.ConeGeometry(1,1,24).rotateZ(Math.PI);
const roofBox=new T.BoxGeometry(1,1,1);
const archShape=new T.Shape();
archShape.moveTo(-.5,0);archShape.lineTo(-.5,1);archShape.lineTo(.5,1);archShape.lineTo(.5,0);
archShape.quadraticCurveTo(.34,.88,0,.88);archShape.quadraticCurveTo(-.34,.88,-.5,0);
const arcadeArch=new T.ExtrudeGeometry(archShape,{depth:1,bevelEnabled:false,curveSegments:9}).translate(0,0,-.5);
function deck(m,outline,y,material,thickness){
  facade(m,material,outline,outline,y-thickness,y);cap(m,outline,y,material);
}
function forecourt(m,x,z,w,d){
  m.box(x,.50,z,w,.14,d,'#c2b8a4');
  for(let i=-2;i<=2;i++)m.box(x+i*w/5.35,.586,z,.065,.025,d,'#a89d8d');
}
export function exchangeTower(m,mats,x,z,w,d,h){
  // An old maritime exchange: striated limestone piers, bronze lantern,
  // tapering stepped roof and a deep public entrance facing the waterfront.
  const stops=[[0,1.20,1.12],[.16,1.02,.99],[.68,.86,.84],[.83,.68,.65],[.92,.42,.46]];
  for(let k=0;k<stops.length;k++){
    const [from,sx,sz]=stops[k],base=.56+h*from,top=.56+h*(stops[k+1]?.[0]??1);
    const bw=w*sx,bd=d*sz,outline=ring(x,z,bw,bd,.115);
    elevation(m,mats.glass[k===0?1:3],outline,outline,base,top-.26);deck(m,outline,top,masonry,.27);
    for(const side of [-1,1]){
      for(const dx of [-.32,0,.32]){
        const pier=dx===0?.46:.30;
        m.box(x+dx*bw,(base+top)/2,z+side*bd*.5,pier,top-base,.42,limestone);
        m.box(x+dx*bw,(base+top)/2,z+side*(bd*.5+.22),pier*.40,top-base-.17,.095,bronze);
      }
      for(const dz of [-.27,.27])m.box(x+side*bw*.5,(base+top)/2,z+bd*dz,.46,top-base,.38,limestone);
    }
  }
  const y=.56+h,foot=ring(x,z,w*.45,d*.48,.22),summit=ring(x,z,w*.14,d*.15,.23);
  facade(m,patina,foot,summit,y,y+3.55);cap(m,summit,y+3.55,patina);
  m.column(x,y+4.78,z,.14,2.63,bronze);m.instance(taper,x,y+6.85,z,.15,1.8,.15,bronze);
  const front=z+d*.56;
  forecourt(m,x,front+1.1,w*.91,2.72);
  m.box(x,2.09,front+.10,3,2.97,.28,'#4c5d60');
  for(const s of [-1,1]){
    m.box(x+s*1.61,2.13,front+.23,.39,3.14,.48,limestone);
    m.column(x+s*2.55,1.83,front+.97,.12,2.49,bronze);
    m.oval(x+s*2.55,3.16,front+.97,.28,.34,.28,'#e6d4a3');
  }
  for(let i=0;i<3;i++)m.box(x,3.72+i*.20,front+.40-i*.12,4.20-i*.39,.26,.96-i*.12,limestone);
}

// The perimeter block has an occupied mansard, a chamfered shop corner, open
// arcades on the street and a small paved court in its lee.
export function boulevardArcade(m,mats,x,z,w,d,index){
  const bw=w*.76,bd=d*.51,cz=z-d*.09,y=3.72,upper=10.12+(index%2)*1.1;
  const outline=ring(x,cz,bw,bd,.13),shops=ring(x,cz-.3,bw-1.75,bd-1.65,.11);
  elevation(m,mats.glass[3],shops,shops,.56,y);
  elevation(m,mats.home[index%2?0:1],outline,outline,y,upper);
  deck(m,outline,y+.03,masonry,.32);
  const eaves=ring(x,cz,bw+.52,bd+.52,.13),ridge=ring(x,cz,bw-2.16,bd-2.56,.14);
  deck(m,eaves,upper+.28,masonry,.28);facade(m,slate,eaves,ridge,upper+.29,upper+2.95);cap(m,ridge,upper+2.95,slate);
  const rw=bw-2.16,rd=bd-2.56,roofY=upper+2.95;
  // Rolled zinc seams and a ridge skylight break up the roof at bird's-eye scale.
  for(let j=-4;j<=4;j++)m.box(x+j*rw*.094,roofY+.039,cz,.068,.074,rd*.84,'#778791');
  m.box(x,roofY+.22,cz-.5,rw*.35,.42,1.53,'#6e8d92');
  for(let j=-2;j<=2;j++)m.box(x+j*rw*.075,roofY+.46,cz-.50,.085,.095,1.65,'#b7b5a5');
  const front=cz+bd/2;
  forecourt(m,x,front+.83,bw+1.1,2.77);
  for(const side of [-1,1]){
    const fz=cz+side*bd/2;
    for(let i=-2;i<=2;i++){
      const px=x+i*bw*.158;
      m.box(px,1.99,fz,.40,2.97,.47,limestone);m.box(px,.74,fz,.61,.36,.64,'#b3a58e');
      m.box(px,3.15,fz,.65,.23,.61,limestone);
      if(i<2)m.instance(arcadeArch,px+bw*.079,3.10,fz,bw*.158,.63,.43,limestone);
      // French windows open onto individually supported iron balconies.
      m.box(px,6.42,fz+side*.39,2.14,.20,.94,limestone);
      for(const dx of [-.95,-.50,0,.50,.95])m.box(px+dx,6.84,fz+side*.83,.067,.71,.075,zinc);
      m.box(px,7.23,fz+side*.83,2.04,.09,.12,zinc);
      const az=fz-side*.35;
      m.box(px,upper+1.22,az,1.47,1.78,1.22,limestone);
      m.box(px,upper+1.26,az+side*.62,.93,1.20,.09,'#56717c');
      m.box(px,upper+1.26,az+side*.68,.08,1.22,.10,limestone);
      m.box(px,upper+2.16,az,1.79,.22,1.53,zinc);
    }
  }
  for(const s of [-1,1]){
    m.box(x+s*bw*.33,upper+3.26,cz-.6,.81,1.68,.87,brick);
    m.box(x+s*bw*.33,upper+4.15,cz-.6,.99,.20,1.03,limestone);
    m.box(x+s*bw*.21,2.85,front-.36,3.05,.20,1.59,s>0?'#985848':'#547e70');
    tree(m,x+s*w*.33,z+d*.345,.78,.55);
  }
}
function loadingBays(m,x,z,w,n){
  m.box(x,.76,z+.70,w,.68,1.8,'#9b9a8d');
  for(let i=0;i<n;i++){
    const px=x+(i-(n-1)/2)*w/n;
    m.box(px,2.44,z,2.61,2.79,.18,'#586c6d');
    for(let k=0;k<6;k++)m.box(px,1.29+k*.44,z+.12,2.46,.064,.08,'#83908a');
    for(const s of [-1,1])m.column(px+s*1.46,1.54,z+.67,.093,1.34,'#c9a644');
  }
}
// Three waterfront trades use the same serviced parcels and loading roads.
export function dockWorks(m,mats,x,z,w,d,ix,iz){
  m.ground(x,.22,z,w+2,.42,d+3,'#9b9f94');m.ground(x,.46,z,w+1.50,.08,d+2.53,'#b3b2a6');
  const base=.52;
  if(iz===0 && ix===1){
    // Concrete grain cells and their elevator headhouse have a common conveyor.
    const cz=z-1;
    for(const dx of [-4.3,0,4.3])for(const dz of [-2.04,2.04]){
      const cx=x+dx,zz=cz+dz,high=8.5;
      m.instance(hopper,cx,2.54,zz,1.97,2.02,1.97,'#a09c88');m.column(cx,high*.5+3.46,zz,1.97,high,'#c8bfab');
      m.instance(taper,cx,12.5,zz,2.03,1.10,2.03,'#849593');
      for(const s of [-1,1])m.column(cx+s*1.41,1.62,zz,.23,2.2,'#898c81');
      for(const h of [3.55,7.65,11.45])m.column(cx,h,zz,1.99,.13,'#aea997');
    }
    m.box(x,12.95,cz,14.8,1.13,1.41,'#83918c');
    m.box(x-8.19,7.74,cz,2.45,14.42,3.55,'#b18968');
    m.box(x-8.19,13.8,cz,2.51,1.61,3.63,'#5b7376');m.box(x-8.19,15.1,cz,2.86,.39,3.87,'#71867e');
  }else if(iz===1){
    const depth=d*.81,roof=5.05;
    const walls=ring(x,z-.55,w*.94,depth,.012);
    elevation(m,mats.home[2],walls,walls,base,roof);
    for(let j=0;j<4;j++){
      const width=w*.94/4,cx=x+(j-1.5)*width,rise=2.06;
      const tilt=new T.Quaternion().setFromAxisAngle(vec(0,0,1),Math.atan2(rise,width));
      m.instance(roofBox,cx,roof+rise*.50,z-.55,Math.hypot(width,rise),.21,depth+.38,ix?'#67867c':'#72939a',0,tilt);
      m.box(cx+width*.49,roof+rise*.49,z-.55,.12,rise,depth,'#82a1ac');
      for(const dz of [-.38,0,.38])m.box(cx+width*.50,roof+rise*.49,z-.55+dz*depth,.17,rise,.125,limestone);
      for(const side of [-1,1]){
        const zz=z-.55+side*depth/2;
        const g=new T.BufferGeometry().setFromPoints([vec(cx-width/2,roof,zz),vec(cx+width/2,roof+rise,zz),vec(cx+width/2,roof,zz)]);
        if(side>0)g.setIndex([2,1,0]);else g.setIndex([0,1,2]);
        g.computeVertexNormals();m.surface(g,gableSteel);
      }
    }
    loadingBays(m,x,z-.55+depth/2+.07,w*.72,3);
  }else{
    const cz=z-.58,bw=w*(ix?.84:.90),bd=d*.81,h=iz===2?4.5:6.35;
    m.box(x,base+h/2,cz,bw,h,bd,ix?'#a88b70':'#c4c2ac');
    for(let j=0;j<9;j++)m.box(x-bw*.48+j*bw*.12,base+h/2,cz,.14,h,bd+.12,'#959e95');
    m.box(x,h+.67,cz,bw+.57,.3,bd+.43,'#7e908c');
    for(let k=-3;k<=3;k++)m.box(x+k*bw*.132,h+.87,cz,.089,.125,bd+.44,'#a5afa2');
    if(iz===0){
      for(const s of [-1,1]){m.box(x+s*3.53,h+1.32,cz,5.75,.81,2.57,'#798b8e');m.box(x+s*3.53,h+1.80,cz,6.05,.19,2.88,'#bdc5b7');}
    }else{
      for(const s of [-1,1]){
        m.box(x+s*4,h+1.26,cz,3.2,1.03,2.36,'#acb4a9');m.column(x+s*4,h+1.83,cz,.88,.14,'#65797a');
        for(let k=-2;k<=2;k++)m.box(x+s*4+k*.30,h+1.924,cz,.065,.044,1.33,'#9ba9a0');
      }
    }
    loadingBays(m,x,cz+bd/2+.09,bw*.83,3);
    m.box(x,4.34,cz+bd/2+.68,bw*.87,.22,1.72,ix?'#956957':'#708c8b');
  }
}
const gableSteel=new T.MeshStandardMaterial({color:'#a78c76',roughness:.79});

export function warehouseWedge(m,mats,x,z,w,d){
  // A rounded masonry prow leaves a triangular coffee terrace on the corner.
  const outline=(scale)=>[[-.39,-.30],[-.40,.26],[-.31,.32],[-.20,.32],[.34,-.07],
    [.40,-.13],[.41,-.20],[.38,-.26],[.31,-.30]].map(([u,v])=>[x+w*u*scale,z+d*v*scale]);
  const foot=outline(1),y=12.18;
  elevation(m,mats.glass[3],foot,foot,.56,3.55);deck(m,outline(1.025),3.83,patina,.28);
  elevation(m,mats.home[2],foot,foot,3.83,y);deck(m,outline(1.02),y+.22,masonry,.25);
  const inset=outline(.85);
  elevation(m,mats.glass[2],inset,inset,y+.22,y+2.25);deck(m,inset,y+2.46,patina,.22);
  m.box(x-w*.18,y+2.72,z-d*.07,4.9,.52,2.4,'#869592');
  for(let k=-2;k<=2;k++)m.box(x-w*.18+k*.85,y+3.01,z-d*.07,.10,.10,2.56,limestone);
  const [ax,az]=foot[3],[bx,bz]=foot[4],dx=bx-ax,dz=bz-az,ang=Math.atan2(-dz,dx),len=Math.hypot(dx,dz);
  const nx=-dz/len,nz=dx/len;
  for(let k=0;k<7;k++){
    const t=(k+.5)/7,px=ax+t*dx,pz=az+t*dz;
    m.box(px,7.76,pz,.27,8.13,.39,brick,ang);
    m.box(px,3.19,pz,.28,1.08,.47,limestone,ang);
    m.box(px+nx*.55,3.03,pz+nz*.55,len/7-.12,.18,1.41,k%3===0?'#9e7b53':'#587f75',ang);
  }
  const tx=x+w*.19,tz=z+d*.24;
  forecourt(m,tx,tz,w*.34,d*.22);
  for(const s of [-1,1]){
    const px=tx+s*2.18;
    m.column(px,1.06,tz,.12,.98,zinc);m.column(px,1.58,tz,.93,.12,limestone);
    m.column(px,2.11,tz,.07,1.65,bronze);m.instance(taper,px,3.07,tz,1.49,.69,1.49,s<0?'#b78158':'#799a89');
    for(const side of [-1,1])m.box(px,1.02,tz+side*1.19,.63,.77,.55,'#a77b56');
  }
  tree(m,x+w*.37,z+d*.32,.81,.54);tree(m,x-w*.42,z-d*.34,.73,.54);
}
