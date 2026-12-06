import {enrichDistricts,diversifySkyline} from './skyline-district.js';
import {farmSites} from './island-plan.js';
import {addCityLandmarks} from './city-landmark-plan.js';
import {planShoreWalk} from './shore-walk.js';
import {surveySeaboard,coastNames,islandPassage} from './coastal-survey.js';
import {metroDistricts,towerNames} from './metropolitan-districts.js';
import {homeStyles,urbanAlternatives,regionalHouseStyles,coastalThemes} from './residential-plan.js';
import {generator} from './mesh.js';
import {avenues,streets,southStreets,portAvenues,portStreets,lakeBlock} from './island-plan.js';
import {civicSites} from './civic.js';
import {approachSites} from './districts.js';
import {stops} from './transit.js';
import {modernSources} from '../era-growth/modern-sources.js';

const names=new Map(modernSources.map(asset=>[asset.id,asset.name]));

export const grids={island:[avenues,streets],south:[avenues,southStreets],port:[portAvenues,portStreets]};

function mix(seed){
  let x=seed>>>0;
  x=Math.imul(x^(x>>>16),0x21f0aaad);
  x=Math.imul(x^(x>>>15),0x735a2d97);
  return (x^(x>>>15))>>>0;
}
export const modernFamily=seed=>mix(seed)%coastNames.length;
const landmarkAddresses=new Map([['1,4','tidal'],['1,5','concert'],['6,3','broadcast'],['6,5','wheel']]);
const specialNames={tidal:'潮汐塔',concert:'滨海音乐厅',broadcast:'电视塔',wheel:'海滨摩天轮'};
function streetHomes(block){
  if(block.region==='south')return block.i<3?homeStyles.village:homeStyles.town;
  return block.j<2||block.i>4?homeStyles.villas:homeStyles.town;
}
const courtyardBuildings=['brickCourt','oceanFlats','workshopLofts','pavilionHotel','boulevardArcade','warehouseWedge'];
let approaches;

export function surveyModern(seed,busStops=[],version=6){
  const random=generator(mix(seed^0xcab5)),pick=a=>a[Math.floor(random()*a.length)];
  const family=modernFamily(seed),geography=surveySeaboard(family,random),shores=geography.shores;
  const lots=[],blocks=[],district=pick([[0,3],[4,3],[3,0],[5,4]]);
  const reserved=new Map(landmarkAddresses);
  const icons=[['1,4','6,3'],['6,3','1,5'],['1,5','1,4']][mix(seed^0x57)%3];
  reserved.delete(version>=3&&mix(seed^0x917)%4===0?'6,5':icons[0]);
  if(mix(seed^0xc8)%3===0)reserved.delete(icons[1]);
  let aquatics=false;
  const startI=pick([2,3,4,5]),startJ=pick([0,1,4,5]);
  const home=[(avenues[startI]+avenues[startI+1])/2,(streets[startJ]+streets[startJ+1])/2];
  const add=(id,name,rank,extra={})=>lots.push({id,name,rank,...extra});
  add('dog','海岬市的狗',-1);
  for(const [region,[xs,zs]] of Object.entries(grids)){
    for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
      const x=(xs[i]+xs[i+1])/2,z=(zs[j]+zs[j+1])/2,w=xs[i+1]-xs[i],d=zs[j+1]-zs[j];
      if(region==='island'&&lakeBlock(x,z))continue;
      const block={id:region+'-'+i+'-'+j,region,i,j,x,z,w,d};blocks.push(block);
      const distance=region==='island'?Math.hypot(x-home[0],z-home[1])*.39:
        region==='south'?55+Math.hypot(x+82,z-152)*.24:77+Math.hypot(x-202,z+62)*.28;
      const primary=region==='south'?civicSites.get(i+','+j):region==='island'?reserved.get(i+','+j):null;
      const founding=region==='island'&&startI===i&&startJ===j&&!primary;
      function parcel(kind,dx=0,dz=0,rank=distance+random()*15,variant=Math.floor(random()*32)){
        const id=primary===kind?kind:block.id+'/'+(block.count??0);
        block.count=(block.count??0)+1;
        const label=kind==='retail'?names.get('retail.'+variant):specialNames[kind]??names.get(kind);
        add(id,label??kind,rank,{kind,block,dx,dz,variant});
      }
      if(primary){parcel(primary,0,0,distance+(region==='island'?75:12));continue;}
      if(region==='port'){parcel('dockWorks');continue;}
      if(founding){
        const homes=[['orchardCottage','longhouse'],['gablePair','hipVilla'],['porchHouse','butterflyVilla']][family];
        const firstShops=[0,1,2,3,5,6,7];
        parcel(homes[mix(seed^0x1ef)%homes.length],-6,0,0);
        parcel('retail',7,0,6,firstShops[mix(seed^0x9a8)%firstShops.length]);continue;
      }
      if(region==='island'&&j===1){
        for(const dx of [-6.4,6.4])parcel(pick(streetHomes(block)),dx);
        continue;
      }
      if(region==='south'&&(j===2||j===3)&&i>0&&i<6){
        for(const dz of [-7,5])for(const dx of [-8,0,8])parcel('retail',dx,dz,distance+random()*30,Math.floor(random()*9));
      }else if(region==='south'&&family===0&&j===5&&i>=2&&i<=5||region==='island'&&Math.hypot(i-district[0],j-district[1])<1.9){
        parcel('cityTower',0,0,distance+35+random()*22);
      }else if(random()<.12){
        const kind=pick(aquatics?['park','court']:['park','aquaticCenter','court']);
        if(kind==='aquaticCenter')aquatics=true;
        parcel(kind);
      }else if(random()<.43){
        parcel(pick(courtyardBuildings));
      }else{
        for(const dx of [-6.4,6.4])parcel(pick(streetHomes(block)),dx);
      }
    }
  }
  const facility=(id,name,rank,region,i,j)=>add(id,name,rank,{access:region&&[region,i,j]});
  facility('bridge-south','南湾西桥',50,'island',1,5);
  facility('bridge-east','智造港大桥',72,'island',6,1);
  facility('bridge-south-east','南湾东桥',98,'island',5,5);
  facility('bridge-west','西湾斜拉桥',82,'island',0,1);
  facility('lake-bridge','湖上步桥',32,'island',3,3);
  facility('lake-pier','湖畔观景码头',41,'island',3,3);
  facility('pier-north','海心客运码头',48,'island',2,5);
  facility('pier-south','南湾客运码头',64,'south',4,0);
  facility('quay','集装箱码头',107,'port',1,1);
  facility('lighthouse','岬角灯站',126,'port',1,0);
  facility('metro','跨海轨道高架桥',116,'island',1,1);
  stops.forEach((s,i)=>facility('metro-'+i,s.name+'站',118+i*3,i===2?'port':'island',i===0?0:i===1?5:1,1));
  facility('station','中央客站',143,'south',1,5);
  facility('yard','铁路编组场',159,'south',1,5);
  facility('runway','机场跑道与停机坪',145,'south',6,3);
  facility('airport','机场航站楼',155,'south',6,3);
  facility('fuel','机场油库',162,'south',6,3);
  const ferryDesigns=['catamaran','sunDeck','launch'];
  const ferryStart=mix(seed^0xdac)%3, ferryStep=mix(seed^0xf30)%2+1;
  const ferries=Array.from({length:3},(_,i)=>ferryDesigns[(ferryStart+i*ferryStep)%3]);
  for(let i=0;i<2;i++){
    add('ferry-'+i,names.get(ferries[i]),74+i*13,{design:ferries[i]});
    facility('harbor-train-'+i,'跨海地铁列车',129+i*4);
    facility('crane-'+i,'码头装卸吊机',109+i*2);
  }
  facility('feeder','港区集装箱支线船',114);
  for(let i=0;i<4;i++)facility('express-'+i,'城际客运列车',148+i*3);
  for(let i=0;i<3;i++)facility('aircraft-'+i,'民航客机',164+i*3);
  const boats=['sloop','cabinCruiser','dayCat','runabout'],marina=[];
  for(let i=0;i<6;i++){
    const design=boats[(i+mix(seed^0x649))%boats.length];marina.push(design);
    add('yacht-'+i,names.get(design),77+i*2,{design});
  }
  facility('overpass-west','西郊跨线桥',144,'south',0,4);
  facility('overpass-east','机场跨线桥',147,'south',6,5);
  for(let i=0;i<8;i++)facility('west-house-'+i,'西湾渔舍',84+i*1.5);
  for(let i=0;i<3;i++)facility('marina-'+i,'游艇泊位',68+i*2,'island',4,5);
  for(let i=0;i<6;i++)facility('kiosk-'+i,'沙滩服务亭',52+i*2,'island',i,5);
  facility('kayaks','皮艇租赁站',78,'island',5,5);
  approaches??=[...approachSites()];
  for(const site of approaches.filter(s=>!s.treeOnly)){
    const i=site.road==='quay'?0:6,j=site.road==='garden'?5:3;
    const rank=95+site.i+random()*18,variant=Math.floor(random()*9);
    const styles=homeStyles[site.road==='quay'?'village':site.road==='garden'?'villas':'town'];
    const kind=styles[(seed+site.i+variant+(site.side+1))%styles.length];
    add(site.id,names.get(kind),rank,{site,kind,variant,access:['south',i,j]});
  }
  for(const [i,stop] of busStops.entries()){
    const region=stop.z>=152?'south':stop.x>180?'port':'island';
    const [xs,zs]=grids[region];
    const cell=(a,n)=>Math.max(0,Math.min(a.length-2,a.findIndex(p=>p>=n)-1));
    facility('bus-'+i,'公交候车亭',111+random()*22,region,cell(xs,stop.x),cell(zs,stop.z));
  }
  farmSites.forEach(([x,z],i)=>add('farm-'+x,'市郊农场',138+i,{access:['south',0,4]}));
  const passages=[];
  for(const [i,islet] of geography.islets.entries()){
    if(islet.rx<27)continue;
    passages.push({pier:'islet-pier-'+i,points:islandPassage(islet)});
    add('islet-pier-'+i,'岛际渡船码头',111+i,{islet});
    add('islet-use-'+i,islet.rz>25?'海岛观测站':'岛屿救生站',133+i,{islet});
  }
  if(passages.length){
    facility('islet-terminal','岛际客运栈桥',110,'port',1,1);
    add('islet-ferry','岛际'+names.get(ferries[2]),145,{design:ferries[2]});
  }
  const target=version>=6?965+Math.floor(random()*55):779+Math.floor(random()*46);
  const label=(kind,v)=>names.get(kind==='retail'?'retail.'+v%9:kind)??({park:'街心公园',court:'社区球场',postHall:'邮政钟楼'}[kind])??kind;
  const metro=metroDistricts({blocks,lots,geography,home,family,label},random,target,version);
  for(const l of lots.filter(l=>l.kind==='cityTower')){
    l.kind=pick(metro.towers);l.name=towerNames[l.kind];
  }
  let parkIndex=mix(seed^0xa77)%3;
  const coastalTheme=coastalThemes[mix(seed^0x4b1d)%coastalThemes.length];
  const regionalSet=regionalHouseStyles[coastalTheme];
  const allRegional={
    village:coastalThemes.flatMap(t=>regionalHouseStyles[t].village),
    villas:coastalThemes.flatMap(t=>regionalHouseStyles[t].villas),
    town:coastalThemes.flatMap(t=>regionalHouseStyles[t].town),
  };
  const keptUrban=new Set();
  let lotSeq=0;
  for(const lot of lots){
    lotSeq++;
    let preserveUrban=false;
    if(lot.block?.ward==='town'&&Object.hasOwn(urbanAlternatives,lot.kind)){
      const {i,j}=lot.block;
      const district=mix(seed^Math.imul(i>>1,67)^Math.imul(j>>1,103));
      if(lot.variant%8<2+district%5){
        lot.design=urbanAlternatives[lot.kind];
        if(!keptUrban.has(lot.design)){keptUrban.add(lot.design);preserveUrban=true;}
      }
    }
    if(version===5&&!preserveUrban&&lot.block?.ward&&homeStyles[lot.block.ward]?.includes(lot.kind)){
      const pool=regionalSet[lot.block.ward];
      const {i,j}=lot.block;
      const cell=mix(seed^Math.imul(i+11,97)^Math.imul(j+17,131)^lot.variant);
      if(cell%10<9&&!(lot.block.towerSides&&!lot.towerFrontage&&lot.block.ward==='town')){
        lot.design=pool[cell%pool.length];
      }
    }else if(version>=6&&!preserveUrban&&lot.block&&lot.rank>0){
      const ward=lot.block.ward??(lot.block.region==='south'?(lot.block.i<3?'village':'town'):lot.block.region==='island'?(lot.block.j<2||lot.block.i>4?'villas':'town'):null);
      if(ward&&homeStyles[ward]?.includes(lot.kind)&&!(lot.block.towerSides&&!lot.towerFrontage&&lot.block.ward==='town')){
        const {i,j}=lot.block;
        const cell=mix(seed^Math.imul(i+11,97)^Math.imul(j+17,131)^Math.imul(lotSeq+5,41)^lot.variant);
        const roll=cell%100;
        // Mix all coastal architectural families + classic styles with subtle seed character
        // so roofs and facades read richly varied rather than monochrome per seed.
        if(roll<20){
          const local=regionalSet[ward];
          lot.design=local[(cell>>>4)%local.length];
        }else if(roll<78){
          const mixed=allRegional[ward];
          lot.design=mixed[(cell>>>4)%mixed.length];
        }
      }
    }
    if(lot.kind==='park')lot.design=['park','musicLawn','waterGarden'][parkIndex++%3];
    if(lot.design&&lot.block)lot.name=names.get(lot.design);
  }
  const landmarks=version>=2?addCityLandmarks(lots,blocks,geography,planShoreWalk(blocks,shores[0]),generator(mix(seed^0xc417e2))):[];
  lots.sort((a,b)=>a.rank-b.rank||a.id.localeCompare(b.id));
  // Dedicate a waterfront site to the city's final public opening. Its usual
  // model, roads, pedestrians and lights still follow this one physical lot.
  const waterfront=version>=2?landmarks.filter(l=>l.block):lots.filter(l=>Object.hasOwn(specialNames,l.id));
  const finale=waterfront[mix(seed^0x21ad)%waterfront.length];
  lots.splice(lots.indexOf(finale),1);lots.push(finale);
  if(version===4)enrichDistricts(lots,generator(mix(seed^0x5713)),label,towerNames);
  if(version>=5)diversifySkyline(lots,generator(mix(seed^0x5713)),towerNames,coastalTheme,version);
  const stage=new Map(lots.map((lot,index)=>[lot.id,index]));
  for(const block of blocks)block.step=Math.min(...lots.filter(l=>l.block===block).map(l=>stage.get(l.id)));
  const shoreWalk=planShoreWalk(blocks,shores[0]);
  if(version>=3&&stage.has('wheel'))lots[stage.get('wheel')].name='海滨游乐园与摩天轮';
  return {seed,version,family,coastalTheme,landmarks,shoreWalk,name:'海岬市',land:coastNames[family],shores,lots,stage,blocks,home,approaches,district,geography,metro,passages,marina,ferries,routeLimit:family===2?491:Infinity};
}
