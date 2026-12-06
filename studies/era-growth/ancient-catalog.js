import courtyardKit from './catalogs/ancient-courtyards.json' with {type:'json'};
import {hash,random,shuffled} from '../../src/random.ts';
import base from './catalogs/ancient.json' with {type:'json'};
import houses from './catalogs/ancient-houses.json' with {type:'json'};
import trades from './catalogs/ancient-trades.json' with {type:'json'};
import {budgets} from './budgets.js';
import {supportedGoods,supportsMarket} from './work.js';
export {footprint} from './footprint.js';
const roadStyles=[
  ['earth-trail','夯土小径'],['gravel-trail','河砾步道'],['bark-trail','树皮铺径']
].map(([id,name])=>({id,name,group:'access',site:'road'}));
export const catalog=[...base,...houses,...trades,...roadStyles];
export const byId=new Map([...catalog,...courtyardKit.map(a=>({...a,courtyard:true}))].map(a=>[a.id,a]));
export const VERSION=13;
export const isBankFixture=id=>['waterSteps','canoeLanding','laundry','fishTrap','fishWeir','flume','irrigation','stake-jetty','reed-pontoon','haul-ramp','bank-stair','mooring-piles'].includes(id);
const sample=(items,seed)=>shuffled(items,hash(seed));


// Put the local building tradition first in the kit. Founders and later
// households use these same designs, so the settlement reads as one place.
const traditions=[
  {
    name:'苇编聚落',
    home:['reed-saddle','lakehouse','raised-walk','bark-stilt','reed-tunnel','shelter-woven','reed-bell'],
    industry:['boatRepair','reedWorkshop','smokehouse','fishingNet','netMakingHut'],garden:['rice','lotus','waternut','taro'],
    vessels:['reed-freighter','net-coracle'],carriers:['basket-yoke','litter'],
    marks:[[147,149],[154,156],[161,163,196]],
  },
  {
    name:'谷作聚落',
    home:['earth-roof','kin-court','clay-beehive','hearth-round','twin-gables','shelter-earth','stepped-sod'],
    industry:['grainMill','granary','doughHut','oilPressHut','rootCellar'],garden:['millet','wheat','broomcorn','lentil-bed'],
    vessels:['skinboat','reed-freighter'],carriers:['grain-sledge','basket-yoke'],
    marks:[[147,150,151],[155,157,158],[148,152,159,194]],
  },
  {
    name:'林木聚落',
    home:['smoke-flap','split-log','loft-eaves','ridge-fork','fork-pole','brush-pocket','shelter-branch'],
    industry:['woodYard','axeHut','barkContainerHut','bowlHut','charcoalPit'],garden:['hazel','berries','herbs','yam-mound'],
    vessels:['log-raft','bark-boat'],carriers:['travois','litter'],
    marks:[[147,151,153],[154,157],[160,162,163,195]],
  },
];
export function ancientTradition(seed){
  const water=random(hash(seed+':waterfront:ancient'))();
  if(water>=1/3&&water<2/3)return traditions[0];
  return traditions[random(hash(seed+':crafts'))()<.5?1:2];
}
export function selectKit(seed,terrain){
  const required={animal:['dog'],access:['waterSteps','canoeLanding','logBridge','earth-trail','bark-trail','gravel-trail'],civic:['fire','meetingHouse'],
    industry:['fishingShelter','communalGranary','shellfishHut','fishDryingHut','kilnHut','loomHut','clayPit','brickDryingHut','fermentingJars','baskets','saltHearth','hives'],resident:['person'],garden:['vegetables'],transport:['cargoCanoe']};
  const kit={},tradition=ancientTradition(seed);
  for(const [group,limits] of Object.entries(budgets)){
    const rng=random(hash(seed+':kit:'+group));
    const pool=catalog.filter(a=>a.group===group).map(a=>{
      const wet=a.site==='water'||a.site==='shore';
      const weight=wet?(terrain.width>2.4?1.7:.66):1;
      return [a,-Math.log(Math.max(.00001,rng()))/weight];
    }).sort((a,b)=>a[1]-b[1]).map(pair=>pair[0]);
    const fixed=[...(required[group]??[])];
    const preferred=sample(tradition[group]??[],seed+':tradition:'+group);
    if(group==='home'||group==='industry')fixed.push(...preferred.filter(id=>!fixed.includes(id)));
    if(group==='access')fixed.push(pool.find(a=>['stake-jetty','reed-pontoon','haul-ramp','mooring-piles'].includes(a.id)).id);
    if(group==='transport'){
      fixed.push(sample(tradition.vessels,seed+':local-boat')[0],sample(tradition.carriers,seed+':local-carrier')[0]);
    }
    if(group==='garden'){
      fixed.push(...preferred);
      for(const families of [['millet','rice','wheat','buckwheat','broomcorn'],['berries','grape','orchard'],['hazel','sesame','waternut'],['flax','hemp','ramie-row']]){
        fixed.push(pool.find(a=>families.includes(a.id)).id);
      }
    }
    if(group==='furniture')fixed.push('ropeFrame','mortar');
    if(group==='scenery'){
      for(const family of [['tree-oak','tree-elm','tree-alder'],['tree-maple','tree-cherry','tree-magnolia'],['tree-pine','tree-fir']])
        fixed.push(pool.find(a=>family.includes(a.id)).id);
    }
    if(group==='landmark'){
      kit[group]=tradition.marks.map(family=>pool.find(a=>family.includes(a.number)).id);
    }else{
      kit[group]=[...new Set([...fixed,...pool.map(a=>a.id)])].slice(0,limits[0][1]);
    }
  }
  const supplies=supportedGoods(Object.entries(kit).filter(([g])=>!['resident','scenery','trade'].includes(g)).flatMap(([,ids])=>ids));
  const market=sample(catalog.filter(a=>a.group==='trade'&&supportsMarket(a.id,supplies)),seed+':supported-market');
  const first=market.find(a=>supportsMarket(a.id,supportedGoods(['vegetables','fishingShelter'])));
  kit.trade=[first,...market.filter(a=>a!==first)].slice(0,budgets.trade[0][1]).map(a=>a.id);
  if(kit.trade.length!==budgets.trade[0][1])throw Error('本地物产不足以供给集市');
  return kit;
}
