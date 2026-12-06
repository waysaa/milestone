import {winterPaint} from '../creek-hamlet/source/winter-surface.js';
import * as T from 'three';
import {random,hash} from '../../src/random.ts';
import {ground,bankDistance,stream,bankWidth} from './surface.js';

import {countryside} from './medieval/countryside.js';
import {insideIsland} from './streets.js';
import {plainBankEdge} from './valley.js';
import {grassPatch,addBlade,grassGeometry,clearGrassOnRoads,outerMeadow} from './ancient-meadow.js';
import {addRidgeRocks} from './ridge-rocks.js';

function surface(pos,color,indices,material){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geo.setIndex(indices);geo.computeVertexNormals();return new T.Mesh(geo,material);
}
// Preserve the survey grid beneath the village and widen its cells beyond it.
function landscapeAxis(first,count,grid){
  const axis=Array.from({length:count+1},(_,i)=>(first+i)*grid);
  const before=[],after=[];
  for(let distance=0,pitch=grid;distance<1050;pitch=Math.min(32,pitch*1.13)){
    distance+=pitch;
    before.push(axis[0]-distance);after.push(axis.at(-1)+distance);
  }
  return before.reverse().concat(axis,after);
}

// Continue the village's own woodland in loose stands across the open plain.
export function ancientOuterGroves(plan){
  const trees=plan.scenery.filter(p=>/^tree-|chestnut|^willow$|^bamboo$/.test(p.id));
  const grove=[],r=random(hash(plan.seed+':beyond-village'));
  if(!trees.length)return grove;
  for(let i=0;i<95;i++){
    const cx=plan.island.x+(r()-.5)*350,cz=plan.island.z+(r()-.5)*300;
    const tree=trees[Math.floor(r()*trees.length)],spread=4+r()*10;
    for(let j=0;j<6;j++){
      const x=cx+(r()+r()-1)*spread,z=cz+(r()+r()-1)*spread;
      if(insideIsland(plan.island,x,z,-1)||bankDistance(plan.terrain,x,z)<1.3)continue;
      grove.push({id:tree.id,x,z,yaw:r()*Math.PI*2,scale:tree.scale*(.78+r()*.38)});
    }
  }
  return grove;
}

function appendVertex(positions,colors,vertex,color){
  const index=positions.length/3;
  positions.push(...vertex);colors.push(color.r,color.g,color.b);
  return index;
}
function face(pos,col,idx,vertices,color,shade){
  const first=pos.length/3;
  for(const v of vertices){shade(v);appendVertex(pos,col,v,color);}
  for(let i=1;i<vertices.length-1;i++)idx.push(first,first+i,first+i+1);
}

// Share the crest of the bank between its slope and the level meadow. A
// single triangle from the riverbed to a dry vertex would tilt the lawn under
// a nearby eave, even when the surveyed height there is exactly level.
function riverbankFace(pos,col,idx,top,distances,color,shade){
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
    if(lawn.length>=3)face(pos,col,idx,lawn,color,shade);
    if(bank.length>=3)face(pos,col,idx,bank,color,shade);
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
  // seed stream for the meadow, stones and grass identical in old saves.
  const cells=new Uint8Array(cols*rows);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    cells[j*cols+i]=Number(insideIsland(plan.island,(x0+i+.5)*grid,(z0+j+.5)*grid));
  }
  for(let j=1;j<rows-1;j++)for(let i=1;i<cols-1;i++){
    const k=j*cols+i;if(!cells[k])continue;
    r(); // Former random tile tint.
    if(bankDistance(t,(x0+i)*grid+grid/2,(z0+j)*grid+grid/2)<.60)r(); // Former water tile tint.
    for(const offset of [-1,cols,1,-cols])if(!cells[k+offset]){r();r();r();} // Former three exposed soil faces.
  }

  const xs=landscapeAxis(x0,cols,grid),zs=landscapeAxis(z0,rows,grid);
  const positions=[],colors=[],indices=[],wp=[],wc=[],wi=[];
  function groundColor([x,h,z]){
    const patch=.45+.19*Math.sin(x*.22+z*.17)+.16*Math.cos(z*.41-x*.13)+.14*Math.sin(x*.069+z*.059);
    paint.copy(land).lerp(meadow,patch).lerp(stoneGrass,.70*T.MathUtils.smoothstep(h,1.8,4.8))
      .lerp(sand,1-T.MathUtils.smoothstep(bankDistance(t,x,z),.1,1.1));
  }
  function channelColor([x,,z]){
    const d=bankDistance(t,x,z);
    paint.copy(deep).lerp(shallow,.82*T.MathUtils.smoothstep(d,-2.2,.18));
  }
  const stride=xs.length,count=stride*zs.length,waterIndices=new Int32Array(count).fill(-1);
  const vertices=new Array(count);
  for(let j=0;j<zs.length;j++)for(let i=0;i<stride;i++){
    const x=xs[i],z=zs[j],vertex=[x,ground(t,x,z),z];
    vertices[j*stride+i]=vertex;groundColor(vertex);appendVertex(positions,colors,vertex,paint);
  }
  function waterIndex(index){
    if(waterIndices[index]<0){
      const [x,,z]=vertices[index],vertex=[x,.008,z];
      channelColor(vertex);waterIndices[index]=appendVertex(wp,wc,vertex,paint);
    }
    return waterIndices[index];
  }
  for(let j=1;j<zs.length;j++)for(let i=1;i<stride;i++){
    const d=(j-1)*stride+i,a=d-1,b=a+stride,c=b+1,top=[vertices[a],vertices[b],vertices[c],vertices[d]];
    if(!city&&top.some(p=>p[1]<.43)&&top.some(p=>p[1]===.43)){
      const ds=top.map(([x,,z])=>bankDistance(t,x,z)-plainBankEdge);
      riverbankFace(positions,colors,indices,top,ds,paint,groundColor);
    }else indices.push(a,b,c,a,c,d);
    if(top.some(v=>v[1]<=.008)){
      const wa=waterIndex(a),wb=waterIndex(b),wcIndex=waterIndex(c),wd=waterIndex(d);
      wi.push(wa,wb,wcIndex,wa,wcIndex,wd);
    }
  }
  const landMat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
  landMat.shadowSide=T.FrontSide;
  const mesh=surface(positions,colors,indices,landMat);
  mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  const water=surface(wp,wc,wi,new T.MeshStandardMaterial({vertexColors:true,roughness:.64,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));root.add(water);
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
  // Keep the grass on its original seed sequence after removing the moving line sprites.
  for(let i=0;i<380;i++){
    const x=(x0+r()*cols)*grid,z=stream(t,x)+(r()-.5)*bankWidth(t,x)*1.4;
    if(insideIsland(plan.island,x,z,1)){r();r();}
  }
  const candidates=24000,blades=[],shades=[];let wildBlades=0,retainedBlades=0;
  for(let i=0;i<candidates;i++){
    const x=(x0+r()*cols)*grid,z=(z0+r()*rows)*grid,h=ground(t,x,z),d=bankDistance(t,x,z);
    if(!insideIsland(plan.island,x,z,.25)||d<.9||city&&d>2.1&&d<43||!grassPatch(x,z))continue;
    const high=.055+.14*r(),v=.10+r()*.07;
    paint.copy(land).multiplyScalar(.72+r()*.33);
    if(!city){
      if(wildBlades++%10<3)continue; // Keep the previously retained seed positions.
      if(retainedBlades++%5===0)continue;
    }
    addBlade(blades,shades,x,h,z,v,high,paint);
  }
  const grassGeo=grassGeometry(blades,shades);
  const grass=new T.Mesh(grassGeo,winterPaint(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'grass'));
  grass.name='野地亮草';root.add(grass);
  const surveyArea=cols*rows*grid*grid;
  const outer=city?null:outerMeadow(plan,mesh.geometry,grass.material,land,candidates*.7*.8/surveyArea);
  if(outer)root.add(outer.root);
  addRidgeRocks(root,plan);
  function clearRoadGrass(distance){
    clearGrassOnRoads(grassGeo,distance);outer?.clearRoads(distance);
  }
  return {root,land:mesh,water,clearRoadGrass,updateGrass:outer?.update};
}
