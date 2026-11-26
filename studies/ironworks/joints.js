import {Matrix4} from 'three';
const rot=new Matrix4(),jointTurn=new Matrix4();
function bendAt(x,y,angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  return jointTurn.makeRotationZ(angle).setPosition(x-x*c+y*s,y-x*s-y*c,0);
}
export function animateJoint(kind,time,pose){
  switch(kind){
    case 'tyre':
    case 'railwheel':return rot.makeRotationZ(pose?.wheel??0);
    case 'flywheel':return rot.makeRotationZ(-time*1.9);
    case 'ram':return rot.makeTranslation(0,.29+.38*Math.cos(time*3.6),0);
    case 'billet':return rot.makeTranslation(1.70*Math.sin(time*.64),0,0);
    case 'tilt':return rot.makeRotationX(.14+.55*(1-Math.cos(time*.155))*.5);
    case 'stack':return rot.makeRotationZ((pose?.fold??0)*1.34);
    case 'doorL':return rot.makeRotationY((pose?.door??0)*1.55);
    case 'doorR':return rot.makeRotationY(-(pose?.door??0)*1.55);
    case 'leftLeg':case 'rightLeg':case 'leftShin':case 'rightShin':case 'leftBoot':case 'rightBoot':{
      const sign=kind.startsWith('left')?1:-1,hip=sign*(pose?.stride??0)*.53;
      rot.makeRotationZ(hip);
      if(kind.endsWith('Leg'))return rot;
      const lift=pose?.phase===undefined?Math.max(0,-sign*(pose?.stride??0)):
        (pose.weight??0)*Math.max(0,sign*Math.cos(pose.phase));
      const knee=-.87*lift;
      rot.multiply(bendAt(.012,-.38,knee));
      if(kind.endsWith('Boot'))rot.multiply(bendAt(-.018,-.72,-hip*.8-knee*.63));
      return rot;
    }
    case 'leftArm':case 'rightArm':case 'leftForearm':case 'rightForearm':{
      const sign=kind.startsWith('left')?-1:1,swing=sign*(pose?.stride??0)*.42;
      rot.makeRotationZ(swing);
      if(kind.endsWith('Forearm'))rot.multiply(bendAt(.01,-.26,.30*Math.max(0,swing/.42)));
      return rot;
    }
    case 'pipeSling':return rot.makeTranslation(0,(1-Math.cos(time*.37))*1.32,0);
    case 'foundryChain':return rot.makeScale(1,1-(1-Math.cos(time*.37))*1.32/4.10,1);
    case 'hoist':return rot.makeTranslation(0,(1-Math.cos(time*.37))*2.65,0);
    default:return rot.identity();
  }
}
