import * as T from 'three';
import {approachSections} from './quay-approach.js';
import {portYardModel} from './waterfront-estates.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const oak=0x936539, dark=0x594734, pine=0xc19863, iron=0x454e50, brass=0xcba255;
const stone=0xb8ac94, lime=0xe1cba4, russet=0xb65e40, blue=0x4a7180, jade=0x6e8571, canvas=0xe1cd99;
const brick=0xa8563f, terracotta=0xc46b48, ochre=0xdec291, cream=0xede2c8, slate=0x51646f, copper=0x5c8f82, navy=0x38556a;
const timber=[0x947553,0xb39a71,0x9f8667], masonry=[stone,0xcac0a5,0xa9a38e];
const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide});
const library=new Map();
const up=new T.Vector3(0,1,0);

function assemble(key,access){
  const parts=[],joints=[];
  function joint(start,mode,x,y,z){
    joints.push({start,end:parts.length,mode,pivot:[x,y,z]});
  }
  function place(geo,x,y,z,col,rx=0,ry=0,rz=0){
    geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z);geo.deleteAttribute('uv');
    const rgb=new T.Color(col),colors=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(geo);
  }
  function box(x,y,z,w,h,d,col,rx=0,ry=0,rz=0){place(new T.BoxGeometry(w,h,d),x,y,z,col,rx,ry,rz);}
  function pole(x,y,z,base,top,h,col,n=10){place(new T.CylinderGeometry(top,base,h,n),x,y+h/2,z,col);}
  function bar(a,b,r,col,n=7){
    const from=new T.Vector3(...a),to=new T.Vector3(...b),dir=to.clone().sub(from);
    const g=new T.CylinderGeometry(r,r,dir.length(),n);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
    place(g,...from.lerp(to,.5).toArray(),col);
  }
  function hoop(x,y,z,r,t,col){place(new T.TorusGeometry(r,t,5,16),x,y,z,col);}
  function wheel(x,y,z,r){
    const start=parts.length;hoop(x,y,z,r,.075,oak);
    for(let i=0;i<4;i++){const a=Math.PI*i/4,c=Math.cos(a)*r,s=Math.sin(a)*r;bar([x-c,y-s,z],[x+c,y+s,z],.055,pine);}
    pole(x,y-.12,z,.13,.13,.24,iron);joint(start,key==='handcart'?'cart':['bucketHoist','yardHoist'].includes(key)?'treadwheel':'wheel',x,y,z);
  }
  function canvasPanel(a,b,h,shade,flag=false){
    const verts=[],indices=[];
    for(let j=0;j<=6;j++){
      const t=j/6,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t;
      verts.push(x,y,z,x,y-h+.15*Math.sin(Math.PI*t),z+.19*Math.sin(5*t));
      if(j){const k=2*j;indices.push(k-2,k-1,k,k,k-1,k+1);}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();place(g,0,0,0,shade);joint(parts.length-1,flag?'flag':'sail',...a);
  }
  function roof(x,y,z,w,d,rise,shade){
    for(const side of [-1,1]){
      const slope=Math.atan2(rise,d/2),length=Math.hypot(rise,d/2);
      box(x,y+rise/2,z+side*d*.25,w,.17,length,shade,side*slope);
      for(let i=-1;i<=1;i++)bar([x+i*w*.42,y+rise+.09,z],[x+i*w*.42,y+.09,z+side*d/2],.054,timber[1]);
    }
    bar([x-w/2,y+rise,z],[x+w/2,y+rise,z],.10,dark);
  }
  function frame(x,z,w,d,h,shade,wall=false){
    box(x,.11,z,w,.22,d,stone);
    for(const u of [-w*.46,0,w*.46])for(const v of [-d*.46,d*.46]){
      box(x+u,h*.5,z+v,.19,h,.19,dark);
      bar([x+u,h-.7,z+v],[x+u+(u<=0?.53:-.53),h-.09,z+v],.075,oak);
    }
    if(wall)box(x,h*.45,z-d*.44,w*.98,h*.90,.20,lime);
    box(x,h,z+d*.45,w,.21,.21,dark);roof(x,h,z,w+.4,d+.4,d*.31,shade);
  }
  function slats(x,y,z,w,d,shade){
    for(let k=0;k<7;k++)box(x-w*.43+k*w*.144,y,z,w*.131,.12,d,shade);
  }
  function tank(x,y,z,r,h,shade){
    const profile=[[0,r*.82],[h*.19,r*.96],[h*.48,r],[h*.82,r*.96],[h,r*.82]];
    place(new T.LatheGeometry(profile.map(([v,r])=>new T.Vector2(r,v)),12),x,y,z,shade);
    for(const ratio of [.14,.78])pole(x,y+h*ratio,z,r*.974,r*.974,.07,iron,12);
    pole(x,y+h-.04,z,r*.82,r*.82,.07,pine,12);
  }
  function pile(x,z,r=.17,h=2.1){pole(x,-.70,z,r,r*.88,h,dark);}
  function stocks(type,x=0,y=0,z=0,scale=1){
    if(type==='mastBundle'||type==='plankStack'||type==='logRaft'){
      for(const dx of [-.8,.8])box(x+dx*scale,y+.15*scale,z,.26*scale,.3*scale,1.56*scale,dark);
      const plank=type==='plankStack',height=type==='logRaft'?1:3;
      for(let j=0;j<height;j++)for(let k=0;k<3-(plank?0:j);k++){
        const p=z+(k-(2-(plank?0:j))*.5)*.42*scale,h=y+(.42+j*.35)*scale;
        if(plank)box(x,h,p,3.09*scale,.24*scale,.40*scale,timber[(j+k)%3]);
        else bar([x-1.53*scale,h,p],[x+1.51*scale,h,p],.24*scale,timber[(j+k)%3],10);
      }
    }else if(type==='waterButts'||type==='jarCrates'){
      const jar=type==='jarCrates';
      for(const dx of [-.65,.65])for(const dz of [-.44,.44]){
        const px=x+dx*scale,pz=z+dz*scale;
        tank(px,y,pz,.43*scale,1.13*scale,jar?russet:oak);
        if(jar)pole(px,y+1.12*scale,pz,.24*scale,.19*scale,.26*scale,lime);
      }
      if(jar)for(const sign of [-1,1])box(x,y+.53*scale,z+sign*.91*scale,2.5*scale,.12*scale,.12*scale,pine);
    }else if(type==='clothBolts'){
      for(const [j,shade] of [blue,russet,canvas,jade,canvas].entries()){
        const px=x+(j<3?j-1:j-3.5)*.53*scale,py=y+(j<3?.27:.75)*scale;
        bar([px,py,z-.64*scale],[px,py,z+.65*scale],.29*scale,shade,12);
      }
    }else if(type==='grainSacks'){
      for(const [dx,dy,dz] of [[-.6,0,-.32],[.6,0,-.32],[-.6,0,.42],[.6,0,.42],[0,.55,.1]]){
        const px=x+dx*scale,py=y+(dy+.35)*scale,pz=z+dz*scale;
        const g=new T.SphereGeometry(1,8,6);g.scale(.63*scale,.43*scale,.47*scale);place(g,px,py,pz,canvas);
        pole(px,py+.33*scale,pz,.14*scale,.08*scale,.19*scale,dark,7);
      }
    }else{
      for(const [dx,dy,dz] of [[-.55,0,-.39],[.55,0,-.39],[-.55,0,.44],[.55,0,.44],[0,.62,.1]]){
        const px=x+dx*scale,py=y+(dy+.33)*scale,pz=z+dz*scale,shade=type==='silkChests'?oak:canvas;
        box(px,py,pz,1.03*scale,.64*scale,.76*scale,shade);
        for(const s of [-1,1])box(px+s*.28*scale,py,pz,.08*scale,.68*scale,.80*scale,dark);
      }
    }
  }
  function approach(){
    const sections=approachSections(key,access);
    if(sections.length<2)return;
    const stonework=key==='fleetQuay',base=stonework?-.935:.92,top=1.30;
    const vertices=[],colors=[],indices=[],tint=new T.Color();
    function quad(a,b,c,d,shade){
      const i=vertices.length/3;tint.setHex(shade);
      for(const point of [a,b,c,d]){vertices.push(...point);colors.push(tint.r,tint.g,tint.b);}
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    // A continuous fascia carries a single wearing surface. Each board and
    // its narrow joint own adjacent strips, including on the mitred corners.
    for(let k=1;k<sections.length;k++){
      const prev=sections[k-1],next=sections[k];
      const [x,z]=prev.point,[u,v]=next.point,len=Math.hypot(u-x,v-z);
      function edge(side,t,y){
        const key=side===0?'left':'right';
        const [ax,az]=prev[key],[bx,bz]=next[key];
        return [ax+(bx-ax)*t,y,az+(bz-az)*t];
      }
      const sideColor=stonework?masonry[2]:dark;
      for(const side of [0,1]){
        const ends=side===0?[0,1]:[1,0];
        quad(edge(side,ends[0],base),edge(side,ends[1],base),edge(side,ends[1],top),edge(side,ends[0],top),sideColor);
      }
      quad(edge(0,0,base),edge(1,0,base),edge(1,1,base),edge(0,1,base),sideColor);
      if(k===1)quad(edge(1,0,base),edge(0,0,base),edge(0,0,top),edge(1,0,top),sideColor);
      if(k===sections.length-1)quad(edge(0,1,base),edge(1,1,base),edge(1,1,top),edge(0,1,top),sideColor);
      const count=Math.max(1,Math.round(len/(stonework?3.15:.70)));
      for(let j=0;j<count;j++){
        const a=j/count,b=(j+1)/count,seam=b-Math.min(.024/len,(b-a)*.25);
        const shade=stonework?masonry[j%3]:timber[(Math.floor(j/3)+k)%3];
        quad(edge(0,a,top),edge(0,seam,top),edge(1,seam,top),edge(1,a,top),shade);
        quad(edge(0,seam,top),edge(0,b,top),edge(1,b,top),edge(1,seam,top),stonework?stone:oak);
      }
      for(let i=.3;i<len;i+=3.4){
        const a=edge(0,i/len,0),b=edge(1,i/len,0);
        for(const t of [.07,.93])pile(a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t,.12,2.26);
      }
    }
    const g=new T.BufferGeometry();g.setIndex(indices);
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();parts.push(g);
  }
  function quay(){
    const placedPiles=new Set();
    function stage(x1,x2,z1,z2,stonework){
      const span=x2-x1,depth=z2-z1,x=(x1+x2)/2,z=(z1+z2)/2;
      const bottom=stonework?-.67:.685;
      box(x,(1.18+bottom)/2,z,span-.004,1.18-bottom,depth-.004,stonework?masonry[0]:dark);
      const strips=Math.ceil(span/(stonework?1.95:.68));
      for(let j=0;j<strips;j++)box(x1+(j+.5)*span/strips,1.28,z,span/strips-.022,.2,depth-.008,stonework?masonry[j%3]:timber[Math.floor(j/3)%3]);
      const sections=Math.max(1,Math.floor(span/3));
      for(let j=0;j<=sections;j++){
        const px=x1+.13+j/sections*(span-.26);
        for(const edge of [z1,z2]){
          const pk=Math.round(px*3)+','+Math.round(edge*3);
          if(placedPiles.has(pk))continue;
          placedPiles.add(pk);
          // Stonework piles tuck cleanly 6cm beneath deck top (1.380) so tops never coplane with stone slabs!
          pile(px,edge,.14,stonework?2.01:2.23);
        }
        if(stonework&&j<sections)box(px+span/sections/2,.78,z2,span/sections-.09,.48,.16,masonry[(j+1)%3]);
      }
    }
    // The wharf head, open launching well and breakwater have different
    // water footprints. Straight loading faces are kept at the vessel's side.
    if(key==='exchangeQuay'){
      stage(-9.75,9.75,-5.55,-.12,true);stage(-9.75,-2.82,-.12,5.63,false);
      stage(-2.82,9.75,.75,5.63,false);stage(6.75,9.75,-.12,.75,true);
    }else if(key==='slipQuay'){
      stage(-9.72,9.39,-5.5,-1.14,false);
      stage(-9.72,-7.06,-1.14,5.63,false);stage(-1.76,3.23,-1.14,5.65,false);
      stage(3.23,9.39,-1.14,2.74,false);stage(4.45,9.39,2.74,5.65,false);
      // Keel blocks descend into the flooded slip and remain visible between its two arms.
      for(const x of [-5.93,-3.7])bar([x,1.19,-1.1],[x,.35,6.18],.17,oak);
      for(let j=0;j<7;j++)box(-4.82,1.07-j*.095,-.63+j*.87,3.06,.19,.42,pine,.11);
    }else if(key==='fleetQuay'){
      stage(-9.72,9.65,-5.55,-.75,true);
      stage(-9.72,-6.95,-.75,5.65,true);stage(-6.95,6.55,1.25,5.65,true);
      stage(6.55,9.65,-.75,5.65,true);
      for(const x of [-9,8.9])pole(x,1.38,3.36,.35,.29,.85,stone,8);
    }else{
      stage(-9.72,8.95,-5.45,-.72,false);
      stage(-9.72,-6.6,-.72,5.61,false);stage(-6.6,2.91,1.25,5.61,false);
      stage(4.46,9.35,-.72,5.61,false);
    }
    approach();
    if(key==='exchangeQuay'){
      for(const x of [-8.65,8.65]){
        box(x,.98,8.15,1.93,.59,5.32,dark);
        for(let j=0;j<9;j++)box(x,1.31,5.92+j*.57,2.12,.14,.55,timber[j%3]);
        for(const z of [6.1,9.8])for(const sign of [-1,1])pile(x+sign*.8,z,.13,2.21);
      }
    }
    if(key==='fleetQuay'){
      box(-8.35,.45,8.21,2.38,1.77,4.96,stone);box(-8.35,1.31,8.21,2.58,.15,4.96,masonry[1]);
      for(const z of [6.1,9.85])pole(-8.35,1.39,z,.23,.19,.49,iron);
    }
    if(key==='slipQuay'){
      // A narrow launching slip descends to the tide beside the main work surface.
      for(const x of [-8.35,-6.6])bar([x,1.34,5.62],[x,-.07,10.74],.16,dark);
      for(let i=0;i<9;i++)box(-7.47,1.30-i*.16,5.68+i*.59,2.35,.18,.27,pine,.26);
    }
    if(key==='supplyQuay')for(let i=0;i<5;i++)box(7.2,1.20-i*.19,5.64+i*.43,3.15,.23,.61,timber[i%3]);
    if(key==='fleetQuay')for(const x of [-9.2,9.2])pole(x,1.38,-5.03,.56,.45,.98,masonry[0],8);
  }
  function gantry(w,h,d=2){
    for(const s of [-1,1]){
      for(const v of [-d/2,d/2])bar([s*w/2,0,v],[s*w*.40,h,v],.15,dark);
      bar([s*w/2,.3,-d/2],[s*w*.4,h-.2,d/2],.085,oak);
    }
    for(const z of [-d/2,d/2])bar([-w*.52,h,z],[w*.52,h,z],.21,pine);
  }
  function oven(x,z,scale){
    const g=new T.SphereGeometry(1,12,8,0,Math.PI*2,0,Math.PI/2);
    g.scale(1.47*scale,1.77*scale,1.34*scale);place(g,x,.70*scale,z,russet);
    box(x,.38*scale,z,2.95*scale,.76*scale,2.7*scale,stone);
    box(x,.60*scale,z+1.34*scale,.94*scale,1.1*scale,.12*scale,dark);
    pole(x+.61*scale,1.69*scale,z-.3*scale,.28*scale,.21*scale,1.55*scale,russet);
  }
  function flag(x,y,z,width,shade){
    canvasPanel([x,y,z],[x+width,y-.11,z+.22],width*.48,shade,true);
  }
  function turret(w,h,shade){
    pole(0,0,0,w*.52,w*.39,h,stone,8);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;box(Math.sin(a)*w*.38,h*.76,Math.cos(a)*w*.38,.35,1.0,.09,dark,0,a);
    }
    pole(0,h,0,w*.50,w*.53,.25,pine,8);
    for(const dx of [-1,1])for(const dz of [-1,1])pole(dx*w*.3,h+.25,dz*w*.3,.1,.083,1.45,oak);
    pole(0,h+1.64,0,w*.59,.09,1.56,shade,8);
    pole(0,h+3.13,0,.085,.055,1.45,oak);
    flag(0,h+4.54,0,1.63,shade);
  }
  function hipRoof(x,y,z,w,d,rise,shade){
    const g=new T.CylinderGeometry(.32,1,rise,4,1,false,Math.PI/4);
    g.scale(w*Math.SQRT1_2,1,d*Math.SQRT1_2);
    place(g,x,y+rise/2,z,shade);
    box(x,y+rise+.04,z,w*.34,.14,d*.34,dark);
  }
  function masonryBlock(x,z,w,d,h,wallCol,trimCol=stone,windows=3){
    box(x,.16,z,w+.24,.32,d+.24,trimCol);
    box(x,h/2+.16,z,w,h,d,wallCol);
    box(x,h+.18,z,w+.22,.18,d+.22,trimCol);
    for(const sx of [-1,1])for(const sz of [-1,1])box(x+sx*w*.485,h/2+.16,z+sz*d*.485,.22,h-.06,.22,trimCol);
    for(let i=0;i<windows;i++){
      const wx=x+(i-(windows-1)/2)*(w*.72/Math.max(1,windows-1||1));
      box(wx,h*.62,z+d*.5+.03,.54,.82,.08,dark);
      box(wx,h*.62-.46,z+d*.5+.07,.68,.12,.14,trimCol);
    }
    box(x,.92,z+d*.5+.04,.94,1.64,.10,dark);
  }
  function steppedGableHall(x,z,w,d,h,wallCol,roofCol){
    masonryBlock(x,z,w,d,h,wallCol,stone,3);
    roof(x,h+.18,z,w+.16,d+.36,d*.38,roofCol);
    for(let step=0;step<4;step++){
      const sw=w*(1-step*.22),sy=h+.24+step*.34,sz=z+d*.5+.06-step*.008;
      box(x,sy,sz,sw,.32,.20,wallCol);
      box(x,sy+.19,sz,sw+.12,.09,.26,stone);
    }
    bar([x,h+1.35,z+d*.45],[x,h+1.35,z+d*.5+.95],.10,oak);
    bar([x,h+1.35,z+d*.5+.86],[x,h+.25,z+d*.5+.86],.03,dark);
  }
  function archedColonnade(x,z,w,d,h,bays,wallCol,roofCol){
    box(x,.14,z,w+.20,.28,d+.20,stone);
    box(x,h/2+.14,z-d*.22,w,h,d*.56,wallCol);
    const span=w/bays;
    for(let i=0;i<=bays;i++){
      const px=x-w/2+i*span;
      box(px,h*.48+.14,z+d*.44,.28,h*.96,.28,stone);
    }
    box(x,h*.92+.14,z+d*.44,w+.10,.34,.32,stone);
    for(let i=0;i<bays;i++){
      const cx=x-w/2+(i+.5)*span;
      box(cx,h*.84,z+d*.44,span*.74,.14,.22,wallCol);
    }
    hipRoof(x,h+.16,z,w+.42,d+.42,d*.32,roofCol);
  }
  function domeHall(x,z,w,d,h,wallCol,domeCol){
    masonryBlock(x,z,w,d,h,wallCol,cream,3);
    pole(x,h+.18,z,Math.min(w,d)*.36,Math.min(w,d)*.34,.75,cream,10);
    const g=new T.SphereGeometry(Math.min(w,d)*.38,12,8,0,Math.PI*2,0,Math.PI/2);
    place(g,x,h+.92,z,domeCol);
    pole(x,h+.92+Math.min(w,d)*.38,z,.09,.04,.65,brass,8);
  }
  function barrelVaultHall(x,z,w,d,h,wallCol,vaultCol){
    box(x,.14,z,w+.22,.28,d+.22,stone);
    for(const sx of [-1,1])box(x+sx*(w*.44),h*.5+.14,z,.38,h,d,wallCol);
    box(x,h*.5+.14,z-d*.46,w,h,.26,wallCol);
    const r=w*.48;
    for(let j=0;j<9;j++){
      const a=(j+.5)*Math.PI/9;
      box(x+r*Math.cos(a),h+.12+r*.72*Math.sin(a),z,.34,r*.38,d+.22,vaultCol,0,0,a-Math.PI/2);
    }
  }
  function verandaHouse(x,z,w,d,h,wallCol,roofCol){
    masonryBlock(x,z-d*.14,w,d*.72,h,wallCol,oak,3);
    box(x,.16,z+d*.32,w+.20,.26,d*.36,oak);
    for(let i=0;i<5;i++){
      const px=x-w*.46+i*w*.23;
      pole(px,.28,z+d*.46,.09,.08,h*.82,cream,8);
    }
    box(x,h*.48,z+d*.46,w+.06,.12,.10,cream);
    box(x,h*.86,z+d*.32,w+.32,.16,d*.40,roofCol);
    hipRoof(x,h+.18,z-d*.10,w+.54,d*.92,d*.32,roofCol);
  }
  function ship(){
    const len={cargoLighter:9.4,repairHoy:8.7,dispatchCutter:10.3,waterTender:9.1,indiaman:15.2,mastFluyt:15.65,escortGalleon:16.0}[key];
    const large=len>12;
    const w=large?4.04:key==='dispatchCutter'?2.18:2.7,verts=[],index=[];
    for(let j=0;j<=12;j++){
      const u=j/12,x=(u-.5)*len,taper=.18+.82*Math.pow(Math.sin(u*Math.PI),.6),rise=.46*(2*u-1)**2;
      for(const [side,y] of [[-.49,.88],[-.47,.54],[-.35,.11],[0,-.24],[.35,.11],[.47,.54],[.49,.88]]){
        verts.push(x,y+rise,side*w*taper);
      }
      if(j)for(let k=0;k<6;k++){const a=(j-1)*7+k;index.push(a,a+1,a+7,a+7,a+1,a+8);}
      if(j){const a=(j-1)*7;index.push(a,a+7,a+6,a+7,a+13,a+6);}
    }
    for(const end of [0,12])for(let j=1;j<6;j++){const a=end*7;index.push(a,a+j,a+j+1);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(index);g.computeVertexNormals();place(g,0,0,0,oak);
    // Planks narrow at the bows. Low waterways reveal the deck cargo from
    // shore and keep the active lifting hatch free in the middle of the hull.
    const boards=Math.ceil(len/.46);
    for(let j=0;j<boards;j++){
      const u=(j+.5)/boards,x=(u-.5)*len;
      const breadth=(.18+.82*Math.pow(Math.sin(u*Math.PI),.6))*w*.91;
      const h=.89+.46*(2*u-1)**2;
      box(x,h,.0,len/boards-.022,.08,breadth,timber[Math.floor(j/4)%3]);
    }
    const hatch=large?3.02:2.29,holdWidth=large?1.72:1.04;
    box(0,.981,0,hatch,.09,holdWidth,dark);
    for(const sign of [-1,1]){
      box(0,1.08,sign*holdWidth*.5,hatch+.17,.26,.12,oak);
      box(sign*hatch*.5,1.08,0,.12,.26,holdWidth,oak);
    }
    if(key==='mastFluyt'){
      for(const z of [-1.08,1.04])for(const [v,y] of [[-.16,1.23],[.16,1.23],[0,1.47]]){
        bar([-3.12,y,z+v],[2.36,y,z+v],.153,pine,10);
      }
    }
    if(key==='indiaman'){stocks('linenBales',2.36,1.11,-.69,.69);stocks('clothBolts',-2.40,1.09,.62,.70);}
    if(key==='waterTender')tank(-.60,.99,-.49,.28,.66,oak);
    if(key==='escortGalleon'){pole(2.9,1.03,0,.35,.30,.56,iron);bar([2.26,1.49,0],[3.48,1.49,0],.085,pine);}
    function sailor(x,y,z,shade){
      for(const sign of [-1,1])bar([x+sign*.11,y,z],[x+sign*.075,y+.60,z],.084,dark);
      pole(x,y+.47,z,.20,.17,.49,shade,7);
      pole(x,y+.98,z,.128,.144,.235,0xc29976,8);
      pole(x,y+1.17,z,.169,.13,.11,canvas,7);
      bar([x-.16,y+.89,z],[x-.23,y+.66,z+.17],.06,shade);
      bar([x+.16,y+.89,z],[x+.28,y+.71,z+.15],.06,shade);
    }
    sailor(-len*.27,large?1.86:1.13,-w*.24,blue);
    if(large)sailor(len*.16,1.06,w*.28,russet);
    for(const s of [-1,1])for(let j=0;j<12;j++){
      const point=k=>{const u=k/12;return [(u-.5)*len,.93+.46*(2*u-1)**2,s*w*(.18+.82*Math.pow(Math.sin(u*Math.PI),.6))*.49];};
      bar(point(j),point(j+1),.078,key==='dispatchCutter'?blue:pine);
    }
    for(const x of [-2.85,2.85])box(x,1.04,0,1.0,.18,1.77,pine);
    if(key==='repairHoy'){for(const x of [-2.2,-1.5])for(const z of [-.76,.76])bar([x-.35,.95,z],[x,3.65,0],.095,oak);bar([-2.38,3.45,0],[-1.45,3.45,0],.12,dark);}
    if(key==='waterTender'){
      for(let i=0;i<5;i++){
        const a=(i+.5)*Math.PI/5;box(-2.12,1.49+.83*Math.sin(a),.93*Math.cos(a),2.55,.18,.66,blue,a-Math.PI/2);
      }
      tank(2.72,.95,0,.55,.94,pine);
    }
    if(key==='cargoLighter')for(const x of [-2.8,2.8])for(const z of [-.75,.75])pole(x,1.13,z,.08,.065,.53,dark);
    if(large){
      const military=key==='escortGalleon',merchant=key==='indiaman';
      const trim=military?blue:merchant?russet:jade;
      for(const [x,level,width] of [[-len*.32,1.50,3.00],[-len*.39,2.14,2.30],[len*.34,1.25,2.55]]){
        box(x,level,0,len*.18,.72,width,trim);
        if(x<0&&level>2){
          box(x,level+.57,0,len*.20,.42,width+.34,oak);
          for(const s of [-1,1])for(const k of [-1,0,1])pole(x+k*.72,level+.74,s*width*.55,.07,.065,.54,brass);
        }
        for(const sign of [-1,1]){
          box(x,level+.35,sign*width/2,len*.19,.10,.10,brass);
          for(const k of [-1,0,1])box(x+k*.65,level+.02,sign*(width/2+.03),.36,.21,.045,dark);
        }
      }
      const canvasColors=merchant?[canvas,0xdac5a3]:military?[0xe9d5a0,0xcab581]:[0xd1c6a5,0xc1ae84];
      for(const [n,x] of (military||merchant?[-4.2,.6,4.45]:[-3.18,3.44]).entries()){
        const h=(n===1?10.55:n===0?8.45:7.05)*(military?1.12:1);
        pole(x,.82,0,.18,.075,h,oak);
        for(const [level,width,drop] of [[.54,6.52,3.11],[.82,4.35,2.16]]){
          const y=.85+h*level,brace=(military?.65:merchant?-.72:.55),dx=width*.5*brace,dz=width*.5*Math.sqrt(1-brace*brace);
          const l=[x-dx,y,-dz],r=[x+dx,y,dz];bar(l,r,.087,pine);
          canvasPanel(l,r,drop,canvasColors[n%2]);
          for(const sign of [-1,1]){
            bar([x+sign*dx,y,sign*dz],[x+(n%2?.86:-.86),1.21,sign*w*.42],.026,dark);
            bar([x+sign*dx,y-drop,sign*dz],[x+(n%2?.99:-.99),1.24,sign*w*.43],.032,oak);
          }
        }
        for(const sign of [-1,1])bar([x,h+.57,0],[x-1.23,1.16,sign*w*.45],.036,dark);
        flag(x,h+.77,0,military?2.01:1.39,trim);
      }
      bar([len*.41,1.15,0],[len*.535,2.69,0],.11,pine);
    }
    if(key==='dispatchCutter'){
      for(const [x,h] of [[-2.25,5.4],[2.14,3.64]]){
        pole(x,.9,0,.14,.065,h,oak);bar([x-1.28,h+.21,0],[x+1.53,h+.21,0],.078,dark);
        canvasPanel([x-1.26,h+.17,0],[x+1.48,h+.17,0],h*.41,canvas);
        bar([x,h+.49,0],[x+1.47,1.07,-.93],.026,dark);flag(x,h+.83,0,1.05,russet);
      }
    }
  }
  function handleCrane(){
    const h={yardHoist:4.65,rigSheer:6.4,fleetDavit:5.36,bucketHoist:4.14}[key];
    if(key==='rigSheer'){
      for(const s of [-1,1]){bar([s*.99,0,-.96],[0,h,1.17],.16,pine);bar([s*1.14,.10,-1.57],[0,h,1.17],.041,dark);}
    }else if(key==='bucketHoist'){gantry(1.58,3.17,1.34);pole(0,.1,0,.20,.14,h,oak);wheel(.11,1.68,.76,.69);}
    else{pole(0,0,0,.65,.54,.38,stone,10);pole(0,.35,0,.29,.16,h-.35,oak);for(const z of [-.84,.70])bar([-.73,.22,z],[0,h*.52,0],.12,dark);}
    bar([0,h,-1.55],[0,h,5.00],.14,pine);bar([0,h*.55,0],[0,h,2.7],.12,dark);
    if(key==='yardHoist'){box(0,h-.35,-1.18,1.05,.74,.6,stone);wheel(-.05,2.14,-.49,.82);}
    if(key==='fleetDavit'){bar([0,h+1.2,0],[0,h,4.96],.042,dark);pole(0,h-.12,0,.13,.09,1.38,oak);flag(0,h+1,0,1.04,blue);}
  }
  const freightKeys=['mastBundle','plankStack','logRaft','linenBales','clothBolts','silkChests','waterButts','jarCrates','grainSacks'];
  if(access)quay();
  else if(freightKeys.includes(key))stocks(key);
  else if(['cargoLighter','repairHoy','dispatchCutter','waterTender','indiaman','mastFluyt','escortGalleon'].includes(key))ship();
  else if(['yardHoist','rigSheer','fleetDavit','bucketHoist'].includes(key))handleCrane();
  else switch(key){
    case 'loftSchool':
      masonryBlock(0,0,4.5,2.8,2.3,cream,stone,3);box(0,2.85,0,3.6,.94,1.9,ochre);hipRoof(0,3.32,0,4.1,2.3,.92,navy);
      for(const x of [-1.45,0,1.45])bar([x-.44,.22,1.58],[x+.40,1.88,1.58],.10,pine);break;
    case 'barrelVault':
      for(const x of [-1.26,1.26]){barrelVaultHall(x,0,2.24,3.15,1.35,stone,terracotta);tank(x,0,.62,.72,1.25,oak);}
      break;
    case 'starGallery':
      archedColonnade(-.82,0,2.35,2.72,2.10,2,cream,terracotta);
      pole(1.18,0,0,.88,.66,2.28,stone,10);hoop(1.18,2.92,0,.78,.09,brass);bar([.62,2.42,.05],[1.78,3.34,.05],.10,oak);break;
    case 'bakeCourt':
      barrelVaultHall(0,-.30,4.45,2.25,1.45,brick,terracotta);
      for(const x of [-1.24,1.24])oven(x,.55,.72);
      for(const x of [-2.15,2.15])pole(x,0,1.51,.09,.08,1.94,oak);
      roof(0,1.95,1.12,4.7,1.35,.40,copper);break;
    case 'sailCourt':
      masonryBlock(-1.26,0,2.24,2.68,2.68,ochre,stone,2);hipRoof(-1.26,2.85,0,2.62,3.05,.92,terracotta);
      frame(1.26,0,2.20,2.68,2.48,jade);canvasPanel([.34,2.38,.84],[2.16,2.38,.84],1.55,canvas);break;
    case 'lensHouse':
      domeHall(-.62,0,3.15,2.48,2.15,cream,copper);
      pole(1.30,0,0,.76,.60,2.85,lime,8);pole(1.30,2.85,0,.62,.62,.84,brass,8);pole(1.30,3.69,0,.92,.06,.82,copper,8);break;
    case 'dutchExchange':
      steppedGableHall(0,0,4.85,3.15,2.85,brick,slate);stocks('silkChests',0,.18,1.72,.78);break;
    case 'brickChandlery':
      steppedGableHall(-.95,0,2.85,3.05,2.55,brick,russet);
      masonryBlock(1.45,0,1.75,2.45,1.85,stone,brick,1);hipRoof(1.45,2.02,0,2.05,2.75,.72,slate);break;
    case 'slateSailLoft':
      masonryBlock(0,0,4.75,2.95,2.15,brick,stone,3);
      box(0,2.75,0,4.25,1.05,2.15,slate);roof(0,3.28,0,4.55,2.45,.88,slate);
      canvasPanel([-1.85,2.18,1.56],[1.85,2.18,1.56],1.42,canvas);break;
    case 'steppedRoastery':
      steppedGableHall(-.75,0,3.35,2.85,2.45,brick,terracotta);
      pole(1.55,0,-.45,.52,.36,4.15,brick,10);oven(1.45,.62,.68);break;
    case 'venetianLoggia':
      archedColonnade(0,0,4.95,3.15,2.65,3,cream,terracotta);
      box(0,2.85,0,4.85,.45,3.05,ochre);break;
    case 'terracottaVault':
      barrelVaultHall(0,0,4.65,3.15,1.85,ochre,terracotta);
      stocks('jarCrates',0,.16,1.65,.82);break;
    case 'cupolaCustoms':
      domeHall(0,0,4.75,3.10,2.45,ochre,copper);flag(0,4.75,0,1.25,navy);break;
    case 'arcadeTavern':
      archedColonnade(0,0,4.75,2.95,2.25,3,lime,russet);
      for(const x of [-1.45,1.45])tank(x,0,1.58,.48,.96,oak);break;
    case 'verandaHouse':
      verandaHouse(0,0,4.85,3.15,2.55,cream,copper);break;
    case 'louverWarehouse':
      masonryBlock(0,0,4.65,2.95,2.45,ochre,oak,3);
      for(let k=0;k<4;k++)box(0,2.85+k*.28,0,4.25,.16,2.15,oak);
      hipRoof(0,3.95,0,4.75,2.65,.95,copper);break;
    case 'timberAdmiralty':
      verandaHouse(0,0,4.75,3.10,2.35,lime,navy);
      pole(0,3.45,0,.78,.68,1.15,cream,8);pole(0,4.60,0,.92,.06,.92,copper,8);flag(0,5.52,0,1.35,russet);break;
    case 'shingleInn':
      verandaHouse(0,0,4.65,3.05,2.25,terracotta,slate);
      box(1.55,3.45,-.35,.68,1.55,.68,brick);break;
    case 'sawHall':case 'logHouse':case 'sparLoft':
      if(key==='sparLoft'){gantry(6.0,4.78,3);bar([-3.25,3.25,0],[3.25,3.25,0],.17,pine);hipRoof(0,4.78,0,6.8,3.8,1.18,navy);}
      else if(key==='sawHall'){frame(0,0,6.6,3.7,3.45,terracotta);wheel(-2.1,1.72,1.12,1.02);bar([-2.1,.32,.86],[.8,2.81,.86],.12,iron);box(-2.4,3.85,-.95,.75,1.65,.75,brick);}
      else{barrelVaultHall(0,0,6.4,3.6,2.35,timber[0],copper);}
      stocks(key==='sawHall'?'plankStack':'mastBundle',.78,.23,.55,1.08);break;
    case 'bondHall':case 'silkLoft':case 'clothHouse':case 'oilHall':
      if(key==='silkLoft'){steppedGableHall(0,0,6.1,3.5,3.35,brick,slate);stocks('silkChests',-.8,.2,1.8,.88);}
      else if(key==='oilHall'){archedColonnade(0,0,6.1,3.5,2.85,3,ochre,terracotta);stocks('jarCrates',-.8,.2,.6,1.02);}
      else if(key==='clothHouse'){verandaHouse(0,0,6.1,3.5,2.85,cream,russet);canvasPanel([-2,2.65,1.65],[1,2.65,1.65],1.48,blue);stocks('clothBolts',-.8,.2,.5,1.02);}
      else{domeHall(0,0,6.0,3.5,2.75,stone,navy);stocks('silkChests',-.8,.2,.5,1.02);}
      break;
    case 'printHall':case 'dyeHouse':case 'fishHouse':case 'saltHall':
      if(key==='dyeHouse'){masonryBlock(-1.15,-.15,4.1,3.4,2.75,ochre,stone,2);hipRoof(-1.15,2.92,-.15,4.5,3.8,1.05,terracotta);for(const z of [-.85,.82])tank(1.88,0,z,.98,.98,blue);}
      else if(key==='saltHall'){barrelVaultHall(-1.15,-.15,4.1,3.4,2.25,stone,slate);for(const z of [-.85,.82])tank(1.88,0,z,.98,.98,cream);}
      else if(key==='printHall'){steppedGableHall(-1.15,-.15,3.95,3.3,2.55,brick,navy);gantry(3.8,2.6,1.25);for(let i=0;i<5;i++)canvasPanel([-1.8+i*.75,2.35,1.22],[-1.25+i*.75,2.35,1.22],1.24,i%2?russet:canvas);}
      else{verandaHouse(-1.15,-.15,4.05,3.3,2.55,lime,copper);gantry(3.8,2.6,1.25);for(let i=0;i<5;i++)canvasPanel([-1.8+i*.75,2.35,1.22],[-1.25+i*.75,2.35,1.22],.68,i%2?terracotta:canvas);}
      break;
    case 'mouldLoft':case 'sternShop':
      if(key==='mouldLoft'){masonryBlock(0,0,6.1,3.5,2.85,cream,stone,4);box(0,3.35,-.08,5.7,1.25,2.65,ochre);hipRoof(0,3.98,-.08,6.1,3.15,.98,navy);}
      else{archedColonnade(0,0,6.1,3.5,3.05,3,ochre,copper);for(const x of [-1.85,0,1.85]){bar([x,.18,-.6],[x+.42,2.55,1.04],.21,pine);hoop(x,1.45,1.52,.48,.14,brass);}}
      break;
    case 'sparGantry':gantry(6.3,6.2,3);for(const z of [-1.18,1.18])bar([-2.90,.26,z],[2.90,5.98,z],.11,oak);stocks('mastBundle',0,.02,.03);break;
    case 'steamShed':barrelVaultHall(-1,0,4.2,3.4,2.35,timber[0],copper);oven(2.05,-.45,.82);for(const x of [-1.7,-.5,.7])bar([x,.84,-1.32],[x,1.73,1.48],.22,pine);break;
    case 'sealHall':masonryBlock(0,0,5.8,3.45,3.15,stone,cream,3);hipRoof(0,3.32,0,6.2,3.85,1.18,navy);for(const x of [-2.12,2.12]){pole(x,0,1.12,.76,.68,4.45,stone,8);pole(x,4.45,1.12,.88,.08,1.22,copper,8);}break;
    case 'clothArcade':archedColonnade(0,0,6.15,3.45,2.95,3,cream,terracotta);for(const [i,col] of [russet,blue,canvas].entries())canvasPanel([-2.78+1.82*i,2.78,1.58],[-1.36+1.82*i,2.78,1.58],1.58,col);break;
    case 'keelHall':gantry(6.26,5.34,3.02);for(const x of [-1.8,1.8]){wheel(x,2.83,1.64,.82);bar([x,5.25,1.0],[x,1.43,1.0],.061,dark);}break;
    case 'ribShop':masonryBlock(-1.18,0,4.1,3.1,3.05,ochre,oak,2);hipRoof(-1.18,3.22,0,4.5,3.5,1.05,russet);for(const x of [.75,1.38,2.01,2.64])for(const sign of [-1,1])bar([x,.18,0],[x,2.15,sign*1.37],.19,pine);break;
    case 'dispatchHall':domeHall(0,0,6.05,3.25,3.15,cream,navy);turret(2.25,5.15,russet);break;
    case 'marinerHall':verandaHouse(0,0,6.3,3.7,3.15,ochre,navy);for(const x of [-2.35,0,2.35]){pole(x,2.85,1.85,.10,.05,2.12,oak);flag(x,4.90,1.85,.88,russet);}break;
    case 'guardHall':masonryBlock(0,0,5.85,3.55,2.85,stone,navy,3);hipRoof(0,3.02,0,6.2,3.9,1.08,slate);for(const x of [-2.22,2.22]){box(x,1.55,.18,1.42,3.10,3.60,stone);pole(x,3.10,.18,1.28,.16,1.48,copper,4);}break;
    case 'sailHouse':steppedGableHall(-1.45,0,2.85,3.4,2.85,brick,terracotta);masonryBlock(1.45,0,2.85,3.4,2.45,cream,stone,2);hipRoof(1.45,2.62,0,3.2,3.75,1.02,slate);canvasPanel([-2.52,2.85,1.62],[-.42,2.85,1.62],1.72,canvas);break;
    case 'ropeGallery':archedColonnade(0,0,6.4,3.45,2.95,4,lime,copper);for(const x of [-2.4,-1.2,0,1.2,2.4])hoop(x,2.05,1.38,.58,.10,oak);break;
    case 'flagTower':turret(3.84,5,blue);bar([-2.6,6.28,0],[2.6,6.28,0],.12,pine);for(const x of [-2.30,1.65])flag(x,6.20,0,.74,russet);break;
    case 'pilotHouse':verandaHouse(-1.25,0,3.18,3.25,2.45,cream,navy);turret(2.42,4.15,russet);break;
    case 'pumpTower':gantry(2.92,3.45,2.75);tank(0,3.52,0,1.71,2.04,pine);pole(0,5.56,0,1.88,.12,.91,blue,10);bar([.97,3.49,1.06],[.97,.34,1.26],.17,iron);joint(parts.length-1,'rod',.97,1.4,1.06);break;
    case 'biscuitHall':case 'victualOven':
      if(key==='victualOven'){barrelVaultHall(0,-.58,5.9,2.75,2.55,stone,terracotta);oven(-1.53,.75,.85);oven(1.53,.75,.85);}
      else{masonryBlock(-1.45,-.55,3.55,2.8,2.85,ochre,stone,2);hipRoof(-1.45,3.02,-.55,3.95,3.2,.98,russet);oven(1.52,.33,1.00);}
      break;
    case 'wheelScale':gantry(2.49,3.19,1.25);wheel(-.49,1.54,.73,.98);bar([.73,3.08,.12],[.73,.94,.12],.038,iron);pole(.73,.84,.12,.46,.42,.11,brass);break;
    case 'wharfPress':gantry(2.44,2.60,1.64);pole(0,.3,0,.18,.18,2.47,iron);box(0,.78,0,1.92,.22,1.32,pine);joint(parts.length-1,'rod',0,.8,0);bar([-1.2,2.15,0],[1.2,2.15,0],.09,oak);joint(parts.length-1,'screw',0,2.15,0);break;
    case 'weighHouse':pole(0,0,0,.25,.18,2.85,oak);bar([-1.35,2.68,0],[1.35,2.68,0],.1,pine);for(const x of [-1.09,1.09]){bar([x,2.61,0],[x,1.03,0],.035,iron);pole(x,.96,0,.43,.55,.12,brass);}break;
    case 'tollBooth':frame(0,0,2.20,1.65,2.16,blue,true);box(0,.91,.64,2.14,.17,.66,pine);break;
    case 'ashFrames':case 'plankedHull':case 'careeningHull':{
      const length=7.75,tilt=key==='careeningHull'?.33:0;
      for(let j=0;j<12;j++){
        const u=j/11,z=(u-.5)*length,width=.18+1.32*Math.sin(u*Math.PI)**.62,prow=.56*(2*u-1)**2;
        for(const s of [-1,1]){
          const lower=[tilt,.2+prow,z],middle=[s*width*.74+tilt*.43,.88+prow,z],top=[s*width,1.72+prow+s*tilt,z];
          bar(lower,middle,.105,pine);bar(middle,top,.105,pine);
          if(j<11&&key!=='ashFrames'&&(key==='careeningHull'||j>5||s>0)){
            const u1=(j+1)/11,z1=(u1-.5)*length,w1=.18+1.32*Math.sin(u1*Math.PI)**.62,h1=.56*(2*u1-1)**2;
            for(let k=1;k<=4;k++){
              const f=k/4,px=s*width*(.35+.65*f),py=.2+prow+1.52*f+s*tilt*f;
              bar([px,py,z],[s*w1*(.35+.65*f),.2+h1+1.52*f+s*tilt*f,z1],.12,timber[k%3]);
            }
          }
        }
      }
      bar([tilt,.34,-length*.52],[tilt,.34,length*.52],.15,dark);break;
    }
    case 'keelCradle':case 'anchorBed':
      for(const x of [-1.16,0,1.16]){box(x,.15,0,.23,.30,1.92,dark);for(const s of [-1,1])bar([x,.31,0],[x,.99,s*.85],.11,pine);}
      if(key==='keelCradle'){for(const x of [-1.06,-.53,0,.53,1.06])for(const s of [-1,1])bar([x,.57,0],[x,1.86,s*.98],.09,oak);bar([-1.46,.6,0],[1.46,.6,0],.13,dark);}
      else{bar([-1.16,.73,0],[1.1,.73,0],.14,iron);for(const s of [-1,1])bar([.85,.73,0],[.40,.78,s*.73],.12,iron);hoop(-1.14,.77,0,.23,.06,iron);}break;
    case 'pitchOven':oven(0,0,.86);break;
    case 'sawPit':case 'timberJack':gantry(2.35,key==='sawPit'?1.8:1.24,1.52);bar([-1.08,.5,-.63],[.95,2.12,.63],.12,iron);box(0,.44,0,2.72,.31,.84,pine);break;
    case 'mastTripod':case 'mastSheer':
      for(const [x,z] of [[-1.1,-.79],[1.1,-.79],[0,1.06]])bar([x,.04,z],[0,key==='mastSheer'?5.09:3.75,0],.15,oak);
      bar([0,key==='mastSheer'?5.09:3.75,0],[0,1.22,0],.045,dark);hoop(0,1.06,0,.18,.06,iron);break;
    case 'signalTree':pole(0,0,0,.18,.09,5.17,oak);for(const [w,y] of [[1.48,3.52],[.96,4.70]]){bar([-w,y,0],[w,y,0],.073,pine);for(const x of [-w,.10])flag(x,y-.06,0,.67,x<0?russet:blue);}break;
    case 'sailHorse':gantry(2.74,2.80,1.24);canvasPanel([-1.15,2.70,.55],[1.22,2.70,.55],1.63,canvas);break;
    case 'chainCapstan':case 'warpDrum':
      for(const x of key==='chainCapstan'?[-.54,.54]:[0]){pole(x,0,0,.54,.47,.22,stone);const start=parts.length;pole(x,.21,0,.39,.31,.71,oak);pole(x,.91,0,.45,.43,.19,iron);for(let j=0;j<3;j++)box(x,1.07,0,1.69,.10,.12,pine,0,j*Math.PI/3);joint(start,'capstan',x,.2,0);}
      break;
    case 'chainPump':case 'handPump':
      if(key==='chainPump'){bar([-1.18,.12,0],[.70,2.42,0],.21,oak);wheel(.64,2.15,.22,.47);bar([.71,2.4,0],[1.19,.36,0],.13,dark);}
      else{pole(0,0,0,.22,.17,1.19,iron);bar([0,1.1,0],[.64,1.43,0],.08,pine);joint(parts.length-1,'lever',0,1.1,0);bar([-.37,.84,0],[0,.94,0],.1,iron);}break;
    case 'cooperFrame':tank(0,0,0,.65,1.85,pine);for(const x of [-.81,.81])bar([x-.18,.12,0],[x,2.32,0],.085,oak);break;
    case 'slingFrame':gantry(2.47,2.77,1.27);tank(0,.41,0,.37,.85,pine);for(const s of [-1,1])bar([0,2.60,0],[s*.30,1.14,0],.05,dark);break;
    case 'beaconCage':case 'rangeLamp':case 'cresset':
      pole(0,0,0,.39,.20,key==='cresset'?1.23:2.69,key==='rangeLamp'?lime:oak);{
        const h=key==='cresset'?1.19:2.65;
        pole(0,h,0,.37,.53,.23,iron);pole(0,h+.2,0,.30,.14,.51,brass);
        for(const s of [-1,1])bar([s*.37,h+.14,0],[s*.37,h+.90,0],.05,iron);
        if(key!=='cresset')pole(0,h+.86,0,.51,.07,.30,blue,6);
      }break;
    case 'tideGauge':pole(0,0,0,.14,.13,2.69,pine);for(let j=0;j<7;j++)box(0,.45+j*.29,.13,j%2?.20:.39,.069,.06,iron);break;
    case 'bellFrame':gantry(1.38,2.29,.77);pole(0,1.32,0,.39,.17,.7,brass);bar([0,1.57,0],[0,1.20,0],.06,iron);break;
    case 'daymark':for(const s of [-1,1])bar([s*.61,0,0],[0,3.34,0],.08,pine);
      box(0,2.63,0,.82,.82,.13,russet,0,0,Math.PI/4);break;
    case 'chartDesk':case 'flagLocker':case 'pallet':case 'chainTable':case 'adzeBench':case 'measure':case 'trestle':
      slats(0,.80,0,2.35,1.13,pine);for(const x of [-.87,.87])for(const z of [-.42,.42])bar([x,.76,z],[x*1.15,0,z*1.17],.08,dark);
      if(key==='chartDesk'){box(0,.93,0,1.93,.045,.86,canvas);pole(.54,.96,.09,.25,.22,.10,brass);}
      if(key==='flagLocker'){for(const [i,col] of [russet,canvas,blue].entries())canvasPanel([-1+i*.63,1.21,.48],[-.49+i*.63,1.21,.48],.58,col);}
      if(key==='adzeBench'||key==='trestle')for(const z of [-.31,.29])bar([-1.26,.99,z],[1.23,1.17,z],.12,oak);
      if(key==='measure')for(let j=0;j<7;j++)box(-.89+j*.29,.91,.13,.035,.14,.51,dark);
      if(key==='chainTable')for(const x of [-.66,-.23,.20,.63])hoop(x,1.04,0,.26,.055,iron);
      if(key==='pallet')for(const s of [-1,1])box(s*.72,1,0,.09,.18,1.22,iron);break;
    case 'saltBins':case 'waterTrough':for(const x of [-.89,.89])box(x,.45,0,.15,.83,1.22,oak);
      for(const z of [-.53,.53])box(0,.40,z,1.89,.80,.14,pine);box(0,.64,0,1.66,.08,.93,key==='saltBins'?canvas:blue);break;
    case 'fishFlake':gantry(2.15,1.92,1.12);for(const x of [-.8,-.4,0,.4,.8])canvasPanel([x,1.83,.49],[x+.21,1.83,.49],.78,lime);break;
    case 'cleatRack':for(const x of [-.68,.68]){pole(x,0,0,.22,.19,.86,oak);bar([x-.34,.69,0],[x+.34,.69,0],.12,iron);}break;
    case 'ropeTubs':for(const x of [-.55,.55]){tank(x,0,0,.44,.72,pine);hoop(x,.73,0,.28,.11,dark);}break;
    case 'handcart':box(0,.61,0,1.40,.18,.92,pine);for(const s of [-1,1]){wheel(0,.48,s*.64,.42);bar([-.58,.73,s*.39],[1.41,.54,s*.39],.064,oak);}break;
    case 'landingStairs':for(let j=0;j<8;j++)box(0,-j*.034,j*.33,1.15,.13,.35,pine);bar([-.56,.66,0],[-.56,.42,2.36],.051,oak);break;
    case 'buoy':pole(0,-.19,0,.28,.61,.50,oak);pole(0,.3,0,.62,.27,.55,russet);pole(0,.85,0,.084,.065,.92,dark);break;
    default:throw Error('缺少滨水模型 '+key);
  }
  const geometry=mergeGeometries(parts),offsets=[0];
  for(const part of parts)offsets.push(offsets.at(-1)+part.attributes.position.count);
  geometry.userData.joints=joints.map(j=>({...j,start:offsets[j.start],end:offsets[j.end]}));
  for(const part of parts)part.dispose();
  geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
}

export function waterfrontModel(row){
  if(row.yardParts)return portYardModel(row,waterfrontModel);
  let geometry=library.get(row.frontModel);
  if(row.access)geometry=assemble(row.frontModel,row.access);
  else if(!geometry){geometry=assemble(row.frontModel);library.set(row.frontModel,geometry);}
  if(row.workshopStyle){
    const key=row.frontModel+'/'+row.workshopStyle;
    if(!library.has(key)){
      const fitted=assemble(row.workshopStyle),bounds=fitted.boundingBox,parcel=geometry.boundingBox;
      const scale=row.workshopScale;
      const center=bounds.getCenter(new T.Vector3()).multiplyScalar(scale),site=parcel.getCenter(new T.Vector3());
      const floor=parcel.min.y-bounds.min.y*scale;
      fitted.scale(scale,scale,scale).translate(site.x-center.x,floor,site.z-center.z);
      library.set(key,fitted);
    }
    geometry=library.get(key);
  }
  row.size=geometry.boundingBox.getSize(new T.Vector3()).toArray();
  return new T.Mesh(geometry,finish);
}

// A trolley runs above the vessel's hold and walks its sling back to the
// landing. The same consignment sits aboard before and after the transfer.
export function waterfrontHandling(station,objects){
  const crane=objects.get(station.crane.id),boat=objects.get(station.craft.id);
  const cargoKey={spars:'mastBundle',bales:'linenBales',casks:'waterButts'}[station.freight];
  const cargo=waterfrontModel({frontModel:cargoKey}),cable=new T.Mesh(new T.CylinderGeometry(.035,.035,1,6),new T.MeshStandardMaterial({color:dark}));
  cargo.scale.setScalar(.58);crane.add(cargo,cable);
  const h={yardHoist:4.65,rigSheer:6.4,fleetDavit:5.36,bucketHoist:4.14}[station.crane.frontModel];
  const shipFloor=boat.position.y+.93-crane.position.y;
  const berthZ=station.craft.position[2],berthX=station.craft.position[0];
  const location=new T.Vector3(berthX,0,berthZ),angle=T.MathUtils.degToRad(station.heading);
  const cross=location.sub(crane.position).applyAxisAngle(up,-angle).z;
  const phase=(cycle)=>cycle<.5?cycle*2:(1-cycle)*2;
  return (time,visible)=>{
    const working=visible.has(station.craft.id)&&visible.has(station.crane.id)&&visible.has(station.stock.id);
    cargo.visible=working;cable.visible=working;
    if(!working)return;
    const cycle=T.MathUtils.euclideanModulo(time/39+station.index*.113,1);
    const p=phase(T.MathUtils.clamp((cycle-.13)/.74,0,1));
    const manoeuvre=station.craft.length>13?0:1-T.MathUtils.smoothstep(cycle,0,.13)+T.MathUtils.smoothstep(cycle,.87,1);
    const dx=manoeuvre*1.16,dz=manoeuvre*2.08,cs=Math.cos(angle),sn=Math.sin(angle);
    boat.position.x=berthX+dx*cs+dz*sn;boat.position.z=berthZ-dx*sn+dz*cs;
    boat.rotation.y=angle+.11*Math.sin(manoeuvre*Math.PI);
    cable.visible=manoeuvre<.02;
    const transit=T.MathUtils.smoothstep(p,.28,.72);
    const lift=T.MathUtils.smoothstep(p,.11,.27)-T.MathUtils.smoothstep(p,.74,.91);
    const y=shipFloor*(1-transit)+.05*transit+2.39*lift;
    const z=T.MathUtils.lerp(cross,-.87,transit),cableEnd=y+.71;
    crane.userData.drumTravel=lift*3.1;
    cargo.position.set(dx,y,z+dz);cable.position.set(0,(h+cableEnd)*.5,z);cable.scale.y=Math.max(.1,h-cableEnd);
    boat.position.y=.12+.042*Math.sin(time*.75+station.index);
    boat.rotation.x=.012*Math.sin(time*.63+station.index);
    crane.userData.activity=p<.28?'船舱起吊':p<.72?'携货过舷':'码头交接';
    boat.userData.activity=(manoeuvre>.08?'移泊运送 · ':'靠泊交接 · ')+{spars:'桅木',bales:'布包',casks:'船用水桶'}[station.freight];
  };
}
