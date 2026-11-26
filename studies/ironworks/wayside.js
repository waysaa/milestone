import * as T from 'three';
import {transitLines} from './region-traffic.js';

// Position flags and kerbs beside the precise stopping lane and rear entrance.
// Several services may share the same physical stop.
export function wayside(scene,town,plan){
  const bays=[];
  for(const [key,directions] of transitLines){
    if(key==='steel')continue;
    for(const service of directions)for(const stop of service.path.stops){
      const {x,y,angle}=stop.pose,c=Math.cos(angle),s=Math.sin(angle);
      const px=x-2.72*c-3.01*s,py=y-2.72*s+3.01*c;
      if(bays.some(b=>Math.hypot(b.x-px,b.y-py)<2.15))continue;
      bays.push(plan.pose({x:px,y:py,angle}));
    }
  }
  const object=new T.Object3D();
  function repeat(geometry,material,poses,cast=false){
    const mesh=new T.InstancedMesh(geometry,material,poses.length);
    poses.forEach(([x,y,z,angle],i)=>{
      object.position.set(x,z,-y);object.rotation.set(0,angle,0);object.updateMatrix();
      mesh.setMatrixAt(i,object.matrix);
    });
    mesh.castShadow=cast;mesh.receiveShadow=true;scene.add(mesh);return mesh;
  }
  const poses=(along,side,z)=>bays.map(({x,y,angle:a})=>[x+along*Math.cos(a)-side*Math.sin(a),y+along*Math.sin(a)+side*Math.cos(a),z,a]);
  const paint=color=>new T.MeshStandardMaterial({color,roughness:.80});
  repeat(new T.BoxGeometry(5.0,.13,1.3),paint(0x908b7f),poses(0,0,.142));
  repeat(new T.CylinderGeometry(.044,.075,2.26,8),paint(0x364e48),poses(2.15,.45,1.34),true);
  repeat(new T.BoxGeometry(.54,.39,.067),paint(0xd6b77d),poses(2.15,.45,2.32),true);

  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'rgba(255,182,94,.78)');gradient.addColorStop(.34,'rgba(255,171,77,.44)');
  gradient.addColorStop(1,'rgba(255,158,68,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  const glow=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const lights=[];
  for(const key of ['boulevard_lamp','quay_lamp']){
    for(const p of town.assets.get(key).locations){
      const e=p.matrix.elements;lights.push([e[12],-e[14],e[13]+.27,0]);
    }
  }
  const ground=new T.PlaneGeometry(7.8,7.8);ground.rotateX(-Math.PI/2);
  const pools=repeat(ground,glow,lights);pools.renderOrder=2;
  return light=>{pools.visible=light>.30;glow.opacity=.345*light;};
}
