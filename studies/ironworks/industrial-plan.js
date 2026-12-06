import {extendWorks,refitWorks} from './works-infill.js';
import footprints from './footprints.json' with {type:'json'};
import {roadAlignment} from './road-alignment.js';
import {regionalServices} from './region-traffic.js';
import {surveyRiver} from './river-survey.js';
import region from './region.json' with {type:'json'};
import catalog from './catalog.json' with {type:'json'};
import {roadsideWorks,mappedParcel,overlaps,fitTerminals,fitStreetFrontages,plantValley,planCentralWorks} from './factory-estates.js';
import {circuit,fairRailAlignment,mineralApproach,mineralBedSurvey,surveyCityTrains} from './rail-circuits.js';
import {connectRailways} from './rail-links.js';
import {timetable} from './timetable.js';
import {fitTracksideBuildings} from './rail-clearance.js';
import {districtStreets} from './district-streets.js';
import {motorKeys,surveyWaterAndTram} from './services.js';
import {industrialTopology,industrialLayouts,mixIndustry,surveyProcessDistricts,worksClearance,surveyedGround} from './process-districts.js';
export {industrialTopology,industrialLayouts};

const industries=[
  {key:'coal_washery',name:'阶梯洗煤楼',town:'洗煤矿区',stockName:'袋装精煤',detail:'煤从筛分楼经斜栈桥送入装车场。',partners:['mine_head','coal_bunker','north_boiler','sacks','coal_conveyor','beam_engine']},
  {key:'spinning_block',name:'纺纱大楼',town:'纺织工场',detail:'四层连续采光窗连接端部水塔，原棉从厂前线入库。',partners:['cotton_mill','north_boiler','pattern_shop','bales','loom','winder']},
  {key:'cooling_tower',name:'木格冷却塔',town:'河谷电业厂',detail:'百叶塔身架在蓄水池上，与汽轮机房组成循环冷却场。',partners:['electric_hall','switchyard','canal_pump','transformer','dynamo','alternator']},
  {key:'glass_cone',name:'锥形玻璃窑',town:'玻璃窑场',detail:'环形工作口围绕砖窑分布，窑顶收束成排烟口。',partners:['pattern_shop','grain_silos','works_hall','glasscase','limekiln','press']},
  {key:'erecting_shop',name:'三跨机车总装厂',town:'机车制造厂',detail:'高跨装配车间与两侧低跨共用端部出车门。',partners:['forge_bay','works_hall','boiler_island','beams','drop_hammer','blooming']},
  {key:'coke_ovens',name:'连排焦炉',town:'焦化联营厂',detail:'炉顶集气总管贯通十二个炉室，煤气送往储气柜。',partners:['gasholder','gas_retort','boiler_island','coke','scrubber','tar']},
];
const yardPaths=[
    [-40,-4.85,-18,-4.85],[-8,-4,-2,-4],[28,-5,29,10],[28,17,25,18],
    [-53,32.5,-35,32.5],[-8,42.5,4,42.5],[-20,43,-31,43],[-3,1,1,1],
    [30,3,32,-1],[-30,-4.1,-36,-4.1],[20,32,12,32],[-16,53,-29,53],
    [65,7,70,7],[-60,0,-65,-2],[-12,31,0,31],[17,1,22,1],
  ];

const profiles=[
  ['西岭煤谷',0,5,-1,1,-21,31,-32],['双湾纺织城',1,2,1,-1,14,-18,12],
  ['冷却塔工业带',2,4,-1,-1,-12,-25,21],['北岸玻璃城',3,1,1,1,22,-14,23],
  ['机车制造河谷',4,0,1,-1,-25,18,-20],['焦炉联合厂区',5,3,-1,1,8,-34,13],
];
function hash(n){
  n=Math.imul(n^(n>>>16),0x21f0aaad);n=Math.imul(n^(n>>>15),0x735a2d97);return (n^(n>>>15))>>>0;
}
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
export const industrialFamily=seed=>hash(seed) % profiles.length;
export const industrialPlanVersion=7;
export function surveyIndustry(seed,version=industrialPlanVersion){
  const keepV7Plots=version>=7;
  let state=seed>>>0;
  const rnd=()=>hash(state=(state+0x9e3779b9)>>>0)/4294967296;
  const range=(lo,hi)=>lo+(hi-lo)*rnd();
  const family=industrialFamily(seed);
  const [historicName,westType,legacyEast,legacyWestBank,legacyEastBank,bearing,westShift,eastShift]=profiles[family];
  const topology=industrialTopology(seed),modern=version>=2;
  const eastern=(westType+1+mixIndustry(seed^0x7d6841cd)%5)%6;
  const eastType=modern?eastern:legacyEast;
  const banks=[[1,1],[-1,1],[-1,-1],[1,-1]][topology];
  const [westBank,eastBank]=modern?banks:[legacyWestBank,legacyEastBank];
  const name=modern?historicName+' · '+industrialLayouts[topology].name:historicName;
  const [upstream,downriver,westReach,eastReach,stationShift,workersShift]=[
    [54,28,-48,24,-53,-15],[-49,42,30,-50,-13,-63],[18,-56,59,37,-78,-28],[-52,-48,-52,-32,-32,-75]
  ][topology];
  const basin=modern?mixIndustry(seed^0xfd3a8c11)%6:family;
  const downstream=range(-38,42),residentialShift=range(-27,26);
  const compassBearings=[-152,-108,-62,-22,22,66,112,156];
  const angle=version>=6
    ?(compassBearings[mixIndustry(seed^0x3a91e5b7)%compassBearings.length]+range(-14,14))*Math.PI/180
    :(bearing+range(-5,5))*Math.PI/180;
  const biome=version>=6?mixIndustry(seed^0x91c4b23f)%6:0;
  const shifts=[westShift+range(-15,15),eastShift+range(-15,15)];
  const spreads=[range(12,24),range(14,27)],river=range(-39,42);
  let landState=hash(seed^0xc718120d);
  const riverSurvey=surveyRiver(basin,()=>hash(landState=(landState+0x9e3779b9)>>>0)/4294967296,version>=6);
  // Keep each original yard rigid; bend the inter-district corridors between them.
  function map(x,y){
    const west=smooth((-x-160)/84),east=smooth((x-153)/42);
    const water=smooth((y-85)/65)*(1-smooth((Math.abs(x-70)-35)/110));
    const south=smooth((-y-56)/40)*(1-smooth((Math.abs(x-55)-50)/130));
    const terraces=smooth((Math.abs(y)-89)/32)*(1-smooth((Math.abs(x+115)-32)/70));
    let px=x+riverSurvey.displace(x,y)-spreads[0]*west+spreads[1]*east+river*water+downstream*south+residentialShift*terraces;
    let py=y+shifts[0]*west+shifts[1]*east;
    if(modern){
      // Keep the old central passenger/shunting track rigid. Outlying districts
      // occupy longer or shorter reaches of their own bank, with separate axes.
      const north=smooth((y-77)/68),lower=smooth((-y-73)/86);
      px+=north*upstream+lower*downriver;
      // Translate the operating station, civic frontage and workers' terraces
      // together with their approach tracks; the working waterway keeps its gauge.
      const urban=smooth((x+320)/200)*(1-smooth((x+5)/43));
      const station=smooth((-y-15)/8),workers=smooth((y-32)/9);
      px+=urban*(station*stationShift+workers*workersShift);
      py+=(west*westReach+east*eastReach)*(1-smooth((-y-154)/58));
      if(topology===3){
        // Excavated working basin on the western bank of the lower lock.
        const width=42*smooth((-y-210)/50)*smooth((y+366)/39);
        const axis=48,d=x-axis,shore=smooth((9.7-d)/19.4);
        px-=width*shore*(1-smooth((-d-16)/215));
      }
    }
    return [px,py];
  }
  // Fit the station approach inside its original district after allocating lots.
  // Keep the roads, trains, platforms and passengers on the same ground survey.
  function stationApproach(x,y){
    const p=map(x,y);
    if(x>=-21||x<=-208||y>=18||y<=-73)return p;
    const west=smooth((x+208)/44),south=smooth((y+73)/19);
    const original=smooth((x+320)/200),approach=smooth((x+150)/129);
    p[0]+=(approach-original)*stationShift*west*south*smooth((-y-15)/8);
    // The public road rounds the outside of the southern passenger loop.
    const margin=smooth((-x-129)/23)*smooth((x+200)/23)*smooth((y+64)/15);
    p[0]-=13*margin*(1-smooth((y+18)/36));
    p[1]-=8*margin*(1-smooth((y+38)/33));
    return p;
  }
  // Straight frontages must retain enough physical width for rigid buildings.
  // Warp the surrounding open land, while road furniture, paving and homes
  // inside each street use the same metre scale and the same bank offset.
  function stationGround(x,y){
    const approach=modern?stationApproach:map;
    const pos=approach(x,y);
    const street=smooth((y+97)/11)*smooth((-y-30)/5);
    const north=smooth((y-98)/16)*smooth((217-y)/15);
    const south=smooth((-y-98)/16)*smooth((y+231)/16);
    const outer=north+south;
    // Interpolate the spare open ground between four ordered survey stakes.
    // A narrow cross-fade here can reverse the street and fold its paving.
    function frontage(weight,start,left,right,end,scale,axis,project,anchorY=y){
      if(!weight||x<=start||x>=end)return;
      const a=project(start,y)[0],b=project(end,y)[0];
      const width=(right-left)*scale;
      const anchor=project(axis,anchorY);
      const leftEdge=Math.min(b-width-5,Math.max(a+5,anchor[0]+(left-axis)*scale));
      const rightEdge=leftEdge+width;
      let u=x;
      // Reserve the extra frontage of the corner tailor shop next to the flats.
      if(north&&x> -180&&x< -155)u-=4*(x< -163?(x+180)/17:(-155-x)/8);
      const target=u<left?a+(leftEdge-a)*(u-start)/(left-start):
        u<=right?leftEdge+(u-left)*scale:rightEdge+(b-rightEdge)*(u-right)/(end-right);
      pos[0]+=(target-pos[0])*weight;
      const interior=smooth((x-start)/(left-start))*smooth((end-x)/(end-right));
      pos[1]+=(y+anchor[1]-anchorY-pos[1])*weight*interior;
    }
    frontage(outer,-269,-201,-35,34,1.12,-115,map,y>0?158:-172);
    frontage(street,-236,-112,20,37,1.14,-21,approach);
    // Leave the canopy's full depth between the station roof and the track.
    pos[1]-=2.65*smooth((-y-28.7)/6.8)*smooth((y+47)/7)*smooth((x+44)/9)*smooth((-x-2)/7);
    return pos;
  }
  function pose(p,project=map){
    const [x,y]=project(p.x,p.y),[tx,ty]=project(p.x+.1*Math.cos(p.angle),p.y+.1*Math.sin(p.angle));
    return {...p,x,y,angle:Math.atan2(ty-y,tx-x)};
  }
  function unmap(x,y,guess=[x,y],project=map){
    let [u,v]=guess;
    for(let i=0;i<16;i++){
      const [px,py]=project(u,v),dx=x-px,dy=y-py;
      if(Math.hypot(dx,dy)<.000001)break;
      const a=project(u+.01,v),b=project(u,v+.01);
      const xx=(a[0]-px)*100,xy=(b[0]-px)*100,yx=(a[1]-py)*100,yy=(b[1]-py)*100;
      const det=xx*yy-xy*yx;if(Math.abs(det)<.000001)break;
      u+=(dx*yy-dy*xy)/det;v+=(dy*xx-dx*yx)/det;
    }
    return [u,v];
  }
  // Plan in survey metres. The rails, factory frontage and freight timetable
  // below all use the same projected points.
  const items=catalog.map(i=>({...i,places:[...i.places],wards:{...i.wards}}));
  const byKey=new Map(items.map(i=>[i.key,i]));
  // Staff the sixteen yard rounds with the same articulated citizens as the streets.
  yardPaths.forEach(([x,y,xx,yy],i)=>{
    const person=byKey.get(['mechanic','smith','moulder','electrician'][i%4]);
    const z=y>39&&y<60&&x<16?2.54:.17;
    (person.workRoutes??={})[person.places.length]=[[x,y,z],[xx,yy,z]];
    person.places.push([x,y,z,0]);
  });

  const yards=[];
  function register(type,ward){
    const industry=industries[type];
    if(byKey.has(industry.key))return;
    const item={key:industry.key,id:catalog.length+1+type,name:industry.name,group:'工矿',detail:industry.detail,ward,places:[],wards:{}};
    items.push(item);byKey.set(item.key,item);
  }
  function place(key,x,y,heading,ward){
    const item=byKey.get(key);
    const index=item.places.length;item.wards[index]=ward;
    item.places.push([x,y,0,heading]);
    return key+'/'+index;
  }
  // Refit the central works and their suppliers before adding outlying estates.
  // Every replacement occupies its predecessor's measured pad. Machines,
  // materials and halls all come from the same production chain.
  const primary=industries[westType];
  register(westType,primary.town);
  const [hall,bulk,utility,stock,machine,work]=primary.partners;
  if(primary.stockName)byKey.get(stock).name=primary.stockName;
  const feeder=['coal_conveyor','cotton_mill','switchyard','limekiln','pattern_shop','gas_retort'][westType];
  const replacements=new Map([
    ['works_hall',primary.key],['cotton_mill',feeder],['forge_bay',hall],
    ['blast_furnace','blast_furnace'],['gasholder',bulk],['boiler_island',utility],
    ['converter',machine],['drop_hammer',work],['blooming',machine],
    ['planer',work],['lathe',machine],['skip_lift','skip_lift'],
    ['ore',stock],['ingots',stock],['beams',stock],['coke',stock],
  ]);
  const surveyedSites=items.map(item=>({item,places:item.places,wards:item.wards}));
  const centralRoles=[];
  for(const {item} of surveyedSites){if(replacements.has(item.key)){item.places=[];item.wards={};}}
  for(const {item,places,wards} of surveyedSites.filter(({item})=>replacements.has(item.key))){
    places.forEach(([x,y,z,heading,scale=1],i)=>{
      const refit=Math.abs(x)<154&&Math.abs(y)<65,key=refit?replacements.get(item.key):item.key;
      const host=byKey.get(key),index=host.places.length;
      const fit=key===item.key?1:Math.min(1.12,...footprints[key].map((v,j)=>Math.abs(footprints[item.key][j]/v)));
      host.wards[index]=refit?'中央'+primary.town:wards[i]??item.ward;
      host.places.push([x,y,z,heading,scale*fit]);
      if(refit)centralRoles.push({id:key+'/'+index,site:item.key,x,y});
    });
  }
  const shipment=byKey.get('steel_consignment');
  shipment.name='外运'+byKey.get(stock).name;
  shipment.detail='在东原装车场装上跨区货车，运抵河口仓储港，卸货后等候返程。';
  const coreHall=centralRoles.find(r=>r.site==='works_hall').id;
  const surveyedCounts=Object.fromEntries(items.map(item=>[item.key,item.places.length]));
  function terminal(side,bank,type){
    const [x0,y0,z0]=region.rail.points.at(side<0?0:-1);
    const outer=side*(side<0?range(380,393):range(332,351));
    const endX=side*(side<0?range(231,237):range(172,184));
    const trackY=bank>0?range(153,164):range(-123,-92);
    const facing=bank>0?0:180;
    const innerType=(type+1+Math.floor(rnd()*5))%6;
    const left=side<0;
    const centers=[outer-side*45,endX+side*25];
    const siteTypes=[type,innerType];
    for(const [n,x] of centers.entries()){
      const industry=industries[siteTypes[n]],ward=(left?'西':'东')+industry.town;
      register(siteTypes[n],ward);
      const mirror=rnd()<.5?-1:1;
      const parts=[];
      const add=(key,u,v,rot=0)=>{
        parts.push(place(key,x+mirror*u,trackY+bank*v,facing+rot,ward));
      };
      const [hall,bulk,utility,stock,machine,work]=industry.partners;
      // Paired towers/cones form a battery; long halls take a single bay.
      const twin=[2,3].includes(siteTypes[n]),width=left?72:70;
      if(twin){add(industry.key,-18,34);add(industry.key,4,34);}
      else add(industry.key,-8,34);
      add(hall,-17,12);add(bulk,16,13);
      add(utility,-12,54);add(stock,15,52);add(machine,25,36);add(work,25,54);
      if(rnd()>.35)add('freight_canopy',20,63);
      const [cx,cy]=map(x,trackY+bank*32);
      yards.push({name:ward,x,y:trackY,bank,width,parts,center:[cx,cy],side,type:siteTypes[n]});
    }
    // The terminal approach either runs along the valley rim or cuts the open
    // foreland diagonally, with enough headroom beyond each loading platform.
    const reach=Math.abs(trackY-y0),r=Math.min(range(17,24),reach*.49);
    const skew=range(-11,13),via=[[x0,y0],[outer-side*r,y0]];
    for(let i=1;i<=24;i++){
      const a=i*Math.PI/48;via.push([outer-side*r+side*r*Math.sin(a),y0+bank*r*(1-Math.cos(a))]);
    }
    const run=reach-2*r;
    for(let i=1;i<=Math.ceil(run/3);i++){
      const t=i/Math.ceil(run/3);
      via.push([outer+(run>70?skew*Math.sin(Math.PI*t)**2:0),y0+bank*(r+run*t)]);
    }
    for(let i=1;i<=24;i++){
      const a=i*Math.PI/48;via.push([outer-side*r*(1-Math.cos(a)),trackY-bank*r+bank*r*Math.sin(a)]);
    }
    via.push([endX,trackY]);
    const path=densify(via,2);
    let distance=0;const points=path.map(([x,y],i)=>{
      if(i)distance+=Math.hypot(x-path[i-1][0],y-path[i-1][1]);
      return [...map(x,y),z0+(.76-z0)*smooth(distance/(Math.abs(trackY-y0)+44))];
    });
    const [ex,ey,ez]=points.at(-1);
    const prev=points.at(-2),heading=Math.atan2(ey-prev[1],ex-prev[0]);
    const turn=balloon(0,0,1,-bank*(-side),ez,range(11.7,14)).map(([u,v,z])=>
      [ex+u*Math.cos(heading)-v*Math.sin(heading),ey+u*Math.sin(heading)+v*Math.cos(heading),z]);
    return {points,turn,end:points.at(-1),stop:yards.at(-1).name};
  }
  const west=terminal(-1,westBank,westType),east=terminal(1,eastBank,eastType);
  const mineralChart=densify(region.rail.points,2);
  const surveyedTrunk=mineralChart.map(([x,y,z])=>[...map(x,y),z]);
  const chart=surveyedTrunk.map((p,i)=>[...p,mineralChart[i][0]]);
  const alignment=fairRailAlignment(chart);
  const original=alignment.map(p=>p.slice(0,3));
  const points=[...west.points.slice(1).reverse(),...original,...east.points.slice(1)];
  const stops=[west.stop,'西岭收料台','中央'+primary.town+'收发台','东原卸料台',east.stop];
  const distances=[0];for(let i=1;i<points.length;i++)distances.push(distances[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  const nearest=(x,y)=>points.reduce((best,p,i)=>Math.hypot(p[0]-x,p[1]-y)<Math.hypot(points[best][0]-x,points[best][1]-y)?i:best,0);
  const calls=[26,...[[-285,100],[-12,82],[244,126]].map(p=>distances[nearest(...map(...p))]),distances.at(-1)-26];
  const turns=[west.turn,east.turn],track=circuit({points,turns});
  const schedule=timetable([...calls,...calls.slice(1,-1).reverse().map(track.inbound),track.length+calls[0]],7.4,6,2.9);
  const stationNames=[...stops,...stops.slice(1,-1).reverse(),stops[0]];
  function mineralPose(time,behind=0){
    const s=schedule.at(time),lap=Math.floor(time/schedule.duration);
    return {...track.sample(lap*track.length+s.distance-behind),from:stationNames[s.index],to:stationNames[s.index+1],stopped:s.stopped,eta:s.eta};
  }
  const trains=surveyCityTrains(stationGround,!modern);
  // v7 assigned building types and construction steps against the former
  // connecting tracks. Replay those reservations before fitting the live loops.
  const reservedTrunk=keepV7Plots?fairRailAlignment(chart,14).map(p=>p.slice(0,3)):null;
  const reservedMineral=keepV7Plots?[
    ...mineralApproach(reservedTrunk[0],reservedTrunk[1],west.end,-1).slice(1).reverse(),
    ...reservedTrunk,...mineralApproach(reservedTrunk.at(-1),reservedTrunk.at(-2),east.end,1).slice(1)
  ]:null;
  const formerRail=keepV7Plots?{points:reservedMineral,trunk:reservedTrunk,turns:[]}:null;
  const routes=keepV7Plots?[reservedMineral]:[west.points,east.points,...turns,surveyedTrunk];
  const connections=fitTerminals(items,yards,map,pose,routes);
  const estates=roadsideWorks(items,industries,westType,eastType,rnd,register,place,map,pose,routes,connections);
  const pads=[...yards,...estates].flatMap(y=>y.parts.map(id=>{
    const [key,index]=id.split('/');return mappedParcel(key,byKey.get(key).places[index],pose);
  }));
  const trees=byKey.get('tree'),kept=[],wards={};
  trees.places.forEach((p,i)=>{
    if(pads.some(q=>overlaps(mappedParcel('tree',p,pose),q,1)))return;
    wards[kept.length]=trees.wards[i]??trees.ward;kept.push(p);
  });trees.places=kept;trees.wards=wards;
  plantValley(items,map,pose,routes,connections,estates,rnd,version>=6?{river:riverSurvey,clearance:worksClearance,baseGround:surveyedGround}:null);
  const mineralEngine=['SaddleTank','Fireless','Locomotive','Fireless','SaddleTank','Locomotive'][westType];
  const rail={points,turns,mineralEngine,extensions:[west.points,east.points],trunk:original,mineralPose,stops,cargo:stock,cargoName:byKey.get(stock).name,period:schedule.duration};
  rail.bedSurvey=mineralBedSurvey(mineralChart,alignment);
  const plan={name,family,seed,version,angle,biome,map,unmap,pose,river:riverSurvey,items,yards,estates,rail,connections,surveyedCounts,coreHall,centralRoles};
  if(modern){
    plan.modules=planCentralWorks(keepV7Plots?{...plan,rail:formerRail}:plan,topology);
    const gate=plan.modules.hall.road[0],street=plan.modules.hall.road[1];
    const front=Math.hypot(street[0]-gate[0],street[1]-gate[1])||1;
    plan.camp=gate.map((v,j)=>v+(street[j]-v)*Math.min(.42,2.8/front));
    plan.process=surveyProcessDistricts(plan,industries,westType,eastType);
    // Retain each grove while clearing trees from newly commissioned factory pads.
    const trees=byKey.get('tree'),places=[],wards={};
    const pads=[...Object.values(plan.modules).map(m=>m.box),...plan.process.aprons.map(a=>a.box)];
    trees.places.forEach((p,i)=>{
      const box=mappedParcel('tree',p,pose);
      if(pads.some(pad=>overlaps(pad,box,1))||p[1]<-180&&plan.process.clearances.some(strip=>overlaps(strip,box,.4)))return;
      wards[places.length]=trees.wards[i];places.push(p);
    });trees.places=places;trees.wards=wards;
  }
  // Published v1 ledgers retain their original survey addresses. Both viewers
  // locate the physical lot by its stable construction step on the fitted street.
  if(!modern)plan.archivedAddress=map;
  plan.map=stationGround;
  plan.pose=p=>pose(p,stationGround);
  plan.unmap=(x,y,guess)=>unmap(x,y,guess,stationGround);
  plan.roads=region.edges.map(edge=>({...edge,...roadAlignment(edge.points,plan.map,([x,y])=>
    Math.abs(y-80)<4&&Math.abs(x-68)<18||Math.abs(y+152)<4&&Math.abs(x-48)<18)}));
  plan.transit=regionalServices(plan.roads,plan.map);
  plan.originalPlots=fitStreetFrontages(plan,routes);
  plan.localRoads=districtStreets(plan);
  plan.trains=trains;

  plan.waterAndTram=surveyWaterAndTram(stationGround);
  const extra=version===4?Math.round(industrialConstruction(plan).lots.length*.30):version>=6?64:0;
  const extend=extra?survey=>extendWorks(plan,extra,survey,version>=6):null;
  if(keepV7Plots){
    const formerTrains=surveyCityTrains(stationGround,false,true);
    const formerProcess={...plan.process,...plan.process.reservedTracks};
    const railLinks=connectRailways(formerTrains,formerRail,formerProcess);
    const priorSurvey={...plan,trains:formerTrains,rail:formerRail,process:formerProcess,railLinks};
    fitTracksideBuildings(priorSurvey,extend);
  }else{
    plan.railAdjusted=fitTracksideBuildings(plan,extend);
  }
  if(version>=5)refitWorks(plan);
  if(keepV7Plots)plan.railAdjusted=fitTracksideBuildings(plan);
  return plan;
}

function densify(points,spacing){
  const out=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/spacing);
    for(let j=0;j<n;j++)out.push(a.map((v,k)=>v+(b[k]-v)*j/n));
  }
  out.push(points.at(-1));return out;
}

function balloon(x,y,dir,side,z,r){
  const lead=r+8,out=[[x,y,z],[x+dir*lead,y,z]];
  for(let i=1;i<=54;i++){
    const a=-Math.PI/2+i*Math.PI*1.5/54;
    out.push([x+dir*(lead+r*Math.cos(a)),y+side*r*(1+Math.sin(a)),z]);
  }
  for(let i=1;i<=24;i++){
    const t=i/24,u=1-t;
    out.push([x+dir*((u**3+3*u*u*t)*(lead-r)+3*u*t*t*lead*.3),y+side*r*(u**3+3*u*u*t*.38),z]);
  }
  return out;
}

// Stage zero is the camp. Fixed vegetation and residents follow the land or their workplace.
export function industrialConstruction(plan){
  const lots=[{id:'dog',name:'工地看守犬'}],stage=new Map(),anchors=[];
  if(plan.camp)lots[0].worldSite={x:plan.camp[0],z:-plan.camp[1]};
  const keys=new Set(['工矿','城镇','商铺','住宅','水运','铁路']);
  const candidates=[
    ['rail-bridge','厂前正线桁架桥',48,-21,33],['mineral-bridge','北渠矿运铁桥',64,66,125],
    ['north-bridge','北渠公路桥',68,80,89],['estuary-bridge','河口公路桥',48,-152,99],
    ['works-quay','钢厂装卸码头',38,12,32],['estuary-quay','河口驳船码头',58,-125,85]
  ].map(([id,name,x,y,priority])=>({id,name,x,y,priority,structure:true}));
  const district=plan.process,districtParts=new Set(district?.parts);
  if(district?.barge.lock){
    const [x,y]=district.barge.lock.center,raw=plan.unmap(x,y,district.waterfront[0].raw);
    candidates.push({id:'process-lock',name:'内港双门船闸',x:raw[0],y:raw[1],worldSite:{x,z:-y,span:38},priority:121,structure:true,constructionKind:'dock',milestone:true});
  }
  if(district?.bridge.length){
    const [wx,wy]=district.bridge[Math.floor(district.bridge.length/2)];
    candidates.push({id:'process-bridge',name:'双岸工场铆接铁路桥',x:48,y:district.nodes.a[1],worldSite:{x:wx,z:-wy,span:Math.hypot(...district.bridge[0].slice(0,2).map((v,j)=>v-district.bridge.at(-1)[j]))},priority:106,structure:true,constructionKind:'bridge',milestone:true});
  }
  for(const item of plan.items){
    item.places.forEach(([x,y],index)=>{
      if(item.key==='tree'||item.group==='人物')return;
      const id=item.key+'/'+index;
      const terminal=plan.yards.find(yard=>yard.parts.includes(id));
      const structure=keys.has(item.group)&&!item.service;
      const [plannedX,plannedY]=plan.originalPlots.get(id)??[x,y];
      const radius=Math.hypot((plannedX+10)*.83,(plannedY-5));
      const tie=(hash(plan.seed^Math.imul(item.id+1,65537)^index)/4294967296)*8;
      // Bring utilities and their transport into service after the first workplaces.
      let priority=structure?radius*.54+tie:radius*.54+35+tie;
      if(item.service)priority+=115;
      if(item.key==='road_bridge')priority=39;
      if(item.service==='lighter'||item.service==='regional')priority+=45;
      if(terminal)priority=105+plan.yards.indexOf(terminal)*7+terminal.parts.indexOf(id)*1.2;
      if(plan.modules&&id===plan.coreHall)priority=0;
      const lot={id,name:item.styles?.[index]?.name??item.name,x,y,priority,structure};
      if(districtParts.has(id)){
        const work=district.works.indexOf(id);
        if(work>=0){lot.priority=40+work*20;lot.milestone=true;}
        if(item.key==='process_platform')lot.priority=62+index*26;
        if(item.key==='process_hoist')lot.priority=84+index*45;
        if(item.key==='process_quay'){lot.priority=92+index*12;lot.milestone=index===0;}
        lot.constructionKind=item.constructionKind;
        if(item.key==='process_shipment'){
          const [wx,wy]=district.stops.a.stock;lot.worldSite={x:wx,z:-wy};
        }
      }
      candidates.push(lot);
    });
  }
  // Local services open with their actual bridge, stop, quay or station. The trunk
  // railway retains its own construction step, and regional buses need the outer roads.
  const byId=new Map(candidates.map(c=>[c.id,c]));
  function commission(id,after,delay){
    byId.get(id).priority=Math.max(...after.map(dep=>byId.get(dep).priority))+delay;
  }
  for(const [index,key] of motorKeys.entries()){
    const workplaces={bus:'busstop',taxi:'central_station',mail_van:'post',baker_van:'bakehouse'};
    const prerequisites=['road_bridge/0',...(workplaces[key]?[workplaces[key]+'/0']:[])];
    commission(key+'/0',prerequisites,4+index*4.2);
  }
  commission('tram/0',['road_bridge/0','tram_island/0','tramstop/0','tram_pole/0'],3);
  commission('passenger/0',['rail-bridge','central_station/0','station_platform/0'],2);
  commission('passenger/1',['passenger/0','east_halt/0'],3);
  commission('tug/0',['works-quay'],9);
  commission('river_lighter/0',['estuary-quay'],8);
  commission('river_lighter/1',['estuary-quay','river_lighter/0'],36);
  commission('mailbags/0',['mail_van/0'],1);
  const consignments=plan.items.find(item=>item.key==='steel_consignment');
  consignments.places.slice(0,3).forEach((_,i)=>commission('steel_consignment/'+i,['district_lorry/'+i],.3));
  if(district){
    const prerequisites=[...district.works,...Object.values(district.stops).flatMap(s=>[s.platform,s.gantry].filter(Boolean)),...district.waterfront.map(p=>p.id)];
    if(district.bridge.length)prerequisites.push('process-bridge');
    const berthPrerequisites=district.waterfront.map(p=>p.id);
    if(district.barge.lock)berthPrerequisites.push('process-lock');
    commission(district.boatId,berthPrerequisites,3);
    commission(district.cargoId,prerequisites,2);
    commission(district.motorId,[district.cargoId],.5);
    byId.get(district.motorId).milestone=true;
  }
  const formerMax=Math.max(...candidates.map(lot=>lot.priority));
  const additions=new Set(plan.items.filter(item=>item.infill).map(item=>item.key));
  for(const lot of candidates)if(additions.has(lot.id.split('/')[0]))lot.priority=formerMax+1+lot.priority*.001;
  const lastPriority=Math.max(...candidates.map(lot=>lot.priority));
  const finalLorry=byId.get('district_lorry/3');
  byId.get('steel_consignment/3').priority=lastPriority+1;
  finalLorry.priority=lastPriority+2;finalLorry.name='河口外运货班';
  candidates.sort((a,b)=>a.priority-b.priority||a.id.localeCompare(b.id));
  for(const c of candidates){
    stage.set(c.id,lots.length);
    // These streets and residents already opened with the original workplaces.
    // A later infill workshop beside them must not postpone their appearance.
    if(c.structure&&!additions.has(c.id.split('/')[0]))anchors.push(c);
    lots.push(c);
  }
  function nearest(x,y){
    let best=Infinity,lot;
    for(const a of anchors){const d=(x-a.x)**2+(y-a.y)**2;if(d<best){best=d;lot=a;}}
    return stage.get(lot.id);
  }
  for(const item of plan.items)if(item.group==='人物')item.places.forEach(([x,y],i)=>{
    const transport={ride:({marketwife:'bus/0',commuter:'tram/0',rail_traveller:'passenger/0'})[item.key],
      districtRide:'district_bus/'+i,postclerk:'mail_van/0'}[item.service];
    stage.set(item.key+'/'+i,Math.max(nearest(x,y),transport?stage.get(transport):0));
  });
  return {lots,stage,nearest};
}
