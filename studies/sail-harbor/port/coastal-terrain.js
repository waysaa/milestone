import {meadowGrass} from '../../creek-hamlet/source/meadow-grass.js';
import * as T from 'three';
import {sampleShore} from './shoreline.js';
import {hash,random} from '../../../src/random.ts';

// Measure inland distance from the same surveyed edge used by the sea chart.
// Fronts, cape returns and the mainland share one tidal profile across seams.
function beachProfile(survey){
  const cells=new Map(),pitch=8;
  function trace(points){
    for(let i=1;i<points.length;i++){
      const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az,length=dx*dx+dz*dz;
      if(!length)continue;
      const segment={ax,az,dx,dz,length};
      for(let x=Math.floor(Math.min(ax,bx)/pitch)-1;x<=Math.floor(Math.max(ax,bx)/pitch)+1;x++)
        for(let z=Math.floor(Math.min(az,bz)/pitch)-1;z<=Math.floor(Math.max(az,bz)/pitch)+1;z++){
          const key=x+','+z;
          if(!cells.has(key))cells.set(key,[]);
          cells.get(key).push(segment);
        }
    }
  }
  for(const curve of [...survey.shore.front,...survey.shore.returns])if(curve)trace(sampleShore(curve));
  for(const side of survey.shore.outside)trace(Array.from({length:201},(_,i)=>side(i*5)));
  const phase=survey.geography.phase;
  return (x,z)=>{
    const segments=cells.get(Math.floor(x/pitch)+','+Math.floor(z/pitch));
    if(!segments)return 1;
    let nearest=64;
    for(const {ax,az,dx,dz,length} of segments){
      const t=T.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/length,0,1);
      nearest=Math.min(nearest,(x-ax-t*dx)**2+(z-az-t*dz)**2);
    }
    const width=4.1+1.15*Math.sin(x*.14+z*.08+phase)+.65*Math.sin(z*.27-x*.043);
    return T.MathUtils.smoothstep(Math.sqrt(nearest),0,width);
  };
}
const landColor=g=>g.family===1?0x829167:g.family===2?0x94a76c:0xacad77;
function shoreColor(tint,g,x,z,grade){
  tint.setHex(landColor(g)).multiplyScalar(1+.031*Math.sin(x*.15+z*.074)+.045*Math.cos(x*.043-z*.067));
  return tint.lerp(beachSand,1-T.MathUtils.smoothstep(grade,.3,1));
}
const beachSand=new T.Color(0xd6c398);
const beachDrop=2.15;

function harborClearings(terminals){
  if(!terminals.waterfronts)return ()=>false;
  const buildings=terminals.buildings.filter(r=>r.landward).map(r=>{
    const [x,,z]=r.position,a=r.heading*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    return {x,z,c,s,w:r.size[0]/2+2.8,d:r.size[2]/2+2.8};
  });
  const streets=[...terminals.estates,...terminals.workshopStreets??[]].flatMap(e=>e.road.slice(1).map(([x,z],i)=>{
    const [ax,az]=e.road[i],dx=x-ax,dz=z-az;
    return {ax,az,dx,dz,length:dx*dx+dz*dz};
  }));
  return (x,z)=>buildings.some(b=>{
    const dx=x-b.x,dz=z-b.z;
    return Math.abs(dx*b.c-dz*b.s)<b.w&&Math.abs(dx*b.s+dz*b.c)<b.d;
  })||streets.some(({ax,az,dx,dz,length})=>{
    const t=length?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/length)):0;
    return (x-ax-t*dx)**2+(z-az-t*dz)**2<15;
  });
}

// Each authored tree follows the ground at its root. Projecting every leaf
// separately would stretch crowns across the steeper banks and split estuary trees.
export function placeMainlandTrees(geometry,survey){
  const {position,_rootx,_rootz}=geometry.attributes,g=survey.geography;
  const roots=new Map(),omit=new Uint8Array(position.count),gradeAt=beachProfile(survey),reserved=harborClearings(survey.terminals);
  for(let i=0;i<position.count;i++){
    const x=_rootx.getX(i),z=_rootz.getX(i),key=x+','+z;
    let root=roots.get(key);
    if(!root){
      let tx=x,tz=z,[u,v]=survey.map(x,z);
      // Survey the tree line just outside future working land. Move the root
      // and the whole crown together to a nearby dry patch on the same bank.
      if(reserved(u,v)){
        const dir=random(hash(key))()*Math.PI*2;
        search:for(let radius=6;radius<=48;radius+=4){
          for(let k=0;k<10;k++){
            const angle=dir+k*.6283,px=x+radius*Math.cos(angle),pz=z+radius*Math.sin(angle);
            if(g.inland(px,pz)<5||g.family===2&&(x-g.riverX(z))*(px-g.riverX(pz))<=0)continue;
            const [wx,wz]=survey.map(px,pz);
            if(reserved(wx,wz))continue;
            tx=px;tz=pz;u=wx;v=wz;break search;
          }
        }
      }
      const delta=tx===x&&tz===z?0:g.baseHeight(tx,g.inland(tx,tz))-g.baseHeight(x,g.inland(x,z));
      root={dx:u-x,dz:v-z,dy:delta+g.relief(tx,tz,[u,v])-beachDrop*(1-gradeAt(u,v)),
        omit:g.family===2&&Math.abs(x-g.riverX(z))<=3.5};
      roots.set(key,root);
    }
    omit[i]=root.omit;
    position.setXYZ(i,position.getX(i)+root.dx,position.getY(i)+root.dy,position.getZ(i)+root.dz);
  }
  geometry.userData.groveFloor=[...roots].filter(([,root])=>!root.omit).map(([key,root])=>{
    const [x,z]=key.split(',').map(Number);
    return [x+root.dx,g.baseHeight(x,g.inland(x,z))+root.dy,z+root.dz];
  });
  if(omit.some(Boolean))geometry.setIndex(Array.from(geometry.index.array).filter(id=>!omit[id]));
  geometry.deleteAttribute('_rootx');geometry.deleteAttribute('_rootz');
  position.needsUpdate=true;geometry.computeBoundingBox();geometry.computeBoundingSphere();
}

function subdivide(knots,count){
    const values=[knots[0]];
    for(let i=1;i<knots.length;i++){
      const a=knots[i-1],b=knots[i],n=Math.max(1,Math.ceil((b-a)/count((a+b)/2)));
      for(let k=1;k<=n;k++)values.push(k===n?b:a+(b-a)*k/n);
    }
    return values;
  }

function mainlandColumns(survey){
  const g=survey.geography;
  const knots=[...new Set([...g.baseGrid,...survey.shore.ends,g.head[0]])].sort((a,b)=>a-b);
  return subdivide(knots,x=>g.family===2&&Math.abs(x-g.head[0])<12?.55:Math.abs(x)<260?1.2:6);
}

export function waterfrontGround(survey,banks){
  const g=survey.geography,{ends,front,returns}=survey.shore,gradeAt=beachProfile(survey);
  const positions=[],colors=[],indices=[],tint=new T.Color(),grid=mainlandColumns(survey),fill=[];
  for(const [i,face] of front.entries()){
    const side=i<=g.joint?-1:1,start=ends[i],end=ends[i+1];
    const back=t=>{const x=T.MathUtils.lerp(start,end,t);return survey.map(x,-g.rearHeight(x),side);};
    const columns=grid.filter(x=>x>=start&&x<=end).map(x=>(x-start)/(end-start));
    const left=returns[2*i],right=returns[2*i+1],cols=columns.length-1,rows=34,base=positions.length/3;
    const a=face.point(0),b=face.point(1),c=back(0),d=back(1);
    let previous;
    for(let j=-1;j<=rows;j++){
      const v=Math.max(0,j)/rows,mix=(p,q)=>p.map((n,k)=>T.MathUtils.lerp(n,q[k],v));
      const l=mix(a,c),r=mix(b,d),ll=left?left.point(1-v):l,rr=right?right.point(v):r;
      for(let k=0;k<=cols;k++){
        const u=columns[k],frontPoint=face.point(u),rearPoint=back(u);
        const [x,z]=mix(frontPoint,rearPoint).map((n,k)=>n+(1-u)*(ll[k]-l[k])+u*(rr[k]-r[k]));
        const grade=gradeAt(x,z),h=1.4-beachDrop*(1-grade);
        const idx=base+(j+1)*(cols+1)+k;
        if(j>=0&&grade<1&&Math.hypot(x-frontPoint[0],z-frontPoint[1])<7)fill.push({idx,ward:i,u:u*36-18,h});
        if(j<0)tint.setHex(0xad997e);else shoreColor(tint,g,x,z,grade);
        positions.push(x,j<0?-.8:h,z);colors.push(tint.r,tint.g,tint.b);
        if(j>=0&&k){
          indices.push(idx-cols-2,idx-cols-1,idx,idx-cols-2,idx,idx-1);
        }
        if(j>=0&&g.family===2&&((i===g.joint&&k===cols)||(i===g.joint+1&&k===0))){
          const rim=[x,h,z,T.MathUtils.lerp(g.mouth[1],g.head[1],v)];
          if(previous)banks.push({side,rim:[previous,rim]});previous=rim;
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));
  mesh.name='Tidal_foreground';mesh.receiveShadow=true;
  mesh.userData.openQuays=wards=>{
    const attr=geo.attributes.position,paint=geo.attributes.color,soil=new T.Color(0xb3ab8a);
    for(const {idx,ward,u,h} of fill){
      const w=wards[ward],from=(w.near-.5)*4.25,to=(w.far+.5)*4.25;
      const weight=w.open?T.MathUtils.smoothstep(Math.min(u-from,to-u),-1.1,.1):0;
      attr.setY(idx,T.MathUtils.lerp(h,1.4,weight));
      tint.fromArray(colors,idx*3).lerp(soil,weight);paint.setXYZ(idx,tint.r,tint.g,tint.b);
    }
    attr.needsUpdate=paint.needsUpdate=true;geo.computeVertexNormals();
  };
  return mesh;
}

// Sample the original triangulated land height at a finer spacing near the
// port. The two river sheets have distinct rim vertices; other ports share a
// continuous grid. Behind the survey the grid coarsens into the horizon.
export function mainlandSurface(survey,banks){
  const g=survey.geography,geo=new T.BufferGeometry(),positions=[],colors=[],indices=[],heights=[],uv=[];
  const gradeAt=beachProfile(survey);
  const depths=subdivide(g.depths,d=>d<8?.6:d<110?2.4:d<210||g.family===2?5:25);
  const split=g.head[0],xs=mainlandColumns(survey);
  const half=g.family===2?[xs.filter(x=>x<=split),xs.filter(x=>x>=split)]:[xs];
  const tint=new T.Color();
  for(const [n,grid] of half.entries()){
    const side=n===0?-1:1,base=positions.length/3,count=depths.length;
    for(let i=0;i<grid.length;i++){
      const x=grid[i],edge=g.rearHeight(x);
      let lastRim;
      for(let j=0;j<count;j++){
        const d=depths[j],z=-edge-d,h0=g.baseHeight(x,d),point=survey.map(x,z,side);
        const [u,v]=point,rise=g.relief(x,z,point),grade=gradeAt(u,v),h=h0+rise-beachDrop*(1-grade);
        positions.push(u,h,v);heights.push(rise);uv.push(x*.009,z*.009);
        shoreColor(tint,g,u,v,grade);colors.push(tint.r,tint.g,tint.b);
        if(i&&j){
          const k=base+i*count+j;
          indices.push(k-count-1,k-1,k,k-count-1,k,k-count);
        }
        if(g.family===2&&i===(n===0?grid.length-1:0)){
          const rim=[u,h,v,z];if(lastRim)banks.push({side,rim:[lastRim,rim]});lastRim=rim;
        }
      }
    }
    const left=g.rear[0][0],right=g.rear.at(-1)[0];
    for(let i=1;i<grid.length;i++){
      if(grid[i]>left&&grid[i-1]<right)continue;
      const a=base+(i-1)*count,b=a+count,k=positions.length/3;
      for(const idx of [a,b]){
        const setback=T.MathUtils.smoothstep(Math.min(Math.abs(grid[i-1]-left),Math.abs(grid[i]-right)),0,10);
        positions.push(positions[3*idx],-.88,positions[3*idx+2]+1.05*setback);colors.push(.44,.33,.21);uv.push(0,0);heights.push(0);
      }
      indices.push(a,b,k,k,b,k+1);
    }
  }
  geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();if(g.family===1)paintCliffs(geo,heights);
  geo.computeBoundingSphere();return geo;
}

function trianglePaint(){
  const points=[],colors=[],color=new T.Color();
  return {
    face(a,b,c,paint,shade=1){
      points.push(...a,...b,...c);color.setHex(paint).multiplyScalar(shade);
      for(let i=0;i<3;i++)colors.push(color.r,color.g,color.b);
    },
    shaded(a,b,c,ca,cb,cc){
      points.push(...a,...b,...c);for(const col of [ca,cb,cc])colors.push(col.r,col.g,col.b);
    },
    mesh(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      g.computeVertexNormals();const o=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}));
      o.receiveShadow=true;return o;
    }
  };
}

// Half-buried rock shelves follow the slope under their feet. Sample a few
// irregular patches, leaving turf and open saddles between the two ridges.
function ridgeOutcrops(survey,seed){
  const g=survey.geography,rand=random(hash('cape limestone/'+seed)),ledges=[],stones=[];
  function surface(x,d){
    const z=-g.rearHeight(x)-d,point=survey.map(x,z);
    return new T.Vector3(point[0],g.baseHeight(x,d)+g.relief(x,z,point),point[1]);
  }
  for(let i=0;i<190&&ledges.length<22;i++){
    const x=(rand()-.5)*215,d=25+rand()*73,center=surface(x,d);
    if(center.y<12||ledges.some(p=>p.distanceTo(center)<8.5))continue;
    const along=surface(x+.7,d).sub(center),back=surface(x,d+.7).sub(center);
    const normal=along.cross(back).normalize();
    if(normal.y<.64||normal.y>.94)continue;
    ledges.push(center);
    const bearing=rand()*Math.PI,base=1.15+rand()*1.25;
    const pieces=2+Math.floor(rand()*4);
    for(let k=0;k<pieces;k++){
      const offset=(k-(pieces-1)*.5)*(1.1+rand()*.8);
      const stone=surface(x+offset*Math.cos(bearing)+(rand()-.5)*1.4,d+offset*Math.sin(bearing)+(rand()-.5)*2.4);
      const width=base*(.55+rand()*.62),thickness=width*(.27+rand()*.16);
      stone.addScaledVector(normal,-.12*thickness);
      stones.push({stone,normal,bearing:bearing+rand()*.50,width,thickness,depth:width*(.59+rand()*.34)});
    }
  }
  const rock=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:1,flatShading:true}),stones.length);
  const obj=new T.Object3D(),up=new T.Vector3(0,1,0);
  for(const [i,s] of stones.entries()){
    obj.position.copy(s.stone);obj.quaternion.setFromUnitVectors(up,s.normal);obj.rotateY(s.bearing);
    obj.scale.set(s.width,s.thickness,s.depth);obj.updateMatrix();rock.setMatrixAt(i,obj.matrix);
    rock.setColorAt(i,new T.Color([0x9b9b86,0xa5a38d,0xadab96,0x969682][i%4]));
  }
  rock.name='Cape_limestone';rock.castShadow=rock.receiveShadow=true;return rock;
}

export function coastalScenery(model,survey,bankFaces,seed){
  const surface=trianglePaint(),leaves=trianglePaint(),trees=[];
  const rand=random(hash('tideline/'+seed));
  const point=(i,u,v,y)=>[i.x+u*i.c-v*i.s,y,i.z+u*i.s+v*i.c];
  function beachGrass(x,y,z,height){
    for(let k=0;k<5;k++){
      const a=rand()*6.28,h=height*(.45+.55*rand()),w=h*.12;
      leaves.face([x-w,y,z],[x+w,y,z+.03],[x+h*.4*Math.cos(a),y+h,z+h*.4*Math.sin(a)],k%2?0x9caa67:0x788d53);
    }
  }
  for(const {rim:[a,b],side} of bankFaces){
    const layers=[[0,null,0x788958],[.7,.53,0xb6a678],[1.7,.14,0xd2bd8d],[2.8,-.65,0xb7ab89]];
    function bank(r,[width,y]){
      const g=survey.geography;
      const wild=T.MathUtils.smoothstep(g.mouth[1]-r[3],0,5)*(.28+.72*T.MathUtils.smoothstep(g.head[1]-r[3],-3,8));
      return [r[0]-side*width*wild,y===null?r[1]:Math.min(y,r[1]),r[2]];
    }
    for(let k=1;k<layers.length;k++){
      const aa=bank(a,layers[k-1]),bb=bank(b,layers[k-1]),cc=bank(b,layers[k]),dd=bank(a,layers[k]);
      surface.face(aa,bb,dd,layers[k][2]);surface.face(bb,cc,dd,layers[k][2]);
    }
    if(a[3]<survey.geography.head[1]-4&&a[3]>-185){
      const distance=Math.abs(a[2]-b[2]);
      for(let n=0;n<Math.floor(distance*.9);n++){
        const t=rand(),x=T.MathUtils.lerp(a[0],b[0],t)-side*(.7+rand()*.75);
        beachGrass(x,.34,T.MathUtils.lerp(a[2],b[2],t),.8+rand()*.7);
      }
    }
  }
  for(const i of survey.islands){
    const rock=i.kind==='skerry',marsh=i.kind==='marsh',hand=Math.sin(i.phase)>0?1:-1;
    const rows=64,cols=32,grid=[],stone=[],groves=[],blades=[];
    const earth=new T.Color(0x817c71),seam=new T.Color(0xafa594),turf=new T.Color(0x82946b);
    for(let k=0;k<=rows;k++){
      const u=-Math.cos(Math.PI*k/rows),oval=Math.sin(Math.PI*k/rows);
      const bend=rock?.045*Math.sin(5*u+i.phase):hand*(.15+.21*u+.105*Math.sin(3.8*u+i.phase));
      const width=rock?.85+.046*Math.sin(8*u+i.phase):.66-.26*u+.055*Math.cos(6*u+i.phase);
      const line=[],paintLine=[];
      for(let l=0;l<=cols;l++){
        const t=l/cols*2-1,v=oval*(oval*bend+width*t),bank=1-Math.abs(t);
        const rim=1-Math.hypot(u,oval*t),beach=T.MathUtils.smoothstep(rim,0,.11);
        let h;
        if(rock){
          const lobe=(du,dv,ru,rv)=>Math.exp(-(((u-du)/ru)**2+((t-dv)/rv)**2));
          const core=.78*lobe(-.20,.09,.55,.60)+.48*lobe(.38,-.06,.38,.72);
          const shoulder=.20*lobe(-.66,-.2,.31,.63)+.12*lobe(.08,.58,.53,.30);
          h=-.62+beach*(.84+i.height*(core+shoulder)*oval*(1-t*t));
        }else{
          // A vegetated head erodes into a long recurved sand tail. The high
          // ground drifts to windward, leaving an exposed beach on its lee.
          const spine=Math.exp(-((u+.39)**2/.18+(t+hand*.17)**2/.31));
          h=-.55+beach*(1.16+spine*i.height);
          if(marsh)h=.63*h;
        }
        line.push(point(i,u*i.rx,v*i.rz,h));
        if(rock){
          const layer=.5+.3*Math.sin(3*u+i.phase)+.2*Math.cos(4*t+u*5);
          const green=T.MathUtils.smoothstep(bank,.43,.67)*T.MathUtils.smoothstep(h/i.height,.41,.66);
          paintLine.push(earth.clone().lerp(seam,layer*.65).lerp(turf,green*.9));
        }
      }
      grid.push(line);stone.push(paintLine);
    }
    for(let k=1;k<=rows;k++)for(let l=1;l<=cols;l++){
      const a=grid[k-1][l-1],b=grid[k][l-1],c=grid[k][l],d=grid[k-1][l];
      const h=(a[1]+b[1]+c[1]+d[1])*.25,u=-Math.cos(k*Math.PI/rows),t=l/cols*2-1;
      const bank=1-Math.abs(t),fleck=Math.sin(k*.84+l*.49+i.phase);
      let paint;
      if(rock){
        const turf=bank>.51&&h>i.height*.47&&Math.cos(5*u+2*t+i.phase)>.05;
        if(turf)groves.push([a,b,c]);
      }else if(marsh){
        paint=h<.12?0xb3a17a:h<.38?0xa7a071:fleck>.38?0x94a161:0x81905b;
        if(h>.22)blades.push([a,b,c]);
      }else{
        const grassy=h>.71+.10*Math.cos(4*u+6*t+i.phase);
        paint=h<.14?0xc7b58f:grassy?(h>1.25?0x8d9d60:0xb0ae77):h<.43?0xefdbaf:0xe4cd9c;
        if(grassy)blades.push([a,b,c]);if(h>1.15)groves.push([a,b,c]);
      }
      const shade=.985+.027*fleck;
      if(rock){
        const aa=stone[k-1][l-1],bb=stone[k][l-1],cc=stone[k][l],dd=stone[k-1][l];
        surface.shaded(a,d,b,aa,dd,bb);surface.shaded(b,d,c,bb,dd,cc);
      }else{
        surface.face(a,d,b,paint,shade);surface.face(b,d,c,paint,shade);
      }
    }
    function sample(patches){
      const [a,b,c]=patches[Math.floor(rand()*patches.length)],t=rand(),v=(1-t)*rand();
      return a.map((x,d)=>x*(1-t-v)+b[d]*t+c[d]*v);
    }
    if(blades.length)for(let k=0;k<i.rx*i.rz*(marsh?1.2:.38);k++)beachGrass(...sample(blades),marsh?.8+rand()*.9:.42+rand()*.51);
    if(groves.length&&(rock||i.rx>10)){
      const n=rock?Math.round(i.rx*.67):Math.round(i.height*(1+rand()));
      for(let k=0;k<n;k++)trees.push([...sample(groves),rock?1.9+rand()*2.2:1.7+rand()*2.4,rock]);
    }
  }
  const geo=survey.geography,reserved=harborClearings(survey.terminals);
  const mainland=model.getObjectByName('Mainland');
  const grass=meadowGrass(mainland,seed,(x,y,z)=>y>1.7&&!reserved(x,z));
  model.add(grass);
  if(geo.family===1)model.add(ridgeOutcrops(survey,seed));
  if(geo.family===1)for(let j=0;j<380;j++){
    const x=(rand()-.5)*205,d=23+rand()*88,z=-geo.rearHeight(x)-d,h=geo.relief(x,z);
    if(h<4||Math.abs(geo.relief(x+1,z)-h)>.77||Math.abs(geo.relief(x,z+1)-h)>.67)continue;
    if(Math.sin(x*.21+z*.09+geo.phase)<-.2)continue;
    const [px,pz]=survey.map(x,z);trees.push([px,geo.baseHeight(x,d)+h,pz,2.6+rand()*3.5,true]);
  }
  // Enrich the bald inland hills behind the central harbor wards with natural woodland groves
  // (avoiding clearings, Pilot's Garden, Signal Court, and roads).
  for(let j=0;j<240;j++){
    const x=(rand()-.5)*136,d=16+rand()*74,z=-geo.rearHeight(x)-d;
    const [px,pz]=survey.map(x,z);
    if(reserved(px,pz))continue;
    if(Math.hypot(x-17,z+47)<15||Math.hypot(x+43,z+47)<15)continue;
    const h=geo.baseHeight(x,d)+geo.relief(x,z);
    if(h<2.2||Math.abs(geo.relief(x+1,z)-geo.relief(x,z))>.85)continue;
    trees.push([px,h,pz,2.2+rand()*2.8,rand()<.42]);
  }
  if(survey.islands.length||bankFaces.length){
    const sm=surface.mesh(),lm=leaves.mesh();
    sm.material.shadowSide=T.BackSide;lm.name='Coastal_grass';
    model.add(sm,lm);
  }
  if(trees.length){
    const trunk=new T.InstancedMesh(new T.CylinderGeometry(.09,.18,1,6),new T.MeshStandardMaterial({color:0x766142}),trees.length);
    const crown=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({flatShading:true}),trees.length*3);
    const m=new T.Object3D();let n=0;
    for(const [x,y,z,h,conifer] of trees){
      m.rotation.set(0,0,-.13);m.position.set(x+h*.06,y+h*.49,z);m.scale.set(1,h,1);m.updateMatrix();trunk.setMatrixAt(n/3,m.matrix);
      for(let k=0;k<3;k++){
        m.position.set(x+h*(.05+k*(conifer?.025:.15)),y+h*(.65+k*.19),z+h*(rand()-.5)*(conifer?.08:.29));
        m.rotation.set(.1,rand()*3,0);
        const radius=h*(conifer?.33-k*.073:.55-k*.06);
        m.scale.set(radius,h*(conifer?.38:.29),radius*(conifer?.93:.74));
        m.updateMatrix();crown.setMatrixAt(n,m.matrix);crown.setColorAt(n++,new T.Color([0x546f49,0x688454,0x77925b][k]));
      }
    }
    trunk.castShadow=crown.castShadow=true;trunk.receiveShadow=crown.receiveShadow=true;model.add(trunk,crown);
  }
}

export function paintCliffs(geo,heights){
  const warmStone=new T.Color(0xb2a38a);
  const normal=geo.attributes.normal,color=geo.attributes.color,tint=new T.Color(),rock=new T.Color(),p=geo.attributes.position;
  for(let j=0;j<normal.count;j++){
    const slope=1-Math.abs(normal.getY(j));
    const x=p.getX(j),z=p.getZ(j);
    const exposure=.5+.25*Math.sin(x*.11+z*.08)+.25*Math.cos(z*.17-x*.047);
    const bare=T.MathUtils.smoothstep(heights[j],3,13)*T.MathUtils.smoothstep(slope+.13*exposure,.08,.35);
    if(bare<=0)continue;
    rock.setHex(0x969582).lerp(warmStone,exposure*.72);
    tint.fromBufferAttribute(color,j).lerp(rock,bare);color.setXYZ(j,tint.r,tint.g,tint.b);
  }
  color.needsUpdate=true;
}
