import * as T from 'three';
import {makeWake} from '../voyage.js';
import {berthService,mooringLines,pierGangway} from './berth.js';
import {dailyRoutine,returnProgress} from '../../creek-hamlet/source/daily-routine.js';
import {articulate} from './street-life.js';

// Integrate travel time along the open curve. Ships make headway slowly alongside
// the quay and run under full sail once clear of the harbour approaches.
function passage(points,row,inbound){
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),false,'centripetal');
  curve.arcLengthDivisions=1400;
  const length=curve.getLength(),count=Math.ceil(length/.60),step=length/count;
  const elapsed=new Float64Array(count+1),positions=[],tangents=[];
  for(let i=0;i<=count;i++){
    const p=curve.getPointAt(i/count);
    positions.push(p);tangents.push(curve.getTangentAt(i/count));
    if(i===0)continue;
    const d=(inbound?count-i+.5:i-.5)*step;
    const castOff=row.dwell?Math.min(1,Math.sqrt(d/(row.berthWard!=null?4.5:12))):1;
    const run=row.berthWard!=null?p.z:Math.min(d,Math.max(0,p.z-row.route[0][1]));
    const seaRoom=T.MathUtils.smoothstep(run,row.berthWard!=null?23:65,row.berthWard!=null?175:210);
    const offshore=T.MathUtils.smoothstep(run,125,430);
    const speed=row.berthWard!=null?1+5*seaRoom+13*offshore:.78+3.5*seaRoom+9*offshore;
    elapsed[i]=elapsed[i-1]+step/(row.cruise*castOff*speed);
  }
  // Pilots warp large hulls sideways off the fenders and align them parallel
  // before coming alongside. Keep their heading independent of this lateral drift.
  if(row.berthWard!=null){
    const yaw=row.berthHeading*Math.PI/180;
    for(let i=0;i<=count;i++){
      const d=(inbound?count-i:i)*step,dir=tangents[i];
      const difference=Math.atan2(Math.sin(Math.atan2(dir.z,dir.x)+yaw),Math.cos(Math.atan2(dir.z,dir.x)+yaw));
      const angle=-yaw+difference*T.MathUtils.smoothstep(d,3,row.length*1.24+4);
      dir.set(Math.cos(angle),0,Math.sin(angle));
    }
  }
  const duration=elapsed[count];
  function sample(t,p,dir){
    t=T.MathUtils.clamp(t,0,duration);
    let low=0,high=count;
    while(high-low>1){const mid=(low+high)>>1;if(elapsed[mid]<=t)low=mid;else high=mid;}
    const f=(t-elapsed[low])/(elapsed[high]-elapsed[low]);
    p.lerpVectors(positions[low],positions[high],f);
    dir.lerpVectors(tangents[low],tangents[high],f).normalize();
    if(row.formation){
      const [aft,abeam]=row.formation;
      p.x+=aft*dir.x-abeam*dir.z;p.z+=aft*dir.z+abeam*dir.x;
    }
  }
  return {curve,duration,sample};
}
export function voyage(row){
  const out=passage(row.route,row,false),back=passage(row.approach,row,true);
  const offshore=row.dwell+out.duration,homeward=offshore+row.away,period=homeward+back.duration;
  function state(time){
    const local=T.MathUtils.euclideanModulo(time+row.departure*period,period);
    if(local<row.dwell)return {leg:out,t:0,phase:'berth',local};
    if(local<offshore)return {leg:out,t:local-row.dwell,phase:'out',local};
    if(local<homeward)return {leg:out,t:out.duration,phase:'away',local};
    return {leg:back,t:local-homeward,phase:'back',local};
  }
  return {out,back,period,state};
}
function deckhands(r,boat,model){
  const original=boat.geometry,tag=original.getAttribute('_pose');
  const indices=original.index.array,kept=[];
  for(let i=0;i<indices.length;i+=3)if(tag.getX(indices[i])<19.5)kept.push(indices[i],indices[i+1],indices[i+2]);
  const hull=new T.BufferGeometry();hull.setIndex(kept);
  for(const [key,attr] of Object.entries(original.attributes))hull.setAttribute(key,attr);
  hull.boundingBox=original.boundingBox;hull.boundingSphere=original.boundingSphere;boat.geometry=hull;
  const crew=r.crew.map(([x,y,z,a],k)=>{
    const sailor=model.getObjectByName('port_'+[104,108,109,103][(r.id+k)%4]).clone(false);
    sailor.position.set(x,y,z);sailor.scale.setScalar(r.length<8?.8:.91);
    sailor.rotation.y=T.MathUtils.degToRad(a);boat.add(sailor);
    const action=articulate(sailor,k===0?2:1);
    const routine=dailyRoutine('sailing',r.id+'/'+k);
    return (time,hour)=>{
      sailor.visible=k===0||returnProgress(routine,hour)>=0;
      if(!sailor.visible)return;
      action.z=time*(1.45+.17*k)+r.id*1.7+k*2;
      if(k===2&&r.length>=14){
        const leg=(time*.34+r.id)/Math.PI+.5,index=Math.floor(leg),at=leg-index;
        const direction=index%2===0?1:-1,span=r.length*.09;
        // Walk the deck in its own frame. Reserve the end of each leg for a planted turn.
        const u=Math.min(1,at/.87),progress=.5-.5*Math.cos(Math.PI*u);
        const turn=T.MathUtils.smoothstep(at,.87,1);
        sailor.position.x=x+direction*span*(progress-.5);
        sailor.rotation.y=direction*Math.PI*(.5-turn);
        action.x=(index+progress)*span*6;action.y=Math.sin(Math.PI*u);
      }
    };
  });
  return {original,tick:(t,hour=12)=>{for(const move of crew)move(t,hour);}};
}
export function crewedFleet(row,boat,world,model,grid,wardPoint,items,grids){
  const crew=deckhands(row,boat,model);
  if(row.mooring){
    pierGangway(row,boat);
    boat.userData.activity=row.group==='战船'?'军港系泊 · 甲板值更':row.group==='作业船'?'修缮靠泊 · 整备索具':'商港系泊 · 栈桥装卸';
  }
  if(!row.route)return crew;
  const schedule=voyage(row),wake=makeWake();world.add(wake);
  boat.userData.harborMouth=(row.route.at(-4)[0]+row.approach[3][0])/2;
  const lines=row.berthWard!=null?mooringLines(row,boat):null;
  const transfer=berthService(row,boat,world,model,schedule.out.curve,schedule.period,grid,wardPoint,items,grids);
  const pos=wake.geometry.attributes.position,dir=new T.Vector3(),p=new T.Vector3();
  return {original:crew.original,tick:(time,hour=12)=>{
    const {leg,t,phase,local}=schedule.state(time);
    boat.visible=phase!=='away';
    leg.sample(t,boat.position,dir);
    boat.rotation.y=-Math.atan2(dir.z,dir.x);
    boat.updateMatrixWorld(true);
    const operation=transfer(local,row.dwell,Math.floor(time/schedule.period+row.departure),hour);
    const nightBerth=operation==='夜间停办交接'||hour<5.7||hour>=22;
    boat.userData.activity={berth:row.berthWard==null?'锚地候航':nightBerth?'系泊值更':row.group==='客船'?'靠泊接送旅客':'靠泊交接货物',
      out:'离港驶向外海',away:'远航途中',back:'入港归航'}[phase];
    if(row.formation)boat.userData.activity='护航编队 · '+boat.userData.activity;
    if(operation&&operation!=='夜间停办交接')boat.userData.activity+=' · '+operation;
    if(lines)lines.visible=phase==='berth'&&local<row.dwell-.35;
    if(boat.visible)crew.tick(time,hour);
    // The wake has its own material. Drop it in the sea haze well before the
    // remote end of the passage, and never draw a strip between the two horizons.
    wake.material.uniforms.strength.value=1-T.MathUtils.smoothstep(boat.position.z,135,270);
    wake.visible=boat.visible&&boat.position.z<270&&(phase!=='berth'||local<7);
    if(!wake.visible)return;
    for(let i=0;i<pos.count/2;i++){
      const f=i/(pos.count/2-1),past=schedule.state(time-7*f);
      past.leg.sample(past.t,p,dir);
      for(let side=0;side<2;side++){
        const w=(side?1:-1)*row.beam*(.27+f*.68);
        pos.setXYZ(i*2+side,p.x-dir.x*row.length*.46+dir.z*w,.035,p.z-dir.z*row.length*.46-dir.x*w);
      }
    }
    pos.needsUpdate=true;wake.material.uniforms.time.value=time;
  }};
}
