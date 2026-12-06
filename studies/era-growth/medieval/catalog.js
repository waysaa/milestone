import courtyardKit from '../catalogs/medieval-courtyards.json' with {type:'json'};
import riverCraft from '../catalogs/medieval-boats.json' with {type:'json'};
import originals from '../catalogs/medieval.json' with {type:'json'};
import additions from '../catalogs/medieval-additions.json' with {type:'json'};
import regionalKit from '../catalogs/medieval-regional.json' with {type:'json'};
import gardens from '../catalogs/medieval-gardens.json' with {type:'json'};
import portKit from '../catalogs/medieval-port.json' with {type:'json'};
import {budgets,originalKitSizes} from '../budgets.js';
import {hash,shuffled} from '../../../src/random.ts';

export const paving=[
  ['burgh-setts','花岗岩主街','#ad9e8c'],['burgh-slate','板岩巷道','#918f86'],
  ['burgh-cobbles','河卵石街','#b8aa92'],['burgh-brick','砖铺商街','#bf9681'],
  ['burgh-gravel','石屑马道','#c5b087'],['burgh-flags','市政铺石路','#c8baa0'],
].map(([id,name,color])=>({id,name,color,group:'access',site:'road'}));

const water=new Set([10,49,54,55,145,191]),shore=new Set([20,28,89,93,112,190]);
// Keep the original survey envelope and lot ID for replaying saved town plans.
const riverModels={10:'punt',49:'ferry',54:'creel',55:'punt',145:'creel'};
function riverModel({number,name}){
  const boat=riverCraft.find(b=>b.key===riverModels[number]);
  return boat?{model:boat.model,collection:'burgh',name:boat.name,archivedName:name,hullBounds:boat.bounds}:{};
}
const trees=new Set([71,72,174]),wet=new Set([81,82,177]);
export const catalog=[
  ...originals.filter(a=>a.group!=='activity').map(a=>({...a,...riverModel(a),
    site:a.number===5?'crossing':a.number===87?'dock':water.has(a.number)?'water':shore.has(a.number)?'shore':'land',
    habitat:trees.has(a.number)?'tree':wet.has(a.number)?'wet':'meadow'})),
  ...[...additions,...gardens,...regionalKit,...portKit].map(a=>({site:'land',...a,collection:'burgh'})),...paving,
];
export const byId=new Map([...catalog,...courtyardKit.map(a=>({site:'land',collection:'burgh',...a,courtyard:true}))].map(a=>[a.id,a]));
export const idFor=n=>originals.find(a=>a.number===n).id;
export const DOG='burgh-dog',HALL=idFor(1),GATE=idFor(2),BRIDGE=idFor(5),DOCK=idFor(87);
const baseGoods={
  grain:[79,175,29,84],fiber:[73,162],herbs:[74,78,91,163,165,167,168,172],
  fruit:[75,76,169,173,176],fish:[93],flour:[28,113],cloth:[20,21,22,86,126],
  paper:[18,118,119],pottery:[26,114],milk:[130],timber:[14,25,90],drink:[27,92,132],
  tools:[24],barrel:[23],oil:[127],salt:[30],
};
const outputs=new Map(Object.entries(baseGoods).flatMap(([g,ns])=>ns.map(n=>[n,g])));
const consumes={flour:'grain',paper:'fiber',cloth:'fiber',bread:'flour',drink:'fruit',barrel:'timber'};
const sale={3:['bread'],12:['cloth'],13:['milk'],19:['grain','drink'],36:['herbs'],45:['fruit','grain'],
  88:['fruit'],120:['paper'],134:['paper'],200:['paper']};
export function recipe(id){
  const a=byId.get(id),good=(a?.number===3?'bread':a?.product)??outputs.get(a?.number)??(id.startsWith('burgh-bed-')?(id.endsWith('5')?'grain':'herbs'):null);
  if(!good)return null;
  const input=consumes[good];
  if(a?.workInputs)return {output:good,needs:a.workInputs,motion:a.workMotion};
  return {output:good,needs:input?{[input]:1}:{},motion:good==='fish'?'fish':good==='cloth'?'weave':good==='pottery'?'clay':'harvest'};
}
export function serves(id){
  const a=byId.get(id);
  return a?.good?[a.good]:sale[a?.number]??[];
}
const sample=(a,seed)=>shuffled(a,hash(seed));
const coastal=new Set([4,11,31,32,55,90,112,126,127,133,144,146]);
export function suitsReach(a,reach){
  if(reach!==1&&reach!==2)return true;
  return !['water','dock','shore'].includes(a.site)&&!coastal.has(a.number)&&
    !['burgh-access-4-2','burgh-shop-fish'].includes(a.id);
}
export function selectKit(seed,reach,riverTrade=false){
  const inland=reach===1||reach===2;
  const draw=g=>sample(catalog.filter(a=>a.group===g&&!a.ornamental&&!a.extensionOnly&&!a.harborOnly&&suitsReach(a,reach)),seed+':burgh:'+g);
  const homes=draw('home'),gardens=draw('garden'),scenery=draw('scenery');
  const vernacular=[[7,1,8],[3,1,9],[2,0,10],[6,4,11]][reach];
  const localHomes=homes.filter(a=>vernacular.includes(a.family));
  // The skyline and the finished guild court each draw from local civic traditions.
  const landmarkWards=[
    [[idFor(133),idFor(111),'burgh-mark-0-0'],['burgh-mark-3-0','burgh-mark-1-1',idFor(137)]],
    [['burgh-mark-0-2','burgh-mark-3-2',idFor(111)],['burgh-mark-1-2',idFor(136),'burgh-mark-2-2']],
    [['burgh-mark-0-1','burgh-mark-3-1','burgh-mark-2-0'],['burgh-mark-1-0','burgh-mark-2-1','burgh-mark-3-2']],
    [[idFor(201),idFor(138),'burgh-mark-0-0'],[idFor(135),'burgh-mark-3-0','burgh-mark-2-1']],
  ][reach];
  const landmarks=landmarkWards.map((ids,i)=>sample(ids,seed+':ward-landmark:'+i)[0]);
  const fixed={
    home:[...localHomes.map(a=>a.id),homes.find(a=>a.number&&a.number!==115).id],
    garden:[idFor(79),idFor(73),gardens.find(a=>recipe(a.id)?.output==='fruit').id,gardens.find(a=>recipe(a.id)?.output==='herbs').id],
    civic:['burgh-public-0-1'],industry:(inland?[128,113,22,118,26,130,29,14,37,84]:[4,28,22,118,93,26,130,29,112,14]).map(idFor),animal:[DOG],resident:[idFor(7)],
    access:[GATE,BRIDGE,...(inland&&!riverTrade?['burgh-access-4-0',idFor(94)]:[DOCK,'burgh-access-1-1']),'burgh-access-0-0',...sample(paving,seed+':paving').slice(0,4).map(a=>a.id)],
    transport:[idFor(9),idFor(inland&&!riverTrade?48:10),sample(['fiber-cart','flour-cart'],seed+':road-trade')[0]],landmark:[HALL,...landmarks],
    scenery:['tree','wet','meadow'].map(h=>scenery.find(a=>a.habitat===h).id),
  };
  const kit={};
  for(const [group,limits] of Object.entries(budgets)){
    const required=fixed[group]??[];
    // Exactly four paving styles own the surveyed network. The remaining access styles are structures.
    const pool=draw(group).filter(a=>(!a.freight&&a.site!=='road')||required.includes(a.id));
    kit[group]=[...new Set([...required,...pool.map(a=>a.id)])].slice(0,originalKitSizes[group]??limits[1][1]);
  }
  const goods=new Set();
  const supply=Object.entries(kit).filter(([g])=>g==='garden'||g==='industry').flatMap(([,ids])=>ids.map(recipe).filter(Boolean));
  for(let old=-1;old!==goods.size;){
    old=goods.size;for(const r of supply)if(Object.keys(r.needs).every(g=>goods.has(g)))goods.add(r.output);
  }
  const supported=draw('trade').filter(a=>a.number===3?goods.has('flour'):serves(a.id).some(g=>goods.has(g)));
  const marketTables=[0,1,2].map(style=>supported.find(a=>a.good&&a.id.endsWith('-'+style)));
  kit.trade=[...new Set([...marketTables,byId.get(idFor(3)),...supported])].slice(0,originalKitSizes.trade).map(a=>a.id);
  return kit;
}
