import * as T from 'three';
import {articulate} from './street-life.js';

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
export function berthService(row,boat,world,model,curve,period,grid,wardPoint,items){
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
  const street=grid.path([0,2.75],passenger?[6.8,3.45]:[-10.5,3.25]);
  const path=[landing,wardPoint(ward,0,-.9,pier),wardPoint(ward,0,.65,1.493),...street];
  const road=new T.CurvePath();
  for(let i=1;i<path.length;i++)if(path[i-1].distanceTo(path[i])>.01)road.add(new T.LineCurve3(path[i-1],path[i]));
  const distance=road.getLength(),duration=distance/.92;
  const ramp=new T.Mesh(new T.BoxGeometry(.57,.075,1),new T.MeshStandardMaterial({color:0xab814f}));boat.add(ramp);
  ramp.position.copy(start).lerp(end,.5);ramp.position.y-=.046;
  ramp.rotation.x=Math.atan2(end.y-start.y,start.z-end.z);ramp.scale.z=start.distanceTo(end);
  end.y+=crateHeight;
  const point=vec(),heading=vec();
  return (local,dwell,cycle)=>{
    const unloading=cycle%2===0,gangway=ease(local,.35,3.8);
    const outward=ease(local,4.05,4.05+duration),inward=ease(local,period-duration-1.0,period-1.0);
    const along=outward-inward;
    road.getPoint(along,point);road.getTangent(along,heading);
    if(inward>0)heading.negate();
    const face=Math.atan2(heading.x,heading.z);
    if(porter){
      wheels.position.copy(point);wheels.rotation.y=face+Math.PI/2;roll.value=along*distance/.37;
      porter.position.copy(point).addScaledVector(heading,-1.0);porter.rotation.y=face;
    }
    ramp.visible=local<dwell;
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
    const walking=outward>0&&outward<1||inward>0&&inward<1;
    stride.set(local<3.8&&passenger?gangway*9:along*distance*5.7,
      (walking&&(!passenger||!aboard))||passenger&&local>.35&&local<3.8?1:0,local*2,1);
  };
}
