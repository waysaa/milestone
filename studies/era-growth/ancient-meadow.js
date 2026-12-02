import * as T from 'three';
import {random,hash} from '../../src/random.ts';
import {insideIsland} from './streets.js';
import {bankDistance} from './valley.js';

export const grassPatch=(x,z)=>Math.sin(x*.30+z*.22)+Math.cos(z*.19-x*.34)>=-.65;

export function addBlade(positions,colors,x,h,z,width,height,tint){
  positions.push(x,h-.025,z,x+width,h-.022,z+.025,x+width*.9,h+height,z+.05);
  for(let i=0;i<3;i++)colors.push(tint.r,tint.g,tint.b);
}

export function grassGeometry(positions,colors){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geometry;
}

export function clearGrassOnRoads(geometry,distance){
  if(!distance)return;
  const p=geometry.attributes.position,kept=[];
  for(let i=0;i<p.count;i+=3){
    if(distance(p.getX(i),p.getZ(i))>=.10)kept.push(i,i+1,i+2);
  }
  geometry.setIndex(kept);
}

// Group the actual terrain triangles for culling. Only visible tiles need blade
// geometry. Their seed and ground never depend on the camera or construction step.
export function outerMeadow(plan,ground,material,base,density){
  const root=new T.Group();root.name='村外亮草';
  const p=ground.attributes.position,index=ground.index,tiles=new Map();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const tileSize=32,inside=new Uint8Array(p.count);
  for(let i=0;i<p.count;i++)inside[i]=Number(insideIsland(plan.island,p.getX(i),p.getZ(i),.25));
  for(let i=0;i<index.count;i+=3){
    const ia=index.getX(i),ib=index.getX(i+1),ic=index.getX(i+2);
    if(inside[ia]&&inside[ib]&&inside[ic])continue;
    a.fromBufferAttribute(p,ia);b.fromBufferAttribute(p,ib);c.fromBufferAttribute(p,ic);
    if(Math.max(a.y,b.y,c.y)<.429)continue;
    const tileX=Math.floor((a.x+b.x+c.x)/(3*tileSize)),tileZ=Math.floor((a.z+b.z+c.z)/(3*tileSize));
    const key=tileX+','+tileZ;
    let tile=tiles.get(key);
    if(!tile){
      tile={faces:[],bounds:new T.Box3(),seed:hash(plan.seed+':meadow:'+key),mesh:null};
      tiles.set(key,tile);
    }
    tile.faces.push(i);tile.bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
  }
  for(const tile of tiles.values())tile.bounds.expandByScalar(.25);
  const tint=new T.Color(),frustum=new T.Frustum(),projection=new T.Matrix4(),previous=new T.Matrix4();
  let roadDistance;
  function grow(tile){
    const rng=random(tile.seed),positions=[],colors=[];
    for(const i of tile.faces){
      a.fromBufferAttribute(p,index.getX(i));b.fromBufferAttribute(p,index.getX(i+1)).sub(a);
      c.fromBufferAttribute(p,index.getX(i+2)).sub(a);
      const area=.5*Math.abs(b.x*c.z-c.x*b.z),count=Math.floor(area*density+rng());
      for(let k=0;k<count;k++){
        let u=rng(),v=rng();if(u+v>1){u=1-u;v=1-v;}
        const x=a.x+b.x*u+c.x*v,z=a.z+b.z*u+c.z*v,h=a.y+b.y*u+c.y*v;
        if(h<.429||!grassPatch(x,z)||insideIsland(plan.island,x,z,.25)||bankDistance(plan.terrain,x,z)<.9)continue;
        const height=.055+.14*rng(),width=.10+.07*rng();
        tint.copy(base).multiplyScalar(.72+rng()*.33);
        addBlade(positions,colors,x,h,z,width,height,tint);
      }
    }
    const geometry=grassGeometry(positions,colors);
    clearGrassOnRoads(geometry,roadDistance);
    tile.mesh=new T.Mesh(geometry,material);root.add(tile.mesh);
  }
  return {root,clearRoads(distance){
    roadDistance=distance;
    for(const {mesh} of tiles.values())if(mesh)clearGrassOnRoads(mesh.geometry,distance);
  },update(camera){
    camera.updateMatrixWorld();
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(previous.equals(projection))return;
    previous.copy(projection);frustum.setFromProjectionMatrix(projection);
    for(const tile of tiles.values()){
      if(frustum.intersectsBox(tile.bounds)){
        if(!tile.mesh)grow(tile);
      }else if(tile.mesh){
        tile.mesh.geometry.dispose();tile.mesh.removeFromParent();tile.mesh=null;
      }
    }
  }};
}
