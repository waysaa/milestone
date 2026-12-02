// A shared transverse cut at each bend keeps adjoining faces edge-to-edge.
export function stripSections(path,halfWidth){
  const points=path.filter((p,i)=>!i||Math.hypot(p[0]-path[i-1][0],p[1]-path[i-1][1])>1e-5);
  if(points.length<2)return [];
  const normals=points.slice(1).map(([x,z],i)=>{
    const dx=x-points[i][0],dz=z-points[i][1],length=Math.hypot(dx,dz);
    return [dz/length,-dx/length];
  });
  return points.map((point,i)=>{
    const a=normals[i-1]??normals[i],b=normals[i]??a;
    const scale=halfWidth/Math.max(.25,1+a[0]*b[0]+a[1]*b[1]);
    const dx=(a[0]+b[0])*scale,dz=(a[1]+b[1])*scale;
    return {point,left:[point[0]-dx,point[1]-dz],right:[point[0]+dx,point[1]+dz]};
  });
}

// Clip convex wearing surfaces in plan view, retaining all interpolated vertex
// components (height and UVs). Earlier construction owns shared junctions.
export function subtractPaving(face,outline){
  const area=outline.reduce((sum,p,i)=>{
    const q=outline[(i+1)%outline.length];return sum+p[0]*q[2]-q[0]*p[2];
  },0);
  if(Math.abs(area)<1e-9)return [face];
  const winding=Math.sign(area),outside=[];
  let rest=face;
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length],dx=b[0]-a[0],dz=b[2]-a[2];
    const length=Math.hypot(dx,dz);
    if(length<1e-8)continue;
    const dist=rest.map(p=>winding*(dx*(p[2]-a[2])-dz*(p[0]-a[0]))/length);
    if(dist.every(d=>d>=-1e-8))continue;
    if(dist.every(d=>d<=1e-8))return [face];
    const keep=[],inside=[];
    for(let k=0;k<rest.length;k++){
      const next=(k+1)%rest.length,p=rest[k],q=rest[next],d=dist[k],e=dist[next];
      (d<0?keep:inside).push(p);
      if((d<0)!==(e<0)){
        const t=d/(d-e),joint=p.map((v,j)=>v+(q[j]-v)*t);
        keep.push(joint);inside.push(joint);
      }
    }
    if(keep.length>=3)outside.push(keep);
    rest=inside;
  }
  return outside;
}

export function pavingCoverage(heightTolerance=Infinity){
  const cells=new Map(),pitch=8;
  function bounds(polygon){
    const xs=polygon.map(p=>p[0]),ys=polygon.map(p=>p[1]),zs=polygon.map(p=>p[2]);
    return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...zs),bottom:Math.max(...zs),
      low:Math.min(...ys),high:Math.max(...ys),polygon};
  }
  function visit({left,right,top,bottom},each){
    for(let x=Math.floor(left/pitch);x<=Math.floor(right/pitch);x++)for(let z=Math.floor(top/pitch);z<=Math.floor(bottom/pitch);z++){
      const key=x+','+z;
      if(!cells.has(key))cells.set(key,[]);
      each(cells.get(key));
    }
  }
  function trim(polygon,remember){
    const record=bounds(polygon),{left,right,top,bottom,low,high}=record,prior=new Set();
    visit(record,cell=>{
      for(const p of cell)if(p.left<right&&p.right>left&&p.top<bottom&&p.bottom>top&&
        p.low<=high+heightTolerance&&p.high>=low-heightTolerance)prior.add(p);
      if(remember&&heightTolerance===Infinity)cell.push(record);
    });
    let free=[polygon];
    for(const p of prior)free=free.flatMap(face=>subtractPaving(face,p.polygon));
    if(remember&&heightTolerance!==Infinity)for(const face of free){
      const visible=bounds(face);visit(visible,cell=>cell.push(visible));
    }
    return free;
  }
  const claim=polygon=>trim(polygon,true);
  claim.clip=polygon=>trim(polygon,false);
  return claim;
}
