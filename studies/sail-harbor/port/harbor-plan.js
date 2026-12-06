import {chartWorkshops,refitWorkshops,refitPortArchitecture} from './harbor-workshops.js';
import {portTrade,fitTrade,tradeDraw} from './port-trades.js';
import {coastalGeography,riverBars} from './coastal-geography.js';
import {surveyShoreline} from './shoreline.js';
import {chartWaterfronts,waterfrontConstruction} from './waterfront-plan.js';
import {chartSquadron,surveyCapeDocks} from './cape-docks.js';
import {upperStreetBuildings} from './upper-street.js';
import {placeAnchoredShips} from './anchorage.js';
import {hash,random,shuffled} from '../../../src/random.ts';

const radians=Math.PI/180;
function local(ward,x,z){
  const a=ward[4]*radians,c=Math.cos(a),s=Math.sin(a),dx=x-ward[2],dy=-z-ward[3];
  return [dx*c+dy*s,-dx*s+dy*c];
}
export function waterfrontPoint(ward,u,v){
  const a=ward[4]*radians,c=Math.cos(a),s=Math.sin(a);
  return [ward[2]+u*c-v*s,-ward[3]-u*s-v*c];
}

function harborDraw(seed){
  const rand=random(hash('晴帆港/'+seed));
  return {rand,family:Math.floor(rand()*3)};
}
export function nextHarborSeed(currentFamily,draw){
  let seed=draw;
  while(harborDraw(seed).family===currentFamily)seed=(seed+1)>>>0;
  return seed;
}

// Adjacent quay faces pivot on their surveyed joint. This retains the length
// of every working face, the original stairs and the landing-to-door distances.
export function surveyHarbor(source,seed,version=4){
  const {rand,family}=harborDraw(seed);
  const trade=portTrade(seed,family),shipwright=tradeDraw(seed);
  const geography=coastalGeography(source,family,seed);
  const profiles=[geography.hand<0?[-21,29,12,1,-25,-41]:[48,29,12,1,8,22],[84,53,17,-16,-50,-82],[39,30,1,-18,-48,-66]];
  const tilt=(rand()-.5)*16;
  const angles=profiles[family].map((a,i)=>i>=1&&i<=3?source.wards[i][4]+tilt:a+(rand()-.5)*(family===1?15:31));
  // The inner three working faces share a pilotage basin. Pivot that basin as
  // one unit; the outer capes can then turn without narrowing its three lanes.
  // A deep inward hinge needs ground between its two rear pavements. Limit
  // the inset and open a small connector in front of its shared upper block.
  angles[0]=Math.max(angles[0],angles[1]-32);
  angles[4]=Math.min(angles[4],angles[3]+32);
  angles[5]=Math.min(angles[5],angles[4]+32);
  const old=source.wards,wards=old.map((w,i)=>[...w.slice(0,4),angles[i]]);
  wards[5][0]='守望岬军港';
  const joints=old.slice(1).map((w,i)=>{
    const a=waterfrontPoint(old[i],18,0),b=waterfrontPoint(w,-18,0);
    return [(a[0]+b[0])/2,(a[1]+b[1])/2];
  });
  function rigid(i,x,z){return waterfrontPoint(wards[i],...local(old[i],x,z));}
  for(const i of [1,0,3,4,5]){
    const neighbor=i<2?i+1:i-1,[x,z]=joints[Math.min(i,neighbor)];
    const a=rigid(neighbor,x,z),b=rigid(i,x,z);
    const j=Math.min(i,neighbor),bend=(angles[j+1]-angles[j])*radians;
    const inset=Math.max(0,2*32.1*Math.sin(bend/2));
    const bearing=(angles[j+1]+angles[j])*radians/2,side=i<neighbor?-1:1;
    wards[i][2]+=a[0]-b[0]+side*inset*Math.cos(bearing);
    wards[i][3]-=a[1]-b[1]-side*inset*Math.sin(bearing);
  }
  // Evaluate the shared rigid quays once. The river opens the selected
  // joint in the quay line, carrying the districts on its banks apart.
  const frames=old.map((w,i)=>{
    const a=w[4]*radians,b=(wards[i][4]-w[4])*radians;
    const facing=wards[i][4]*radians;
    return {nx:-Math.sin(facing),nz:-Math.cos(facing),c:Math.cos(a),s:Math.sin(a),cb:Math.cos(b),sb:Math.sin(b),x:w[2],z:-w[3],tx:wards[i][2],tz:-wards[i][3]};
  });
  for(let i=0;i<6;i++)wards[i][2]+=geography.bankOffset(0,0,i<=geography.joint?-1:1);
  function interiorMap(x,z,side){
    if(side==null)side=family===2&&x<geography.riverX(z)?-1:1;
    let dx=0,dz=0,sum=0;
    for(const f of frames){
      const px=x-f.x,pz=z-f.z,u=px*f.c-pz*f.s,v=-px*f.s-pz*f.c;
      const along=Math.max(0,Math.abs(u)-13),across=Math.max(0,-v-2,v-22);
      const weight=1/(1+(along*along+across*across)/25)**2;
      // Set back the countryside behind the wider upper terrace. The
      // first two building rows, gardens and farmhouses keep their scale.
      const setback=8*Math.max(0,Math.min(1,(v-23.7)/2.3));
      dx+=(f.tx+px*f.cb+pz*f.sb+setback*f.nx-x)*weight;
      dz+=(f.tz-px*f.sb+pz*f.cb+setback*f.nz-z)*weight;sum+=weight;
    }
    const fade=Math.min(1,220/Math.max(1,Math.abs(x),Math.abs(z)));
    return [x+dx/sum*fade+geography.bankOffset(x,z,side),z+dz/sum*fade];
  }
  function originalLand(x,z,side){
    const edge=Math.max(geography.rear[0][0],Math.min(geography.rear.at(-1)[0],x));
    if(edge===x)return interiorMap(x,z,side);
    const edgeZ=-geography.rearHeight(edge)-geography.inland(x,z),anchor=interiorMap(edge,edgeZ,side);
    const decay=Math.exp(-Math.abs(x-edge)/72);
    return [x+(anchor[0]-edge)*decay,z+(anchor[1]-edgeZ)*decay];
  }
  // Lay the mainland out in continuous inland strips. Blending six rigid
  // rotations per vertex used to fold strips back over each other behind the
  // outer wards, leaving dark slivers even on an otherwise empty beach.
  const ends=[geography.rear[0][0],...joints.map((_,i)=>(geography.rear[i*2+1][0]+geography.rear[i*2+2][0])/2),geography.rear.at(-1)[0]];
  const backKnots=[-930,-540,-310,-225,-150,-116,...ends,118,153,229,317,492,930];
  const back=backKnots.map(x=>{
    const z=-geography.rearHeight(x),p=originalLand(x,z,1);
    // Apply the river split once, after interpolating the intact mainland.
    if(family===2)p[0]-=geography.bankOffset(x,z,1);
    return p;
  });
  function rearPoint(x){
    let lo=0,hi=backKnots.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(backKnots[mid]<x)lo=mid;else hi=mid;}
    const t=(x-backKnots[lo])/(backKnots[hi]-backKnots[lo]);
    return back[lo].map((v,k)=>v+(back[hi][k]-v)*t);
  }
  const riverHead=rearPoint(geography.head[0]);
  function map(x,z,side){
    const depth=geography.inland(x,z);
    if(depth<=-5)return originalLand(x,z,side);
    const [u,edge]=rearPoint(x),v=edge-depth;
    const sign=side??(x<geography.riverX(z)?-1:1);
    const riverZ=geography.head[1]+v-riverHead[1];
    const mapped=[u+geography.bankOffset(x,riverZ,sign),v];
    if(depth>=0)return mapped;
    const old=originalLand(x,z,side),weight=1+depth/5;
    return old.map((n,k)=>n+(mapped[k]-n)*weight);
  }
  // The cargo and passenger lanes share the surveyed inner basin. The pilot
  // boats and patrols start beyond the capes, leaving a sheltered roadstead
  // on either side of the main approach for ships waiting for a berth.
  const outerDistance=[46,41,32][family]+rand()*4;
  const stations={2:[-outerDistance-8,15],34:[-outerDistance,11],
    7:[outerDistance+9,18],31:[outerDistance,53]};
  function seaPoint(x,z,service){
    const [dx,dz]=stations[service]??[0,0];
    let spread=0;
    if(family===0){
      const t=Math.max(0,Math.min(1,(z-7)/60)),fade=1-Math.max(0,Math.min(1,(z-170)/230));
      const offsets={2:-19,34:-16,13:-4,11:-geography.hand*10,25:5,31:16,7:21};
      spread=(offsets[service]??0)*t*t*(3-2*t)*fade;
    }
    const point=rigid(2,x+dx+spread,z+dz);
    if(stations[service])point[1]+=52;
    if(family===2){
      const station=({2:0,34:0,13:1,11:2,25:3,31:5,7:5})[service];
      const side=(station==null?x>geography.mouth[0]:station>geography.joint)?1:-1;
      point[0]+=(side-(2>geography.joint?1:-1))*geography.bankOffset(0,0,1);
    }
    return point;
  }
  const shore=surveyShoreline({wards,geography,map,version,seed,primary:trade.freight});
  geography.fitUplands(shore.land);
  const addresses=new Map();
  for(let w=0;w<6;w++){
    const back=source.items.filter(r=>r.ward===w&&r.plan&&r.slot>=5);
    shuffled(back,hash(seed+':upper street:'+w)).forEach((r,i)=>addresses.set(r.id,back[i]));
  }
  // Commission at most one extra copy of a merchant's preferred design.
  const secondCopies=new Set();
  const items=source.items.map(row=>{
    const r={...row},address=addresses.get(r.id)??row;
    fitTrade(r,source.items,trade,shipwright,secondCopies);
    let [x,y,z]=address.position;
    if([191,192,193].includes(r.id)){
      const layout={191:[-5,1.7],192:[-1.4,1.9],193:[-5,1.7]};
      [x,z]=waterfrontPoint(old[0],...layout[r.id]);
    }
    const p=r.hull?seaPoint(x,z,r.service):rigid(r.ward,x,z);
    r.position=[p[0],y,p[1]];
    r.heading=address.heading+(r.hull?tilt:wards[r.ward][4]-old[r.ward][4]);
    if([191,193].includes(r.id))r.heading=wards[0][4]+90;
    if(r.route){
      const ward=r.berthWard;
      const adjust=([a,b])=>seaPoint(a,b,r.service);
      r.route=row.route.map(adjust);r.approach=row.approach.map(adjust);
      if(ward!=null)r.berthHeading=wards[ward][4];
    }
    return r;
  });
  const terminals=surveyCapeDocks(shore,items,wards,trade);
  chartSquadron(items,terminals);
  for(const ship of items.filter(r=>r.route)){
    // Work the berth, or wait at the inshore anchorage if this is a patrol.
    if(ship.berthWard!=null){
      // Preserve the spacing between ships sharing a single landing.
      ship.dwell*=2.8;ship.away*=2.8;ship.cruise/=2.8;
    }else ship.dwell=18;
  }
  const islands=placeAnchoredShips(items,wards,local,rand,geography,seed,terminals);
  if(family===2)islands.push(...riverBars(map,geography,seed));
  if(version>=2)chartWaterfronts(shore,items,terminals,trade,seed,islands);
  const survey={wards,items,shore,terminals,upperStreet:upperStreetBuildings(items,wards,seed,trade),map:shore.land,rigid,local:(i,x,z)=>local(wards[i],x,z),oldLocal:(i,x,z)=>local(old[i],x,z),
    geography,islands,name:geography.name};
  if(version>=4){refitWorkshops(terminals,seed);refitPortArchitecture(survey,seed);}
  if(version===3)survey.workshops=chartWorkshops(survey,Math.round(harborConstruction(survey,seed).length*.30),seed);
  return survey;
}

export function harborConstruction(data,seed){
  const lots=[],owned=new Set(),byId=new Map(data.items.map(r=>[r.id,r]));
  function add(name,ids,ward){
    const members=ids.filter(id=>!owned.has(id));if(!members.length)return;
    members.forEach(id=>owned.add(id));lots.push({name,members,ward});
  }
  add('港犬',[0],3);
  add('红篷旅客长埠',[195,194,196],3);
  add(byId.get(25).name,[25],3);
  add('客船票亭',[72,143],3);
  add('行李寄存栈',[76,146],3);
  add('领航旗楼深水码头',[197],2);
  add('商栈卸货石埠',[189,188,190],1);
  add('商栈收货仓',[54,55,134],1);
  add('酒桶沿岸船',[13],1);
  add(byId.get(11).name,[11],2);
  add('龙骨船台与吊桅工位',[191,192,193,125,127,129,161,162,163,164],0);
  // Reserve quay projects for successive waves of growth. The flagship
  // commissions after its supply fittings and berth are ready.
  const [merchant,navy]=data.terminals.docks,repair=data.terminals.workyard;
  const reserved=new Set(data.terminals.basins.flatMap(d=>d.berths.map(r=>r.id)));
  for(const id of [2,5,9])reserved.add(id);
  const projects=[
    [merchant.apron,merchant.arms[0],merchant.berths[0]],
    [navy.apron,navy.arms[0],navy.berths[1]],
    repair?[...repair.rows,...repair.berths]:[],
    [merchant.arms[1],...merchant.rows.slice(3,8),merchant.berths[1],merchant.berths[2]],
    [navy.arms[1],...navy.rows.slice(3,7),navy.berths[2]],
    [byId.get(2),byId.get(5),byId.get(9)],
    [...merchant.rows.slice(8),merchant.berths[3]],
    [...navy.rows.slice(7),navy.berths[3],navy.berths[0]]
  ];
  // Goods, racks and working fittings arrive with the workshop that uses them.
  // Keep the rear handling apron free behind the launchway, goods warehouse,
  // deepwater berth, passenger ticket office, sail loft and customs gate.
  const service=[191,55,197,72,82,93];
  const clearances=service.map((id,w)=>{
    const r=byId.get(id),[u]=data.local(w,r.position[0],r.position[2]);
    const served=data.items.filter(ship=>ship.berthWard===w);
    const width=Math.max(2.4,...served.map(ship=>ship.beam*.72));
    return {u,width};
  });
  const secondary=new Set();
  for(const r of data.items.filter(r=>r.plan&&r.slot>=5&&![69,76,92,99].includes(r.id))){
    const apron=clearances[r.ward],[u]=data.local(r.ward,r.position[0],r.position[2]);
    if(Math.abs(u-apron.u)<apron.width+r.size[0]*.5)secondary.add(r.id);
  }
  const tenants=new Map();
  for(const r of data.items.filter(r=>r.id>=125&&r.id<=184)){
    if(owned.has(r.id))continue;
    const choices=data.items.filter(b=>b.plan&&b.ward===r.ward&&!owned.has(b.id)&&!secondary.has(b.id));
    choices.sort((a,b)=>Math.hypot(a.position[0]-r.position[0],a.position[2]-r.position[2])-Math.hypot(b.position[0]-r.position[0],b.position[2]-r.position[2]));
    const host=choices[0].id;if(!tenants.has(host))tenants.set(host,[]);tenants.get(host).push(r.id);
  }
  const candidates=shuffled(data.items.filter(r=>r.hull||r.plan||r.id>=185),hash('port order/'+seed));
  // Fit ships to their existing anchorage or scheduled berth. Work ships and
  // trade facilities precede the remaining back street and ceremonial fleet.
  candidates.sort((a,b)=>rank(a)-rank(b));
  function rank(r){return r.route?0:r.id>=185||r.plan&&r.slot<4?1:r.hull&&r.group!=='战船'?2:3;}
  for(const r of candidates){
    if(secondary.has(r.id)||reserved.has(r.id))continue;
    add(r.name,[r.id,...(tenants.get(r.id)??[])],r.ward);
  }
  // Open the new frontage only after its own upper street has been built.
  for(const r of shuffled(data.upperStreet,hash('upper street construction/'+seed))){
    const host=lots.findLastIndex(l=>l.ward===r.ward&&l.members.some(id=>byId.get(id)?.plan));
    lots.splice(host+1,0,{name:r.name,members:[r.id],ward:r.ward});
  }
  const base=lots.length;
  const phases=[.11,.16,.24,.35,.47,.59,.76,1];
  for(let i=projects.length-1;i>=0;i--){
    const jobs=projects[i].map(r=>({name:r.name,members:[r.id],ward:r.mooring?data.terminals.basins[r.mooring.terminal].ward:r.ward}));
    lots.splice(Math.ceil(base*phases[i]),0,...jobs);
  }
  const order=waterfrontConstruction(lots,data.terminals,seed);
  if(data.workshops)order.splice(-1,0,...data.workshops.map(r=>({name:r.name,members:[r.id],ward:r.ward,constructionKind:r.constructionKind})));
  return order;
}
