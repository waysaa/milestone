import {Object3D,Vector3} from 'three';

const x=new Vector3(),y=new Vector3(),direction=new Vector3();
export function shadowFocus(light,target,offset){
  direction.copy(offset).normalize();
  x.crossVectors(Object3D.DEFAULT_UP,direction).normalize();y.crossVectors(direction,x);
  const camera=light.shadow.camera,texel=(camera.right-camera.left)/light.shadow.mapSize.x;
  light.target.position.copy(target);
  for(const axis of [x,y]){
    const projected=target.dot(axis);
    light.target.position.addScaledVector(axis,Math.round(projected/texel)*texel-projected);
  }
  light.position.copy(light.target.position).add(offset);
}
