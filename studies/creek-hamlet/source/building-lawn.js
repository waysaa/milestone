import * as T from 'three';

const material=new T.MeshStandardMaterial({name:'residential-lawn',vertexColors:true,roughness:1,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});

const themes={
  ancient:{
    greens:[0x5e7835,0x768e47,0x8c9b56],
    curb:0x8c7b66,
    paver:0xa59277,
    clover:[0xf4e3a8,0xd9e0b8],
    lift:.052,
    maxFront:1.42,
    maxSide:.76
  },
  medieval:{
    greens:[0x55763a,0x6d8e46,0x829c54],
    curb:0x958370,
    paver:0xaba08f,
    clover:[0xf5e9bf,0xe8c7d0],
    lift:.074,
    maxFront:1.52,
    maxSide:.82
  },
  sailing:{
    greens:[0x52733c,0x688948,0x7f9a54],
    curb:0xc6b497,
    paver:0xbe7a58,
    clover:[0xf6e6b6,0xf0c9b8],
    lift:.076,
    maxFront:1.38,
    maxSide:.64
  },
  industrial:{
    greens:[0x486e37,0x5f8545,0x769454],
    curb:0x9d5e48,
    paver:0xb4aba0,
    clover:[0xf3e5b3,0xdce4c4],
    lift:.054,
    maxFront:1.58,
    maxSide:.86
  },
  modern:{
    greens:[0x4f7e43,0x679453,0x7fa563],
    curb:0xc8c3b6,
    paver:0xd4cfc4,
    clover:[0xf5ecc8,0xe6d6e6],
    lift:.048,
    maxFront:1.80,
    maxSide:1.02
  }
};

function resolveRole(options={}){
  if(options.role)return options.role;
  return options.residential?'residential':'commercial';
}

/**
 * Compute proportional perimeter yard dimensions around a building footprint,
 * reserving roughly 10% to 20% of the building's footprint area for lawns,
 * curbing, flowerbeds, planters, and era-specific architectural accents.
 */
export function perimeterMetrics(era,[left,base,back,right,,front],options={}){
  const theme=themes[era];
  const width=right-left,depth=front-back;
  if(!theme||!Number.isFinite(width+depth+base)||width<1.35||depth<.85)return null;
  const role=resolveRole(options);
  const area=width*depth;
  const isRes=role==='residential';
  const isCivic=role==='civic'||role==='landmark';
  const isWork=role==='workshop';
  const targetRatio=isRes?.175:isCivic?.160:isWork?.120:.140;
  const entryFrac=isRes?.25:isCivic?.29:isWork?.38:.34;
  const minEntry=isRes?1.02:isCivic?1.18:1.24;
  const entry=Math.min(width*(isRes?.44:.52),Math.max(minEntry,width*entryFrac));
  const wingWidth=Math.max(0,(width-entry)/2);
  const maxFront=(options.maxFront??theme.maxFront)*(isWork?.78:1);
  const maxSide=(options.maxSide??theme.maxSide)*(isWork?.76:1);
  const targetArea=area*targetRatio;
  const frontShare=width>=2.15?.55:.96;
  const rawFront=(targetArea*frontShare)/Math.max(.75,2*wingWidth);
  const frontReach=T.MathUtils.clamp(rawFront,.32,maxFront);
  const sideLen=depth*.84;
  const frontArea=2*wingWidth*frontReach*.92;
  const remArea=Math.max(0,targetArea-frontArea);
  const sideReach=width>=2.15
    ?T.MathUtils.clamp(remArea/Math.max(1.1,2*(sideLen+frontReach*.65)),.16,maxSide)
    :0;
  const exposedArea=frontArea+2*sideReach*(sideLen+frontReach*.62);
  return {
    era,role,theme,width,depth,area,
    left,base,back,right,front,
    center:(left+right)/2,
    entry,wingWidth,frontReach,sideReach,sideLen,
    exposedArea,reservedRatio:exposedArea/Math.max(1e-4,area)
  };
}

/**
 * Multi-layered perimeter garden turf, era-authentic stone/brick curbing,
 * threshold stepping stones, and dense 3D grass tufts wrapping the front wings
 * and side flanks while leaving the central entrance clear.
 */
export function buildingLawn(era,bounds,seed,options={}){
  const m=perimeterMetrics(era,bounds,options);
  if(!m||m.width<1.65||m.depth<1.05)return null;
  const {groundAt}=options;
  const {left,base,right,front,center,entry,frontReach,sideReach,sideLen,theme,role}=m;
  const color=theme.greens.map(v=>new T.Color(v));
  const curbColor=new T.Color(theme.curb);
  const paverColor=new T.Color(theme.paver);
  const cloverColors=theme.clover.map(v=>new T.Color(v));
  const positions=[],colors=[],indices=[];
  const variant=(seed>>>0)%13;
  const level=Math.max(0,base),baseLift=theme.lift;
  const blades=[],curbs=[],pavers=[],clovers=[];
  function surface(x,z){return (groundAt?.(x,z)??level)+baseLift;}

  function addQuad(a,b,c,d,col){
    const s=positions.length/3;
    for(const p of [a,b,c,d]){positions.push(...p);colors.push(col.r,col.g,col.b);}
    indices.push(s,s+1,s+2,s,s+2,s+3);
  }

  function addBox(cx,cz,yBase,w,h,d,col){
    const hw=w/2,hd=d/2,y0=yBase,y1=yBase+h;
    const p0=[cx-hw,y0,cz-hd],p1=[cx+hw,y0,cz-hd],p2=[cx+hw,y0,cz+hd],p3=[cx-hw,y0,cz+hd];
    const q0=[cx-hw,y1,cz-hd],q1=[cx+hw,y1,cz-hd],q2=[cx+hw,y1,cz+hd],q3=[cx-hw,y1,cz+hd];
    const topCol=col.clone().multiplyScalar(1.06);
    const sideCol=col.clone().multiplyScalar(.88);
    addQuad(q3,q2,q1,q0,topCol);
    addQuad(p3,p2,q2,q3,sideCol);
    addQuad(p1,p0,q0,q1,sideCol);
    addQuad(p0,p3,q3,q0,sideCol);
    addQuad(p2,p1,q1,q2,sideCol);
  }

  function tuft(x,z,y,k){
    // 3-blade crossed 3D grass cluster with natural splay and varied height.
    for(let j=0;j<3;j++){
      const a=k*1.93+j*2.094,dx=Math.cos(a)*.038,dz=Math.sin(a)*.038;
      const lean=.042+((k+j)%3)*.016,h=.115+((k*3+j)%4)*.028;
      blades.push({
        p:[
          [x-dx,y-.006,z-dz],
          [x+dx,y-.006,z+dz],
          [x+Math.cos(a+.7)*lean,y+h,z+Math.sin(a+.7)*lean]
        ],
        k:k+j
      });
    }
    if((role==='residential'||role==='civic'||role==='landmark')&&(k+variant)%5===0){
      clovers.push([x+Math.sin(k*2.7)*.08,y+.085,z+Math.cos(k*2.7)*.08,k%cloverColors.length]);
    }
  }

  function strip(a,b,out,reaches,steps,curbed=false){
    for(let i=0;i<steps;i++){
      function row(k){
        const f=k/steps,[x,z]=[T.MathUtils.lerp(a[0],b[0],f),T.MathUtils.lerp(a[1],b[1],f)];
        const r=reaches(k,steps);
        return [[x,z],[x+out[0]*r*.46,z+out[1]*r*.46],[x+out[0]*r,z+out[1]*r]];
      }
      const vertices=[...row(i),...row(i+1)].map(([x,z])=>[x,surface(x,z),z]);
      const ys=vertices.map(v=>v[1]);
      if(ys.some(y=>!Number.isFinite(y))||Math.min(...ys)<level-.36||Math.max(...ys)>level+.46||
        Math.max(...ys)-Math.min(...ys)>.22)continue;
      const start=positions.length/3;
      const midA=vertices[1],midB=vertices[4],outA=vertices[2],outB=vertices[5];
      // Richer grass tufts across both inner and outer bands of the lawn.
      const w1=.28+.18*((i+variant)%3);
      tuft(T.MathUtils.lerp(midA[0],midB[0],w1),T.MathUtils.lerp(midA[2],midB[2],w1),
        T.MathUtils.lerp(midA[1],midB[1],w1),i*2+variant);
      if(i%2===0||role==='residential'){
        const w2=.62-.14*((i+variant)%2);
        tuft(T.MathUtils.lerp(midA[0],outA[0],.55)*w2+T.MathUtils.lerp(midB[0],outB[0],.55)*(1-w2),
          T.MathUtils.lerp(midA[2],outA[2],.55)*w2+T.MathUtils.lerp(midB[2],outB[2],.55)*(1-w2),
          T.MathUtils.lerp(midA[1],outB[1],.5),i*2+variant+7);
      }
      if(curbed){
        const cx=(outA[0]+outB[0])/2,cz=(outA[2]+outB[2])/2,cy=(outA[1]+outB[1])/2;
        const segLen=Math.hypot(outB[0]-outA[0],outB[2]-outA[2]);
        if(segLen>.12)curbs.push({a:outA,b:outB,cx,cy,cz,len:segLen,idx:i});
      }
      vertices.forEach((p,j)=>{
        positions.push(...p);
        const mIdx=j%3,c=color[mIdx===0?0:mIdx===2?2:(i+variant+(j>=3?1:0))%2];
        colors.push(c.r,c.g,c.b);
      });
      for(let j=0;j<2;j++){
        let p=j,q=j+1,r=j+3,s=j+4;
        if((vertices[q][2]-vertices[p][2])*(vertices[r][0]-vertices[p][0])-
          (vertices[q][0]-vertices[p][0])*(vertices[r][2]-vertices[p][2])<0)[q,r]=[r,q];
        indices.push(start+p,start+q,start+r,start+q,start+s,start+r);
      }
    }
  }

  const organic=era==='ancient'||role==='residential';
  const scallop=(n,k)=>organic?(.89+.09*Math.sin(n*2.13+variant+k)):(.96+.03*Math.sin(n*1.9+variant+k));
  const tuck=Math.min(.30,m.width*.065),join=front-.24;
  for(const side of [-1,1]){
    const edge=side<0?left:right,inner=center+side*entry/2;
    const wingOut=sideReach>0?side*sideReach*.74:0;
    strip([edge+wingOut,join],[inner,join],[0,1],
      (n,k)=>.24+frontReach*(n===0?.84:n===k?.64:scallop(n,side)),6,true);
    if(sideReach>0){
      const wall=edge-side*tuck;
      strip([wall,join],[wall,front-sideLen],[side,0],
        (n,k)=>tuck+sideReach*(n===0?.82:n===k?.28:scallop(n,side)),6,era!=='ancient'&&role!=='workshop');
    }
  }
  if(!indices.length)return null;

  // Threshold stepping stones / doorstep pavers in the open central entrance.
  if(role==='residential'||role==='civic'||role==='landmark'){
    const stepsCount=frontReach>=1.05?3:2;
    for(let s=0;s<stepsCount;s++){
      const pz=front+.18+(s+.45)*(frontReach*.76/stepsCount);
      const px=center+(era==='ancient'?((s%2?1:-1)*.08):0);
      const py=surface(px,pz);
      if(Number.isFinite(py)&&py>=level-.30&&py<=level+.40&&Math.abs(py-level-baseLift)<.24){
        const sw=Math.min(entry*.62,era==='ancient'?.58:role==='civic'?1.12:.78);
        const sd=era==='ancient'?.24:.30;
        pavers.push([px,pz,py-.005,sw,era==='ancient'?.032:.036,sd]);
      }
    }
  }

  const surfaceVertices=positions.length/3;

  // Era-authentic low stone/brick/timber border curbing along the outer garden rim.
  for(const {a,b,cx,cy,cz,len,idx} of curbs){
    if(era==='ancient'){
      // River-cobble border stones spaced along the organic lawn edge.
      if(idx%2===0){
        const r=.095+((idx+variant)%3)*.022;
        addBox(cx,cz,cy-.012,r*1.55,.075,r*1.25,curbColor.clone().multiplyScalar(.92+(idx%3)*.07));
      }
    }else{
      const dx=b[0]-a[0],dz=b[2]-a[2],nx=-dz/len,nz=dx/len;
      const thick=era==='modern'?.095:.085,h=era==='industrial'||era==='medieval'?.082:.068;
      const y0=cy-.012,y1=y0+h;
      const ox=nx*thick*.5,oz=nz*thick*.5;
      const p0=[a[0]-ox,y0,a[2]-oz],p1=[b[0]-ox,y0,b[2]-oz],p2=[b[0]+ox,y0,b[2]+oz],p3=[a[0]+ox,y0,a[2]+oz];
      const q0=[a[0]-ox,y1,a[2]-oz],q1=[b[0]-ox,y1,b[2]-oz],q2=[b[0]+ox,y1,b[2]+oz],q3=[a[0]+ox,y1,a[2]+oz];
      const topC=curbColor.clone().multiplyScalar(1.06),sideC=curbColor.clone().multiplyScalar(.86);
      addQuad(q0,q3,q2,q1,topC);
      addQuad(p3,p2,q2,q3,sideC);
      addQuad(p1,p0,q0,q1,sideC);
    }
  }

  // Stepping stones / threshold pavers.
  for(const [px,pz,py,sw,sh,sd] of pavers){
    addBox(px,pz,py,sw,sh,sd,paverColor);
  }

  // Crossed 3D grass tufts (double-sided for crisp visibility from all bearings).
  for(const {p,k} of blades){
    const start=positions.length/3;
    const baseC=color[k%2].clone().multiplyScalar(.78);
    const tipC=color[(k+1)%3].clone().multiplyScalar(k%3===0?1.15:1.03);
    positions.push(...p[0],...p[1],...p[2]);
    colors.push(baseC.r,baseC.g,baseC.b,baseC.r,baseC.g,baseC.b,tipC.r,tipC.g,tipC.b);
    indices.push(start,start+1,start+2);
    positions.push(...p[2],...p[1],...p[0]);
    colors.push(tipC.r,tipC.g,tipC.b,baseC.r,baseC.g,baseC.b,baseC.r,baseC.g,baseC.b);
    indices.push(start+3,start+4,start+5);
  }

  // Tiny scattered meadow clover/daisy specks on residential & civic turf.
  for(const [cx,cy,cz,ci] of clovers){
    addBox(cx,cz,cy-.01,.052,.038,.052,cloverColors[ci]);
  }

  const geometry=new T.BufferGeometry();
  geometry.userData.surfaceVertices=surfaceVertices;
  geometry.userData.reservedRatio=m.reservedRatio;
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,material);
  mesh.name='建筑庭园草地';
  mesh.userData.residentialGround=true;
  mesh.receiveShadow=true;
  return mesh;
}
