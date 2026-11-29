import {CubicBezierCurve3} from 'three';
import {streetTypes,streetSample} from './borough-streets.js';
import {avenues,streets,portAvenues,portStreets,southStreets,boulevard,causeways,submergedStreet} from './island-plan.js';
import {highway,roadHeight,airportRoad,gardenRoad,stationRoad,westRamp,eastRamp,coastDrive,quayRoad} from './regional-routes.js';
import {surveyed,promenade} from './survey.js';
import {generator,vec} from './mesh.js';

const corner=3.1, spacing=5.8;
export function roadNetwork(inlet=null,borough=[]){
  const nodes=new Map(),edges=[];
  function node(x,z){
    const key=x+','+z;
    if(!nodes.has(key))nodes.set(key,{x,z,out:[],occupant:null,phase:(nodes.size*7)%18});
    return nodes.get(key);
  }
  function connect(ax,az,bx,bz,path=null,start=0,end=path?.length,express=false,street=null){
    if(submergedStreet(inlet,ax,az,bx,bz))return;
    const a=node(ax,az),b=node(bx,bz);
    const court=street?.type==='close'?{vehicle:null}:null;
    for(const [from,to] of [[a,b],[b,a]]){
      const length=Math.hypot(to.x-from.x,to.z-from.z),dx=(to.x-from.x)/length,dz=(to.z-from.z)/length;
      const forward=from===a;
      const edge={from,to,length:street?.length??(path?end-start:length),dx,dz,cars:[],street,court,path,forward,start,end,express};
      from.out.push(edge);edges.push(edge);
    }
  }
  for(const [xs,zs] of [[avenues,streets],[portAvenues,portStreets],[avenues,southStreets]]){
    for(let i=0;i<xs.length;i++)for(let j=0;j<zs.length;j++){
      const x=xs[i],z=zs[j];
      if(i+1<xs.length)connect(x,z,xs[i+1],z);
      if(j+1<zs.length && !promenade(x,z,x,zs[j+1]) && !(z===-34&&(x===-15||x===19)))connect(x,z,x,zs[j+1]);
    }
  }
  const boroughStreets=new Set(borough.flatMap(b=>b.streetSides));
  for(const s of boroughStreets){
    if(s.seam||!s.type||s.type==='path')continue;
    connect(s.ax,s.az,s.bx,s.bz,null,0,undefined,false,s);
  }
  connect(121,boulevard,202,boulevard);
  connect(-116,boulevard,-235,boulevard);connect(-235,-62,-260,-62);
  connect(-260,-62,-260,-109);connect(-260,-109,-235,-109);connect(-235,-109,-235,-62);
  for(const x of causeways)connect(x,88,x,152);
  const last=southStreets.at(-1);
  connect(121,-34,121,64,coastDrive);
  connect(-116,218,-116,284,quayRoad);
  connect(53,last,-82,last,stationRoad);
  const west=highway.distanceAt(-181,392),east=highway.distanceAt(395,364),airport=highway.distanceAt(444,360);
  const rampNode=d=>{const p=highway.sample(d);return [p.x,p.z];};
  const cut=airportRoad.distanceAt(352,332),split=airportRoad.sample(cut);
  const join=airportRoad.distanceAt(187,309),garden=airportRoad.sample(join);
  connect(121,252,garden.x,garden.z,airportRoad,0,join);
  connect(121,last,garden.x,garden.z,gardenRoad);
  connect(garden.x,garden.z,split.x,split.z,airportRoad,join,cut);
  connect(split.x,split.z,...rampNode(airport),airportRoad,cut,airportRoad.length);
  connect(split.x,split.z,...rampNode(east),eastRamp);
  connect(-116,316,...rampNode(west),westRamp);
  const junctions=[0,west,east,airport,highway.length];
  for(let i=1;i<junctions.length;i++){
    const a=junctions[i-1],b=junctions[i];
    connect(...rampNode(a),...rampNode(b),highway,a,b,true);
  }
  return edges;
}
export function lanePosition(edge,d,center=false){
  if(edge.street){
    const s=edge.street,dir=edge.forward?1:-1;
    return streetSample(s,edge.forward?d:s.length-d,center?0:dir*streetTypes[s.type].lane);
  }
  const offset=center?0:edge.from.z===boulevard&&edge.to.z===boulevard?1.01:.93;
  if(edge.path){
    const lane=center?0:edge.express?3.25:1.0;
    const p=edge.path.sample(edge.forward?edge.start+d:edge.end-d,edge.forward?lane:-lane);
    return [p.x,p.z];
  }
  return surveyed(edge.from.x+edge.dx*d-edge.dz*offset,edge.from.z+edge.dz*d+edge.dx*offset);
}
export function laneTurn(edge,next){
  const start=lanePosition(edge,edge.length-corner),end=lanePosition(next,corner);
  const p=lanePosition(edge,edge.length-corner+.12),q=lanePosition(next,corner+.12);
  if(next.to===edge.from){
    // Early streets can end at an unopened junction. Reach its paved head
    // before steering back, with each end tangent to its own lane.
    if(!edge.reversal){
      const a=vec(start[0],0,start[1]),b=vec(end[0],0,end[1]);
      const reach=corner*(edge.court?1.40:1.15);
      const incoming=vec(p[0]-a.x,0,p[1]-a.z).normalize();
      const outgoing=vec(q[0]-b.x,0,q[1]-b.z).normalize();
      edge.reversal=new CubicBezierCurve3(a,a.clone().addScaledVector(incoming,reach),b.clone().addScaledVector(outgoing,-reach),b);
      edge.reversal.arcLengthDivisions=24;
    }
    const curve=edge.reversal;
    return {curve,length:curve.getLength(),travel:0};
  }
  const ax=p[0]-start[0],az=p[1]-start[1],bx=q[0]-end[0],bz=q[1]-end[1],det=ax*bz-az*bx;
  const dist=Math.abs(det)>1e-5?((end[0]-start[0])*bz-(end[1]-start[1])*bx)/det:0;
  const mid=dist>0&&dist<80?[start[0]+dist*ax,start[1]+dist*az]:[(start[0]+end[0])/2,(start[1]+end[1])/2];
  const straight=Math.abs(det)<1e-5;
  return {start,end,mid,length:straight?2*corner:Math.hypot(end[0]-start[0],end[1]-start[1])*1.12,travel:0};
}
// Both directions of the museum bus use the island bridges and the old residential avenue.
function busService(edges){
  const line=edges.filter(e=>{
    const {x,z}=e.from;
    if(e.dx)return (z===64||z===218)&&Math.min(x,e.to.x)>=-82&&Math.max(x,e.to.x)<=88;
    return (x===-82||x===88)&&Math.min(z,e.to.z)>=64&&Math.max(z,e.to.z)<=218;
  });
  const stops=[];
  for(const e of line){
    e.busNext=e.to.out.find(n=>n.to!==e.from&&line.includes(n));
    if(!e.dx || ![-82,-15,53].includes(Math.min(e.from.x,e.to.x)))continue;
    e.stopAt=e.length*.5;
    stops.push({x:(e.from.x+e.to.x)/2,z:e.from.z,side:e.dx});
  }
  for(const sign of [-1,1]){
    let e=line.find(e=>e.from.z===64&&e.dx===sign),traveled=0,nextBus=15;
    const start=e;
    do{
      if(nextBus<traveled+e.length && e.cars.length){
        const car=e.cars.reduce((a,b)=>Math.abs(b.d+traveled-nextBus)<Math.abs(a.d+traveled-nextBus)?b:a);
        car.bus=true;car.next=e.busNext;nextBus+=72;
      }
      traveled+=e.length;e=e.busNext;
    }while(e!==start);
  }
  return stops;
}
export const surveyBusStops=()=>busService(roadNetwork());
export function streetTraffic(inlet=null,borough=[]){
  const edges=roadNetwork(inlet,borough),cars=[],rand=generator(37031);
  function choose(edge){
    const exits=edge.to.out.filter(next=>next.open!==false);
    const choices=exits.filter(next=>next.to!==edge.from);
    const straight=choices.find(e=>e.dx===edge.dx&&e.dz===edge.dz);
    if(choices.length===0)return exits[0]??edge.to.out[0];
    return straight&&rand()<.48?straight:choices[Math.floor(rand()*choices.length)];
  }
  // Each directed lane owns its queue, ordered from the junction backwards.
  for(const edge of edges){
    const available=edge.length-2*corner;
    let n=Math.floor(available/(edge.street?(edge.street.type==='avenue'?52:104):edge.express?34:edge.from.z===boulevard&&edge.to.z===boulevard?11:18)+rand());
    if(edge.court)n=edge.court.vehicle?0:Math.min(1,n);
    for(let k=0;k<n;k++){
      const d=corner+available*(n-k-.35)/n;
      const car={edge,d,homeEdge:edge,homeDistance:d,active:true,next:choose(edge),turn:null,speed:2.9+rand()*2.1,x:0,z:0,yaw:0};
      edge.cars.push(car);cars.push(car);
      if(edge.court)edge.court.vehicle=car;
    }
  }
  const busStops=busService(edges);
  const turnPoint=vec(),turnDirection=vec();
  function pose(car){
    const {edge,d,turn}=car;
    if(!turn){
      [car.x,car.z]=lanePosition(edge,d);
      const [tx,tz]=lanePosition(edge,d+.08);
      car.yaw=Math.atan2(tx-car.x,tz-car.z);return;
    }
    const {start,end,mid,curve,travel,length}=turn,t=travel/length,u=1-t;
    if(curve){
      const progress=curve.getUtoTmapping(t);
      curve.getPoint(progress,turnPoint);curve.getTangent(progress,turnDirection);
      car.x=turnPoint.x;car.z=turnPoint.z;car.yaw=Math.atan2(turnDirection.x,turnDirection.z);return;
    }
    car.x=u*u*start[0]+2*u*t*mid[0]+t*t*end[0];car.z=u*u*start[1]+2*u*t*mid[1]+t*t*end[1];
    car.yaw=Math.atan2(u*(mid[0]-start[0])+t*(end[0]-mid[0]),u*(mid[1]-start[1])+t*(end[1]-mid[1]));
  }
  cars.forEach(pose);
  const waiting=new Set();
  function returnToDepot(car){
    const {edge,next}=car;
    edge.cars.splice(edge.cars.indexOf(car),1);
    if(edge.to.occupant===car)edge.to.occupant=null;
    if(edge.court?.vehicle===car)edge.court.vehicle=null;
    if(next.court?.vehicle===car)next.court.vehicle=null;
    car.active=false;car.turn=null;car.waitUntil=0;
  }
  function admitWaiting(){
    for(const car of waiting){
      const edge=car.homeEdge;
      if(edge.court?.vehicle)continue;
      let d=car.homeDistance;
      if(edge.cars.some(other=>Math.abs(other.d-d)<spacing))d=corner;
      if(edge.cars.some(other=>Math.abs(other.d-d)<spacing))continue;
      car.edge=edge;car.d=d;car.active=true;car.next=car.bus?edge.busNext:choose(edge);
      if(edge.court)edge.court.vehicle=car;
      const behind=edge.cars.findIndex(other=>other.d<d);
      edge.cars.splice(behind<0?edge.cars.length:behind,0,car);
      waiting.delete(car);pose(car);
    }
  }
  function setOpen(isOpen,canDepart=()=>true){
    for(const edge of edges)edge.open=isOpen(edge);
    waiting.clear();
    for(const car of cars){
      const eligible=canDepart(car);
      if(car.active&&(!eligible||!car.edge.open||car.turn&&!car.next.open))returnToDepot(car);
      if(!car.active){
        if(eligible&&car.homeEdge.open)waiting.add(car);
      }else if(!car.bus&&!car.next.open){
        car.next=choose(car.edge);
      }
    }
    admitWaiting();
  }
  function step(dt,clock){
    if(waiting.size)admitWaiting();
    for(const edge of edges){
      let limit=edge.length-corner;
      for(const car of edge.cars){
        if(car.turn){limit=car.d-spacing;continue;}
        let nextDistance=Math.max(car.d,Math.min(limit,car.d+car.speed*(edge.street?streetTypes[edge.street.type].speed:edge.express?2.45:1)*dt));
        if(car.bus && car.d<edge.stopAt && nextDistance>=edge.stopAt){
          nextDistance=edge.stopAt;car.waitUntil=clock+3.8;
        }else if(car.waitUntil>clock)nextDistance=car.d;
        car.d=nextDistance;limit=car.d-spacing;
      }
    }
    for(const car of cars){
      if(!car.active)continue;
      const {edge,next}=car,n=edge.to;
      if(car.turn){
        car.turn.travel=Math.min(car.turn.length,car.turn.travel+dt*car.speed);
        if(car.turn.travel===car.turn.length){
          if(edge.court&&edge.court!==next.court)edge.court.vehicle=null;
          edge.cars.shift();next.cars.push(car);car.edge=next;car.d=corner;
          car.next=car.bus?next.busNext:choose(next);car.turn=null;n.occupant=null;
        }
      }else if(car.d>=edge.length-corner && !n.occupant && next.open!==false && edge.cars[0]===car){
        const tail=next.cars.at(-1);
        const green=n.out.length<4||n.out.some(e=>e.street)||eastWestGreen(n,clock)===Boolean(edge.dx);
        const courtFree=!next.court||!next.court.vehicle||next.court.vehicle===car;
        if(green&&courtFree&&(!tail||tail.d>corner+spacing)){
          if(next.court)next.court.vehicle=car;
          car.turn=laneTurn(edge,next);
          n.occupant=car;
        }
      }
      pose(car);
    }
  }
  return {cars,step,setOpen,busStops,signals:signalSites(edges)};
}

// Faces mounted on the same junction plan as the vehicle right-of-way phases.
export function signalSites(edges){
  return [...new Set(edges.map(e=>e.from))].filter(n=>n.out.length===4 && n.z!==boulevard && !n.out.some(e=>e.street));
}
export function eastWestGreen(node,clock){return (clock+node.phase)%15<7.5;}

export function regionalDeck(car,x=car.x,z=car.z){
  if(!car.edge.path&&!car.next?.path)return 0;
  const height=path=>path?roadHeight(path,x,z):.17;
  const start=height(car.edge.path);
  return (car.turn?start+(height(car.next.path)-start)*car.turn.travel/car.turn.length:start)-.17;
}
