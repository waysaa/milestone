// Local +Z is forward. Distances are metres on the terrain, limb lengths are in mesh space.
import {MathUtils,Quaternion,Vector3} from 'three';
const {sin,cos,PI,atan2,acos,hypot}=Math;
const {clamp,lerp,smoothstep}=MathUtils;
const turn=2*PI;

export function schedule(path,time,speed,rest){
  const length=path.getLength(),ramp=Math.min(.48,length/speed*.30);
  const travel=length/speed+ramp,half=rest+travel;
  const cycle=((time%(2*half))+2*half)%(2*half);
  const back=cycle>=half,local=cycle-(back?half:0),sign=back?-1:1;
  if(local<=rest){
    return {u:back?1:0,sign,walk:0,distance:0,hold:back?1:0,
      working:smoothstep(local,0,.56)*smoothstep(rest-local,0,.55),local};
  }
  const t=local-rest,left=travel-t;
  // Integrate a linear speed ramp so braking affects translation and feet together.
  const distance=speed*(t<ramp?t*t/(2*ramp):left<ramp?length/speed-left*left/(2*ramp):t-ramp*.5);
  const progress=clamp(distance/length,0,1);
  return {u:back?1-progress:progress,sign,walk:Math.min(1,t/ramp,left/ramp),
    distance,hold:-1,working:0,local:t};
}

export function footPlacement(phase,stride){
  const p=phase-Math.floor(phase),support=.59,reach=stride*support*.5;
  if(p<support)return {z:reach-p*stride,lift:0,pitch:.12*smoothstep(p,.43,.59)-.08*(1-smoothstep(p,0,.09))};
  const u=(p-support)/(1-support),arc=sin(PI*u);
  // The swing starts and ends with the same ground-relative speed as the stance foot.
  return {z:lerp(-reach,reach,u)-stride*sin(turn*u)/turn,
    lift:.104*arc*arc*(1.14-.28*u),pitch:.21*cos(PI*u)*arc};
}
const ankleTarget=new Vector3(),inversePelvis=new Quaternion(),levelFoot=new Quaternion();
const pitchAxis=new Vector3(1,0,0);
export function solveLeg(b,side,z,ankleHeight,pitch){
  const upper=.240,lower=.247;
  // Keep the support foot underneath the path as the pelvis rolls and shifts over it.
  ankleTarget.set(side*.093,ankleHeight,z).sub(b.root.position).sub(b.pelvis.position);
  ankleTarget.applyQuaternion(inversePelvis.copy(b.pelvis.quaternion).invert()).sub(b['leg'+side].position);
  const {x,y}=ankleTarget,forward=ankleTarget.z,drop=hypot(x,y);
  const length=clamp(hypot(forward,drop),.09,upper+lower-.0001);
  const hip=-atan2(forward,drop)-acos(clamp((upper*upper+length*length-lower*lower)/(2*upper*length),-1,1));
  const knee=PI-acos(clamp((upper*upper+lower*lower-length*length)/(2*upper*lower),-1,1));
  const thigh=b['leg'+side],shin=b['knee'+side];
  thigh.rotation.set(hip,0,atan2(x,-y),'ZXY');shin.rotation.x=knee;
  b['ankle'+side].quaternion.copy(b.pelvis.quaternion).multiply(thigh.quaternion).multiply(shin.quaternion).invert()
    .multiply(levelFoot.setFromAxisAngle(pitchAxis,pitch));
}
// A slow reach, short period of contact, then a release. The other hand can brace throughout.
function reach(cycle){
  const u=cycle-Math.floor(cycle);
  return smoothstep(u,.035,.42)*(1-smoothstep(u,.59,.94));
}
export function poseWorker(actor,t,state,ground){
  const b=actor.b,job=actor.job,pace=job.pace,scale=actor.root.scale.x;
  const w=state.walk,work=state.working,seed=actor.index*.71;
  const stride=Math.min(.77,.64+(pace-.40)*.34+(actor.index%3)*.016)*(actor.cargo ? .82:1);
  const phase=state.distance/(stride*scale)+.12+(actor.index%2)*.5;
  const swing=sin(turn*phase),shift=sin(turn*phase+.14)*w;
  const breath=sin(t*(1.57+.06*(actor.index%4))+seed),task=job.task;
  const beat=t*(task==='trade'?.34:task==='harvest'?.43:task==='weave'?.61:.48)+seed;
  const action=reach(beat),other=reach(beat+.45),contact=work*action;
  const kneeBend=task==='harvest'?.116:task==='clay'?.068:task==='trade'?.047:.030;
  const pelvisY=-.047+.009*cos(turn*phase*2)*w+.006*breath*(1-w)-kneeBend*contact;
  b.root.position.set(.022*shift+.009*sin(t*.85+seed)*work,pelvisY,.009*contact);
  b.pelvis.rotation.set(.018*contact,.075*shift,-.040*shift+.020*contact);

  const lean=task==='harvest'?.56:task==='trade'?.23:task==='clay'?.31:task==='carry'?.19:.15;
  b.torso.rotation.set(.045+.086*w+lean*contact+.016*breath,
    -.14*shift+work*(task==='stir'?.18*sin(turn*beat):.12*(action-other)),.032*shift+.021*other*work);
  b.head.rotation.set(-.62*b.torso.rotation.x+.09*work+.023*breath,
    .55*actor.lookAhead+.10*sin(t*.73+seed)*(1-w)+.055*shift,-.5*b.pelvis.rotation.z);
  const angle=actor.yaw,ca=cos(angle),sa=sin(angle);
  for(const side of [-1,1]){
    const foot=footPlacement(phase+(side<0?.5:0),stride);
    const z=foot.z*w,x=.093*side;
    const wx=actor.root.position.x+scale*(ca*x+sa*z),wz=actor.root.position.z+scale*(-sa*x+ca*z);
    const dy=(ground(wx,wz)-actor.root.position.y)/scale;
    solveLeg(b,side,z,.100+dy+foot.lift*w,foot.pitch*w);

    const upper=b['arm'+side],elbow=b['elbow'+side],wrist=b['wrist'+side];
    const strideSwing=side*cos(turn*phase+.09)*w;
    let shoulder=.53*strideSwing-.045,flex=-.17-.14*Math.max(0,-strideSwing);
    let spread=side*(.062+.017*breath),twist=0,wristPitch=.045*breath;
    if(task==='carry'&&(actor.cargo||actor.goods||work>0)){
      shoulder=-.65+.065*breath-.15*contact;flex=-.82-.14*contact;
      spread=-side*.14;wristPitch=.18+.04*breath;
    }else if(job.finish==='hang'&&state.hold===1){
      shoulder-=work*(1.47+.48*(side>0?action:other));flex-=work*(.50-.23*action);
      spread+=side*.20*work;wristPitch+=.24*contact;
    }else if(task==='drum'&&state.hold===1){
      const strike=(.5+.5*cos(turn*(t*1.18+side*.25)))**2;
      shoulder-=work*(.54+.69*strike);flex-=work*(.80-.62*strike);
      wristPitch+=work*(.22-.50*strike);
    }else if(task==='stir'){
      const circles=turn*beat;
      shoulder-=work*(side>0?.77+.25*cos(circles):.34+.08*other);
      flex-=work*(side>0?.55-.24*cos(circles):.45);
      twist=(side>0?.33*sin(circles):-.08)*work;wristPitch+=side*.20*contact;
    }else if(task==='weave'||task==='trade'){
      const pass=side>0?action:other,extent=task==='trade'?.56:.39;
      shoulder-=work*(.64+extent*pass);flex-=work*(.76-.44*pass);
      twist=side*work*(.16+.19*pass);wristPitch-=.18*work*pass;
    }else if(task==='clay'){
      shoulder-=work*(.67+.25*(side>0?action:other));flex-=work*(.78-.19*action);
      twist+=side*(.21+.09*sin(turn*beat))*work;wristPitch+=.19*work*other;
    }else if(task==='harvest'){
      shoulder-=work*(side>0?.39+.74*action:.30+.27*other);
      flex-=work*(side>0?.27+.52*(1-action):.62);wristPitch-=.24*contact;
    }
    upper.rotation.set(shoulder,twist,spread);elbow.rotation.x=flex;
    wrist.rotation.set(wristPitch,.055*work*sin(turn*beat+side),.05*side*contact);
  }
  if(actor.goods){
    const picking=state.hold===0?1:state.hold===1?-1:0;
    const amount=picking===1?smoothstep(state.local,.34,.70):picking===-1?1-smoothstep(state.local,.34,.70):Number(state.sign>0);
    actor.goods.visible=amount>.025;
    actor.goods.rotation.x=.16*contact;
  }
  if(actor.tool)actor.tool.visible=task==='clay'||task==='harvest'||state.hold===0;
  if(actor.grain){
    const load=state.hold===0?smoothstep(state.local,.5,2):state.hold===1?1-smoothstep(state.local,.5,2):state.sign>0?1:0;
    actor.grain.scale.y=.018+.37*load;actor.grain.visible=load>.015;
  }
}
