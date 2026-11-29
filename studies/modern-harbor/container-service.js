import * as T from 'three';

export function feederRoute(phase){
  const reach=8*Math.cos(phase);
  const lane=new T.CatmullRomCurve3([[295,-81],[296,-55],[313,-30],[351,-29],[375+reach,-60],[372+reach,-105],[350,-142-reach],[319,-152],[301,-130],[295,-99]].map(([x,z])=>new T.Vector3(x,0,z)),true);
  const position=new T.Vector3(),direction=new T.Vector3();
  return t=>{
    const elapsed=t+8,call=Math.floor(elapsed/110),age=elapsed-call*110;
    const u=Math.max(0,age-19)/91;
    const f=u<.1?u*u/.18:u>.9?1-(1-u)*(1-u)/.18:(u-.05)/.9;
    lane.getPointAt(f,position);lane.getTangentAt(f,direction);
    return {x:position.x,z:position.z,yaw:Math.atan2(direction.x,direction.z),age,call};
  };
}

export function containerService(scene,stage,route){
  const unit=new T.BoxGeometry(1,1,1),paint=color=>new T.MeshStandardMaterial({color});
  const carriage=paint('#587a82'),steel=paint('#687571'),ochre=paint('#bd8849');
  function box(parent,mat,w,h,d){
    const m=new T.Mesh(unit,mat);m.scale.set(w,h,d);m.castShadow=m.receiveShadow=true;parent.add(m);return m;
  }
  const berth=route(-8);
  const cranes=[-84,-74].map((z,i)=>{
    const group=new T.Group();scene.add(group);
    group.userData.stepAtHit=()=>stage('crane-'+i);
    const trolley=box(group,carriage,1.45,.62,1.67),hook=box(group,ochre,2.06,.22,3.35);
    const cables=[-.63,.63].map(()=>box(group,steel,.065,1,.065));
    const cargo=box(scene,paint(i?'#bb9460':'#8f6253'),2.03,1.07,3.32);
    const ship=stage('feeder'),gate=stage('crane-'+i);
    let owner=gate;cargo.userData.stepAtHit=()=>owner;
    return {group,cargo,update(t,step,boat){
      group.visible=step>=gate;cargo.visible=step>=gate;
      if(!group.visible)return;
      const active=step>=ship,age=boat.age,aboardAtEnd=(boat.call+i)%2===0;
      const p=T.MathUtils.smoothstep(age,1,17),s=aboardAtEnd?p:1-p;
      const f=active?T.MathUtils.smoothstep(s,.24,.76):0;
      const lift=active?Math.min(T.MathUtils.smoothstep(s,0,.24),1-T.MathUtils.smoothstep(s,.76,1)):0;
      const alongside=active&&age<19;
      const xx=i?1.1:-1.1,zz=i?5.4:-2.7;
      const x=boat.x+xx*Math.cos(boat.yaw)+zz*Math.sin(boat.yaw),y=boat.z-xx*Math.sin(boat.yaw)+zz*Math.cos(boat.yaw);
      const loaded=active&&!alongside&&aboardAtEnd;
      const bx=berth.x+xx*Math.cos(berth.yaw)+zz*Math.sin(berth.yaw),bz=berth.z-xx*Math.sin(berth.yaw)+zz*Math.cos(berth.yaw);
      const cx=T.MathUtils.lerp(283,bx,f),cz=T.MathUtils.lerp(z,bz,f);
      const cargoY=T.MathUtils.lerp(.99,i?3.1:2.0,f)+lift*5.45;
      cargo.position.set(loaded?x:cx,cargoY,loaded?y:cz);cargo.rotation.y=active?(loaded?boat.yaw:f*boat.yaw):0;
      owner=loaded?ship:gate;
      // Raise the empty spreader while the ship is away.
      const stow=active?Math.min(T.MathUtils.smoothstep(age,17,23),1-T.MathUtils.smoothstep(age,104,110)):1;
      const top=T.MathUtils.lerp(cargoY+.68,7.9,stow),depth=10.10-top;
      trolley.position.set(cx,10.4,cz);hook.position.set(cx,top,cz);
      cables.forEach((c,j)=>{c.scale.y=depth;c.position.set(cx,(top+10.10)/2,cz+(j?.63:-.63));});
    }};
  });
  return {targets:cranes.flatMap(c=>[c.group,c.cargo]),update(time,step){const boat=route(time);for(const c of cranes)c.update(time,step,boat);}};
}
