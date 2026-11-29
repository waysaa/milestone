// Coordinates on the exported hulls, in the direction the rower faces.
export const ancientSeats={
  cargoCanoe:{aft:.98,seat:.266,deck:.115},
  reedfloat:{aft:.63,seat:.270,deck:.270,yaw:Math.PI/2},
  skinboat:{aft:.09,seat:.350,deck:.070},
  'log-raft':{aft:.71,seat:.335,deck:.240},
  'bark-boat':{aft:.49,seat:.383,deck:.078},
  'net-coracle':{aft:.04,seat:.380,deck:.165},
  'reed-freighter':{aft:1.20,seat:.310,deck:.266,reach:.18},
};

export function advanceRowboat(hull,points,index,dt,pace,bowOffset,turnRate){
  while(index<points.length&&dt>1e-6){
    const point=points[index],dx=point.x-hull.position.x,dz=point.z-hull.position.z,d=Math.hypot(dx,dz);
    if(d<1e-5){index++;continue;}
    const heading=Math.atan2(dx,dz)+bowOffset,yaw=hull.rotation.y??heading;
    const error=heading-yaw;
    const turn=Math.atan2(Math.sin(error),Math.cos(error));
    // Row through small bends. At a reversal, swing the bow around before setting off.
    const turning=Math.min(dt,Math.max(0,(Math.abs(turn)-.20)/turnRate));
    const travel=Math.min(d,(dt-turning)*pace);
    const used=turning+travel/pace;
    hull.rotation.y=yaw+Math.sign(turn)*Math.min(Math.abs(turn),used*turnRate);
    hull.position.x+=dx/d*travel;hull.position.z+=dz/d*travel;
    if(travel<d)break;
    index++;dt-=used;
  }
  return index;
}
