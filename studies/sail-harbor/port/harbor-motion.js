// Each joint refers to vertices authored as one mechanism. Keep a private
// moving stream; icons and other berths keep their immutable rest geometry.
export function harborMotion(mesh,id){
  const source=mesh.geometry,{joints}=source.userData;
  if(!joints?.length)return;
  const g=source.clone(),rest=source.attributes.position,normal=source.attributes.normal;
  const p=g.attributes.position,n=g.attributes.normal;mesh.geometry=g;mesh.userData.dynamicPort=true;
  let previous=-Infinity,lastX=mesh.position.x,lastZ=mesh.position.z,cartAngle=0,workTime=0;
  return (time,working)=>{
    if(time===previous)return;
    if(working)workTime+=previous<0?time:Math.max(0,time-previous);
    previous=time;
    cartAngle-=Math.hypot(mesh.position.x-lastX,mesh.position.z-lastZ)/.42;
    lastX=mesh.position.x;lastZ=mesh.position.z;
    const phase=workTime+id*.141;
    for(const {mode,start,end,pivot:[x,y,z]} of joints){
      const vertical=mode==='capstan'||mode==='screw'||mode==='base';
      const angle=mode==='base'?-(mesh.userData.slew??0):mode==='treadwheel'?(mesh.userData.drumTravel??0):mode==='lever'?.38*Math.sin(phase*1.65):mode==='screw'?2*Math.sin(phase*.9):
        mode==='cart'?cartAngle:phase*(vertical?.68:1.13);
      const c=Math.cos(angle),s=Math.sin(angle);
      for(let i=start;i<end;i++){
        const a=rest.getX(i)-x,b=rest.getY(i)-y,d=rest.getZ(i)-z;
        const nx=normal.getX(i),ny=normal.getY(i),nz=normal.getZ(i);
        if(mode==='flag'||mode==='sail'){
          const flex=mode==='flag'?Math.min(2,Math.abs(a)):Math.min(2,Math.max(0,-b));
          p.setZ(i,z+d+flex*.13*Math.sin(time*2.4+id*.73+a*2.8+b*.65));
        }else if(mode==='rod')p.setY(i,y+b+.25*Math.sin(phase*.9));
        else if(vertical){p.setXYZ(i,x+a*c+d*s,y+b,z-a*s+d*c);n.setXYZ(i,nx*c+nz*s,ny,-nx*s+nz*c);}
        else{p.setXYZ(i,x+a*c-b*s,y+a*s+b*c,z+d);n.setXYZ(i,nx*c-ny*s,nx*s+ny*c,nz);}
      }
    }
    p.needsUpdate=n.needsUpdate=true;
  };
}
