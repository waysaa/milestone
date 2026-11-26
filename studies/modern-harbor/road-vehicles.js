import * as T from 'three';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';

const finishes=['#b8483d','#e8e6dd','#3e6e88','#5e8d7d','#ae8963','#687384'];
const windowTint='#354f60',rubber='#303536',alloy='#a6b1b2',lamp='#fff1c8',tail='#ba3c34';
const white='#dfdfd4';

// Sections run in metres along the longitudinal axis, with the nose toward +Z.
function coachwork(){
  const positions=[],colors=[],color=new T.Color();
  function triangle(a,b,c,paint){
    positions.push(...a,...b,...c);
    for(const point of [a,b,c]){
      color.set(typeof paint==='function'?paint(point):paint);colors.push(color.r,color.g,color.b);
    }
  }
  function quad(a,b,c,d,paint){triangle(a,b,c,paint);triangle(a,c,d,paint);}
  function loft(rings,paint){
    const count=rings[0].length;
    for(let k=1;k<rings.length;k++)for(let i=0;i<count;i++){
      const j=(i+1)%count;
      quad(rings[k-1][i],rings[k][i],rings[k][j],rings[k-1][j],paint(i,k));
    }
    for(let i=1;i<count-1;i++){
      triangle(rings[0][0],rings[0][i],rings[0][i+1],paint(-1,0));
      const end=rings.at(-1);triangle(end[0],end[i+1],end[i],paint(-1,rings.length));
    }
  }
  function section(z,w,low,top,corner,crown=0){
    const bevel=Math.min(corner,(top-low)*.36);
    return [[-w*.85,low,z],[-w,low+bevel,z],[-w,top-bevel,z],[-w+corner,top,z],
      [0,top+crown,z],[w-corner,top,z],[w,top-bevel,z],[w,low+bevel,z],[w*.85,low,z]];
  }
  function shell(rows,color,corner=.08,crown=.025){
    loft(rows.map(([z,w,lo,hi])=>section(z,w,lo,hi,corner,crown)),()=>color);
  }
  function bar(x,y,z,w,h,d,paint){
    const points=[];
    for(const dz of [-1,1])for(const dy of [-1,1])for(const dx of [-1,1])points.push([x+dx*w/2,y+dy*h/2,z+dz*d/2]);
    for(const [a,b,c,e] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[2,6,7,3],[0,1,5,4]])quad(points[a],points[b],points[c],points[e],paint);
  }
  function wheel(x,y,z,r,width){
    const s=Math.sign(x),n=12;
    for(let k=0;k<n;k++){
      const a=k*2*Math.PI/n,b=(k+1)*2*Math.PI/n;
      const point=(angle,radius,depth)=>[x+s*depth,y+Math.cos(angle)*radius,z+Math.sin(angle)*radius];
      const side=(a,b,c,d,col)=>s>0?quad(a,b,c,d,col):quad(d,c,b,a,col);
      side(point(a,r,width/2),point(a,r,-width/2),point(b,r,-width/2),point(b,r,width/2),rubber);
      side(point(a,r,width/2),point(b,r,width/2),point(b,r*.67,width*.58),point(a,r*.67,width*.58),'#444b4b');
      const outer=.65*r,inner=.53*r;
      side(point(a,outer,width*.60),point(b,outer,width*.60),point(b,inner,width*.62),point(a,inner,width*.62),alloy);
      const center=[x+s*width*.59,y,z];
      const disk=(a,b,r,depth,paint)=>s>0?triangle(center,point(a,r,depth),point(b,r,depth),paint):triangle(center,point(b,r,depth),point(a,r,depth),paint);
      disk(a,b,inner,width*.59,'#424b4f');
      if(k%2===0)side(point(a,r*.14,width*.66),point(a+.29,r*.14,width*.66),point(b,inner,width*.63),point(b-.13,inner,width*.63),alloy);
      disk(a,b,r*.17,width*.70,alloy);
    }
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));return toCreasedNormals(g,.67);
  }
  return {triangle,quad,loft,section,shell,bar,wheel,finish};
}

// Length, half width, belt height, roof height, rear glass base, roof ends and windshield base.
// Longitudinal cabin positions are fractions of full body length.
const profiles={
  sedan:[3.28,.62,.60,1.01,-.349,-.205,.105,.295],
  taxi:[3.28,.62,.60,1.01,-.349,-.205,.105,.295],
  hatch:[2.82,.60,.62,1.04,-.457,-.362,.085,.314],
  wagon:[3.45,.625,.63,1.055,-.467,-.395,.105,.29],
  suv:[3.45,.676,.735,1.205,-.452,-.344,.09,.308],
  mpv:[3.38,.653,.69,1.23,-.47,-.389,.141,.385],
  pickup:[3.79,.67,.75,1.19,-.105,-.079,.149,.302]
};
function passenger(m,kind,paint){
  const [l,w,belt,roof,back,roofBack,roofFront,front]=profiles[kind],utility=kind==='suv'||kind==='pickup';
  const r=utility?.263:.224,base=utility?.233:.172,axles=[-.305*l,.302*l];
  const zs=[-.5*l,-.47*l,-.395*l,0,.39*l,.47*l,.50*l];
  for(const az of axles)for(const f of [-1,-.73,0,.73,1])zs.push(az+f*r*1.12);
  zs.sort((a,b)=>a-b);
  const rows=zs.map(z=>{
    const f=z/l,nose=Math.max(0,(f-.22)/.28),ends=Math.max(0,(Math.abs(f)-.402)/.098);
    const arch=Math.min(...axles.map(a=>Math.abs(a-z)))/(r*1.12);
    const low=arch<1?r+Math.sqrt(1-arch*arch)*r*1.035:base;
    const top=belt-.094*nose-.064*ends;
    return [z,w*(1-.129*ends),Math.min(low,top-.065),top];
  });
  m.shell(rows,paint,.087,.026);
  const dark='#263b49',reflection=new T.Color(),horizon=new T.Color('#3b5563'),sky=new T.Color('#8da6ac');
  const glazing=p=>reflection.lerpColors(horizon,sky,Math.max(0,Math.min(1,(p[1]-belt)/(roof-belt))));
  function cabinRing(f,width,top,topWidth){
    const z=f*l,lo=belt+.015;
    return [[-width,lo,z],[-topWidth,top,z],[0,top+.031,z],[topWidth,top,z],[width,lo,z]];
  }
  const roofWidth=w*(kind==='mpv'?.83:.77);
  const cabin=[cabinRing(back,w*.94,belt+.055,w*.90),cabinRing(roofBack,w*.95,roof-.045,roofWidth),
    cabinRing((roofBack+roofFront)/2,w*.95,roof,roofWidth*1.02),cabinRing(roofFront,w*.95,roof-.025,roofWidth),
    cabinRing(front,w*.93,belt+.056,w*.89)];
  m.loft(cabin,(face,k)=>{
    if(face===0||face===3)return windowTint;
    if(face===1||face===2)return k===1?dark:k===4?glazing:paint;
    return paint;
  });
  // Narrow pillars follow the actual side glass from belt to roof, leaving the glass recessed.
  for(const s of [-1,1]){
    for(const [f,rise] of [[roofBack,.94],[(roofBack+roofFront)*.5,1],[roofFront,.95]]){
      const a=[s*(w*.954),belt+.027,f*l],b=[s*(roofWidth+.007),belt+(roof-belt)*rise,f*l+.015];
      const thickness=f===roofFront?.039:.048;
      const q=[a,[a[0],a[1],a[2]+thickness],[b[0],b[1],b[2]+thickness],b];
      if(s>0)q.reverse();m.quad(...q,f===roofBack?paint:dark);
    }
    const flank=s*(w+.004);
    // Door shut lines and sill moulding read at the inspection zoom.
    m.bar(flank,belt-.16,-.052*l,.009,.248,.013,'#546261');
    if(kind!=='pickup')m.bar(flank,belt-.073,.020*l,.020,.026,.103,alloy);
    m.bar(s*w,base+.054,0,.033,utility?.085:.032,(axles[1]-axles[0])-r*2.20,utility?'#424b4c':'#758181');
    if(utility)for(const az of axles){
      for(let i=0;i<8;i++){
        const a=Math.PI*i/8,b=Math.PI*(i+1)/8;
        const pt=(angle,radius)=>[s*(w+.006),r+Math.sin(angle)*radius,az+Math.cos(angle)*radius];
        const q=[pt(a,r*1.03),pt(b,r*1.03),pt(b,r*1.20),pt(a,r*1.20)];
        if(s<0)q.reverse();m.quad(...q,'#485052');
      }
    }
    m.bar(flank,belt-.071,-.09*l,.021,.027,.112,alloy);
    m.bar(s*(w+.045),belt+.055,.154*l,.124,.085,.15,paint);
    // The lens polygons wrap the tapered nose and tail just above the bumpers.
    for(const [dir,color] of [[1,lamp],[-1,tail]]){
      const z=dir*l*.501,outer=s*w*.82,inner=s*w*.43,top=belt-(dir>0?.176:.09);
      const q=[[inner,top-.052,z],[outer,top-.041,z],[outer,top+.017,z],[inner,top+.003,z]];
      if(dir*s<0)q.reverse();m.quad(...q,color);
    }
    const pillar=(lower,upper,step)=>{
      const b=[s*w*.943,belt+.031,lower*l],a=[s*(roofWidth+.007),roof-.037,upper*l];
      const q=[b,[b[0],b[1],b[2]+step],[a[0],a[1],a[2]+step],a];
      if(s>0)q.reverse();m.quad(...q,paint);
    };
    pillar(back,roofBack,.051);pillar(front-.014,roofFront-.014,.047);
  }
  m.bar(0,belt-.228,l*.498,w*.86,.103,.042,dark);
  m.bar(0,belt-.273,l*.508,.178,.057,.016,'#ddd8c4');
  m.bar(0,belt-.253,-l*.499,.225,.081,.028,'#d6cfb5');
  for(const az of axles)for(const s of [-1,1])m.wheel(s*(w-.047),r,az,r,.125);
  if(kind==='pickup'){
    const d=l*.34,cz=-.30*l;
    m.bar(0,belt+.037,cz,w*1.67,.07,d,'#414b4a');
    for(const s of [-1,1])m.bar(s*w*.89,belt+.111,cz,.099,.18,d,paint);
    m.bar(0,belt+.108,-.469*l,2*w*.9,.16,.104,paint);
    for(const x of [-.33,-.11,.11,.33])m.bar(x,belt+.087,cz,.032,.037,d*.85,'#66706b');
  }
  if(kind==='suv'||kind==='wagon'){
    for(const s of [-1,1]){
      const center=(roofBack+roofFront)*l/2,span=(roofFront-roofBack)*l*.84;
      m.bar(s*roofWidth*.88,roof+.049,center,.044,.041,span,'#677475');
      for(const end of [-1,1])m.bar(s*roofWidth*.88,roof+.010,center+end*span*.45,.055,.069,.086,'#536262');
    }
  }
  if(kind==='taxi')m.shell([[-.27,.19,roof+.03,roof+.155],[.02,.16,roof+.04,roof+.147]],'#fff3bf',.044,.017);
  return m.finish();
}
function commercial(m,kind,paint){
  const bus=kind==='bus',truck=kind==='truck',l=bus?5.60:truck?5.08:3.68,w=bus?.745:truck?.706:.642;
  const r=truck?.284:bus?.266:.231,roof=bus?1.62:truck?1.54:1.39,front=l/2;
  m.shell([[-front,w*.83,.21,.50],[-front+.18,w,.20,.55],[front-.23,w,.20,.56],[front,w*.82,.25,.50]],paint,.09,.018);
  const rear=truck?front-1.39:-front+.02;
  const base=bus?.73:.77,z=front+.008;
  function skin(y,half,nose,stern){
    const corner=.145;
    return [[-half+corner,y,nose],[0,y,nose+.015],[half-corner,y,nose],
      [half,y,nose-corner],[half,y,stern+corner],[half-corner,y,stern],
      [-half+corner,y,stern],[-half,y,stern+corner],[-half,y,nose-corner]];
  }
  const rings=[skin(.43,w-.03,front,rear),skin(base,w,front-.008,rear),skin(roof-.139,w-.024,front-(bus?.10:.29),rear+.046),
    skin(roof-.045,w-.038,front-(bus?.13:.33),rear+.063),skin(roof,w-.091,front-(bus?.18:.37),rear+.10)];
  for(let k=1;k<rings.length;k++)for(let i=0;i<9;i++){
    const j=(i+1)%9,windshield=i<3||i===8;
    const panel=k===2&&(windshield||bus)?(windshield?'#4b6977':windowTint):paint;
    m.quad(rings[k-1][i],rings[k-1][j],rings[k][j],rings[k][i],panel);
  }
  for(let i=1;i<8;i++)m.triangle(rings[4][0],rings[4][i],rings[4][i+1],paint);
  for(const s of [-1,1]){
    const panel=(a,b,topA,topB,color)=>{
      const q=[[s*(w+.002),base,b],[s*(w+.002),base,a],[s*(w-.022),roof-.139,topA],[s*(w-.022),roof-.139,topB]];
      if(s>0)q.reverse();m.quad(...q,color);
    };
    if(bus){
      for(let i=1;i<8;i++){const at=front-.14-i*(l-.30)/8;panel(at+.026,at-.026,at+.026,at-.026,paint);}
    }else{
      panel(front-.16,front-1.09,front-.44,front-1.09,windowTint);
      panel(front-.83,front-.86,front-.83,front-.86,paint);
    }
    m.bar(s*w*.69,.505,z,.24,.085,.040,lamp);
    m.bar(s*w*.74,.608,-front,.167,.142,.052,tail);
    if(bus){
      for(const dz of [-.15,1.86]){m.bar(s*(w+.01),.79,dz,.022,.83,.51,'#384f56');m.bar(s*(w+.025),.81,dz,.018,.83,.032,alloy);}
    }
  }
  if(truck){
    m.shell([[-front+.03,w*.95,.54,1.70],[-front+.10,w*1.02,.55,1.77],[rear-.08,w*1.02,.55,1.77]],'#cad0c9',.038,.017);
    for(let j=0;j<7;j++)for(const s of [-1,1])m.bar(s*(w*1.025),1.15,-front+.19+j*.43,.028,1.04,.039,'#b4bdb7');
    m.shell([[rear+.18,w*.76,roof,roof+.24],[front-.52,w*.66,roof,roof+.17],[front-.30,w*.59,roof-.02,roof+.019]],paint,.04,0);
  }else if(bus){
    m.shell([[-1.54,.46,roof+.07,roof+.23],[-1.34,.48,roof+.07,roof+.28],[.65,.44,roof+.06,roof+.21]],white,.081,0);
    m.bar(0,roof-.208,front-.063,.73,.118,.055,'#26383d');
    m.bar(0,roof-.204,front-.030,.45,.034,.014,'#ddbb70');
  }else{
    for(const s of [-1,1]){
      m.bar(s*(w+.009),.75,-.49,.022,.044,.70,'#a3b1aa');
      m.bar(s*w*.91,1.04,-front+.12,.049,.42,.114,tail);
    }
  }
  m.bar(0,.437,front+.012,w*.78,.111,.056,'#3c4950');
  for(const az of (truck?[-1.53,-.95,1.66]:[-l*.316,l*.311]))for(const s of [-1,1])m.wheel(s*(w-.039),r,az,r,.15);
  return m.finish();
}
export function roadVehicle(kind,index=0){
  const m=coachwork(),paint=kind==='taxi'?'#e8b641':kind==='bus'?'#388d88':finishes[index%finishes.length];
  return profiles[kind]?passenger(m,kind,paint):commercial(m,kind,paint);
}
