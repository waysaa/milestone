import {Object3D,Vector3} from 'three';

const x=new Vector3(),y=new Vector3(),direction=new Vector3(),delta=new Vector3(),siteCenter=new Vector3();
export function shadowFocus(light,target,offset,site){
  direction.copy(offset).normalize();
  x.crossVectors(Object3D.DEFAULT_UP,direction).normalize();y.crossVectors(direction,x);
  const camera=light.shadow.camera,texel=(camera.right-camera.left)/light.shadow.mapSize.x;
  // Anchor the texel grid at the nearby worksite. As the sun turns, the
  // beams and ropes then rotate around their own site on the shadow map.
  delta.copy(target);
  if(site && site.getWorldPosition(siteCenter).distanceToSquared(target)<camera.right**2)delta.sub(siteCenter);
  light.target.position.copy(target);
  for(const axis of [x,y]){
    const projected=delta.dot(axis);
    light.target.position.addScaledVector(axis,Math.round(projected/texel)*texel-projected);
  }
  light.position.copy(light.target.position).add(offset);
}
