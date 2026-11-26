import {transformPolygon} from '../../src/footprints.ts';
export function footprint(asset,pos,scale,yaw){
  const [x,,z,x2,,z2]=asset.bounds;
  return transformPolygon([[x,z],[x2,z],[x2,z2],[x,z2]].map(([x,z])=>({x:x*scale,z:z*scale})),pos,yaw);
}
