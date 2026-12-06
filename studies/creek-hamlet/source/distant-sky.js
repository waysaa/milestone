import * as T from 'three';

export const distantSkyVertex=`
  varying vec3 dir;
  void main(){
    dir=position;
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=clip.xyww;
  }`;

// Use the viewing direction in the main, reflected and environment cameras.
// The dome must never intersect world geometry or the camera's far plane.
export function distantSky(material){
  const sky=new T.Mesh(new T.SphereGeometry(20,40,24),material);
  sky.frustumCulled=false;
  sky.renderOrder=-100;
  material.side=T.BackSide;
  material.depthTest=false;
  material.depthWrite=false;
  return sky;
}
