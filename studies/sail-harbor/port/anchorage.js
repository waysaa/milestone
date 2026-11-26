import {nearCapeDock} from './cape-docks.js';
import {surveyIslands,islandRadius} from './coastal-geography.js';
import {CatmullRomCurve3,Vector3} from 'three';

// Choose the inner roadstead only after the outbound and returning fairways
// have been surveyed. Other ships keep the original outer anchorage.
export function placeAnchoredShips(items,wards,toLocal,rand,geography,seed,{basins,coast}){
  const rows=new Map(items.map(r=>[r.id,r]));
  const anchored=items.filter(r=>r.hull&&!r.route&&!r.mooring),fairways=[];
  for(const lead of new Set(items.filter(r=>r.route).map(r=>r.service))){
    const row=rows.get(lead),convoy=items.filter(r=>r.service===lead);
    const length=Math.max(...convoy.map(r=>r.length+2*Math.abs(r.formation?.[0]??0)));
    const beam=Math.max(...convoy.map(r=>r.beam+2*Math.abs(r.formation?.[1]??0)));
    for(const path of [row.route,row.approach]){
      const curve=new CatmullRomCurve3(path.map(([x,z])=>new Vector3(x,0,z)),false,'centripetal');
      const points=curve.getSpacedPoints(Math.ceil(curve.getLength()/1.4)).filter(p=>p.z<280);
      fairways.push({points,length,beam});
    }
  }
  const islands=surveyIslands(geography,fairways,wards,toLocal,seed,basins);
  const piers=[3,6,8,6,2,3],occupied=[];
  function clear(ship,x,z){
    const radius=ship.length*.59+.7;
    if(nearCapeDock(basins,x,z,radius+2))return false;
    if(islands.some(i=>islandRadius(i,x,z,radius+1)<1))return false;
    if(z<coast(x)+radius+1)return false;
    if(wards.some((w,i)=>{
      const [u,v]=toLocal(w,x,z);
      return Math.abs(u)<18.5+radius&&v>-piers[i]-radius;
    }))return false;
    if(occupied.some(r=>Math.hypot(x-r.position[0],z-r.position[2])<radius+r.length*.59+1))return false;
    for(const {points,length} of fairways){
      const gap=((length+ship.length)*.56+1.8)**2;
      if(points.some(p=>(p.x-x)**2+(p.z-z)**2<gap))return false;
    }
    return true;
  }
  const berths=[[33,-35,72],[26,31,70],[14,-58,48],[19,-61,68],
    [8,54,48],[24,37,39],[32,-52,38],[36,3,22],[27,6,21],[21,-19,51],[30,28,42]];

  for(const [id,cx,cz] of berths){
    const ship=rows.get(id),tx=cx+(rand()-.5)*10,tz=cz+(rand()-.5)*8;
    let best=null,score=Infinity;
    for(let z=8;z<=97;z+=2.4)for(let x=-82;x<=80;x+=2.7){
      const distance=(x-tx)**2+(z-tz)**2;
      if(distance>=score||!clear(ship,x,z))continue;
      best=[x,0,z];score=distance;
    }
    if(best){ship.position=best;ship.heading=-23+rand()*37;occupied.push(ship);}
  }
  for(const ship of anchored.filter(r=>!occupied.includes(r)).sort((a,b)=>b.length-a.length)){
    const [x,,z]=ship.position;
    if(!clear(ship,x,z)){
      let placed=false;
      for(let ring=1;ring<=60&&!placed;ring++)for(let n=0;n<24;n++){
        const angle=n*Math.PI/12,px=x+ring*3*Math.cos(angle),pz=z+ring*3*Math.sin(angle);
        if(clear(ship,px,pz)){ship.position=[px,0,pz];placed=true;break;}
      }
      if(!placed)throw Error('锚地净距不足 '+ship.name);
    }
    occupied.push(ship);
  }
  return islands;
}
