import footprints from './footprints.json' with {type:'json'};
import {surveyRiver} from './river-survey.js';
import region from './region.json' with {type:'json'};
import catalog from './catalog.json' with {type:'json'};
import {roadsideWorks,mappedParcel,overlaps,fitTerminals,plantValley} from './factory-estates.js';
import {circuit} from './rail-circuits.js';
import {timetable} from './timetable.js';
import {motorKeys} from './services.js';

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
export function surveyIndustry(seed){
  let state=seed>>>0;
  const rnd=()=>hash(state=(state+0x9e3779b9)>>>0)/4294967296;
  const range=(lo,hi)=>lo+(hi-lo)*rnd();
  const family=industrialFamily(seed);
  const [name,westType,eastType,westBank,eastBank,bearing,westShift,eastShift]=profiles[family];
  const downstream=range(-38,42),residentialShift=range(-27,26);
  const angle=(bearing+range(-5,5))*Math.PI/180;
  const shifts=[westShift+range(-15,15),eastShift+range(-15,15)];
  const spreads=[range(12,24),range(14,27)],river=range(-39,42);
  let landState=hash(seed^0xc718120d);
  const riverSurvey=surveyRiver(family,()=>hash(landState=(landState+0x9e3779b9)>>>0)/4294967296);
  // Keep each original yard rigid; bend the inter-district corridors between them.
  function map(x,y){
    const west=smooth((-x-160)/84),east=smooth((x-153)/42);
    const water=smooth((y-85)/65)*(1-smooth((Math.abs(x-70)-35)/110));
    const south=smooth((-y-56)/40)*(1-smooth((Math.abs(x-55)-50)/130));
    const terraces=smooth((Math.abs(y)-89)/32)*(1-smooth((Math.abs(x+115)-32)/70));
    return [x+riverSurvey.displace(x,y)-spreads[0]*west+spreads[1]*east+river*water+downstream*south+residentialShift*terraces,y+shifts[0]*west+shifts[1]*east];
  }
  function pose(p){
    const [x,y]=map(p.x,p.y),[tx,ty]=map(p.x+.1*Math.cos(p.angle),p.y+.1*Math.sin(p.angle));
    return {...p,x,y,angle:Math.atan2(ty-y,tx-x)};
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
    // foreland diagonally. The loaded train reverses via a balloon at the mill.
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
    return {points,turn,stop:yards.at(-1).name};
  }
  const west=terminal(-1,westBank,westType),east=terminal(1,eastBank,eastType);
  const original=densify(region.rail.points,2).map(([x,y,z])=>[...map(x,y),z]);
  const points=[...west.points.slice(1).reverse(),...original,...east.points.slice(1)];
  const stops=[west.stop,'西岭收料台','中央'+primary.town+'收发台','东原卸料台',east.stop];
  const distances=[0];for(let i=1;i<points.length;i++)distances.push(distances[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  const nearest=(x,y)=>points.reduce((best,p,i)=>Math.hypot(p[0]-x,p[1]-y)<Math.hypot(points[best][0]-x,points[best][1]-y)?i:best,0);
  const calls=[26,...[[-285,100],[-12,82],[244,126]].map(p=>distances[nearest(...map(...p))]),distances.at(-1)-26];
  const turns=[west.turn,east.turn],track=circuit({points,turns});
  const schedule=timetable([...calls,...calls.slice(1,-1).reverse().map(track.inbound),track.length+calls[0]],7.4,6,2.9);
  const stationNames=[...stops,...stops.slice(1,-1).reverse(),stops[0]];
  function mineralPose(time,behind=0){
    const s=schedule.at(time);
    return {...track.sample(s.distance-behind),from:stationNames[s.index],to:stationNames[s.index+1],stopped:s.stopped,eta:s.eta};
  }
  const routes=[west.points,east.points,...turns,original];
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
  plantValley(items,map,pose,routes,connections,estates,rnd);
  const mineralEngine=['SaddleTank','Fireless','Locomotive','Fireless','SaddleTank','Locomotive'][westType];
  const rail={points,turns,mineralEngine,extensions:[west.points,east.points],mineralPose,stops,cargo:stock,cargoName:byKey.get(stock).name,period:schedule.duration};
  return {name,family,seed,angle,map,pose,river:riverSurvey,items,yards,estates,rail,connections,surveyedCounts,coreHall,centralRoles};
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
  const keys=new Set(['工矿','城镇','商铺','住宅','水运','铁路']);
  const candidates=[
    ['rail-bridge','厂前正线桁架桥',48,-21,33],['mineral-bridge','北渠矿运铁桥',64,66,125],
    ['north-bridge','北渠公路桥',68,80,89],['estuary-bridge','河口公路桥',48,-152,99],
    ['works-quay','钢厂装卸码头',38,12,32],['estuary-quay','河口驳船码头',58,-125,85]
  ].map(([id,name,x,y,priority])=>({id,name,x,y,priority,structure:true}));
  for(const item of plan.items){
    item.places.forEach(([x,y],index)=>{
      if(item.key==='tree'||item.group==='人物')return;
      const id=item.key+'/'+index;
      const terminal=plan.yards.find(yard=>yard.parts.includes(id));
      const structure=keys.has(item.group)&&!item.service;
      const radius=Math.hypot((x+10)*.83,(y-5));
      const tie=(hash(plan.seed^Math.imul(item.id+1,65537)^index)/4294967296)*8;
      // Bring utilities and their transport into service after the first workplaces.
      let priority=structure?radius*.54+tie:radius*.54+35+tie;
      if(item.service)priority+=115;
      if(item.key==='road_bridge')priority=39;
      if(item.service==='lighter'||item.service==='regional')priority+=45;
      if(terminal)priority=105+plan.yards.indexOf(terminal)*7+terminal.parts.indexOf(id)*1.2;
      candidates.push({id,name:item.name,x,y,priority,structure});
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
  const lastPriority=Math.max(...candidates.map(lot=>lot.priority));
  const finalLorry=byId.get('district_lorry/3');
  byId.get('steel_consignment/3').priority=lastPriority+1;
  finalLorry.priority=lastPriority+2;finalLorry.name='河口外运货班';
  candidates.sort((a,b)=>a.priority-b.priority||a.id.localeCompare(b.id));
  for(const c of candidates){
    stage.set(c.id,lots.length);if(c.structure)anchors.push(c);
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
