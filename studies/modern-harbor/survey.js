import * as T from 'three';
import {vec} from './mesh.js';

// The inland streets fan out from the two bridgeheads and bend around the cultural quarter.
export function surveyed(x,z){
  if(z<=151)return [x,z];
  const t=Math.min(1,(z-151)/58),ease=t*t*(3-2*t);
  return [x+ease*(15.7*Math.sin((z-152)/43)+2.0*Math.sin(x/78+z/78)),
    z+ease*(3.2*Math.sin((x+20)/67)+.012*x+1.25*Math.sin(x/76-z/80))];
}
export function surveyFrame(x,z){
  const [cx,cz]=surveyed(x,z),[xx,xz]=surveyed(x+.1,z),[zx,zz]=surveyed(x,z+.1);
  // Use the rotation of the local street frame without applying its shear to architecture.
  const angle=Math.atan2((zx-cx)-(xz-cz),(xx-cx)+(zz-cz));
  const c=Math.cos(angle),s=Math.sin(angle);
  return new T.Matrix4().makeRotationY(angle).setPosition(cx-c*x-s*z,0,cz+s*x-c*z);
}
// Buildings retain straight walls and planar roofs within each surveyed parcel.
export function blockMeshes(mesh,x,z){
  const local=transformedMeshes(mesh,surveyFrame(x,z));
  local.ground=(cx,y,cz,w,h,d,color)=>surveyPad(mesh,cx,cz,w,d,y+h/2,color,1.25,h);
  return local;
}
export function transformedMeshes(mesh,transform){
  const local=Object.create(mesh);
  local.instance=function(geo,x,y,z,w,h,d,color,angle=0,quat=null){
    const q=quat||new T.Quaternion().setFromAxisAngle(vec(0,1,0),angle);
    const matrix=new T.Matrix4().compose(vec(x,y,z),q,vec(w,h,d)).premultiply(transform);
    if(!mesh.batches.has(geo))mesh.batches.set(geo,[]);
    mesh.batches.get(geo).push([matrix,new T.Color(color)]);
  };
  local.surface=(g,mat)=>mesh.surface(g.applyMatrix4(transform),mat);
  return local;
}
export function alignToStreet(out){
  const {x,z}=out.position;
  if(z<=151)return;
  const angle=out.rotation.y,dirX=Math.sin(angle)*.13,dirZ=Math.cos(angle)*.13;
  const [cx,cz]=surveyed(x,z),[tx,tz]=surveyed(x+dirX,z+dirZ);
  out.position.x=cx;out.position.z=cz;out.rotation.y=Math.atan2(tx-cx,tz-cz);
}
export function promenade(ax,az,bx,bz){
  return ax===bx&&((ax===-15&&az===184&&bz===218)||(ax===53&&az===218&&bz===252)||(ax===19&&az===252&&bz===284));
}
const surfaceMats=new Map();
export function ribbon(m,points,width,y,color,offset=0,claim,range){
  let material=color;
  if(!material.isMaterial){
    if(!surfaceMats.has(color))surfaceMats.set(color,new T.MeshStandardMaterial({color,roughness:.88,side:T.DoubleSide}));
    material=surfaceMats.get(color);
  }
  const p=[],uv=[];let traveled=0;
  for(let i=0,end=range?.end??points.length-1;i<=end;i++){
    const [x,z]=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/len,nz=(b[0]-a[0])/len;
    if(i>0)traveled+=Math.hypot(x-a[0],z-a[1]);
    if(range&&i<range.start)continue;
    const span=typeof width==='function'?width(x,z):width;
    for(const side of [-1,1]){
      const w=offset+side*span/2,px=x+nx*w,pz=z+nz*w;
      p.push(px,typeof y==='function'?y(px,pz):y,pz);uv.push((side+1)/2,traveled);
    }
  }
  const indices=[];
  if(claim){
    const corners=Array.from({length:p.length/3},(_,i)=>[...p.slice(i*3,i*3+3),uv[i*2],uv[i*2+1]]);
    p.length=uv.length=0;
    for(let i=0;i+3<corners.length;i+=2){
      const [a,b,c,d]=corners.slice(i,i+4);
      appendFaces(claim([a,b,c]),p,uv,indices);
      appendFaces(claim([b,d,c]),p,uv,indices);
    }
    if(!indices.length)return;
  }else for(let i=0;i<p.length/6-1;i++){const j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();m.surface(g,material);
}

function appendFaces(polys,positions,uv,indices){
  for(const poly of polys){
    const start=positions.length/3;
    for(const [x,y,z,u,v] of poly){positions.push(x,y,z);uv.push(u,v);}
    for(let i=1;i+1<poly.length;i++)indices.push(start,start+i,start+i+1);
  }
}

export function junctionPaving(mesh,x,z,radius,y,color,claim){
  const ring=Array.from({length:20},(_,i)=>{
    const angle=i*Math.PI/10;
    const px=x+Math.cos(angle)*radius,pz=z-Math.sin(angle)*radius;
    return [px,y,pz,px/8,pz/8];
  });
  const positions=[],uv=[],indices=[];
  appendFaces(claim(ring),positions,uv,indices);
  if(!indices.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  if(!surfaceMats.has(color))surfaceMats.set(color,new T.MeshStandardMaterial({color,roughness:.88,side:T.DoubleSide}));
  mesh.surface(g,surfaceMats.get(color));
}

// Sample both sides of each corner and the curved frontage in the same plan as traffic.
export function surveyPad(mesh,x,z,w,d,y,color,radius=0,depth=.12,claim){
  const r=Math.min(radius,w/2,d/2),path=new T.Path(),hw=w/2,hd=d/2;
  path.moveTo(-hw+r,-hd);path.lineTo(hw-r,-hd);path.quadraticCurveTo(hw,-hd,hw,-hd+r);
  path.lineTo(hw,hd-r);path.quadraticCurveTo(hw,hd,hw-r,hd);path.lineTo(-hw+r,hd);
  path.quadraticCurveTo(-hw,hd,-hw,hd-r);path.lineTo(-hw,-hd+r);path.quadraticCurveTo(-hw,-hd,-hw+r,-hd);
  const border=[];
  for(const part of path.curves){
    const len=part.getLength();
    if(len<1e-6)continue;
    const count=Math.max(part.isLineCurve?1:5,Math.ceil(len/1.35));
    for(let k=0;k<count;k++){const p=part.getPoint(k/count);border.push(surveyed(x+p.x,z+p.y));}
  }
  const contour=border.map(([px,pz])=>new T.Vector2(px,pz));
  const idx=T.ShapeUtils.triangulateShape(contour,[]).flatMap(([a,b,c])=>[c,b,a]);
  const positions=[],uv=[];
  for(const height of [y,y-depth])for(const [px,pz] of border){positions.push(px,height,pz);uv.push(px/8,pz/8);}
  const n=border.length;
  if(claim){
    const faces=idx.splice(0);
    for(let i=0;i<faces.length;i+=3){
      const face=faces.slice(i,i+3).map(k=>[...positions.slice(k*3,k*3+3),...uv.slice(k*2,k*2+2)]);
      appendFaces(claim(face),positions,uv,idx);
    }
  }
  if(depth>0)for(let i=0;i<n;i++){const j=(i+1)%n;idx.push(i,j,n+j,i,n+j,n+i);}
  if(!idx.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  if(!surfaceMats.has(color))surfaceMats.set(color,new T.MeshStandardMaterial({color,roughness:.88,side:T.DoubleSide}));
  mesh.surface(g,surfaceMats.get(color));
}
