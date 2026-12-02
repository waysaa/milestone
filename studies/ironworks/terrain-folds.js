import {BufferAttribute,Vector3} from 'three';
import {pavingCoverage} from '../creek-hamlet/source/paved-strip.js';

// An expanded bank can fold a small patch of the original terrain back over
// itself. Keep a single ground surface in that patch, with the original UV,
// colour, height and survey coordinates interpolated at every new edge.
export function unfoldGround(g,matrix){
  const pos=g.attributes.position,survey=g.attributes.valleySurvey,index=g.index;
  const xs=new Float64Array(pos.count),zs=new Float64Array(pos.count),v=new Vector3();
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).applyMatrix4(matrix);xs[i]=v.x;zs[i]=v.z;
  }
  const folds=new Set(),reversed=new Set(),pitch=8;
  function cells(a,b,c,visit){
    const u=Math.floor(Math.min(xs[a],xs[b],xs[c])/pitch),end=Math.floor(Math.max(xs[a],xs[b],xs[c])/pitch);
    const z=Math.floor(Math.min(zs[a],zs[b],zs[c])/pitch),last=Math.floor(Math.max(zs[a],zs[b],zs[c])/pitch);
    for(let i=u;i<=end;i++)for(let j=z;j<=last;j++)if(visit(i+','+j))return true;
    return false;
  }
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    const area=(xs[b]-xs[a])*(zs[c]-zs[a])-(zs[b]-zs[a])*(xs[c]-xs[a]);
    const ux=survey.getX(a),uy=survey.getY(a);
    const original=(survey.getX(b)-ux)*(survey.getY(c)-uy)-(survey.getY(b)-uy)*(survey.getX(c)-ux);
    if(area*original>1e-8){
      reversed.add(i);cells(a,b,c,k=>{folds.add(k);});
    }
  }
  if(!folds.size)return;
  const claim=pavingCoverage(),output=[],extra=[];
  for(let i=0;i<index.count;i+=3){
    if(reversed.has(i))continue;
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    if(!cells(a,b,c,k=>folds.has(k))){output.push(a,b,c);continue;}
    clipFace([a,b,c],[[xs[a],0,zs[a]],[xs[b],0,zs[b]],[xs[c],0,zs[c]]],claim,pos.count,output,extra);
  }
  applyClippedFaces(g,output,extra);
}

// Authored sidewalks and goods yards include shallow skins on the same slab.
// Keep the upper finish and preserve physically distinct walks and platforms.
export function trimPaving(g,matrix){
  const pos=g.attributes.position,index=g.index,world=[];
  const v=new Vector3(),faces=[],output=[],extra=[];
  for(let i=0;i<pos.count;i++)world.push(v.fromBufferAttribute(pos,i).applyMatrix4(matrix).toArray());
  for(let i=0;i<index.count;i+=3){
    const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    const points=ids.map(id=>world[id]);
    const [a,b,c]=points,area=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
    const ys=points.map(p=>p[1]),high=Math.max(...ys);
    if(area>1e-7&&high-Math.min(...ys)<.02)faces.push({ids,points,high});
    else output.push(...ids);
  }
  const claim=pavingCoverage(.015);
  for(const {ids,points} of faces.sort((a,b)=>b.high-a.high))clipFace(ids,points,claim,pos.count,output,extra);
  applyClippedFaces(g,output,extra);
}

export function trimRailBank(g,matrix,claim){
  const pos=g.attributes.position,index=g.index,world=[],origins=[];
  const v=new Vector3(),output=[],extra=[];
  for(let i=0;i<pos.count;i++)world.push(v.fromBufferAttribute(pos,i).applyMatrix4(matrix).toArray());
  for(let i=0;i<index.count;i+=3){
    const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    const before=output.length;
    clipFace(ids,ids.map(id=>world[id]),claim.clip,pos.count,output,extra);
    for(let j=before;j<output.length;j+=3)origins.push(i/3);
  }
  applyClippedFaces(g,output,extra);
  g.computeBoundingBox();g.computeBoundingSphere();
  return origins;
}

function clipFace([a,b,c],points,claim,count,output,extra){
  const triangle=points.map((p,i)=>[...p,Number(i===0),Number(i===1)]);
  for(const polygon of claim(triangle)){
    const ids=polygon.map(p=>{
      const u=p[3],v=p[4];
      if(u>1-1e-8)return a;if(v>1-1e-8)return b;if(u+v<1e-8)return c;
      extra.push([a,b,c,u,v]);return count+extra.length-1;
    });
    for(let j=1;j+1<ids.length;j++)if(ids[0]!==ids[j]&&ids[0]!==ids[j+1]&&ids[j]!==ids[j+1])output.push(ids[0],ids[j],ids[j+1]);
  }
}

function applyClippedFaces(g,output,extra){
  const count=g.attributes.position.count;
  if(extra.length)for(const [name,attr] of Object.entries(g.attributes)){
    // GLB vertices may be interleaved. Keep position, normal, UV and colour.
    const dst=new BufferAttribute(new Float32Array((count+extra.length)*attr.itemSize),attr.itemSize);
    for(let k=0;k<attr.itemSize;k++){
      for(let i=0;i<count;i++)dst.setComponent(i,k,attr.getComponent(i,k));
      extra.forEach(([a,b,c,u,v],i)=>dst.setComponent(count+i,k,u*attr.getComponent(a,k)+v*attr.getComponent(b,k)+(1-u-v)*attr.getComponent(c,k)));
    }
    g.setAttribute(name,dst);
  }
  g.setIndex(output);
}
