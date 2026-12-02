import {originalPaint} from './winter-surface.js';
import * as T from 'three';

// The inspector reads the matrices and deformations written by the town's simulation.
// Its meshes share the source geometry and materials. Only selected batch slots need
// a small private instance buffer (including the per-person gait attributes).
const scratch=new T.Matrix4(),point=new T.Vector3(),box=new T.Box3();
function localBounds(node){
  const geometry=node.geometry,{start,count}=geometry.drawRange;
  if(!start&&!Number.isFinite(count)){
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    return geometry.boundingBox;
  }
  const bounds=new T.Box3(),pos=geometry.attributes.position,index=geometry.index;
  for(let i=start,end=Math.min(index?.count??pos.count,start+count);i<end;i++){
    bounds.expandByPoint(point.fromBufferAttribute(pos,index?index.getX(i):i));
  }
  return bounds;
}

export function livePortrait(subject,readFrame){
  // Keep map-space part matrices for selection and follow. Only the inspector's
  // parent transform cancels the rigid chassis (or ship/root) motion.
  const frame=new T.Matrix4(),position=new T.Vector3(),rotation=new T.Quaternion(),scale=new T.Vector3();
  const sources=Array.isArray(subject)?subject:[subject],body=sources[0];
  const root=body?.node??body;
  if(!readFrame&&root&&(sources.length===1||body.slot!==undefined)&&!body.readMatrix){
    readFrame=out=>{
      out.copy(root.matrixWorld);
      if(body.slot!==undefined){
        const index=typeof body.slot==='function'?body.slot():body.slot;
        if(index>=0&&index<root.count){root.getMatrixAt(index,scratch);out.multiply(scratch);}
      }
    };
  }
  const group=new T.Group(),parts=[],owned=[],bounds=new T.Box3(),roots=new Set();
  const projected=new T.Box3(),transform=new T.Matrix4();
  for(const source of sources){
    if(!source)continue;
    const root=source.node??source;
    if(!source.readMatrix)roots.add(root);
    root.traverse(node=>{
      if(!(node.isMesh||node.isLine||node.isPoints)||!node.geometry?.attributes.position||node.userData.inspectorDecoration)return;
      let mesh,updateSlot;
      if(node.isInstancedMesh&&source.slot!==undefined){
        const g=new T.BufferGeometry(),attributes=[];
        g.index=node.geometry.index;g.groups=node.geometry.groups;g.drawRange=node.geometry.drawRange;
        for(const [name,a] of Object.entries(node.geometry.attributes)){
          if(!a.isInstancedBufferAttribute){g.setAttribute(name,a);continue;}
          const dest=new T.InstancedBufferAttribute(new a.array.constructor(a.itemSize),a.itemSize,a.normalized);
          g.setAttribute(name,dest);attributes.push([a,dest]);
        }
        owned.push(g);mesh=new T.InstancedMesh(g,node.material,1);owned.push(mesh);
        const color=new T.Color();
        updateSlot=()=>{
          const i=typeof source.slot==='function'?source.slot():source.slot;
          if(i<0||i>=node.count)return false;
          node.getMatrixAt(i,scratch);mesh.matrix.multiply(scratch);
          for(const [a,dest] of attributes){
            dest.copyAt(0,a,Math.floor(i/a.meshPerAttribute));dest.needsUpdate=true;
          }
          if(node.instanceColor){node.getColorAt(i,color);mesh.setColorAt(0,color);mesh.instanceColor.needsUpdate=true;}
          return true;
        };
      }else if(node.isInstancedMesh){
        mesh=new T.InstancedMesh(node.geometry,node.material,0);owned.push(mesh);
        mesh.instanceMatrix=node.instanceMatrix;mesh.instanceColor=node.instanceColor;
      }else if(node.isSkinnedMesh){
        mesh=new T.SkinnedMesh(node.geometry,node.material);
        mesh.bind(node.skeleton,node.bindMatrix);
        // The skeleton lives in the town. Updating an attached skin under the
        // studio's recentering parent would apply the town translation twice.
        mesh.updateMatrixWorld=T.Object3D.prototype.updateMatrixWorld;
      }else if(node.isLine||node.isPoints)mesh=node.clone(false);
      else mesh=new T.Mesh(node.geometry,node.material);
      mesh.material=Array.isArray(node.material)?node.material.map(originalPaint):originalPaint(node.material);
      mesh.morphTargetInfluences=node.morphTargetInfluences;
      mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;
      mesh.renderOrder=node.renderOrder;
      group.add(mesh);
      const local=localBounds(node).clone();
      if(node.isInstancedMesh&&!updateSlot){
        const instances=new T.Box3();
        for(let i=0;i<node.count;i++){node.getMatrixAt(i,scratch);instances.union(box.copy(local).applyMatrix4(scratch));}
        local.copy(instances);
      }
      parts.push({mesh,node,source,local,updateSlot});
    });
  }
  function update(){
    bounds.makeEmpty();
    for(const root of roots)root.updateWorldMatrix(true,true);
    for(const {mesh,node,source,local,updateSlot} of parts){
      let visible=true;
      for(let n=node;n;n=n.parent)if(!n.visible){visible=false;break;}
      if(source.isVisible)visible=visible&&source.isVisible();
      mesh.visible=visible;
      if(!visible)continue;
      if(source.readMatrix)source.readMatrix(mesh.matrix);
      else mesh.matrix.copy(node.matrixWorld);
      if(updateSlot&&!updateSlot()){mesh.visible=false;continue;}
      if(node.isInstancedMesh&&!updateSlot)mesh.count=node.count;
      if(node.isSkinnedMesh){
        node.updateMatrixWorld(true);
        mesh.bindMatrixInverse.copy(node.bindMatrixInverse);
        node.computeBoundingBox();local.copy(node.boundingBox);
      }
      mesh.matrixWorldNeedsUpdate=true;
      bounds.union(box.copy(local).applyMatrix4(mesh.matrix));
    }
    if(readFrame&&!bounds.isEmpty()){
      readFrame(frame);frame.decompose(position,rotation,scale);
      group.matrixAutoUpdate=false;
      group.matrix.makeRotationFromQuaternion(rotation).setPosition(position).invert();
      group.matrixWorldNeedsUpdate=true;
    }
    return bounds;
  }
  function projectedBounds(view){
    projected.makeEmpty();
    for(const {mesh,local} of parts){
      if(!mesh.visible||local.isEmpty())continue;
      transform.multiplyMatrices(view,mesh.matrix);
      for(let corner=0;corner<8;corner++){
        point.set(corner&1?local.max.x:local.min.x,corner&2?local.max.y:local.min.y,corner&4?local.max.z:local.min.z).applyMatrix4(transform);
        projected.expandByPoint(point);
      }
    }
    return projected;
  }
  return {group,update,projectedBounds,dispose(){
    group.removeFromParent();
    for(const resource of owned)resource.dispose();
  }};
}

export function portraitRenderer(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  return renderer;
}

export function portraitStudio(canvas,renderer=portraitRenderer(canvas)){
  const shared=renderer.domElement!==canvas;
  const output=shared?canvas.getContext('2d'):null;
  const stage=new T.Scene(),camera=new T.OrthographicCamera(),center=new T.Vector3();
  const sun=new T.DirectionalLight(0xffeee0,2.3);sun.position.set(-3,7,4);
  const fill=new T.DirectionalLight(0xcde7f2,.8);fill.position.set(4,3,-3);
  stage.add(new T.HemisphereLight(0xfffbf1,0xb2b9ab,1.75),sun,fill);
  const orbit=new T.Spherical(),delta=new T.Vector3();
  const reference=new T.Box3(),projected=new T.Box3();
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let drag,framed,lastFrame;
  canvas.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    orbit.theta-=(e.clientX-drag.x)*.014;
    orbit.phi=T.MathUtils.clamp(orbit.phi-(e.clientY-drag.y)*.014,.06,Math.PI-.06);
    drag.x=e.clientX;drag.y=e.clientY;
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  canvas.onpointerup=canvas.onpointercancel=e=>{
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    drag=null;
  };
  return {stage,forget(){framed=null;},reset(direction,portrait){
      orbit.setFromVector3(delta.copy(direction).transformDirection(portrait.group.matrix));drag=null;lastFrame=undefined;
    },
    draw(bounds,portrait){
      const now=performance.now(),elapsed=lastFrame===undefined?0:Math.min(now-lastFrame,50);
      lastFrame=now;
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
      if(!drag&&!reducedMotion.matches)orbit.theta-=elapsed*.00038;
      const ratio=renderer.getPixelRatio(),surface=renderer.domElement;
      if(surface.width!==Math.floor(w*ratio)||surface.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
      if(bounds.isEmpty()){renderer.clear();output?.clearRect(0,0,canvas.width,canvas.height);return;}
      if(framed!==portrait){
        reference.copy(portrait.projectedBounds(portrait.group.matrix));framed=portrait;
      }
      reference.getCenter(center);const size=Math.max(.1,reference.getSize(delta).length());
      camera.position.setFromSpherical(orbit).setLength(size*2).add(center);
      camera.lookAt(center);camera.updateMatrixWorld();
      projected.copy(reference).applyMatrix4(camera.matrixWorldInverse);
      const extent=projected.getSize(delta),aspect=w/h,half=Math.max(.015,extent.y/2,extent.x/(2*aspect))*1.09;
      const mid=projected.getCenter(delta);
      Object.assign(camera,{left:mid.x-half*aspect,right:mid.x+half*aspect,top:mid.y+half,bottom:mid.y-half,near:size*.1,far:size*4});
      camera.updateProjectionMatrix();renderer.render(stage,camera);
      if(output){
        if(canvas.width!==surface.width||canvas.height!==surface.height){canvas.width=surface.width;canvas.height=surface.height;}
        output.clearRect(0,0,canvas.width,canvas.height);output.drawImage(surface,0,0);
      }
    },dispose(){
      canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=null;
      if(!shared){renderer.dispose();renderer.forceContextLoss();}
    }};
}
