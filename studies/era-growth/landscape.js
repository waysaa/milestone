import * as T from 'three';
import {random,hash} from '../../src/random.ts';
import {ground,bankDistance,stream,bankWidth} from './surface.js';

import {countryside} from './medieval/countryside.js';
import {insideIsland} from './streets.js';
import {plainBankEdge} from './valley.js';
import {addRidgeRocks} from './ridge-rocks.js';

function surface(pos,color,indices,material){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geo.setIndex(indices);geo.computeVertexNormals();return new T.Mesh(geo,material);
}
// Positive on the meadow. Blend neighbouring survey planes just at the outline
// so their corners round off without moving any of the saved parcels.
function rimDistance(island,x,z){
  const dx=x-island.x,dz=z-island.z;
  let distance=Infinity;
  for(const s of island.supports)distance=Math.min(distance,s.limit-s.nx*dx-s.nz*dz);
  if(Math.abs(distance)>1)return distance;
  let weight=0;
  for(const s of island.supports){
    const gap=s.limit-s.nx*dx-s.nz*dz-distance;
    if(gap<1.6)weight+=Math.exp(-gap/.10);
  }
  return distance-.10*Math.log(weight);
}

function clippedTile(corners,distances){
  const polygon=[];
  for(let i=0;i<4;i++){
    const j=(i+1)%4,da=distances[i],db=distances[j];
    if(da>=0)polygon.push(corners[i]);
    if(da*db<0){
      const a=corners[i],b=corners[j],u=da/(da-db);
      polygon.push({x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,rim:true});
    }
  }
  return polygon;
}

function face(pos,col,idx,vertices,color,shade){
  const first=pos.length/3;
  for(const v of vertices){if(shade)shade(v);pos.push(...v);col.push(color.r,color.g,color.b);}
  for(let i=1;i<vertices.length-1;i++)idx.push(first,first+i,first+i+1);
}

// Share the crest of the bank between its slope and the level meadow. A
// single triangle from the riverbed to a dry vertex would tilt the lawn under
// a nearby eave, even when the surveyed height there is exactly level.
function riverbankFace(pos,col,idx,top,distances,color){
  for(const triangle of [[0,1,2],[0,2,3]]){
    const lawn=[],bank=[];
    for(let k=0;k<3;k++){
      const i=triangle[k],j=triangle[(k+1)%3],a=top[i],b=top[j],da=distances[i],db=distances[j];
      if(da>=0)lawn.push(a);
      if(da<=0)bank.push(a);
      if(da*db<0){
        const u=da/(da-db),crest=[a[0]+(b[0]-a[0])*u,.43,a[2]+(b[2]-a[2])*u];
        lawn.push(crest);bank.push(crest);
      }
    }
    if(lawn.length>=3)face(pos,col,idx,lawn,color);
    if(bank.length>=3)face(pos,col,idx,bank,color);
  }
}

export function landscape(plan){
  if(plan.terrain.geography)return countryside(plan);
  const t=plan.terrain,r=random(hash(plan.seed+':landscape')),root=new T.Group();
  const land=new T.Color('#8c9e6c').lerp(new T.Color('#a1ac74'),t.green),meadow=new T.Color('#acb77f');
  const sand=new T.Color('#b1a06c'),deep=new T.Color('#459e98'),shallow=new T.Color('#83bd9d'),paint=new T.Color();
  const stoneGrass=new T.Color('#9a9980');
  const city=plan.era==='medieval';
  if(t.plain?.water==='sea'){deep.set('#458b9f');shallow.set('#97c1af');}
  if(city){land.set('#a4ab78');meadow.set('#b1b982');deep.set('#639c9e');shallow.set('#94b8a9');}
  const grid=city?.67:.48,ring=plan.island.ring,x0=Math.floor(Math.min(...ring.map(p=>p.x))/grid)-1,z0=Math.floor(Math.min(...ring.map(p=>p.z))/grid)-1;
  const cols=Math.ceil(Math.max(...ring.map(p=>p.x))/grid)-x0+2,rows=Math.ceil(Math.max(...ring.map(p=>p.z))/grid)-z0+2;
  // Sample the original tile palette separately from the mesh. This keeps the
  // seed stream for the meadow, stones, currents and grass identical in old saves.
  const cells=new Uint8Array(cols*rows),landTone=new Float32Array(cells.length),waterTone=new Float32Array(cells.length);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    cells[j*cols+i]=Number(insideIsland(plan.island,(x0+i+.5)*grid,(z0+j+.5)*grid));
  }
  for(let j=1;j<rows-1;j++)for(let i=1;i<cols-1;i++){
    const k=j*cols+i;if(!cells[k])continue;
    landTone[k]=.97+r()*.055;
    if(bankDistance(t,(x0+i)*grid+grid/2,(z0+j)*grid+grid/2)<.60)waterTone[k]=.97+r()*.045;
    for(const offset of [-1,cols,1,-cols])if(!cells[k+offset]){r();r();r();} // Former three exposed soil faces.
  }

  const {x:cx,z:cz,supports}=plan.island,quarter=supports.length/4;
  const left=Math.floor((cx-supports[2*quarter].limit)/grid),right=Math.ceil((cx+supports[0].limit)/grid);
  const back=Math.floor((cz-supports[3*quarter].limit)/grid),front=Math.ceil((cz+supports[quarter].limit)/grid);
  const stride=right-left+1,distances=new Float64Array(stride*(front-back+1));
  for(let j=back;j<=front;j++)for(let i=left;i<=right;i++){
    distances[(j-back)*stride+i-left]=rimDistance(plan.island,i*grid,j*grid);
  }
  const positions=[],colors=[],indices=[],wp=[],wc=[],wi=[];
  function terraceColor([x,,z]){
    const d=bankDistance(t,x,z),patch=.47+.22*Math.sin(x*.17+z*.19)+.17*Math.cos(z*.36-x*.09);
    paint.copy(land).lerp(meadow,patch).lerp(sand,1-T.MathUtils.smoothstep(d,.05,1.34));
  }
  function channelColor([x,,z]){
    const d=bankDistance(t,x,z);
    paint.copy(deep).lerp(shallow,.82*T.MathUtils.smoothstep(d,-2.2,.18));
  }
  const strata=['#8b6f4b','#ad8a60','#a99e69'].map(c=>new T.Color(c));
  for(let j=back;j<front;j++)for(let i=left;i<right;i++){
    const k=(j-back)*stride+i-left;
    const ds=[distances[k],distances[k+stride],distances[k+stride+1],distances[k+1]];
    if(ds.every(d=>d<0))continue;
    const x=i*grid,z=j*grid,mx=x+grid/2,mz=z+grid/2,dist=bankDistance(t,mx,mz);
    const corners=[{x,z},{x,z:(j+1)*grid},{x:(i+1)*grid,z:(j+1)*grid},{x:(i+1)*grid,z}];
    const boundary=ds.some(d=>d<=0);
    if(boundary)for(let n=0;n<4;n++)corners[n].rim=ds[n]===0;
    const polygon=boundary?clippedTile(corners,ds):corners;
    if(polygon.length<3)continue;
    const top=polygon.map(p=>[p.x,ground(t,p.x,p.z),p.z]);
    const tile=i>=x0&&i<x0+cols&&j>=z0&&j<z0+rows?(j-z0)*cols+i-x0:-1;
    const mottling=.45+.19*Math.sin(mx*.22+mz*.17)+.16*Math.cos(mz*.41-mx*.13)+.14*Math.sin(mx*.69+mz*.59);
    paint.copy(land).lerp(meadow,mottling).lerp(stoneGrass,.70*T.MathUtils.smoothstep(top[0][1],1.8,4.8))
      .lerp(sand,1-T.MathUtils.smoothstep(dist,.1,1.1)).multiplyScalar(landTone[tile]||1);
    if(!city&&!boundary&&top.some(p=>p[1]<.43)&&top.some(p=>p[1]===.43)){
      const ds=top.map(([x,,z])=>bankDistance(t,x,z)-plainBankEdge);
      riverbankFace(positions,colors,indices,top,ds,paint);
    }else face(positions,colors,indices,top,paint,city?terraceColor:null);
    if(dist<.60||top.some(v=>v[1]<=.008)){
      paint.copy(deep).lerp(shallow,.85*T.MathUtils.smoothstep(dist,-1.6,.2)).multiplyScalar(waterTone[tile]||1);
      face(wp,wc,wi,top.map(([u,,v])=>[u,.008,v]),paint,city?channelColor:null);
    }
    if(!boundary)continue;
    for(let n=0;n<polygon.length;n++){
      const next=(n+1)%polygon.length;
      if(!polygon[n].rim||!polygon[next].rim)continue;
      const a=top[n],b=top[next];
      const levelsA=[-1.13,-.66,-.25,Math.max(a[1],.008)],levelsB=[-1.13,-.66,-.25,Math.max(b[1],.008)];
      for(let h=0;h<3;h++){
        face(positions,colors,indices,[[a[0],levelsA[h],a[2]],[b[0],levelsB[h],b[2]],
          [b[0],levelsB[h+1],b[2]],[a[0],levelsA[h+1],a[2]]],strata[h]);
      }
    }
  }
  const mesh=surface(positions,colors,indices,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));
  mesh.receiveShadow=true;root.add(mesh);
  const water=surface(wp,wc,wi,new T.MeshStandardMaterial({vertexColors:true,roughness:.64}));root.add(water);
  const stones=[];
  const shoreWork=plan.elements.filter(e=>e.site==='crossing'||e.site==='shore');
  for(let c=0;c<68;c++){
    const cx=(x0+r()*cols)*grid,side=r()>.5?1:-1;
    for(let j=0;j<3+Math.floor(r()*5);j++){
      const x=cx+(r()-.5)*3.5,d=-.64+r()*1.6,z=stream(t,x)+side*(bankWidth(t,x)+d);
      const size=.06+Math.pow(r(),2.6)*.23;
      if(!insideIsland(plan.island,x,z,.6)||shoreWork.some(e=>e.site==='crossing'?Math.abs(x-e.x)<1.5:Math.hypot(e.x-x,e.z-z)<e.radius+1))continue;
      stones.push({x,z,size,yaw:r()*6.28});
    }
  }
  const gravel=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:1}),stones.length);
  const pebble=new T.Object3D(),stone=new T.Color('#928c71'),wetStone=new T.Color('#697c72');
  for(const [i,p] of stones.entries()){
    pebble.position.set(p.x,ground(t,p.x,p.z)+p.size*.1,p.z);pebble.rotation.set(.14,p.yaw,.06);
    pebble.scale.set(p.size*1.5,p.size*.6,p.size);pebble.updateMatrix();gravel.setMatrixAt(i,pebble.matrix);
    gravel.setColorAt(i,paint.copy(stone).lerp(wetStone,r()*.9));
  }
  gravel.receiveShadow=true;root.add(gravel);
  const ripplePoints=[],phases=[];
  for(let i=0;i<380;i++){
    const x=(x0+r()*cols)*grid,z=stream(t,x)+(r()-.5)*bankWidth(t,x)*1.4;
    if(!insideIsland(plan.island,x,z,1))continue;
    ripplePoints.push(x,.022,z,x+.09+r()*.40,.023,z+.025*Math.sin(x+t.phase));phases.push(r()*6.28);
  }
  const ripples=new T.BufferGeometry();
  ripples.setAttribute('position',new T.Float32BufferAttribute(ripplePoints,3));
  const glints=new T.LineSegments(ripples,new T.LineBasicMaterial({color:'#d4e4ca',transparent:true,opacity:.39}));root.add(glints);
  const blades=[],shades=[];
  for(let i=0;i<24000;i++){
    const x=(x0+r()*cols)*grid,z=(z0+r()*rows)*grid,h=ground(t,x,z),d=bankDistance(t,x,z);
    if(!insideIsland(plan.island,x,z,.25)||d<.9||city&&d>2.1&&d<43||Math.sin(x*.30+z*.22)+Math.cos(z*.19-x*.34)<-.65)continue;
    const high=.055+.14*r(),v=.10+r()*.07;
    paint.copy(land).multiplyScalar(.72+r()*.33);
    blades.push(x,h-.025,z,x+v,h-.022,z+.025,x+v*.9,h+high,z+.05);
    for(let k=0;k<3;k++)shades.push(paint.r,paint.g,paint.b);
  }
  const grassGeo=new T.BufferGeometry();
  grassGeo.setAttribute('position',new T.Float32BufferAttribute(blades,3));grassGeo.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  root.add(new T.Mesh(grassGeo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  addRidgeRocks(root,plan);
  return {root,land:mesh,water,tick(time){
    const att=ripples.attributes.position;
    for(let i=0;i<phases.length;i++){
      const drift=.35*Math.sin(time*.64+phases[i]);
      att.setX(i*2,ripplePoints[i*6]+drift);att.setX(i*2+1,ripplePoints[i*6+3]+drift);
    }
    att.needsUpdate=true;
  }};
}
