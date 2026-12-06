import {Box3,Vector3} from 'three';

// Fit both the near and far silhouettes in screen coordinates. The depth
// terms account for perspective, and vanish for an orthographic camera.
export function townOverview(points,direction,aspect,minSpan,fov=0){
  const origin=new Box3().setFromPoints(points).getCenter(new Vector3());
  const dir=direction.clone().normalize();
  const right=new Vector3(dir.z,0,-dir.x).normalize(),up=dir.clone().cross(right);
  const slope=Math.tan(fov*Math.PI/360),sx=slope*.94*aspect,sy=slope*.89;
  let left=Infinity,bottom=Infinity,rightEdge=-Infinity,top=-Infinity;
  const v=new Vector3();
  for(const p of points){
    v.subVectors(p,origin);
    const x=v.dot(right),y=v.dot(up),depth=v.dot(dir);
    left=Math.min(left,x-depth*sx);rightEdge=Math.max(rightEdge,x+depth*sx);
    bottom=Math.min(bottom,y-depth*sy);top=Math.max(top,y+depth*sy);
  }
  const center=origin.clone().addScaledVector(right,(left+rightEdge)/2).addScaledVector(up,(bottom+top)/2);
  const width=Math.max(minSpan,(rightEdge-left)/.94),height=Math.max(minSpan*.62,(top-bottom)/.89);
  const shift=(origin.y-center.y)/dir.y;
  center.addScaledVector(dir,shift);
  return {center,direction:dir,width,height,distance:slope?Math.max(height,width/aspect)/(2*slope)-shift:0};
}

// Include the roof and ground, with the four corners of the footprint.
export function addOverviewBuilding(points,x,y,z,width,depth,height,yaw=0){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  for(const dx of [-width/2,width/2])for(const dz of [-depth/2,depth/2]){
    const foot=new Vector3(x+c*dx+s*dz,y,z+c*dz-s*dx);
    points.push(foot,foot.clone().setY(y+height));
  }
}
