import * as T from 'three';

// Survey the visible buildings and the separately authored bridge, station and workshop
// roofs. Only the few cells between the vehicle and its camera need testing in motion.
export function followCamera(town,model,world){
  const grids=[];
  const key=(x,z)=>x*8192+z;
  function index(entry,box){
    // A distant bank can span kilometres. Keep such triangles in a coarser grid.
    const span=Math.max(box.max.x-box.min.x,box.max.z-box.min.z);
    let level=0,cellSize=12;
    while(span>cellSize*4){cellSize*=8;level++;}
    const grid=grids[level]??={cells:new Map(),cellSize};
    const {cells}=grid;
    for(let x=Math.floor(box.min.x/cellSize);x<=Math.floor(box.max.x/cellSize);x++){
      for(let z=Math.floor(box.min.z/cellSize);z<=Math.floor(box.max.z/cellSize);z++){
        const k=key(x,z);
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push(entry);
      }
    }
  }
  const transform=new T.Matrix4();
  for(const asset of town.assets.values()){
    if(asset.item.service||asset.item.group==='人物'||asset.size.y<1.4||Math.min(asset.size.x,asset.size.z)<.62)continue;
    const bounds=asset.bounds;
    for(const placed of asset.locations){
      const matrix=transform.multiplyMatrices(world.matrixWorld,placed.matrix);
      const box=bounds.clone().applyMatrix4(matrix).expandByScalar(.22);
      index({placed,box},box);
    }
  }
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),box=new T.Box3();
  model.traverse(node=>{
    const g=node.geometry,indices=g?.index;
    if(!indices||!g.attributes.position)return;
    const positions=g.attributes.position,points=new Float32Array(positions.count*3);
    for(let i=0;i<positions.count;i++)a.fromBufferAttribute(positions,i).applyMatrix4(node.matrixWorld).toArray(points,i*3);
    for(let i=0;i<indices.count;i+=3){
      const ia=indices.getX(i)*3,ib=indices.getX(i+1)*3,ic=indices.getX(i+2)*3;
      a.fromArray(points,ia);b.fromArray(points,ib);c.fromArray(points,ic);
      box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
      if(box.max.y<1.1||Math.max(box.max.x-box.min.x,box.max.y-box.min.y,box.max.z-box.min.z)<.75)continue;
      index({g,node,points,ia,ib,ic,i},box);
    }
  });
  const ray=new T.Ray(),hit=new T.Vector3(),candidate=new T.Vector3();
  const direction=new T.Vector3(),right=new T.Vector3(),proposal=new T.Vector3(),previous=new T.Vector3();
  let frame=0,hasPrevious=false;
  function blocked(from,to){
    ray.origin.copy(from);ray.direction.subVectors(to,from);
    const length=ray.direction.length();ray.direction.multiplyScalar(1/(length||1));
    frame++;
    for(const grid of grids){
      if(grid&&blockedInGrid(grid,from,to,length))return true;
    }
    return false;
  }
  function blockedInGrid({cells,cellSize},from,to,length){
    let cx=Math.floor(from.x/cellSize),cz=Math.floor(from.z/cellSize);
    const endX=Math.floor(to.x/cellSize),endZ=Math.floor(to.z/cellSize);
    const sx=Math.sign(ray.direction.x),sz=Math.sign(ray.direction.z);
    const strideX=cellSize/Math.abs(ray.direction.x),strideZ=cellSize/Math.abs(ray.direction.z);
    let nextX=sx===0?Infinity:((cx+(sx>0?1:0))*cellSize-from.x)/ray.direction.x;
    let nextZ=sz===0?Infinity:((cz+(sz>0?1:0))*cellSize-from.z)/ray.direction.z;
    while(true){
      for(const entry of cells.get(key(cx,cz))??[]){
        if(entry.frame===frame)continue;
        // A later cell can share this object, but the ray test covers its entire mesh.
        entry.frame=frame;
        if(entry.placed){
          if(!entry.placed.built||entry.box.containsPoint(from))continue;
          if(ray.intersectBox(entry.box,hit)&&hit.distanceToSquared(from)<length*length)return true;
        }else{
          const range=entry.g.drawRange;
          if(!entry.node.visible||entry.i<range.start||entry.i>=range.start+range.count)continue;
          a.fromArray(entry.points,entry.ia);b.fromArray(entry.points,entry.ib);c.fromArray(entry.points,entry.ic);
          if(ray.intersectTriangle(a,b,c,false,hit)&&hit.distanceToSquared(from)<length*length)return true;
        }
      }
      if(cx===endX&&cz===endZ)break;
      if((nextX<nextZ&&cx!==endX)||cz===endZ){cx+=sx;nextX+=strideX;}
      else{cz+=sz;nextZ+=strideZ;}
    }
    return false;
  }
  const offsets=[[0,0],[0,.21],[.40,.08],[-.40,.08],[.78,.13],[-.78,.13],[0,.48],
    [1.45,.13],[-1.45,.13],[2.18,.19],[-2.18,.19],[Math.PI,.13],[0,.80]];
  function frameVehicle(target,preferred,eye,halfWidth,dt){
    const radius=preferred.length();
    if(radius<.2)return;
    const pitch=Math.asin(T.MathUtils.clamp(preferred.y/radius,-1,1)),yaw=Math.atan2(preferred.x,preferred.z);
    function clear(pos){
      if(blocked(target,pos))return false;
      right.set(pos.z-target.z,0,target.x-pos.x).normalize().multiplyScalar(halfWidth);
      return !blocked(direction.copy(target).add(right),pos)&&!blocked(direction.copy(target).sub(right),pos);
    }
    function place(turn,rise,factor){
      const h=Math.min(1.43,pitch+rise),horizontal=radius*factor*Math.cos(h);
      return candidate.set(Math.sin(yaw+turn)*horizontal,Math.sin(h)*radius*factor,Math.cos(yaw+turn)*horizontal).add(target);
    }
    let found=false;
    for(const factor of [1,.72,.48]){
      for(const [turn,rise] of offsets){if(clear(place(turn,rise,factor))){found=true;break;}}
      if(found)break;
    }
    if(!found)place(0,1.4,.48);
    if(hasPrevious&&dt>0){
      proposal.copy(previous).add(target).lerp(candidate,1-Math.exp(-dt*8));
      if(clear(proposal))candidate.copy(proposal);
    }
    eye.copy(candidate);previous.subVectors(eye,target);hasPrevious=true;
  }
  return {frameVehicle,reset(){hasPrevious=false;}};
}
