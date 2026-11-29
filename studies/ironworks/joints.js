import {Matrix4} from 'three';
const rot=new Matrix4(),jointTurn=new Matrix4();
function bendAt(x,y,angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  return jointTurn.makeRotationZ(angle).setPosition(x-x*c+y*s,y-x*s-y*c,0);
}
// Both rods meet the endpoints of the same rocking beam and flywheel crank.
function beamLink(kind,t){
  const crank=-1.9*t,angle=.20*Math.cos(crank),c=Math.cos(angle),s=Math.sin(angle);
  if(kind==='walkingBeam')return rot.makeRotationZ(angle);
  const piston=kind==='beamPiston',arm=piston?-2.74:2.51,tip=piston?-.16:.15;
  const x=piston?0:-.52*Math.sin(crank),y=piston?0:.52*Math.cos(crank);
  const dx=arm*c-tip*s-(piston?-2.74:2.47)-x,dy=3.75+arm*s+tip*c-(piston?2.55:1.96)-y;
  const length=Math.hypot(dx,dy);
  return rot.set(dy/length,dx,0,x,-dx/length,dy,0,y,0,0,1,0,0,0,0,1);
}
export function animateJoint(kind,time,pose){
  switch(kind){
    case 'vatPaddle':return rot.makeRotationY(time*.72);
    case 'pumpRam':return rot.makeTranslation(0,.49*Math.sin(time*2.18),0);
    case 'quenchCart':return rot.makeTranslation(0,0,2.5*Math.sin(time*.33));
    case 'roofFan':return rot.makeRotationY(time*2.1);
    case 'kilnShutter':return rot.makeTranslation(0,1.85*(.5-.5*Math.cos(time*.48)),0);
    case 'craneSlew':return rot.makeRotationY(.68*Math.sin(time*.27));
    case 'canalLoad':return rot.makeTranslation(0,1.55*(1-Math.cos(time*.54)),0);
    case 'canalFall':return rot.makeScale(1,1-1.55*(1-Math.cos(time*.54))/6.35,1);
    case 'tyre':
    case 'railwheel':return rot.makeRotationZ(pose?.wheel??0);
    case 'headSheave':case 'returnSheave':return rot.makeRotationX((kind==='headSheave'?4:-4)*Math.sin(time*.23));
    case 'walkingBeam':case 'beamPiston':case 'crankRod':return beamLink(kind,time);
    case 'planerSlide':return rot.makeTranslation(.51*Math.sin(time*1.9),0,0);
    case 'quill':return rot.makeTranslation(0,-.12*(1-Math.cos(time*1.9)),0);
    case 'shuttle':return rot.makeTranslation(1.11*Math.sin(time*3.8),0,0);
    case 'bobbin':return rot.makeRotationY(2.85*time);
    case 'turbine':return rot.makeRotationX(time*2.8);
    case 'flywheel':return rot.makeRotationZ(-time*1.9);
    case 'shopChain':return rot.makeScale(1,1-(1-Math.cos(time*.37))*1.32/6.5,1);
    case 'pressHead':return rot.makeTranslation(0,-.55*(1-Math.cos(time*1.6)),0);
    case 'turntable':return rot.makeRotationY(.9*Math.sin(time*.11));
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
    case 'hoist':return rot.makeTranslation(0,(1-Math.cos(time*.37))*1.35,0);
    case 'dockCable':return rot.makeScale(1,1-(1-Math.cos(time*.37))*1.35/3.76,1);
    case 'skipCar':{
      const progress=.44*(1-Math.cos(time*.36));
      return rot.makeTranslation(-progress,15.2*progress,14*progress);
    }
    default:return rot.identity();
  }
}
