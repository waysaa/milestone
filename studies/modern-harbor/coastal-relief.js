import {winterPaint} from '../creek-hamlet/source/winter-surface.js';
import * as T from 'three';
import {tree,palm} from './planting.js';
import {contains} from './coastal-survey.js';
import {land,shoreStrip} from './bay.js';

const terrain=winterPaint(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,shadowSide:T.FrontSide,roughness:1}),'land');
function ridge(m,x,z,w,d,height,phase,colors,random){
  const pos=[],uv=[],paint=[],index=[];
  const low=new T.Color(colors[0]),high=new T.Color(colors[1]),tone=new T.Color();
  function level(u,v){
    const edge=Math.max(0,1-u*u-v*v);
    return height*edge*edge*(.75+.17*Math.sin(4*u+v+phase)+.08*Math.cos(7*v-3*u));
  }
  for(let ring=0;ring<=12;ring++)for(let j=0;j<42;j++){
    const a=j*2*Math.PI/42,u=ring/12*Math.cos(a),v=ring/12*Math.sin(a),h=level(u,v);
    pos.push(x+w*u,h+.012,z+d*v);uv.push(u,v);
    tone.copy(low).lerp(high,Math.min(1,h/height*1.3));paint.push(tone.r,tone.g,tone.b);
    if(ring<12){const k=ring*42+j,next=ring*42+(j+1)%42;index.push(k,next,k+42,next,next+42,k+42);}
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(paint,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);geometry.computeVertexNormals();m.surface(geometry,terrain);
  for(let j=0;j<Math.ceil(w*d/28);j++){
    const a=random()*Math.PI*2,r=Math.sqrt(random()),u=r*Math.cos(a),v=r*Math.sin(a);
    if(level(u,v)<height*.8)tree(m,x+w*u,z+d*v,.7+random()*.58,level(u,v)+.02);
  }
}
// A continuous cross section follows the inland watershed. On an island its
// far foot stops short of the beach even where the coast turns back inland.
function uplands(m,plan,grass,rock,random){
  const {phase}=plan.geography,cols=76,rows=14;
  const pos=[],uv=[],color=[],indices=[],shades=[new T.Color(grass),new T.Color(rock)];
  const tint=new T.Color(),isIsland=plan.family===2;
  const reach=isIsland?975:1780;
  function section(x){
    const bend=Math.sin(x/180+phase);
    const near=isIsland?478+7*bend:468+(plan.family===0?76:111)*(1+bend);
    let far=near+(plan.family===0?185:plan.family===1?74:94)+20*Math.sin(x/105-phase);
    if(isIsland){
      let lo=near,hi=far;
      for(let n=0;n<8;n++){
        const z=(lo+hi)/2;
        if(contains(plan.shores[0],x,z+9))lo=z;else hi=z;
      }
      far=lo;
    }
    const height=[68,21,54][plan.family]*(.70+.20*Math.sin(x/76+phase)+.14*Math.cos(x/119-phase));
    return {near,far,height:Math.min(height,(far-near)*.82)};
  }
  function level(x,t,h){
    const crest=.46+.13*Math.sin(x/122-phase),u=t<crest?t/crest:(1-t)/(1-crest);
    const shoulder=u*u*(3-2*u);
    const end=Math.min(1,Math.max(0,(reach*.5-Math.abs(x))/110));
    return h*shoulder*end*end*(3-2*end);
  }
  for(let i=0;i<=cols;i++){
    const x=reach*(i/cols-.5),{near,far,height}=section(x);
    for(let j=0;j<=rows;j++){
      const t=j/rows,z=near+(far-near)*t,h=level(x,t,height);
      pos.push(x,.018+h,z);uv.push(x/48,z/48);
      tint.copy(shades[0]).lerp(shades[1],Math.min(.98,h/50));color.push(tint.r,tint.g,tint.b);
      if(i<cols&&j<rows){const k=i*(rows+1)+j;indices.push(k,k+1,k+rows+1,k+1,k+rows+2,k+rows+1);}
    }
  }
  const g=new T.BufferGeometry();
  for(const [key,values,size] of [['position',pos,3],['color',color,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(values,size));
  g.setIndex(indices);g.computeVertexNormals();m.surface(g,terrain);
  for(let i=0;i<48;i++){
    const origin=(random()-.5)*reach,t0=.14+random()*.62;
    for(let j=0;j<16;j++){
      const x=origin+(random()-.5)*40,{near,far,height}=section(x),t=t0+(random()-.5)*.25;
      const z=near+(far-near)*t;
      if(height>2&&Math.abs(x)<reach*.5)tree(m,x,z,.68+random()*.79,level(x,t,height)+.02);
    }
  }
}
export function coastalLandscape(m,plan,random){
  const palettes=[['#a4b081','#917f71','#d4b88c'],['#96b87c','#718c77','#f5d897'],['#9daa78','#788691','#e0ceaa']];
  const [grass,rock,sand]=palettes[plan.family];
  for(const loop of plan.shores){
    land(m,loop.map(p=>[p.x,p.z]),grass);
    shoreStrip(m,loop,[[0,0,grass],[.16,-.04,grass],[.29,-.19,sand],[.88,-.87,sand],[1.18,-1.42,'#b5c8a6']]);
  }
  const {north,islets,west,phase}=plan.geography;
  const occupied=plan.blocks.filter(b=>b.field).map(b=>{
    const xs=b.field.map(p=>p[0]),zs=b.field.map(p=>p[1]);
    return [Math.min(...xs)-4,Math.max(...xs)+4,Math.min(...zs)-4,Math.max(...zs)+4];
  });
  // Reserve non-borough city districts, western landing houses, farms and highway/rail corridors.
  occupied.push([-145,148,-105,105],[-145,148,142,340],[182,295,-112,-20],[-276,-214,-120,-48],[-370,-160,258,332]);
  const sports=plan.landmarks?.find(l=>l.id==='metro-stadium')?.worldSite;
  if(sports){
    const {x,z,width,depth,angle}=sports,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
    const w=(width*c+depth*s)/2+4,d=(width*s+depth*c)/2+4;
    occupied.push([x-w,x+w,z-d,z+d]);
  }
  if(plan.shoreWalk){
    const {entries,line}=plan.shoreWalk;
    for(const points of [line.points,...entries.map(e=>e.points)])for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i];
      occupied.push([Math.min(a,c)-3,Math.max(a,c)+3,Math.min(b,d)-3,Math.max(b,d)+3]);
    }
  }
  const clear=(x,z,w,d)=>!occupied.some(([west,east,north,south])=>x+w>west&&x-w<east&&z+d>north&&z-d<south);
  for(let i=0;i<40;i++){
    const x=west+32+random()*735,z=north(x)+46+random()*80;
    const w=26+random()*38,d=15+random()*21;
    if(!clear(x,z,w,d)||![-1,1].every(k=>contains(plan.shores[0],x+k*w,z-d)))continue;
    ridge(m,x,z,w,d,12+random()*(plan.family===2?72:38),phase+i,[grass,rock],random);
  }
  for(const [i,s] of islets.entries()){
    ridge(m,s.x,s.z-s.rz*.20,s.rx*.53,s.rz*.4,5+s.rz*.44,i,[grass,rock],random);
  }
  for(let i=0;i<930;i++){
    const x=west+random()*820,z=north(x)+12+random()*300;
    if(clear(x,z,4,4)&&z< -128&&contains(plan.shores[0],x,z))tree(m,x,z,.58+random()*.9);
  }
  // Frame the expanded western peninsula coastline and southern greenbelt with trees.
  for(let i=0;i<420;i++){
    const x=west-40+random()*460,z=-110+random()*385;
    if(z>265&&x>-400)continue;
    if(clear(x,z,5,5)&&contains(plan.shores[0],x,z)&&
      [-4,4].every(dx=>[-4,4].every(dz=>contains(plan.shores[0],x+dx,z+dz)))){
      tree(m,x,z,.62+random()*.88);
    }
  }
  for(const x of [-107,-49,5,51,104])palm(m,x,96,.9,0,x);
  uplands(m,plan,grass,rock,random);
}
