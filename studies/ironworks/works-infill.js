import {random,hash} from '../../src/random.ts';
import {originalChannel} from './river-survey.js';
import regionalCatalog from './industrial-regions.json' with {type:'json'};

// First 10 entries preserve the original infillWorks order for v4 expanded saves.
export const infillWorks=[
  ['pattern_loft','山墙木模楼','工矿',7,6],['annealing_shed','双窑退火车间','工矿',8,6],
  ['glass_range','锯齿天窗玻璃工房','工矿',8,6],['pump_tower','砖券泵房水塔','工矿',6,5],
  ['workers_reading','拱窗工人阅览室','城镇',7,5],['terrace_pair','双山墙工匠排屋','住宅',7,5],
  ['corner_bakery','转角面包坊','商铺',6,5],['watch_lodge','报时钟楼门房','城镇',4,4],
  ['street_weigh_office','地磅司秤亭','工矿',4,4],['garden_store','坡顶园圃棚','城镇',4,4],
  // v6 architectural infill lots styled directly by multi-material Blender PBR models
  ['infill_townhouse','工匠联排小楼','住宅',9,6.5],
  ['infill_villa','工程师花园宅','住宅',8.2,7.6],
  ['infill_loft','采光工坊公寓','住宅',13.2,6.6],
  ['infill_shop','街角百货商铺','商铺',7.8,7.4],
  ['infill_emporium','拱廊合作商厦','商铺',10.4,8.2],
  ['infill_civic','铁艺市场会堂','城镇',15.8,10.2],
  ['infill_foundry','铸铁机修车间','工矿',20.8,9.8],
  ['infill_silo','运河储粮筒仓','工矿',16.2,8.8],
];

export const regionalIndustrialModels=regionalCatalog;
export const industrialRegions=['lan','ruh','pen','neg','bel'];
export const industrialRegionNames={
  lan:'兰开夏红砖城',ruh:'鲁尔钢砖重工城',pen:'奔宁灰石矿谷',neg:'新英格兰花岗岩厂城',bel:'欧陆美好年代铁玻城',
};

const regionalByKey=new Map(regionalCatalog.map(m=>[m.key,m]));

export function industrialRegion(seed){
  return industrialRegions[hash(seed+':industrial-region-v6')%industrialRegions.length];
}

// Footprint-matched architectural roles (each target model fits within ~0.88x–1.12x of host bounds,
// eliminating miniature dollhouse shrinkage while maximizing roof & facade diversity).
const HOST_ROLES={
  // Housing — break up barracks rows into varied multi-style European & Victorian townhouses/villas/flats
  rail_cottages:['row_a','villa'],
  coal_terraces:['row_b'],
  weaver_lofts:['loft'],
  company_flats:['flats_a','flats_b'],
  stair_flats:['flats_b','flats_a'],
  lodgings:['loft','flats_b'],
  garden_villas:['villa','row_a'],
  timber_bungalows:['villa'],
  // Core heavy industry — only footprint-matched major halls/towers (compact original pumps/boilers stay native!)
  cotton_mill:['mill','forge'],
  works_hall:['mill','forge'],
  blast_furnace:['furnace'],
  forge_bay:['forge'],
  electric_hall:['power','mill'],
  grain_silos:['silo'],
  boiler_island:['forge'],
  pattern_shop:['forge'],
  mine_head:['mine'],
  // High-street shops
  outfitter:['shop_a','shop_b'],
  cooperative:['shop_b'],
  bootmaker:['shop_a'],
  chemist:['shop_a','shop_b'],
  printing:['shop_b'],
  bookshop:['shop_a'],
  bakehouse:['shop_a'],
  ironmonger:['shop_a','shop_b'],
  saddler:['shop_a'],
  watchmaker:['shop_a'],
  tearoom:['shop_a'],
  grocer:['shop_a','shop_b'],
  photographer:['shop_a'],
  savings:['shop_a','shop_b'],
  customs:['shop_b'],
  // Civic halls & grand railway terminus
  central_station:['station'],
  exchange:['civic_a'],
  corn_market:['civic_a'],
  union:['civic_a'],
  school:['civic_a'],
  reading:['shop_b','civic_a'],
  infirmary:['civic_a'],
  post:['shop_b','civic_a'],
  fire_house:['civic_a'],
  bus_garage:['civic_a'],
  // v6 architectural infill lots
  infill_townhouse:['row_a'],
  infill_villa:['villa'],
  infill_loft:['loft'],
  infill_shop:['shop_a'],
  infill_emporium:['shop_b'],
  infill_civic:['civic_a'],
  infill_foundry:['forge'],
  infill_silo:['silo'],
};

const KEEP_NATIVE_CHANCE={
  // Preserve rich variety of distinct original Greywick civic halls & industrial icons alongside regional models
  exchange:.35,corn_market:.35,union:.35,school:.35,infirmary:.35,post:.30,reading:.30,
  fire_house:.40,bus_garage:.40,customs:.30,central_station:.20,
  cotton_mill:.22,forge_bay:.25,electric_hall:.25,grain_silos:.25,blast_furnace:.25,mine_head:.25,
  boiler_island:.30,pattern_shop:.30,
  // Never keep legacy bare coal_terraces (barracks look); keep ~12% of other houses/shops for natural mix
  coal_terraces:0,
  infill_townhouse:0,infill_villa:0,infill_loft:0,infill_shop:0,infill_emporium:0,infill_civic:0,infill_foundry:0,infill_silo:0,
};

export function refitWorks(plan){
  const lead=industrialRegion(plan.seed);
  plan.region=lead;
  const reserved=new Set([plan.coreHall,...plan.yards.flatMap(y=>y.parts),...(plan.process?.parts??[])]);
  // Mix ALL 5 architectural traditions within every Industrial town so streets never suffer single-color
  // monochrome roofs or barracks repetition, while keeping a subtle seed flavor and spatial neighbor diversity.
  const placed=[];
  const weightedRegions=[lead,lead,...industrialRegions]; // ~29% lead flavor + ~71% rich cosmopolitan mix
  const neighborRadius=28;

  for(const [hostKey,roles] of Object.entries(HOST_ROLES)){
    const host=plan.items.find(item=>item.key===hostKey);
    if(!host)continue;
    const nativeChance=KEEP_NATIVE_CHANCE[hostKey]??0.12;
    host.places.forEach((p,addrIndex)=>{
      if(reserved.has(hostKey+'/'+addrIndex))return;
      const h=hash(plan.seed+':mix:'+hostKey+':'+addrIndex);
      if(nativeChance>0 && ((h>>>8)%1000)/1000<nativeChance)return;
      const [wx,wy]=plan.map(p[0],p[1]);
      // Gather styles already placed nearby so adjacent houses/shops differ in silhouette & roof hue
      const nearbyKeys=new Set(),nearbyRegs=new Set();
      for(const other of placed){
        const dx=other.x-wx,dy=other.y-wy;
        if(dx*dx+dy*dy<neighborRadius*neighborRadius){
          nearbyKeys.add(other.key);
          nearbyRegs.add(other.reg);
        }
      }
      const candidates=[];
      for(let k=0;k<weightedRegions.length;k++){
        const reg=weightedRegions[(h+k)%weightedRegions.length];
        for(let r=0;r<roles.length;r++){
          const role=roles[((h>>>4)+r+k)%roles.length];
          const key=reg+'_'+role;
          if(!regionalByKey.has(key))continue;
          const penalty=(nearbyKeys.has(key)?10:0)+(nearbyRegs.has(reg)?3:0)+(k===0?0:0.4);
          candidates.push({key,reg,penalty,tie:(h+k*31+r*17)&0xffff});
        }
      }
      candidates.sort((a,b)=>a.penalty-b.penalty||a.tie-b.tie);
      const chosen=candidates[0];
      if(!chosen)return;
      const entry=regionalByKey.get(chosen.key);
      (host.styles??={})[addrIndex]={key:chosen.key,name:entry.name};
      placed.push({x:wx,y:wy,key:chosen.key,reg:chosen.reg});
    });
  }
}

export function extendWorks(plan,count,{occupied,rails,streets},modernFill=false){
  const rng=random(hash(plan.seed+(modernFill?':industrial-v6-precincts':':industrial streets')));
  const pool=modernFill?infillWorks.slice(10):infillWorks.slice(0,10);
  const startId=Math.max(...plan.items.map(t=>t.id))+1;
  const items=pool.map(([key,name,group],i)=>({id:startId+i,key,name,group,detail:name,ward:modernFill?'新辟实业街坊':'沿街街坊',places:[],wards:{},infill:true}));
  // Fixed groves and station yards also keep their ground when density rises.
  for(const [x,y] of plan.items.find(t=>t.key==='tree').places){
    const [wx,wy]=plan.map(x,y);occupied.add({x:wx,y:wy,c:1,s:0,w:1.4,h:1.4});
  }
  for(const m of Object.values(plan.modules??{}))occupied.add(m.box);

  // In v6, first revive the hollowed-out central works terrace (where core hall / furnace relocated out)
  // with an active railway-side market hall, machine workshop, and brick town buildings wherever clear!
  let remaining=count;
  if(modernFill){
    const centralAnchors=[
      [-48,14,0,'infill_civic','中央实业广场'],
      [-20,16,0,'infill_foundry','中央机修车间'],
      [12,14,0,'infill_silo','运河转运仓'],
      [-35,2,0,'infill_emporium','铁道商行'],
      [-8,2,0,'infill_shop','站前商铺'],
      [-60,12,0,'infill_loft','工坊宿舍'],
      [18,-4,0,'infill_shop','桥头商铺'],
      [-55,-14,0,'infill_townhouse','铁厂街坊'],
    ];
    for(const [rx,ry,deg,key,ward] of centralAnchors){
      if(remaining<=0)break;
      const idx=pool.findIndex(e=>e[0]===key);if(idx<0)continue;
      const [,,,width,depth]=pool[idx],item=items[idx];
      let placed=false;
      for(const [dx,dy] of [[0,0],[4,0],[-4,0],[0,4],[0,-4],[8,2],[-8,2],[0,8],[0,-8]]){
        const raw=[rx+dx,ry+dy];
        if(Math.abs(raw[0]-originalChannel(raw[1]))<16)continue;
        const p=plan.pose({x:raw[0],y:raw[1],angle:deg*Math.PI/180});
        const box={x:p.x,y:p.y,c:Math.cos(p.angle),s:Math.sin(p.angle),w:width/2,h:depth/2,bottom:0,top:16};
        if(occupied.intersects(box,.85)||rails.intersects(box,.85))continue;
        item.wards[item.places.length]=ward;
        item.places.push([raw[0],raw[1],0,deg,1]);occupied.add(box);remaining--;placed=true;break;
      }
      if(placed)continue;
    }
  }

  // Spread the remaining infill organically along all outer & inner avenues, prioritizing diverse building roles
  const maxId=items.length;
  const weights=modernFill?[0,1,2,3,4,5,0,1,3,2,4,6,7,0,1,3]:null;
  for(let n=0;n<remaining;n++){
    let placed=false;
    for(let k=0;k<4500&&!placed;k++){
      const index=modernFill
        ?(k<600?weights[(n+k)%weights.length]:Math.floor(rng()*4)) // fall back to compact townhouses/villas/shops
        :(k<500?n%maxId:7+Math.floor(rng()*3));
      const item=items[index],[,,,width,depth]=pool[index];
      const street=streets[Math.floor(rng()*streets.length)],t=(rng()*2-1)*street.w,sign=rng()<.5?1:-1;
      const offset=sign*(street.h+depth/2+.75+rng()*(modernFill?7.5:3.5));
      const x=street.x+t*street.c-offset*street.s,y=street.y+t*street.s+offset*street.c;
      const box={x,y,c:street.c,s:street.s,w:width/2,h:depth/2,bottom:0,top:15};
      if(occupied.intersects(box,.75)||rails.intersects(box,.75))continue;
      const raw=plan.unmap(x,y),actual=plan.map(...raw);
      if(!Number.isFinite(raw[0]+raw[1])||Math.hypot(actual[0]-x,actual[1]-y)>.05||Math.abs(raw[0]-originalChannel(raw[1]))<16)continue;
      if(modernFill&&(Math.abs(raw[0])>355||raw[1]>205||raw[1]<-210))continue;
      const angle=Math.atan2(street.s,street.c)+(sign<0?Math.PI:0);
      const next=plan.unmap(x+.1*Math.cos(angle),y+.1*Math.sin(angle),raw);
      item.wards[item.places.length]=modernFill?(raw[1]>85?'北坡新街':raw[1]<-90?'南岸实业街':raw[0]>60?'东岸工坊区':'西原街坊'):item.ward;
      item.places.push([...raw,0,Math.atan2(next[1]-raw[1],next[0]-raw[0])*180/Math.PI,1]);occupied.add(box);placed=true;
    }
    if(!placed&&!modernFill)throw Error('No free industrial frontage '+plan.seed+' '+n);
  }
  plan.items.push(...items.filter(i=>i.places.length));
}
