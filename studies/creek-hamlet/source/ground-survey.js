import {Box3,Raycaster,Vector3} from 'three';

// Static camp figures use the same visible ground as their contact shadows.
export function groundFigure(figure,terrain,fallback){
  figure.updateWorldMatrix(true,true);
  const origin=figure.getWorldPosition(new Vector3());origin.y+=25;
  const ray=new Raycaster(origin,new Vector3(0,-1,0));
  const hit=ray.intersectObjects(terrain,false)[0];
  const {min}=new Box3().setFromObject(figure,true);
  figure.position.y+=(hit?.point.y??fallback)-min.y;
  figure.traverse(part=>{if(part.isMesh)part.castShadow=true;});
  return figure.position.y;
}

// Sample a short camp trail against the same terrain that grounds the founder.
// A gap in the land mesh (e.g. across a basin) is not a walking route.
export function campTrail(parent,terrain,start,end){
  const count=Math.max(1,Math.ceil(Math.hypot(end.x-start.x,end.z-start.z)));
  const ray=new Raycaster(),down=new Vector3(0,-1,0),sample=new Vector3(),points=[];
  for(let i=1;i<=count;i++){
    sample.lerpVectors(start,end,i/count);
    parent.localToWorld(sample);sample.y+=32;
    ray.set(sample,down);
    const hit=ray.intersectObjects(terrain,false)[0];
    if(!hit)return null;
    points.push(parent.worldToLocal(hit.point));
  }
  return {points};
}

// Index the actual mainland triangles once. Roads and foundations sample the
// same triangulated surface as the renderer, including clipped riverbanks.
export function groundSurvey(geometries,patches,pitch=8){
  const cells=new Map(),extent={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};
  for(const [x,z,radius] of patches){
    extent.minX=Math.min(extent.minX,x-radius);extent.maxX=Math.max(extent.maxX,x+radius);
    extent.minZ=Math.min(extent.minZ,z-radius);extent.maxZ=Math.max(extent.maxZ,z+radius);
    for(let u=Math.floor((x-radius)/pitch);u<=Math.floor((x+radius)/pitch);u++){
      for(let v=Math.floor((z-radius)/pitch);v<=Math.floor((z+radius)/pitch);v++){
        const key=u+','+v;
        if(!cells.has(key))cells.set(key,[]);
      }
    }
  }
  for(const geometry of geometries){
    if(!geometry)continue;
    const p=geometry.attributes.position,index=geometry.index;
    const count=index?.count??p.count;
    for(let i=0;i<count;i+=3){
      const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
      const ax=p.getX(a),az=p.getZ(a),bx=p.getX(b),bz=p.getZ(b),cx=p.getX(c),cz=p.getZ(c);
      const x0=Math.max(extent.minX,Math.min(ax,bx,cx)),x1=Math.min(extent.maxX,Math.max(ax,bx,cx));
      const z0=Math.max(extent.minZ,Math.min(az,bz,cz)),z1=Math.min(extent.maxZ,Math.max(az,bz,cz));
      if(x0>x1||z0>z1)continue;
      const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
      if(Math.abs(det)<1e-8)continue;
      const high=Math.max(p.getY(a),p.getY(b),p.getY(c));
      let triangle;
      for(let u=Math.floor(x0/pitch);u<=Math.floor(x1/pitch);u++){
        for(let v=Math.floor(z0/pitch);v<=Math.floor(z1/pitch);v++){
          const cell=cells.get(u+','+v);
          if(!cell)continue;
          triangle??={ax,az,bx,bz,cx,cz,ay:p.getY(a),by:p.getY(b),cy:p.getY(c),high,det};
          cell.push(triangle);
        }
      }
    }
  }
  function height(x,z){
    const nearby=cells.get(Math.floor(x/pitch)+','+Math.floor(z/pitch))??[];
    let top=-Infinity;
    for(const {ax,az,bx,bz,cx,cz,ay,by,cy,det} of nearby){
      const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det;
      const v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det;
      if(u>=-.0001&&v>=-.0001&&u+v<=1.0001)top=Math.max(top,u*ay+v*by+(1-u-v)*cy);
    }
    return top;
  }

  // At a steep bank the terrain can rise between all three vertices of a road
  // triangle. On each clipped intersection the height difference is linear.
  height.requiredLift=(points,gap)=>{
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[2]);
    const minY=Math.min(...points.map(p=>p[1])),triangles=new Set();
    for(let u=Math.floor(Math.min(...xs)/pitch);u<=Math.floor(Math.max(...xs)/pitch);u++){
      for(let v=Math.floor(Math.min(...zs)/pitch);v<=Math.floor(Math.max(...zs)/pitch);v++){
        for(const face of cells.get(u+','+v)??[])if(face.high+gap>minY)triangles.add(face);
      }
    }
    let lift=0;
    for(const {ax,az,bx,bz,cx,cz,ay,by,cy,det} of triangles){
      const footprint=[[ax,az],[bx,bz],[cx,cz]];
      let overlap=points;
      for(let i=0;i<3&&overlap.length;i++){
        const [px,pz]=footprint[i],[qx,qz]=footprint[(i+1)%3],next=[];
        const side=([x,,z])=>Math.sign(det)*((qx-px)*(z-pz)-(qz-pz)*(x-px));
        for(let j=0;j<overlap.length;j++){
          const a=overlap[j],b=overlap[(j+1)%overlap.length],d=side(a),e=side(b);
          if(d>=0)next.push(a);
          if((d<0)!==(e<0)){
            const t=d/(d-e);next.push(a.map((value,k)=>value+(b[k]-value)*t));
          }
        }
        overlap=next;
      }
      for(const [x,y,z] of overlap){
        const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det;
        const v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det;
        lift=Math.max(lift,u*ay+v*by+(1-u-v)*cy+gap-y);
      }
    }
    return lift;
  };
  return height;
}
