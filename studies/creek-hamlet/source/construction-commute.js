// The route runs from the hammering position to the sleeping place. Both
// directions use the same distance along it, even if dawn comes mid-walk.
import {CurvePath, Group, LineCurve3, MathUtils, Vector3} from 'three';

export function constructionCommute(site,crew,worker,unit,routeHome,walkPose){
  const station=worker.position.clone(),workingYaw=worker.rotation.y;
  const away=new Group(),position=new Vector3(),previous=new Vector3();
  away.userData.constructionStep=site.userData.constructionStep;
  let path,length,indoors=false,distance=0,rest=0,stride=0,previousTime;
  function prepare(){
    site.updateMatrix();
    const toSite=site.matrix.clone().invert();
    const start=station.clone().applyMatrix4(site.matrix);
    const route=routeHome(start);
    path=new CurvePath();
    let from=station;
    for(const point of route.points){
      const to=new Vector3(point.x,point.y,point.z).applyMatrix4(toSite);
      if(from.distanceToSquared(to)>1e-10){path.add(new LineCurve3(from,to));from=to;}
    }
    length=path.curves.length?path.getLength():0;indoors=!!route.indoors;
  }
  site.addEventListener('removed',()=>away.removeFromParent());
  return (time,onDuty,elapsed)=>{
    if(!path && onDuty){previousTime=time;return true;}
    if(!path)prepare();
    const dt=Math.max(0,elapsed??(time-(previousTime??time)));
    if(previousTime===undefined && !onDuty){distance=length;rest=1;}
    previousTime=time;
    const before=distance,pace=.92*unit,restDuration=1.1;
    if(onDuty){
      const standTime=rest*restDuration;
      rest=Math.max(0,rest-dt/restDuration);
      distance=Math.max(0,distance-pace*Math.max(0,dt-standTime));
    }else{
      const remainingWalk=(length-distance)/pace;
      distance=Math.min(length,distance+pace*dt);
      rest=Math.min(1,rest+Math.max(0,dt-remainingWalk)/restDuration);
    }
    if(onDuty && distance===0 && rest===0){
      if(worker.parent!==crew){crew.add(worker);away.removeFromParent();}
      worker.position.copy(station);worker.rotation.set(0,workingYaw,0);worker.visible=true;
      return true;
    }
    // Keep the person out of the site's camera bounds and model preview once
    // they leave. The workbench stays with the scaffolding.
    if(worker.parent!==away){
      away.position.copy(site.position);away.quaternion.copy(site.quaternion);away.scale.copy(site.scale);
      site.parent.add(away);away.add(worker);
    }
    if(length){
      path.getPoint(distance/length,position);
      if(distance!==before){
        path.getPoint(before/length,previous);
        worker.rotation.y=Math.atan2(position.x-previous.x,position.z-previous.z);
      }
    }else position.copy(station);
    stride+=Math.abs(distance-before)/unit;
    const lying=indoors?0:MathUtils.smoothstep(rest,0,1);
    worker.position.copy(position);worker.position.y+=.19*unit*lying;
    worker.rotation.z=-Math.PI*.5*lying;
    worker.visible=!indoors || rest<1;
    walkPose(stride,distance>0 && distance<length);
    return false;
  };
}
