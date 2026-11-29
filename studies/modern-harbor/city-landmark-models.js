import * as T from 'three';
import {vec} from './mesh.js';
import {transformedMeshes,ribbon} from './survey.js';
import {landmarkDesigns} from './city-landmark-plan.js';
import {bridgeHeight} from './south-bay.js';

const ivory='#ece6cf',bronze='#b58055',steel='#3d5863',glass='#52828a',stone='#b5ad99';
const skinMaterials=new Map();
function skin(color) {
  if(!skinMaterials.has(color))skinMaterials.set(color,new T.MeshStandardMaterial({
    color,roughness:color===glass?.28:.65,metalness:color===glass?.37:.12,side:T.DoubleSide,
  }));
  return skinMaterials.get(color);
}
// A row of quadrilateral panels retains the section of each roof or facade.
function panels(m,rows,color) {
  const positions=[],uv=[];
  for(let k=0;k<rows.length-1;k++)for(let i=0;i<rows[k].length-1;i++){
    for(const [r,j] of [[k,i],[k+1,i],[k,i+1],[k,i+1],[k+1,i],[k+1,i+1]]){
      positions.push(...rows[r][j]);uv.push(j/(rows[r].length-1),r/(rows.length-1));
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();m.surface(g,skin(color));
}
const tau=Math.PI*2;
function ellipse(rx,rz,height,count=48,start=0,end=tau) {
  return Array.from({length:count+1},(_,i)=>{
    const a=start+(end-start)*i/count;
    return [rx*Math.cos(a),typeof height==='function'?height(a):height,rz*Math.sin(a)];
  });
}
function rail(m,points,width,color) {
  for(let i=1;i<points.length;i++)m.beam(vec(...points[i-1]),vec(...points[i]),width,color);
}
function entrance(m,x,z,width,height=3) {
  m.box(x,height*.5,z,width,height,.4,glass);
  for(const dx of [-.49,-.22,0,.22,.49])m.box(x+width*dx,height*.5,z+.24,.14,height,.16,ivory);
  m.box(x,height+.1,z+.67,width+.7,.28,1.9,ivory);
}
function twinLantern(m) {
  // Two masonry shafts carry a deep, glazed public bridge above the harbor.
  // The eastern shaft rises through the deck and supports its own lantern.
  m.box(0,2.1,0,17,3.3,8.5,glass);entrance(m,0,4.45,6.2,3);
  for(const side of [-1,1]){
    const x=side*5.8,height=side<0?43:54;
    m.box(x,height/2,0,4.2,height,5.4,'#cbbda7');
    m.box(x,height/2,2.76,2.7,height-.5,.21,'#587d86');
    for(const dx of [-1.95,1.95])m.box(x+dx,height/2,2.8,.37,height,.5,ivory);
    for(let y=5;y<height;y+=3.5)m.box(x,y,2.93,3.75,.19,.27,'#decea8');
    m.box(x,height+1.75,0,5.7,3.5,6.5,glass);
    m.box(x,height+3.65,0,6.15,.43,6.95,ivory);
  }
  m.box(0,33,0,16.95,5.2,5.6,glass);
  for(const z of [-3,3]){
    for(let i=0;i<6;i++){
      m.beam(vec(-8.35+i*2.8,30.5,z),vec(-5.55+i*2.8,35.4,z),.26,bronze);
      m.beam(vec(-8.35+i*2.8,35.4,z),vec(-5.55+i*2.8,30.5,z),.22,ivory);
    }
  }
  m.box(0,35.75,0,18,.54,6.55,ivory);m.box(0,30.25,0,17.9,.45,6.5,bronze);
  m.column(5.8,59,0,.22,4.9,bronze);
}
function latticeSpire(m) {
  const levels=[[1,7.3],[11,5.1],[23,3.15],[38,2.1],[48,1.35],[58,.35]];
  const corners=(h,r)=>[[-r,h,-r],[r,h,-r],[r,h,r],[-r,h,r]];
  for(let n=1;n<levels.length;n++){
    const a=corners(...levels[n-1]),b=corners(...levels[n]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      rail(m,[a[i],b[i]],n===1?.78:.50,'#a76d4e');rail(m,[a[i],b[j]],.28,'#d39a67');
      rail(m,[a[j],b[i]],.28,'#bd845d');rail(m,[b[i],b[j]],.30,ivory);
    }
  }
  m.box(0,2.1,0,7.7,3.4,6.5,glass);entrance(m,0,3.43,4.2);
  for(const [y,r] of [[15,5.3],[38,4.2]]){
    m.box(0,y,0,r*2,.62,r*2,ivory);m.box(0,y+1.32,0,r*1.73,2.05,r*1.73,glass);
    m.box(0,y+2.48,0,r*1.92,.31,r*1.92,ivory);
  }
  m.column(0,60,0,.20,4.5,'#77655c');
}
function skyRing(m) {
  // Two splayed legs and an open vertical observation ring frame the sky.
  m.box(0,2.0,0,12.1,3.5,6.4,glass);entrance(m,0,3.25,6.8);
  for(const side of [-1,1]){
    m.beam(vec(side*6.2,.6,-1),vec(side*4.65,30,0),2.24,'#dcdac9');
    m.beam(vec(side*3,1,2),vec(side*4.65,30,0),.80,bronze);
  }
  const rim=(a,r,z)=>[Math.cos(a)*r,38+Math.sin(a)*r*1.28,z];
  const ring=(r,z)=>Array.from({length:41},(_,i)=>rim(i*tau/40,r,z));
  for(const side of [-1,1]){
    panels(m,[ring(8.7,side*2),ring(5.8,side*2.2)],side===1?ivory:'#c2b89d');
    rail(m,ring(7.5,side*2.29),.26,bronze);
  }
  panels(m,[ring(8.7,-2),ring(8.7,2)],glass);panels(m,[ring(5.8,-2.2),ring(5.8,2.2)],'#6c898a');
  for(let i=0;i<28;i++){const a=i*tau/28;rail(m,[rim(a,8.75,-2),rim(a,8.75,2)],.12,ivory);}
  m.box(0,39.2,0,13.7,1.5,3.8,glass);m.box(0,38.3,0,14.3,.35,4.2,bronze);
}

function footballBowl(m) {
  // Open stands are split into seating blocks with actual radial aisles.
  m.box(0,.65,0,29,.3,13,'#578965');
  m.box(0,.82,0,.13,.03,12.4,ivory);
  for(const side of [-1,1]){
    m.box(0,.84,side*6.2,28,.05,.12,ivory);m.box(side*14,.84,0,.13,.05,12.5,ivory);
    for(const z of [-1.8,1.8])m.column(side*14,1.52,z,.09,1.35,ivory);
    m.box(side*14,2.22,0,.15,.15,3.8,ivory);
  }
  const center=ellipse(1.9,1.9,.85,20);rail(m,center,.10,ivory);
  for(let wedge=0;wedge<16;wedge++)for(let tier=0;tier<5;tier++){
    const a=tau*wedge/16+.016,b=tau*(wedge+1)/16-.016;
    const r=ellipse(16.6+tier*1.26,8.1+tier*.87,1.1+tier*.82,4,a,b);
    const outer=ellipse(17.82+tier*1.26,8.94+tier*.87,1.45+tier*.82,4,a,b);
    panels(m,[r,outer],['#588687','#c7bc8b','#608f92','#dcb56f','#547a81'][tier]);
    panels(m,[outer,outer.map(([x,y,z])=>[x,y-1.1,z])],'#526d68');
  }
  // Perforated concourse arcades carry the upper stands and frame four gates.
  for(let i=0;i<32;i++){
    const a=tau*i/32,b=tau*(i+1)/32,mid=(a+b)/2;
    if(i%8===0||i%8===7)continue;
    const base=ellipse(23.5,13.4,.55,3,a,b);
    const soffit=ellipse(23.5,13.4,4.8,3,a,b);
    panels(m,[base,soffit],i%3===0?'#8aaba9':glass);
    rail(m,[base[0],soffit[0]],.26,ivory);
    for(const y of [1.35,3.75])rail(m,ellipse(23.6,13.49,y,3,a,b),.16,'#bbaa86');
    const x=Math.cos(mid)*23.9,z=Math.sin(mid)*13.8;
    m.beam(vec(x,.55,z),vec(23*Math.cos(mid),5.6,13.2*Math.sin(mid)),.42,'#d5c8a8');
  }
  for(const x of [-10,10]){
    m.column(x,4.2,-12.6,.34,7.8,steel);
  }
  m.box(0,6.5,-12.6,20,2.7,.55,steel);m.box(0,6.5,-12.26,18.5,2.2,.17,'#495e63');
  for(const x of [-4,4])for(const dx of [-.64,.64]){
    m.box(x+dx,6.52,-12.1,.12,1.22,.14,'#f0cc78');
    for(const y of [5.87,7.18])m.box(x,y,-12.1,1.2,.12,.14,'#f0cc78');
  }
  const outer=ellipse(25.5,15.3,a=>7.7+1.2*Math.cos(2*a));
  const inner=ellipse(21.3,12.1,a=>8.5+1.2*Math.cos(2*a));
  panels(m,[outer,inner],ivory);rail(m,outer,.36,'#caae7c');
  for(let i=0;i<24;i++){
    const a=tau*i/24;
    m.beam(vec(24.3*Math.cos(a),.5,14.1*Math.sin(a)),vec(...outer[2*i]),.32,steel);
    rail(m,[outer[2*i],inner[2*i]],.20,'#adac91');
  }
  m.box(0,2.0,13.35,9.8,2.9,1.8,glass);entrance(m,0,14.3,9.2,3.4);
  for(const x of [-4.4,4.4])m.box(x,1.6,14.94,.37,2.8,.32,bronze);
}
function velodrome(m) {
  const profile=(a)=>9+2.0*Math.sin(a)*Math.sin(a);
  const exterior=ellipse(24,14,2.4),drum=ellipse(24,14,profile);
  panels(m,[exterior,drum],glass);
  for(let i=0;i<32;i++){
    const a=i*tau/32;
    m.beam(vec(24.4*Math.cos(a),.6,14.2*Math.sin(a)),vec(24*Math.cos(a+.06),profile(a),14*Math.sin(a+.06)),.52,'#ba8d58');
  }
  panels(m,[ellipse(25.4,15.4,profile),ellipse(18,10.6,13.5),ellipse(12.5,6.1,14.2)],'#ccaa79');
  for(let i=0;i<32;i++){
    const a=i*tau/32;
    rail(m,[[25.4*Math.cos(a),profile(a)+.12,15.4*Math.sin(a)],[18*Math.cos(a+.08),13.67,10.6*Math.sin(a+.08)],[12.5*Math.cos(a+.15),14.4,6.1*Math.sin(a+.15)]],.25,ivory);
  }
  panels(m,[ellipse(19,10,3.4),ellipse(16.5,7.0,1.2)],'#cc9663');
  for(let i=0;i<3;i++)rail(m,ellipse(17+i*.65,7.6+i*.74,1.72+i*.55),.09,i===1?'#b66d53':ivory);
  m.box(0,.8,0,20,.35,6.5,'#6f9e8e');entrance(m,0,14,9.8,3.8);
}
function aquaticArena(m) {
  m.box(0,.70,0,44,.64,26,'#e1d9bc');
  for(const x of [-9.2,9.2]){
    m.box(x,1.18,0,15.7,.28,17.7,'#4aa2b2');
    for(let i=1;i<6;i++)m.box(x-7.85+i*15.7/6,1.35,0,.13,.04,16.9,i%2?'#b75942':'#dfbf5c');
    for(const z of [-8.8,8.8])for(let i=0;i<6;i++)m.box(x-6.55+i*2.62,1.57,z,.65,.32,.56,ivory);
  }
  m.box(0,3,-11.55,42,5,1.35,glass);
  for(const x of [-6,0,6])m.box(x,1.82,10.2,4.7,1.3,2.4,'#74a1a5');
  for(const z of [-12.8,12.8])for(let x=-20;x<=20;x+=2.5)m.box(x,3,z,.2,4.9,.38,ivory);
  const roof=(x,z)=>7.5+6.8*Math.pow(Math.abs(x)/22,1.6)*(z>0?1:.63)+2.5*Math.pow(Math.abs(z)/13.2,2);
  const rows=Array.from({length:13},(_,i)=>{
    const x=-22+i*44/12;
    return Array.from({length:9},(_,j)=>{const z=-13.2+j*26.4/8;return [x,roof(x,z),z];});
  });
  // Retract the center membrane above the pool to reveal the water and lanes.
  panels(m,rows.slice(0,4),'#e4ddbf');panels(m,rows.slice(-4),'#e4ddbf');
  panels(m,rows.slice(3,10).map(row=>row.slice(0,3)),'#ebdfc1');
  for(const row of rows.filter((_,i)=>i%3===0))rail(m,row,.27,ivory);
  for(const x of [-22,22])for(const z of [-13.2,13.2]){
    const peak=vec(x,roof(x,z)+2.9,z);m.beam(vec(x*1.06,.55,z*1.04),peak,.61,bronze);
    for(const d of [0,.15,.30])m.beam(peak,vec(x*(1-d),roof(x*(1-d),z),z),.11,steel);
  }
  entrance(m,0,13.1,12,4.1);m.box(0,4.8,14,16,.36,3.4,ivory);
}

function maritimeMuseum(m) {
  const section=(z,i)=>[[-8.8,2.4+i*.35,z],[-5.6,.9,z],[5.6,.9,z],[8.8,2.4+i*.35,z]];
  m.box(0,1.2,0,17.8,1.3,12.5,'#b3ad98');
  // A cross-section of a timber hull shelters the entrance hall; the folded
  // copper sheathing stops short of the glazed ends, exposing the ship ribs.
  const ribs=[];
  for(let i=0;i<=9;i++){
    const z=-6.4+i*1.42,foot=section(z,i);
    const row=[foot[0],[-7.4,6.7,z],[-3.9,9.6+.75*Math.sin(i*.55),z],[1.1,10.6,z],[6.7,8.6,z],[8.8,4.3,z]];
    ribs.push(row);rail(m,row,.34,bronze);
  }
  panels(m,ribs.map(row=>row.map(([x,y,z])=>[x,y+.17,z]).slice(1,5)),'#71969a');
  m.box(0,3.75,6.32,15.2,5.6,.32,glass);entrance(m,0,6.65,5.2);
  for(let i=0;i<7;i++)m.box(-6.5+i*2.15,3.9,6.55,.17,5,.19,ivory);
}
function fanTheater(m) {
  m.box(0,2.0,0,17,3.2,11.4,glass);entrance(m,0,5.85,6.8,3.1);
  for(let i=0;i<5;i++){
    const x=(i-2)*3.6,crown=9.4+(2-Math.abs(i-2))*1.55,back=-6+Math.abs(i-2)*.55;
    const ridge=[[x-2.6,3.9,6.0],[x-.75,crown,back],[x+2.5,3.8,back+.35]];
    panels(m,[ridge,ridge.map(([u,y,z])=>[u+.38,y-.23,z+1.1])],ivory);
    panels(m,[[[x-2.6,3.9,6],[x-.75,crown,back]],[[x+1.5,4.4,6.6],[x+2.5,3.8,back+.35]]],i%2?'#d9c992':'#efe8cc');
    rail(m,ridge,.24,'#b49c72');
  }
}
function oceanarium(m) {
  const rings=[];
  for(let i=0;i<=16;i++){
    const t=i/16,x=-10+20*t,r=.09+.91*Math.pow(Math.sin(Math.PI*t),.67);
    rings.push(Array.from({length:15},(_,j)=>{const a=Math.PI*j/14;return [x,2.7+9.4*r*Math.sin(a),6.4*r*Math.cos(a)];}));
  }
  m.box(0,1.6,0,17.9,2.3,10.3,glass);panels(m,rings,'#689da3');
  for(let i=2;i<16;i+=2)rail(m,rings[i],.21,'#bbd5ce');
  for(const j of [3,6,9,12])rail(m,rings.map(r=>r[j]),.12,'#9ac5c1');
  m.box(0,1.99,5.55,12,2.85,1.6,glass);entrance(m,-1,6.4,6.7,3.1);
}

const buildings={twinLantern,latticeSpire,skyRing,footballBowl,velodrome,aquaticArena,maritimeMuseum,fanTheater,oceanarium};
export function cityLandmark(mesh,lot,entrance=mesh) {
  const {design,worldSite:site}=lot,family=landmarkDesigns[design].family;
  const frame=new T.Matrix4().makeRotationY(site.angle).setPosition(site.x,.12,site.z);
  const local=transformedMeshes(mesh,frame);
  const sports=family==='sports';
  const width=sports?57:Math.min(23.3,site.width),depth=sports?40:Math.min(17,site.depth);
  local.box(0,.23,0,width,.46,depth,'#c8bfa9');
  const scale=sports?1:Math.min(1,width/21,depth/17);
  const m=transformedMeshes(mesh,frame.clone().multiply(new T.Matrix4().makeScale(scale,scale,scale)));
  buildings[design](m);
  if(sports) {
    for(const x of [-20,-11,11,20]){
      local.box(x,.58,17.9,3.3,.44,1.3,'#aeaa96');local.oval(x,1.06,17.9,1.32,.60,.58,'#82996c');
    }
    const entry=vec(0,.11,20).applyMatrix4(frame);
    ribbon(entrance,[[entry.x,entry.z],lot.curb],3.7,.14,'#ccbd9c');
  }
}
export function landmarkBridge(m,x,kind) {
  const at=(dx,y,z)=>vec(x+dx,y,z),point=(side,z)=>at(side*2.84,bridgeHeight(z)+.41,z);
  for(const side of [-1,1]){
    if(kind==='tiedArch'){
      const arch=Array.from({length:25},(_,i)=>{
        const t=i/24,z=100+44*t;
        return at(side*(3.18-.48*Math.sin(t*Math.PI)),bridgeHeight(z)+.8+12.4*Math.sin(Math.PI*t),z);
      });
      for(let i=1;i<arch.length;i++){
        m.beam(arch[i-1],arch[i],.72,'#a9563e');
        if(i%2===0&&i<24)m.beam(arch[i],point(side,arch[i].z),.14,ivory);
      }
      for(const i of [6,12,18])if(side===1)m.beam(arch[i],at(-Math.abs(arch[i].x-x),arch[i].y,arch[i].z),.37,'#bb7152');
    }else if(kind==='suspension'){
      for(const z of [108,136]){
        m.beam(at(side*3.55,-.5,z),at(side*3.15,18.4,z),.83,ivory);
        if(side===1)for(const y of [14.6,17.9])m.beam(at(-3.2,y,z),at(3.2,y,z),.63,ivory);
      }
      for(const [a,b,ya,yb,sag] of [[98,108,1,18,0],[108,136,18,18,7.8],[136,146,18,1,0]]){
        let prev=at(side*3.25,ya,a);
        for(let i=1;i<=12;i++){
          const t=i/12,z=a+(b-a)*t,p=at(side*3.25,ya+(yb-ya)*t-sag*4*t*(1-t),z);
          m.beam(prev,p,.25,steel);
          if(i%2===0&&i<12&&a===108)m.beam(p,point(side,z),.12,steel);
          prev=p;
        }
      }
    }else{
      const crown=at(side*1.03,23,111);
      m.beam(at(side*3.69,-.35,106),crown,.97,ivory);
      if(side===1)m.beam(crown,at(-1.03,23,111),.76,ivory);
      for(let i=0;i<7;i++){
        const t=i/7,head=at(side*(1.04+t*.85),22.8-t*6,111-t*1.45);
        m.beam(head,point(side,119+i*3.6),.14,'#b4885a');
        if(i%2===0)m.beam(head,point(side,98+i*1.5),.19,'#997653');
      }
    }
  }
}
