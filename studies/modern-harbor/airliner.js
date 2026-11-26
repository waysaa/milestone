import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const schemes=[
  {tail:'#227673',stripe:'#c79e52',length:1,span:1},
  {tail:'#a54a39',stripe:'#d2a874',length:1.06,span:1.02},
  {tail:'#284e70',stripe:'#68b2be',length:.92,span:.96}
];
const white='#e8e9e5',alloy='#bdc6c8',dark='#25333c';
const v=(x,y,z)=>new T.Vector3(x,y,z);
const circle=2*Math.PI;
function painted(geometry,color){
  const g=geometry.index?geometry.toNonIndexed():geometry;
  g.deleteAttribute('uv');
  const rgb=new T.Color(color),values=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<values.length;i+=3)rgb.toArray(values,i);
  g.setAttribute('color',new T.BufferAttribute(values,3));return g;
}
function skin(){
  const p=[],n=[],colors=[];
  function triangle(a,b,c,out,color,normals){
    const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if(normal.lengthSq()<.01)return;
    const reverse=normal.dot(out)<0,indices=reverse?[0,2,1]:[0,1,2],pts=[a,b,c];
    if(reverse)normal.negate();
    const rgb=new T.Color(color);
    for(const i of indices){p.push(...pts[i].toArray());n.push(...(normals?normals[i]:normal).toArray());colors.push(rgb.r,rgb.g,rgb.b);}
  }
  function quad(points,out,color,normals){
    for(const ids of [[0,1,2],[0,2,3]])triangle(...ids.map(i=>points[i]),out,color,normals&&ids.map(i=>normals[i]));
  }
  function finish(){
    const g=new T.BufferGeometry();
    for(const [key,data] of [['position',p],['normal',n],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
    return g;
  }
  return {quad,finish};
}

// Stations along the longitudinal axis describe a nearly constant-section cabin,
// a lowered radome, and a tail cone that rises above the rear pressure bulkhead.
const stations=[
  [-7.78,.027,.032,1.84],[-7.40,.17,.21,1.84],[-6.45,.39,.44,1.77],
  [-5.1,.67,.66,1.66],[-3.85,.79,.785,1.57],[-2.6,.814,.815,1.54],
  [3.98,.814,.815,1.54],[4.90,.788,.79,1.53],[5.57,.718,.696,1.49],
  [6.12,.613,.51,1.41],[6.69,.455,.36,1.34],[7.12,.275,.225,1.31],[7.39,.035,.035,1.32]
];
function station(z){
  const i=stations.findIndex(s=>s[0]>=z),a=stations[Math.max(0,i-1)],b=stations[i<0?stations.length-1:i];
  const t=T.MathUtils.clamp((z-a[0])/(b[0]-a[0]||1),0,1);
  return a.map((value,k)=>T.MathUtils.lerp(value,b[k],t));
}
function fuselagePoint(z,angle,lift=0){
  const [,w,h,y]=station(z);
  return v((w+lift)*Math.sin(angle),y+(h+lift)*Math.cos(angle),z);
}
function fuselageNormal(z,angle){
  const tangent=fuselagePoint(z+.04,angle).sub(fuselagePoint(z-.04,angle));
  return tangent.cross(fuselagePoint(z,angle+.01).sub(fuselagePoint(z,angle-.01))).normalize();
}
function roundedShell(skin,scheme){
  const segments=36;
  for(let j=1;j<stations.length;j++)for(let i=0;i<segments;i++){
    const a=circle*i/segments,b=circle*(i+1)/segments,mid=(a+b)/2;
    const points=[[stations[j-1][0],a],[stations[j][0],a],[stations[j][0],b],[stations[j-1][0],b]];
    const normals=points.map(([z,t])=>fuselageNormal(z,t));
    skin.quad(points.map(([z,t])=>fuselagePoint(z,t)),v(Math.sin(mid),Math.cos(mid),0),
      Math.cos(mid)<-.65?'#b3bdbf':Math.cos(mid)<-.49?scheme.stripe:white,normals);
  }
  // Give both curved end caps a closed surface as viewed from the apron.
  for(const k of [0,stations.length-1])for(let i=0;i<segments;i++){
    const [z,,,y]=stations[k],end=v(0,y,z),out=v(0,0,k?1:-1);
    skin.quad([end,fuselagePoint(z,circle*i/segments),fuselagePoint(z,circle*(i+1)/segments),end],out,white);
  }
}
function cabinWindows(skin,side,count){
  function patch(coords,color,lift=.013){
    const pts=coords.map(([z,a])=>fuselagePoint(z,side*a,lift));
    const normals=coords.map(([z,a])=>fuselageNormal(z,side*a));
    skin.quad(pts,normals[0],color,normals);
  }
  function windshield(coords){
    // Subdivide the glass along the compound nose curvature to keep every point
    // above the radome even at oblique views.
    const sample=(u,v)=>[0,1].map(k=>T.MathUtils.lerp(
      T.MathUtils.lerp(coords[0][k],coords[1][k],u),T.MathUtils.lerp(coords[3][k],coords[2][k],u),v));
    for(let i=0;i<5;i++)for(let j=0;j<3;j++){
      patch([sample(i/5,j/3),sample((i+1)/5,j/3),sample((i+1)/5,(j+1)/3),sample(i/5,(j+1)/3)],dark,.022);
    }
  }
  for(let i=0;i<count;i++){
    const z=-4.48+i*9.11/(count-1);
    if(Math.abs(z)<.25)continue;
    // Rounded cabin lights, in two bands of trapezoids following the shell.
    const shape=[[z-.063,1.06],[z+.063,1.06],[z+.102,1.14],[z+.102,1.33],[z+.06,1.405],[z-.06,1.405],[z-.102,1.33],[z-.102,1.14]];
    for(let k=1;k<shape.length-1;k++)patch([shape[0],shape[k],shape[k+1],shape[0]],dark,.016);
  }
  // Dark cockpit panes follow the sloping fuselage roof and wrap around the nose.
  windshield([[6.40,.035],[6.24,.69],[5.71,.79],[5.96,.035]]);
  windshield([[6.22,.72],[5.94,1.19],[5.40,1.24],[5.68,.83]]);
  windshield([[5.90,1.22],[5.53,1.39],[5.13,1.33],[5.38,1.28]]);
  for(const z of [-4.95,4.98]){
    for(const a of [.88,1.94])patch([[z-.21,a],[z+.21,a],[z+.21,a+.032],[z-.21,a+.032]],'#829096');
    for(const dx of [-.21,.19])patch([[z+dx,.88],[z+dx+.025,.88],[z+dx+.025,1.97],[z+dx,1.97]],'#829096');
  }
}
// A closed airfoil section with a rounded leading edge, maximum thickness ahead
// of mid-chord and thin trailing flap. Independent sections set sweep and dihedral.
const foil=[[0,0],[.055,.76],[.24,1],[.66,.58],[.79,.31],[.805,.29],[1,-.04],[.76,-.22],[.24,-.36],[.045,-.27]];
function liftingSurface(skin,sections,point,paint){
  const loops=sections.map(s=>foil.map(([u,h])=>point(s,u,h)));
  for(let j=1;j<loops.length;j++){
    const center=point(sections[j-1],.43,.05).lerp(point(sections[j],.43,.05),.5);
    for(let i=0;i<foil.length;i++){
      const k=(i+1)%foil.length,pts=[loops[j-1][i],loops[j][i],loops[j][k],loops[j-1][k]];
      const out=pts.reduce((sum,p)=>sum.add(p),v(0,0,0)).multiplyScalar(.25).sub(center);
      skin.quad(pts,out,paint(i,j));
    }
  }
  const tip=loops.at(-1),out=point(sections.at(-1),.5,0).sub(point(sections.at(-2),.5,0));
  for(let i=1;i<tip.length-1;i++)skin.quad([tip[0],tip[i],tip[i+1],tip[0]],out,paint(0,loops.length-1));
}
function nacelle(skin,side,scheme){
  const x=side*2.47,y=.72;
  // The intake rolls back inside the nacelle down to the recessed fan disk.
  const rings=[[-1.21,.25,'#4a5356'],[-.91,.37,'#657176'],[-.61,.435,scheme.tail],
    [.41,.49,scheme.tail],[.69,.48,scheme.tail],[.775,.45,alloy],[.79,.386,alloy],[.65,.355,'#45515a'],[.49,.345,'#303c44']];
  const point=(t,r,z)=>v(x+r*Math.sin(t),y+r*Math.cos(t),z+1.01);
  for(let k=1;k<rings.length;k++)for(let i=0;i<24;i++){
    const [az,ar]=rings[k-1],[bz,br,color]=rings[k],a=circle*i/24,b=circle*(i+1)/24;
    const normal=t=>v((bz-az)*Math.sin(t),(bz-az)*Math.cos(t),ar-br).normalize();
    const normals=[normal(a),normal(a),normal(b),normal(b)];
    skin.quad([point(a,ar,az),point(a,br,bz),point(b,br,bz),point(b,ar,az)],normals[0],color,normals);
  }
  for(let i=0;i<24;i++){
    const a=circle*i/24,b=circle*(i+1)/24;
    skin.quad([point(a,.07,.507),point(a+.25,.345,.497),point(b+.25,.345,.497),point(b,.07,.507)],
      v(0,0,1),i%2?'#6d787c':'#394750');
    skin.quad([point(a,.074,.505),point(b,.074,.505),point(0,0,.62),point(0,0,.62)],v(0,0,1),alloy);
    skin.quad([point(a,.25,-1.208),point(b,.25,-1.208),point(0,0,-1.16),point(0,0,-1.16)],v(0,0,-1),dark);
  }
}
const wheel=new T.CylinderGeometry(1,1,1,16).rotateZ(Math.PI/2);
export function landingGear(index){
  const pieces=[],scale=schemes[index].length;
  function cylinder(x,y,z,radius,length,color,axle){
    const g=axle?wheel.clone().scale(length,radius,radius):new T.CylinderGeometry(radius,radius,length,10);
    pieces.push(painted(g.translate(x,y,z*scale),color));
  }
  for(const [x,z,r] of [[0,4.65,.174],[-.90,-.72,.25],[.90,-.72,.25]]){
    cylinder(x,.59,z,.065,.79,alloy,false);
    for(const side of [-1,1]){
      const wx=x+side*(r*.55);
      cylinder(wx,r,z,r,r*.62,'#2b3033',true);
      cylinder(wx+side*r*.33,r,z,r*.46,.035,'#939da1',true);
    }
  }
  return mergeGeometries(pieces);
}
export function airlinerModel(index){
  const scheme=schemes[index],body=skin();
  roundedShell(body,scheme);
  for(const side of [-1,1]){
    cabinWindows(body,side,index===2?24:29);
    const peer=(s,u,h)=>v(side*s[0]*scheme.span,s[1]+s[4]*h,s[2]-u*s[3]);
    liftingSurface(body,[[.50,1.02,1.71,4.12,.30],[2.48,1.20,.95,2.99,.23],
      [5.26,1.38,-.42,1.55,.12],[6.99,1.58,-1.32,.74,.062],[7.22,1.82,-1.50,.59,.045],[7.47,2.52,-1.89,.26,.025]],
      peer,(i,j)=>j>=5?scheme.tail:i===4?'#7e9197':i===0?'#e3e6e4':'#b8c3c8');
    liftingSurface(body,[[.16,1.77,-4.42,2.22,.15],[1.26,1.86,-4.95,1.60,.12],[2.80,2.07,-5.92,.66,.05]],
      peer,(i)=>i===4?'#889698':alloy);
    liftingSurface(body,[[1.04,0,1.38,1.53,.13],[1.19,0,.85,1.60,.12]],
      (s,u,h)=>v(side*(2.47+h*s[4]),s[0],s[2]-u*s[3]),()=>alloy);
    nacelle(body,side,scheme);
  }
  liftingSurface(body,[[1.84,-3.76,3.42,.20],[2.45,-4.78,2.50,.18],[3.52,-5.72,1.80,.12],[3.75,-5.85,1.65,.10],[4.51,-6.38,1.10,.06]],
    (s,u,h)=>v(s[3]*h,s[0],s[1]-u*s[2]),(_,j)=>j===3?scheme.stripe:scheme.tail);
  return body.finish().scale(1,1,scheme.length);
}

export function airlineTitles(index){
  const titles=['CAPE AIR','MERIDIAN','BAYLINE'],registrations=['HC-217','HC-462','HC-308'];
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=schemes[index].tail;ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.font='bold 81px sans-serif';ctx.fillText(titles[index],256,48,484);
  ctx.font='54px sans-serif';ctx.fillText(registrations[index],256,129);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const material=new T.MeshStandardMaterial({map,alphaTest:.25,roughness:.43,metalness:.07});
  const p=[],uv=[];
  for(const side of [-1,1]){
    function label(z0,z1,top,bottom,v0,v1){
      for(let j=0;j<8;j++)for(let k=0;k<3;k++){
        for(const [du,dv] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
          const u=(j+du)/8,t=(k+dv)/3,z=T.MathUtils.lerp(z0,z1,side>0?1-u:u);
          const pos=fuselagePoint(z,side*T.MathUtils.lerp(bottom,top,t),.014);
          p.push(pos.x,pos.y,pos.z*schemes[index].length);uv.push(u,T.MathUtils.lerp(v0,v1,t));
        }
      }
    }
    label(.22,4.06,.64,1.055,.39,1);
    label(-4.74,-3.46,1.52,1.74,0,.39);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.computeVertexNormals();
  return {geometry,material};
}
