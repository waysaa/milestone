import {exchangeTower,boulevardArcade,dockWorks,warehouseWedge} from './harbor-blocks.js';
import {elevation} from './elevations.js';
import * as T from 'three';
import {cap,facade,ring,vec,generator} from './mesh.js';

import {avenues,streets,portAvenues,portStreets,lakeBlock,southBlocks} from './island-plan.js';
import {tree,palm} from './planting.js';
import {parcelClear} from './street-clearance.js';
import {airportRoad,quayRoad,gardenRoad} from './regional-routes.js';
import {blockMeshes,transformedMeshes} from './survey.js';
import {mewsHouse,brickCourt,oceanFlats,workshopLofts} from './city-architecture.js';
import {civicBlock} from './civic.js';
import {roofColors} from './materials.js';

let rand=generator(381);
export function withCitySeed(seed,build){
  const previous=rand;rand=generator(seed);
  try{return build();}finally{rand=previous;}
}
const sample=a=>a[Math.floor(rand()*a.length)];
function lawn(m,x,z,w,d){
  m.ground(x,.27,z,w,.36,d,'#e0d59e');m.ground(x,.49,z,w-.8,.12,d-.8,sample(['#a2b583','#aeba90','#99af79']));
}
function hvac(m,x,y,z,s){
  m.box(x,y+.38,z,s*1.4,.75,s,'#9ba6a8');m.column(x,y+.8,z,s*.34,.13,'#637e82');
}
function body(m,mat,x,z,w,d,b,h,clip=.07){
  const outline=ring(x,z,w,d,clip);elevation(m,mat,outline,outline,b,b+h);return outline;
}
function skyline(m,mats,x,z,w,d,h,kind,index){
  const mat=mats.glass[index%6],trim=['#e4dfcb','#b0c5c7','#c3cace','#dfb28e'][index%4];
  const base=2.6+rand()*2.5;
  let shape=body(m,mats.glass[(index+1)%6],x,z,w+2,d+2,.28,base);cap(m,shape,base+.28,mats.roofs[1]);
  const initial=kind===2?Array.from({length:28},(_,i)=>{const a=-i*Math.PI/14;return [x+Math.cos(a)*w*.52,z+Math.sin(a)*d*.52];}):ring(x,z,w,d,kind===1?.20:.065);
  let prev=initial,bottom=base+.32;
  const stages=kind===0?4:kind===1?6:kind===2?9:3;
  for(let i=1;i<=stages;i++){
    const t=i/stages,level=base+(h-base)*t;
    let factor=1,dx=0,dz=0;
    if(kind===1){factor=1-.33*t*t;dx=t*t*w*.12;}
    if(kind===2){factor=1-.22*t*t;dz=-t*t*d*.12;}
    if(kind===3){factor=1-.09*(i-1);dx=(i-1)*w*.043;}
    const next=initial.map(([px,pz])=>[x+(px-x)*factor+dx,z+(pz-z)*factor+dz]);
    const start=kind===3?next:prev;
    elevation(m,mat,start,next,bottom,level);
    const rim=next.map(([px,pz])=>[x+(px-x)*1.024,z+(pz-z)*1.024]);
    facade(m,mats.roofs[index%4],rim,rim,level-.33,level);cap(m,rim,level+.015,mats.roofs[index%4]);
    prev=next;bottom=level;
  }
  if(kind===1||kind===0){
    for(let j=1;j<initial.length;j+=2){
      const [ax,az]=initial[j],[bx,bz]=prev[j];
      m.beam(vec(ax,base,az),vec(bx,h,bz),kind===1?.30:.21,trim);
    }
  }
  if(kind===0){
    // Exposed chevrons change direction at each transfer floor.
    for(const side of [-1,1])for(let level=0;level<4;level++){
      const y0=base+(h-base)*level/4,y1=base+(h-base)*(level+1)/4;
      for(const dx of [-1,1])m.beam(vec(x+(level%2?0:dx*w*.40),y0,z+side*(d/2+.13)),vec(x+(level%2?dx*w*.40:0),y1,z+side*(d/2+.13)),.34,'#d5dfe0');
    }
  }else if(kind===2){
    for(let y=base+2.7;y<h-1;y+=3.15){
      const t=(y-base)/(h-base),f=1-.22*t*t;
      const pts=initial.map(([px,pz])=>[x+(px-x)*(f+.043),z+(pz-z)*(f+.043)-t*t*d*.12]);
      facade(m,mats.roofs[0],pts,pts,y,y+.23);
    }
  }else if(kind===3){
    for(const side of [-1,1])for(const dx of [-.29,0,.29]){
      m.box(x+w*dx,base+(h-base)*.47,z+side*d*.48,.28,h*.87,.33,'#bdab8e');
    }
  }
  const topX=prev.reduce((s,p)=>s+p[0],0)/prev.length;
  m.box(topX,h+.9,z,w*.39,1.8,d*.35,trim);hvac(m,topX,h+1.8,z,1.9);
  if(h>65 && index%2===0)m.column(topX+1,h+4,z,.13,6.4,'#a9c5c9');
}
function skyGate(m,mats,x,z){
  // Two offset blades share a public sky lobby. The gap is open to the street.
  const w=6.1,d=10.1,centers=[x-7.0,x+6.0];
  for(let i=0;i<2;i++){
    const cx=centers[i],h=i===0?54:66;
    const bottom=ring(cx,z,w,d,.11),top=ring(cx+(i?1.2:-.8),z-1,w*.77,d*.76,.12);
    elevation(m,mats.glass[5],bottom,top,2.6,h);cap(m,top,h+.02,mats.roofs[0]);
    for(const j of [0,1,3,4,5,7]){
      m.beam(vec(bottom[j][0],2.6,bottom[j][1]),vec(top[j][0],h,top[j][1]),.42,'#e3dfcb');
    }
    m.box(cx,1.45,z,9.8,2.8,15.8,'#9dadae');
  }
  const bridge=body(m,mats.glass[1],x,z-.7,14,5.3,44,3.5,.08);
  cap(m,bridge,47.55,mats.roofs[1]);m.box(x,43.93,z-.7,14.6,.53,5.6,'#dcddcd');
}
function gardenTower(m,mats,x,z){
  for(let i=0;i<5;i++){
    const w=19-i*2.4,d=17-i*1.7,y=i*11.5,cx=x-i*.85,cz=z-i*.44;
    const outline=body(m,mats.glass[4],cx,cz,w,d,.4+y,11.45,.17);cap(m,outline,y+11.88,mats.roofs[1]);
    m.box(cx,y+11.92,cz,w+.36,.48,d*.84,'#b7c9be');
    for(const sign of [-1,1]){
      // Cast bronze rails and a planted ledge occupy the exposed setback.
      const outer=cx+w*.50-.20,rz=cz+sign*d*.28;
      m.box(outer,y+12.9,rz,.12,.105,d*.32,'#827b60');
      for(const dz of [-.14,0,.14])m.column(outer,y+12.51,rz+dz*d,.056,.76,'#827b60');
      m.box(cx+w*.5-.45,y+12.27,cz+sign*d*.17,1.15,.50,d*.34,'#728e66');
      tree(m,cx+w*.46,cz+sign*d*.25,.36,y+12.4);
    }
  }
  const top=.4+5*11.5;
  m.box(x-3.40,top+.47,z-1.76,4.5,.72,4.05,'#78958f');
  for(let j=-2;j<=2;j++)m.box(x-3.40+j*.84,top+.91,z-1.76,.09,.19,4.36,'#d3c9a9');
}
function midrise(m,mats,x,z,w,d,h,index){
  const style=index%4,wall=mats.home[style],roof=mats.roofs[style];
  const outline=body(m,wall,x,z,w,d,.4,h,.035);cap(m,outline,h+.41,roof);
  m.box(x,h+.58,z,w+.35,.38,d+.35,['#f6e2b6','#c7e2bb','#f4c091','#c6e5df'][style]);
  m.box(x,h+.81,z,w-.60,.13,d-.60,['#b8cf8d','#8fbfb0','#d9aa79','#83bfbb'][style]);
  for(let y=3.1;y<h-.8;y+=3.15){
    const reach=style===2?.52:.86, offset=style===2?w*.15:0;
    m.box(x+offset,y,z+d*.51,w*reach,.28,1.30,'#d9d6c3');
    m.box(x+offset,y+.37,z+d*.51+.55,w*reach,.56,.13,style===0?'#758f98':'#a1afa3');
    if(style===1||style===3)m.box(x-w*.51,y,z,1.0,.25,d*.80,'#cdd1c6');
  }
  m.box(x-w*.19,h+1.4,z-d*.18,w*.32,1.2,d*.30,'#b2b4a7');hvac(m,x+w*.18,h+.9,z,1.5);
  if(style===2||style===3){
    const sw=w*(style===2?.64:.49),sd=d*.72,sh=Math.min(4.4,h*.39);
    const step=body(m,wall,x-w*.09,z-d*.06,sw,sd,h+.88,sh,.04);
    cap(m,step,h+.88+sh,roof);hvac(m,x-w*.06,h+.89+sh,z,1.25);
  }
  const front=z+d/2+.16;
  if(d>7 && w>6){
    m.box(x,1.45,front,w*.84,2.05,.19,'#4b6b70');
    for(let dx=-w*.32;dx<w*.39;dx+=2.15)m.box(x+dx,1.45,front+.12,.16,2.1,.19,'#b9c2b6');
    m.box(x,2.68,front+.38,w*.9,.27,1.12,['#2caaad','#f4a644','#e97655','#4d9fbe'][style]);
  }

}
function house(m,mats,x,z,index){
  const w=4.4+rand()*1.4,d=4+rand()*1.5,h=2.35+rand()*1.7, color=sample(roofColors);
  const outline=body(m,mats.home[index%4],x,z,w,d,.38,h,.008);
  cap(m,outline,h+.4,mats.roofs[1]);
  const g=new T.CylinderGeometry(1,1,1,3,1,false,0).toNonIndexed();
  // Cross-section in XY, ridge runs parallel to the street.
  g.rotateZ(Math.PI/2);g.scale(w+1,1.9,d*.69);g.translate(x,h+.26,z);
  const roof=mats.houseRoofs.get(color);m.surface(g,roof);
  if(index%3!==0){
    const side=index%2?1:-1;
    m.box(x+side*w*.42,1.15,z+d*.20,w*.54,1.85,d*.65,'#d0c6ab');
    m.box(x+side*w*.42,2.18,z+d*.20,w*.59,.23,d*.73,color);
    m.box(x+side*w*.46,1.10,z+d*.535,w*.35,.92,.09,'#738889');
  }
  m.box(x-w*.24,h+1.44,z+.43,.55,1.4,.58,'#a19180');
  m.box(x,.22,z+d*.77,1.2,.06,2.6,'#d0c4ad');
}
const bandShell=new T.SphereGeometry(1,18,7,Math.PI,Math.PI,0,Math.PI/2);
const shellMaterial=new T.MeshStandardMaterial({color:'#d7bd97',roughness:.84,side:T.DoubleSide});
const pondBed=new T.CylinderGeometry(1,1,1,32);
function park(m,x,z,w,d,design='park'){
  lawn(m,x,z,w,d);
  if(design==='musicLawn'){
    const span=Math.min(7,w*.25),depth=Math.min(4,d*.17),cz=z-d*.19;
    m.box(x,.77,cz,span*2.1,.45,depth*2.13,'#b3a18a');
    const canopy=bandShell.clone().scale(span,5.1,depth).translate(x,1.02,cz);
    m.surface(canopy,shellMaterial);
    for(const side of [-1,1]){
      const sx=x+side*span*.79;
      m.column(sx,1.64,cz-.15,.10,1.34,'#665e55');
      m.box(sx,2.38,cz-.15,.71,1.11,.66,'#515951');
      m.oval(sx,2.40,cz+.18,.20,.26,.07,'#343c38');
    }
    m.column(x+.45,1.60,cz+.32,.057,1.15,'#6c716a');
    m.beam(vec(x+.45,2.16,cz+.32),vec(x+.75,2.28,cz+.43),.085,'#505753');
    for(let j=0;j<12;j++){
      const a=j*Math.PI/12,b=(j+1)*Math.PI/12;
      m.beam(vec(x+span*Math.cos(a),1.05+5.10*Math.sin(a),cz),
        vec(x+span*Math.cos(b),1.05+5.10*Math.sin(b),cz),.19,'#8b6d50');
    }
    for(let i=0;i<3;i++)for(const side of [-1,1]){
      const y=.83+i*.17,pz=z+d*.07+i*1.63,px=x+side*span*.54;
      m.box(px,y-.12,pz,span*.77,.56+i*.27,.62,'#b0a48d',side*.11);
      m.box(px,y+.21+i*.13,pz,span*.88,.17,.91,'#9c7659',side*.11);
    }
    m.box(x,.60,z+d*.26,1.36,.08,d*.45,'#d4c8ac');
    for(const side of [-1,1])tree(m,x+side*w*.37,z-d*.25,.92,.56);
    return;
  }
  if(design==='waterGarden'){
    const rx=w*.31,rz=d*.23;
    for(const [px,pz,k] of [[x-w*.09,z-d*.08,1],[x+w*.13,z+d*.12,.72]]){
      m.instance(pondBed,px,.60,pz,rx*k,.14,rz*k,'#b7aa8d');
      m.instance(pondBed,px,.70,pz,rx*k-.53,.08,rz*k-.52,'#7aaba2');
      for(let j=0;j<5;j++){
        const a=j*.83,xx=px+rx*k*.57*Math.cos(a),zz=pz+rz*k*.60*Math.sin(a);
        m.column(xx,.755,zz,.32+j%2*.12,.045,'#82945c');
        if(j%2===0)m.oval(xx,.84,zz,.17,.09,.17,'#d9b4a3');
      }
    }
    // Raised timber crossing, with the highest planks over the deeper pool.
    for(let i=-7;i<=7;i++){
      const px=x+i*w*.059,y=.64+.58*(1-Math.pow(i/7,2));
      m.box(px,y,z,w*.0595,.18,1.68,'#b09a76');
      if(i%2===0)for(const side of [-1,1])m.column(px,y+.34,z+side*.78,.09,.73,'#807761');
      if(i%2===0&&i<6)for(const side of [-1,1]){
        const nextY=.64+.58*(1-Math.pow((i+2)/7,2));
        m.beam(vec(px,y+.72,z+side*.78),vec(px+w*.118,nextY+.72,z+side*.78),.10,'#94856b');
      }
    }
    for(const side of [-1,1]){
      tree(m,x+side*w*.34,z+side*d*.31,1.14,.54);
      for(let j=0;j<7;j++){
        const a=j*2.40;
        m.oval(x+side*(w*.22+Math.cos(a)*1.15),1.03,z-side*(d*.22+Math.sin(a)*.81),
          .31+.13*(j%2),.62+.14*(j%3),.30,j%2?'#829060':'#939b6e');
      }
    }
    return;
  }
  // Non-overlapping cross paths prevent coplanar top-face z-fighting at the center.
  m.box(x,.595,z,w-.8,.05,1.65,'#d4c9ae');
  const arm=Math.max(.4,(d-.8-1.65)/2);
  for(const side of [-1,1])m.box(x,.595,z+side*(.825+arm/2),1.5,.05,arm,'#d4c9ae');
  for(const sign of [-1,1])for(const side of [-1,1]){
    for(let i=0;i<3;i++)tree(m,x+sign*(3+rand()*(w/2-6)),z+side*(2+rand()*(d/2-5)),.76+rand()*.43,.5);
    m.box(x+sign*3,.9,z+side*1.65,2.1,.48,.64,'#a07752');
  }
}
function court(m,x,z){
  m.box(x,.60,z,11.2,.15,18.2,'#67948b');m.box(x,.70,z,9.3,.08,15.6,'#ece6c9');
  m.box(x,.75,z,9.05,.06,15.3,'#658c91');m.box(x,.80,z,9.05,.05,.13,'#e7e2cf');m.box(x,1.27,z,10.1,.82,.09,'#9dada1');
}
function levelRing(m,x,z,w,d,y,h,color,segments=48){
  const loop=Array.from({length:segments},(_,i)=>{const a=-2*Math.PI*i/segments;return [x+w*Math.cos(a),z+d*Math.sin(a)];});
  const mat=new T.MeshStandardMaterial({color,roughness:.62});
  facade(m,mat,loop,loop,y,y+h);cap(m,loop,y+h+.01,mat);
}
function lakePark(m,bridge=m,landing=m){
  const pts=[[-42,-14],[-38,-23],[-29,-28],[-18,-27],[-8,-20],[1,-23],[12,-29],[28,-28],[42,-22],[46,-13],[39,-7],[24,-5],[8,-8],[-3,-11],[-16,-6],[-32,-6]];
  const curve=new T.CatmullRomCurve3(pts.map(([x,z])=>vec(x,0,z)),true);
  const ring=curve.getSpacedPoints(112).slice(0,-1);
  const fill=(outline,y,color)=>{
    const g=new T.ShapeGeometry(new T.Shape(outline.map(p=>new T.Vector2(p.x,-p.z))));
    g.rotateX(-Math.PI/2);g.translate(0,y,0);m.surface(g,new T.MeshStandardMaterial({color,roughness:.4}));
  };
  const surround=k=>ring.map(p=>vec(p.x*k,0,-17+(p.z+17)*k));
  fill(surround(1.095),.15,'#e5cf99');fill(surround(1.045),.17,'#9ecc67');fill(ring,.20,'#6ac2ab');fill(surround(.955),.22,'#4cacc1');
  const plants=generator(806);
  for(let k=0;k<135;k++){
    const p=ring[Math.floor(plants()*ring.length)],x=p.x*(1.07+plants()*.08),z=-17+(p.z+17)*(1.14+plants()*.20);
    if(z> -2.4||z< -31.4||x>49.7||x< -45.4||Math.abs(x+4)<2.3)continue;
    const c=['#77aa41','#dfb65c','#8abf4c','#e29b6f'][k%4];
    m.oval(x,.51,z,.53+plants()*.31,.55+plants()*.28,.63,c);
  }
  for(let j=0;j<ring.length;j+=3){
    const p=ring[j],x=p.x*1.10,z=-17+(p.z+17)*1.33;
    if(Math.abs(x+4)<3||z> -3||z< -31)continue;
    if(j%9===0)palm(m,x,z,.65,0,j);
    else tree(m,x,z,.62+rand()*.35);
  }
  for(let i=0;i<19;i++){
    const z=-24+i*.88,y=.47+1.25*Math.sin(i*Math.PI/18);
    bridge.box(-4,y,z,2.45,.24,1,'#e6bb78');
    if(i%3===0)for(const side of [-1,1])bridge.column(-4+side*1.17,y+.57,z,.07,1.1,'#a9784b');
    if(i<18)for(const side of [-1,1])bridge.beam(vec(-4+side*1.17,y+1.1,z),vec(-4+side*1.17,1.57+1.25*Math.sin((i+1)*Math.PI/18),z+.88),.085,'#a87646');
  }
  for(let j=0;j<10;j++){
    const x=12+j*.65;landing.box(x,.43,-7.65,.60,.34,2.53,'#c89d64');
  }
  landing.column(15.2,1.52,-7.85,.13,2.10,'#ad8056');landing.instance(cone,15.2,2.84,-7.85,1.66,.78,1.66,'#e8a55e');
  m.oval(26,.38,-18,2.6,.4,1.50,'#a8cf58');palm(m,26,-18,.6,.34,.5);
  for(const [x,z] of [[-24,-15],[-32,-20],[19,-13],[31,-21],[9,-23]]){
    landing.oval(x,.36,z,1.22,.27,.55,'#ffdd84',.5);landing.oval(x,.52,z,.78,.14,.36,'#f17c55',.5);
  }
}
const canopy=new T.BoxGeometry(1,1,1);
function aquaticCenter(m,x,z){
  levelRing(m,x,z,13.2,10.0,.2,1.2,'#e4ddbe');
  levelRing(m,x,z,12.7,9.4,1.4,.85,'#4f9cc0');
  levelRing(m,x,z,11.7,8.5,2.25,.28,'#f6eee2');
  levelRing(m,x,z,10.8,7.6,2.53,.12,'#5ebfb7');
  m.box(x,2.67,z,13,.12,7.6,'#d8edd4');m.box(x,2.77,z,12.5,.11,7.1,'#42bad9');
  for(let i=-2;i<=2;i++)m.box(x,2.84,z+i*1.32,12.4,.055,.105,'#f7e291');
  for(const s of [-1,1]){
    for(let j=-3;j<=3;j++){
      const cx=x+j*2.14,cz=z+s*(7.85-Math.abs(j)*.19);
      m.column(cx,3.75,cz,.115,2.8,'#edf2db');
      const tilt=new T.Quaternion().setFromAxisAngle(vec(1,0,0),s*.17);
      m.instance(canopy,cx,5.03,cz,2.26,.26,3.05,j%3?'#e6f3db':'#89cbd1',0,tilt);
    }
  }
  for(let i=0;i<34;i++){
    const a=i*Math.PI/17,ca=Math.cos(a),sa=Math.sin(a),angle=Math.atan2(-sa*8.6,ca*11.6);
    m.box(x+ca*11.6,2.82,z+sa*8.6,.7,.41,.7,i%5===0?'#f0bd59':'#6db0d4',angle);
  }
}
const roofStyle=['#f0ac53','#82c4a3','#ef9063','#74bdd3','#ffe1a1','#ecaa91'];
const cone=new T.ConeGeometry(1,1,16);
function roofGarden(m,x,z,w,d,y,index){
  const plant='#7aaf54';
  m.box(x,y+.13,z,w,.25,d,'#e5c997');
  for(const sign of [-1,1]){
    m.box(x+sign*w*.48,y+.30,z,.22,.48,d,'#f8ebca');
    m.box(x,y+.30,z+sign*d*.48,w,.48,.22,'#f8ebca');
    m.box(x+sign*w*.24,y+.42,z-d*.24,w*.32,.54,d*.32,plant);
  }
  if(index%2===0){
    m.box(x,y+.30,z+d*.17,w*.62,.18,d*.30,'#fff2cb');
    m.box(x,y+.42,z+d*.17,w*.55,.10,d*.23,'#43bfd4');
  }else{
    for(const dx of [-1,1])for(const dz of [-1,1])m.column(x+dx*w*.22,y+.79,z+dz*d*.18,.055,1.36,'#c19a63');
    for(let k=-2;k<=2;k++)m.box(x+k*w*.11,y+1.50,z,w*.075,.13,d*.48,'#e7b77e');
  }
}
function arcade(m,x,z,w,accent){
  for(let i=0;i<7;i++){
    const sx=x+(i-3)*w/7;
    m.box(sx,2.37,z,w/7+.01,.22,1.65,i%2?accent:'#fff1ce');
    m.box(sx,2.18,z+.77,w/7+.01,.31,.14,i%2?accent:'#fff1ce');
  }
  for(const side of [-1,1])m.column(x+side*w*.47,1.32,z+.60,.09,2.1,'#f5e6ca');
}
function pavilionHotel(m,mats,x,z){
  const wings=[[x-3,z+2,15,8,9],[x+5,z-3,7.5,16,12],[x-7,z-4,7.4,7.2,7.7]];
  for(const [cx,cz,w,d,h] of wings){
    const shape=body(m,mats.home[2],cx,cz,w,d,.35,h,.08);cap(m,shape,h+.35,mats.roofs[1]);
    const eaves=ring(cx,cz,w+.65,d+.65,.08),ridge=ring(cx,cz,w*.65,d*.51,.13);
    facade(m,mats.houseRoofs.get(roofColors[0]),eaves,ridge,h+.36,h+2.7);cap(m,ridge,h+2.73,mats.houseRoofs.get(roofColors[0]));
    roofGarden(m,cx,cz,w*.50,d*.38,h+2.74,1);
    for(let y=3;y<h;y+=3)m.box(cx,y,cz+d*.5,w*.84,.27,.85,'#fbdfb2');
    arcade(m,cx,cz+d*.50+.42,w*.78,'#e88955');
  }
  m.column(x-8,5.6,z+5,2.8,10.7,'#f4bb82');
  for(const y of [2.8,5.7,8.8,11.0])m.column(x-8,y,z+5,2.93,.28,'#ffe6b7');
  m.oval(x-8,11.4,z+5,2.85,2.70,2.85,'#59ad9e');
  m.column(x-8,14.1,z+5,.12,1.65,'#dbaf5f');
}
function shorelineApartments(m,mats,x,z){
  for(let i=0;i<3;i++){
    const cx=x+(i-1)*7.25,cz=z+(i===1?-2.4:1.50),h=[8,13.6,10.5][i];
    const shell=body(m,mats.home[i],cx,cz,7.1,10.1,.30,h,.04);cap(m,shell,h+.31,mats.roofs[1]);
    for(let y=3.1;y<h+.4;y+=3){
      m.box(cx,y,cz+4.98,7.4,.24,1.25,'#fcf3d5');
      for(const side of [-1,1])m.box(cx+side*2.3,y+.53,cz+5.44,2.28,.53,.16,'#89bdad');
    }
    roofGarden(m,cx,cz,6.9,9.8,h+.34,i);
    arcade(m,cx,cz+5.39,6.9,['#42abae','#e8a445','#e58268'][i]);
  }
}
function promenadeTrees(m,x,z,w,d,id){
  // Street gardens, paving and entrances join each residential parcel to the pavement.
  m.ground(x,.592,z+d*.46,w-.85,.09,1.13,'#e7cea2');
  m.ground(x+w*.10,.58,z+d*.34,1.16,.095,d*.26,'#e9d8af');
  for(const side of [-1,1]){
    const px=x+side*w*.37,pz=z+d*.42;
    if((id+side)%3===0){
      m.column(px,1.48,pz,.17,2.34,'#938064');
      for(let j=0;j<4;j++)m.oval(px+Math.cos(j*1.57)*.61,2.8+(j%2)*.38,pz+Math.sin(j*1.57)*.61,1.14,1.26,1.10,['#e9ae4c','#eeac72','#e9ca5b','#edbb69'][j]);
    }else tree(m,px,pz,.75+rand()*.2);
  }
  if(id%3!==0)flowerBed(m,x-w*.24,z-d*.43,w*.36,id);
}
function terraceHotel(m,mats,x,z,w,d,h,index){
  const accent=roofStyle[index%6],glass=mats.glass[(index+2)%6];
  const form=(cx,cz,width,depth,base,height,index)=>{
    const outline=body(m,mats.home[index%4],cx,cz,width,depth,base,height,.14);
    cap(m,outline,base+height,mats.roofs[1]);
    for(let y=base+2.4;y<base+height+.4;y+=2.85){
      const lip=ring(cx,cz,width+.64,depth+.64,.14);
      facade(m,mats.roofs[1],lip,lip,y-.20,y+.08);
      if(index%2===0)m.box(cx,y+.49,cz+depth*.50,width*.60,.52,.25,'#7fc2b9');
      if(y+2.7<base+height){
        m.box(cx-width*.26,y+.33,cz+depth*.51,width*.22,.25,.57,'#e8c798');
        for(const sign of [-1,1])m.oval(cx-width*.26+sign*width*.058,y+.56,cz+depth*.51,.42,.27,.35,sign<0?'#7ca652':'#8fba58');
      }
    }
  };
  form(x,z,w,d,.25,h*.62,index);
  const upper=h*.62+.34;
  m.box(x,upper,z,w+.2,.22,d*.79,accent);
  form(x-w*.12,z-d*.09,w*.67,d*.71,upper+.1,h*.38,index+1);
  const roof=h+.69;
  m.box(x-w*.12,roof,z-d*.09,w*.67,.28,d*.6,accent);
  roofGarden(m,x-w*.08,z-d*.01,w*.53,d*.51,roof+.15,index);
  const pent=body(m,glass,x-w*.27,z-d*.22,w*.23,d*.22,roof+.16,1.45,.18);
  cap(m,pent,roof+1.62,mats.roofs[1]);
  for(let i=-1;i<=1;i++)tree(m,x+w*.34, z+i*d*.21,.30,upper+.16);
  m.box(x,1.65,z+d*.51,w*.72,2.5,.16,'#62b4c2');
  m.box(x,3.02,z+d*.54,w*.78,.25,1.65,accent);
}
function tiledVilla(m,mats,x,z,w,d,h,index){
  const color=roofColors[index%roofColors.length];
  const outline=body(m,mats.home[index%4],x,z,w,d,.34,h,.03);cap(m,outline,.34+h,mats.roofs[1]);
  const bottom=ring(x,z,w+.8,d+.8,.025),top=ring(x,z,w*.53,d*.30,.06);
  facade(m,mats.houseRoofs.get(color),bottom,top,h+.36,h+2.65);
  cap(m,top,h+2.66,mats.houseRoofs.get(color));
  m.box(x-w*.20,h+1.87,z+d*.37,1.6,1.35,1.45,'#fff0d3');m.box(x-w*.2,h+2.62,z+d*.37,2.04,.27,1.85,color);
  m.box(x,2.12,z+d*.53,w*.70,.22,1.6,'#fff0c7');
  for(const dx of [-1,1]){
    m.box(x+dx*w*.32,h*.67,z+d*.50+.10,.30,h*.53,.21,'#e9c295');
    m.box(x+dx*w*.24,h*.52,z+d*.50+.20,w*.26,.24,.54,'#bd9463');
    for(let k=0;k<4;k++)m.oval(x+dx*w*.24+(k-1.5)*.43,h*.52+.24,z+d*.50+.25,.30,.25,.24,k%3?'#75a955':'#e99b75');
  }
  m.box(x+w*.32,h+.98,z-d*.24,.77,2,.8,'#e6be87');
}
function flowerBed(m,x,z,w,index){
  m.box(x,.44,z,w,.46,1.23,'#efdcab');m.box(x,.74,z,w-.18,.18,1.05,'#7ca84c');
  const colors=['#f99c61','#eb7491','#f8d053'];
  for(let i=0;i<Math.floor(w*1.3);i++)m.oval(x-w*.44+i*.70,.95,z+(i%2-.5)*.32,.44,.32,.37,colors[index%3]);
}
function resortBlock(m,mats,x,z,w,d,ix,iz){
  const id=ix*13+iz*3,kind=(ix*3+iz*5)%7;
  const baseZ=z+((iz===1)?2.7:0),depth=d-((iz===1)?5.4:0);
  lawn(m,x,baseZ,w,depth);
  if(kind===4){
    brickCourt(m,x,baseZ,w,depth);
  }else if(kind===6){
    oceanFlats(m,mats,x,baseZ,w,depth);
  }else if(kind===0){
    const bh=iz===0?12+rand()*8:9+rand()*9;
    terraceHotel(m,mats,x-w*.18,baseZ-1,w*.48,depth*.59,bh,id);
    tiledVilla(m,mats,x+w*.26,baseZ+depth*.16,w*.29,depth*.33,4+rand()*3,id+2);
    flowerBed(m,x-w*.14,baseZ+depth*.38,6.2,id);
  }else if(kind===1&&iz%2===0){
    boulevardArcade(m,mats,x,baseZ,w,depth,id);
  }else if(kind===1){
    const h=iz===0?11:8;
    for(const sign of [-1,1]){
      tiledVilla(m,mats,x+sign*w*.23,baseZ+sign*depth*.14,w*.38,depth*.49,h+(sign+1)*1.6,id+(sign+1));
      tree(m,x+sign*w*.24,baseZ-sign*depth*.33,.73);
    }
  }else if(kind===2){
    terraceHotel(m,mats,x+2,baseZ-depth*.11,w*.65,depth*.52,13+rand()*9,id);
    m.box(x-2,.66,baseZ+depth*.30,7.9,.26,3.3,'#fcde9a');m.box(x-2,.82,baseZ+depth*.30,7.25,.12,2.85,'#3dbfce');
    palm(m,x+4,baseZ+depth*.33,.72,0,id);
  }else if(kind===3){
    for(const dx of [-1,0,1]){
      mewsHouse(m,x+dx*w*.27,baseZ+dx*.72,w*.246,depth*.54,5.2+dx*.36,id+dx+1);
      tree(m,x+dx*w*.27,baseZ+depth*.39,.56);
    }
  }else{
    midrise(m,mats,x-w*.20,baseZ,w*.40,depth*.66,9+rand()*7,id);
    terraceHotel(m,mats,x+w*.24,baseZ+2,w*.36,depth*.54,8+rand()*7,id+1);
  }
  promenadeTrees(m,x,baseZ,w,depth,id);
  palm(m,x+w*.43,baseZ-depth*.38,.70,0,id);
}
export function neighborhoods(m,mats){
  for(let ix=0;ix<avenues.length-1;ix++)for(let iz=0;iz<streets.length-1;iz++){
    const x=(avenues[ix]+avenues[ix+1])/2,z=(streets[iz]+streets[iz+1])/2;
    const w=avenues[ix+1]-avenues[ix]-5.8,d=streets[iz+1]-streets[iz]-5.8;
    if(lakeBlock(x,z))continue;
    if(ix<2&&iz>=3&&iz<=4){
      lawn(m,x,z,w,d);
      m.box(x,.57,z,w-.65,.10,d-1.18,'#c5bfae');
      for(let n=-2;n<=2;n++)m.box(x+n*w*.175,.632,z,.084,.022,d-1.24,'#aba596');
      if(ix===0&&iz===3)skyGate(m,mats,x,z);
      if(ix===0&&iz===4){
        skyline(m,mats,x-5.4,z+2,10.2,11.1,50,2,0);
        exchangeTower(m,mats,x+6.4,z-2,8.6,9.7,37);
      }
      if(ix===1&&iz===3)gardenTower(m,mats,x,z);
      if(ix===1&&iz===4){
        m.box(-66,.96,44,19.3,1.9,16,'#e1eac9');
        midrise(m,mats,-57.7,54,8.1,6.0,8,1);
      }
      for(const sign of [-1,1]){
        flowerBed(m,x,z+sign*d*.44,w*.69,ix+iz);
        for(const dx of [-1,1]){
          const bx=x+dx*w*.41,bz=z+sign*d*.40;
          m.column(bx,1.15,bz,.15,2,'#927d52');m.oval(bx,2.50,bz,1.33,1.76,1.33,dx<0?'#d4b749':'#add051');
        }
      }
      continue;
    }
    if(ix===0&&iz===2){skyline(m,mats,x-3,z,12,11,38,1,1);midrise(m,mats,x+8,z+3,6,12,11,0);continue;}
    if(ix===1&&iz===5){m.ground(x,.22,z,w,.42,d,'#e9d2a7');continue;}
    if(ix===6&&iz===3){
      m.ground(x,.25,z,w,.47,d,'#d3c8b1');
      m.column(x,.56,z,12.0,.15,'#c3b49a');m.column(x,.68,z,9.6,.13,'#ded5ba');
      for(const side of [-1,1]){tree(m,x+side*11.3,z-9,.89,.45);tree(m,x+side*11.3,z+9,.77,.45);}
      continue;
    }
    if(ix===3&&iz===4){lawn(m,x,z,w,d);warehouseWedge(m,mats,x,z,w,d);continue;}
    if(ix===4&&iz===4){lawn(m,x,z,w,d);boulevardArcade(m,mats,x,z,w,d,ix);continue;}
    if(ix===4&&iz===3){lawn(m,x,z,w,d);oceanFlats(m,mats,x,z,w,d);continue;}
    if(ix===3&&iz===3){lawn(m,x,z,w,d);workshopLofts(m,x,z,w,d);continue;}
    if(ix===5&&iz===2){aquaticCenter(m,x,z);continue;}
    if((ix===2&&iz===3)||(ix===4&&iz===0)){
      lawn(m,x,z,w,d);pavilionHotel(m,mats,x,z);promenadeTrees(m,x,z,w,d,ix+iz);continue;
    }
    if((ix===3&&iz===5)||(ix===5&&iz===3)||(ix===2&&iz===0)){
      lawn(m,x,z,w,d);shorelineApartments(m,mats,x,z);promenadeTrees(m,x,z,w,d,ix+iz);continue;
    }
    if(ix===5&&iz===0){
      lawn(m,x,z,w,d);skyline(m,mats,x-3,z,11.2,12,30,2,1);
      roofGarden(m,x-3,z,5.4,5.7,31.86,0);tiledVilla(m,mats,x+9,z+4,6.7,8,5.8,1);
      promenadeTrees(m,x,z,w,d,ix);continue;
    }
    if(ix===6&&iz===5){park(m,x,z,w,d);continue;}
    if(ix===0&&iz===5){park(m,x,z,w,d);court(m,x-4,z);continue;}
    resortBlock(m,mats,x,z,w,d,ix,iz);
  }
  lakePark(m);
}
export function industry(m,mats){
  // Compact assembly and cold-chain workshops share an island with the rail terminus.
  for(let ix=0;ix<2;ix++)for(let iz=0;iz<3;iz++){
    const x=(portAvenues[ix]+portAvenues[ix+1])/2,z=(portStreets[iz]+portStreets[iz+1])/2+(iz===2?3:0);
    dockWorks(m,mats,x,z,20,iz===2?10:14,ix,iz);
  }
  for(let i=0;i<6;i++){
    const x=210+i*7.0;m.box(x,.38,-31,5.8,.40,4.4,'#d9cba7');
    m.box(x,1.24,-31.4,1.85,1.55,4.15,i%2?'#f0bf7a':'#a0cec3');m.box(x,1.1,-28.85,1.76,1.45,1.3,'#4b9fb0');
  }
}

export function southDistrict(mesh,mats){
  for(const b of southBlocks){
    const m=blockMeshes(mesh,b.x,b.z);
    if(civicBlock(m,mats,b))continue;
    const {i,j,x,z}=b,w=b.w-6.8,d=b.d-6.8,index=i*7+j;
    if((i===0&&j===2)||(i===5&&j===4)||(i===3&&j===0)){
      park(m,x,z,w,d);
      if(i===0)court(m,x-3,z);
    }else if((i<2&&j<2)||(i===6&&j>=2&&j<=4)){
      lawn(m,x,z,w,d);
      skyline(m,mats,x-4,z-2,11+i%3,12,24+(index*11)%26,index%4,index);
      midrise(m,mats,x+8,z+3,6.2,10,9+index%6,index);
    }else if(j===5 && i%2===1){
      lawn(m,x,z,w,d);workshopLofts(m,x,z,w,d);
    }else if(j===5 && i%2===0){
      lawn(m,x,z,w,d);shorelineApartments(m,mats,x,z);
    }else if((i+j)%3===0){
      lawn(m,x,z,w,d);
      midrise(m,mats,x-6,z-2,10,14,11+index%9,index);
      terraceHotel(m,mats,x+6,z+2,9.4,12,10+index%6,index+1);
    }else{
      resortBlock(m,mats,x,z,w,d,i+7,j+6);
    }
  }
}

// The airport approach has its own street frontage between the older blocks and the airfield.
export function* approachSites(){
  for(const [road,path,start,spacing,width,depth] of [
    ['quay',quayRoad,16,11.8,10.5,10.2],['garden',gardenRoad,18,14,12.9,11.1],
    ['airport',airportRoad,16,12.4,11.4,14.1]
  ]){
    const limit=road==='airport'?start+11*spacing:path.length-(road==='quay'?14:17);
    for(let i=0;start+i*spacing<limit;i++)for(const side of [-1,1]){
      const offset=road==='quay'?8.35:road==='garden'?9.65:10.5+(i%4===0?1.8:0);
      const p=path.sample(start+i*spacing,side*offset);
      if(!parcelClear(p,width,depth))continue;
      if(road==='airport'&&p.x>235&&p.z<316)continue;
      if(road==='garden'){
        const near=airportRoad.sample(airportRoad.distanceAt(p.x,p.z));
        if(Math.hypot(near.x-p.x,near.z-p.z)<24)continue;
      }
      yield {id:road+'-'+i+'-'+side,road,i,side,...p,width,depth,treeOnly:road==='quay'&&side===1&&p.x< -147};
    }
  }
}
export function approachHouse(mesh,mats,site,variant=0){
  const {x,z,width,depth,road,side,yaw}=site,i=site.i+variant;
  if(site.treeOnly){tree(mesh,x,z,.63);return;}
  const frame=new T.Matrix4().makeRotationY(yaw-Math.PI/2+(side>0?Math.PI:0)).setPosition(x,0,z);
  const m=transformedMeshes(mesh,frame);
  lawn(m,0,0,width,depth);
  if(road==='quay'){
    if(i%3===1)mewsHouse(m,0,-.4,6.6,7.2,4.4,i);
    else if((i+side)%3===0)tiledVilla(m,mats,0,-.4,7.9,6.5,4.1,i+3);
    else midrise(m,mats,0,-.45,8.3,6.9,4.8+i%3*1.8,i+2);
    m.box(0,.31,4.12,1.42,.13,2.75,'#d7c9ad');tree(m,3.85,3.61,.53,.32);
  }else if(road==='garden'){
    if(i%3===2)mewsHouse(m,0,-.5,7.8,7.2,4.6,i);
    else if(i%4===0)house(m,mats,0,-.3,i);
    else if(i%3===1)midrise(m,mats,0,-.55,8.7,7.2,6.4,i+3);
    else tiledVilla(m,mats,0,-.5,8.8,6.4,3.5+(i%2)*.6,i+2);
    m.box(0,.32,5.01,1.37,.14,3.89,'#d7c9ad');tree(m,5.2,2.04,.67,.3);
  }else{
    if(i%5===2)terraceHotel(m,mats,0,-1,8.7,9.3,9.8,i);
    else if(i%4===0)tiledVilla(m,mats,0,-.8,8.9,8.3,3.45,i);
    else midrise(m,mats,0,-1,8.9,8.6,5.2+(i*3)%7,i);
    m.box(0,.26,6.57,1.65,.16,1.45,'#cfc7aa');
    tree(m,-4.15,4.94,.66,.32);m.box(3.47,.60,4.83,2.25,.55,.85,'#859d70');
  }
}
export function approachDistrict(mesh,mats){
  for(const site of approachSites())approachHouse(mesh,mats,site);
}

export {house,tiledVilla,midrise,shorelineApartments,terraceHotel,pavilionHotel,skyGate,gardenTower,skyline,park,lakePark,aquaticCenter,court};
