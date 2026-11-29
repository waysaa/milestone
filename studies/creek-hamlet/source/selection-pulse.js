import * as T from 'three';

// The portrait already isolates a single person, batch slot or construction
// range. Reuse that exact pose for a translucent wash in the town's depth pass.
const selectionLayer=30;
export function selectionPulse(portrait,scene,camera){
  const previouslyEnabled=camera.layers.isEnabled(selectionLayer);
  camera.layers.enable(selectionLayer);
  const group=new T.Group(),materials=new Map(),geometries=new Map(),parts=[];
  const strength={value:.92};
  function paint(source){
    if(materials.has(source))return materials.get(source);
    const material=source.clone();
    material.clippingPlanes=source.clippingPlanes;
    material.transparent=true;material.depthTest=true;material.depthWrite=false;
    material.blending=T.NormalBlending;material.forceSinglePass=true;
    material.polygonOffset=true;material.polygonOffsetFactor=Math.min(0,source.polygonOffsetFactor)-.12;
    material.polygonOffsetUnits=Math.min(0,source.polygonOffsetUnits)-1;
    material.customProgramCacheKey=()=>source.customProgramCacheKey()+'-selection-pulse';
    material.onBeforeCompile=(shader,renderer)=>{
      source.onBeforeCompile(shader,renderer);
      shader.uniforms.selectionStrength=strength;
      shader.fragmentShader='uniform float selectionStrength;\n'+shader.fragmentShader.replace(
        '#include <tonemapping_fragment>',
        `#include <tonemapping_fragment>
         // Keep shadows and texture legible in a gold tint, even at dusk.
         float shade=sqrt(clamp(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722)),0.0,1.0));
         gl_FragColor.rgb=mix(vec3(.70,.20,.012),vec3(1.0,.80,.24),shade);
         gl_FragColor.a*=selectionStrength;`
      );
    };
    materials.set(source,material);return material;
  }
  function geometryFor(source){
    if(geometries.has(source))return geometries.get(source);
    const geometry=new T.BufferGeometry();
    geometry.index=source.index;geometry.attributes={...source.attributes};
    geometry.morphAttributes=source.morphAttributes;geometry.morphTargetsRelative=source.morphTargetsRelative;
    geometry.groups=source.groups;geometry.drawRange=source.drawRange;
    geometries.set(source,geometry);return geometry;
  }
  for(const source of portrait.children){
    const geometry=geometryFor(source.geometry);
    const material=Array.isArray(source.material)?source.material.map(paint):paint(source.material);
    let mesh;
    if(source.isInstancedMesh){
      mesh=new T.InstancedMesh(geometry,material,0);
      // Its GPU buffer is private. The typed array follows the selected pose.
      mesh.instanceMatrix=new T.InstancedBufferAttribute(source.instanceMatrix.array,16);
    }else if(source.isSkinnedMesh){
      mesh=new T.SkinnedMesh(geometry,material);mesh.bindMode=source.bindMode;mesh.bind(source.skeleton,source.bindMatrix);
    }else if(source.isLine||source.isPoints)mesh=new source.constructor(geometry,material);
    else mesh=new T.Mesh(geometry,material);
    mesh.matrix=source.matrix;mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;
    mesh.morphTargetInfluences=source.morphTargetInfluences;
    // Only the viewing camera sees the pulse. Reflections and environment
    // probes keep the ship or building in its natural light.
    mesh.layers.set(selectionLayer);mesh.raycast=()=>{};
    mesh.receiveShadow=true;
    const surface=Array.isArray(source.material)?source.material:[source.material];
    mesh.renderOrder=surface.some(m=>m.transparent)?source.renderOrder+.01:-1;
    group.add(mesh);parts.push({mesh,source});
  }
  scene.add(group);
  const start=performance.now();
  return {
    update(now,reducedMotion){
      const wave=.5+.5*Math.cos((now-start)*Math.PI/800);
      strength.value=reducedMotion ? .72 : .20+.72*wave;
      for(const {source,mesh} of parts){
        mesh.visible=source.visible;mesh.matrixWorldNeedsUpdate=true;
        if(mesh.isInstancedMesh){
          mesh.count=source.count;mesh.instanceMatrix.version=source.instanceMatrix.version;
          if(source.instanceColor){
            mesh.instanceColor??=new T.InstancedBufferAttribute(source.instanceColor.array,3);
            mesh.instanceColor.version=source.instanceColor.version;
          }
        }
      }
    },
    dispose(){
      group.removeFromParent();
      if(!previouslyEnabled)camera.layers.disable(selectionLayer);
      for(const {mesh} of parts)if(mesh.isInstancedMesh)mesh.dispose();
      for(const material of materials.values())material.dispose();
      // The scene still owns the underlying vertex and index buffers.
      for(const geometry of geometries.values()){
        geometry.index=null;geometry.attributes={};geometry.dispose();
      }
    }
  };
}
