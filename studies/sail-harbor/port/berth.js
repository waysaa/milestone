import {dailyRoutine,returnProgress} from '../../creek-hamlet/source/daily-routine.js';
import * as T from 'three';
import {articulate,portWalk} from './street-life.js';

const vec=(x,y,z)=>new T.Vector3(x,y,z);
const ease=T.MathUtils.smoothstep;
function wineCask(){
  const load=new T.Group(),oak=new T.MeshStandardMaterial({color:0x9e6d46}),iron=new T.MeshStandardMaterial({color:0x525851});
  load.add(new T.Mesh(new T.LatheGeometry([[.22,0],[.255,.12],[.29,.36],[.26,.59],[.22,.69]].map(([x,y])=>new T.Vector2(x,y)),12),oak));
  for(const h of [.12,.56]){
    const hoop=new T.Mesh(new T.CylinderGeometry(.268,.268,.05,12),iron);hoop.position.y=h;load.add(hoop);
  }
  const lid=new T.Mesh(new T.CylinderGeometry(.22,.22,.035,12),oak);lid.position.y=.69;load.add(lid);
  return load;
}
export function mooringLines(row,boat){
  const [bollardX,bollardZ]=({11:[8,-4.64],13:[6.5,-3.24],25:[4.4,-3.19]})[row.service];
  const group=new T.Group(),hemp=new T.MeshStandardMaterial({color:0x866f51});
  const deck=row.crew[0][1];
  for(const sign of [-1,1]){
    const ship=vec(sign*row.length*.31,Math.min(deck,row.beam*.48)+.14,-row.beam*.37);
    const post=vec(sign*bollardX,1.90,bollardZ);
    const slack=ship.clone().lerp(post,.5);slack.y-=.25;
    const line=new T.QuadraticBezierCurve3(ship,slack,post);
    group.add(new T.Mesh(new T.TubeGeometry(line,8,.035,5,false),hemp));
  }
  boat.add(group);return group;
}
export function pierGangway(row,boat){
  const {side,gap,posts}=row.mooring,hemp=new T.MeshStandardMaterial({color:0x866c44});
  const deck=row.crew.at(-1)[1];
  for(const [i,along] of posts.entries()){
    const ship=vec((i?1:-1)*row.length*.33,Math.min(deck,row.beam*.46),side*row.beam*.37);
    const post=vec(along,1.7,side*(gap+.52));
    const middle=ship.clone().lerp(post,.5);middle.y-=.28;
    const c=new T.QuadraticBezierCurve3(ship,middle,post);
    boat.add(new T.Mesh(new T.TubeGeometry(c,10,.046,5,false),hemp));
  }
  const start=vec(.5,deck,side*row.beam*.33),end=vec(.5,1.44,side*(gap+.61));
  const plank=new T.Mesh(new T.BoxGeometry(.75,.11,1),new T.MeshStandardMaterial({color:0xa27d51}));
  plank.position.copy(start).lerp(end,.5);plank.scale.z=start.distanceTo(end);
  plank.quaternion.setFromUnitVectors(vec(0,0,1),end.sub(start).normalize());
  plank.castShadow=true;boat.add(plank);
}
export function berthService(row,boat,world,model,curve,period,grid,wardPoint,items,grids){
  if(![11,13,25].includes(row.id))return ()=>{};
  const passenger=row.id===25,ward=row.berthWard;
  const clone=id=>model.getObjectByName('port_'+String(id).padStart(3,'0')).clone(false);
  const traveler=passenger?clone(114):wineCask(),porter=passenger?null:clone(104);
  const wheels=passenger?null:clone(items.find(r=>r.name==='骡车货架').id);
  const stride=articulate(porter??traveler,1);
  const roll={value:0};
  world.add(traveler);
  if(porter){
    world.add(porter,wheels);wheels.material=wheels.material.clone();
    wheels.material.onBeforeCompile=s=>{
      s.uniforms.roll=roll;
      s.vertexShader='attribute float _pose;uniform float roll;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        if(_pose>7.5){vec2 rim=position.xy-vec2(0.,.39);float c=cos(roll),s=sin(roll);
        transformed.xy=vec2(c*rim.x-s*rim.y,s*rim.x+c*rim.y)+vec2(0.,.39);}`);
    };
  }
  const deck=row.beam*(row.id===11?.46:passenger?.34:.27)+.13,pier=1.493;
  const crateHeight=passenger?0:.67;
  const start=vec(.35,deck,-row.beam*.30),end=vec(.35,pier,({11:-4.42,13:-3.08,25:-3.05})[row.id]);
  const berth=curve.getPointAt(0),yaw=T.MathUtils.degToRad(row.berthHeading);
  const landing=end.clone().applyAxisAngle(T.Object3D.DEFAULT_UP,yaw).add(berth);
  landing.y=pier;
  const destination=items.find(r=>r.id===(passenger?72:row.id===13?54:55));
  let road,distance,duration;
  function makeRoad(path){
    const line=new T.CurvePath();
    for(let i=1;i<path.length;i++)if(path[i-1].distanceTo(path[i])>.01)line.add(new T.LineCurve3(path[i-1],path[i]));
    return line;
  }
  function streetToDoor(from,start){
    const receiving=grids?.[destination.ward]??grid;
    const local=receiving.toLocal?.(destination.position[0],destination.position[2]);
    const door=local?[local[0],local[1]-destination.size[2]/2-.42]:passenger?[6.8,3.45]:[-10.5,3.25];
    return grids?portWalk(grids,from,start,destination.ward,door):grid.path(start,door);
  }
  function surveyRoad(){
    const street=streetToDoor(ward,[0,2.75]);
    const path=[landing,wardPoint(ward,0,-.9,pier),wardPoint(ward,0,.65,1.493),...street];
    road=makeRoad(path);
    distance=road.getLength();duration=Math.min(distance/.92,(period-7)/2);
  }
  surveyRoad();
  const ramp=new T.Mesh(new T.BoxGeometry(.57,.075,1),new T.MeshStandardMaterial({color:0xab814f}));boat.add(ramp);
  ramp.position.copy(start).lerp(end,.5);ramp.position.y-=.046;
  ramp.rotation.x=Math.atan2(end.y-start.y,start.z-end.z);ramp.scale.z=start.distanceTo(end);
  end.y+=crateHeight;
  const point=vec(),heading=vec(),handle=vec();
  let lastPorterTime;
  const routine=dailyRoutine('sailing',row.id,passenger?'passenger':'resident');
  return (local,dwell,cycle,hour=12)=>{
    ramp.visible=local<dwell;
    const onDuty=returnProgress(routine,hour)>=0;
    if(porter){porter.visible=onDuty;wheels.visible=onDuty;}
    if(!onDuty){lastPorterTime=undefined;traveler.visible=false;return '夜间停办交接';}
    const unloading=cycle%2===0,gangway=ease(local,.35,3.8);
    const outward=ease(local,4.05,4.05+duration),inward=ease(local,period-duration-1.0,period-1.0);
    const along=outward-inward;
    road.getPoint(along,point);road.getTangent(along,heading);
    const outwardFace=Math.atan2(heading.x,heading.z),face=outwardFace+(inward>0?Math.PI:0);
    if(porter){
      // Follow the bends on foot one metre behind the cart. Walk around its
      // end while parked so reversing cannot move the porter through the cart.
      let turn=0;
      if(local<4.05)turn=Math.PI*(1+ease(local,.35,3.8));
      else if(inward>0)turn=Math.PI;
      else if(along===1)turn=Math.PI*ease(local,4.05+duration,period-duration-1);
      wheels.position.copy(point);wheels.rotation.y=outwardFace-turn+Math.PI/2;roll.value=along*distance/.37;
      const length=road.getLength(),d=along*length-Math.cos(turn),at=T.MathUtils.clamp(d,0,length);
      road.getPoint(at/length,handle);
      handle.addScaledVector(heading,d-at);
      handle.x+=heading.z*Math.sin(turn);handle.z-=heading.x*Math.sin(turn);
      const now=cycle*period+local,elapsed=now-lastPorterTime;
      const dx=handle.x-porter.position.x,dz=handle.z-porter.position.z,walked=Math.hypot(dx,dz);
      if(lastPorterTime===undefined||elapsed<0)porter.rotation.y=face;
      else if(elapsed>0){
        if(walked>1e-6)porter.rotation.y=Math.atan2(dx,dz);
        stride.x+=walked*5.7;stride.y=Math.min(1,walked/elapsed);
      }
      stride.z=local*2;porter.position.copy(handle);lastPorterTime=now;
    }
    const aboard=!unloading&&local>=3.8;
    traveler.visible=!aboard||boat.visible;
    if(local<3.8){
      traveler.position.lerpVectors(start,end,unloading?gangway:1-gangway);
      boat.localToWorld(traveler.position);traveler.rotation.y=yaw+(unloading?Math.PI:0);
    }else if(aboard){
      traveler.position.copy(start);boat.localToWorld(traveler.position);traveler.rotation.y=boat.rotation.y+.55;
    }else{
      traveler.position.copy(point);traveler.position.y+=crateHeight;traveler.rotation.y=face;
    }
    if(porter&&!aboard&&local>=3.8)traveler.position.y-=crateHeight*ease(along,.93,1);
    const walking=outward>0&&outward<1||inward>0&&inward<1;
    const walked=(inward>0?2-along:along)*distance;
    if(passenger)stride.set(local<3.8?gangway*9:walked*5.7,
      walking&&!aboard||local>.35&&local<3.8?1:0,local*2,1);
    if(local<3.8)return passenger?(unloading?'旅客下船':'旅客登船'):(unloading?'甲板卸货':'货物装船');
    if(aboard)return passenger?'旅客在船上':'货物在船上';
    if(outward===1&&inward===0)return passenger?'抵达客船票亭':'已送达'+destination.name;
    return passenger?'往返客埠':'手推车运货';
  };
}
