import {LIVING_RECIPES,recipeInputs} from '../../src/livingRecipes.ts';
import {STALL_DESIGNS} from '../../src/marketCatalog.ts';

const products={
  'basket-loft':'grain','potters-pair':'pottery',
  'lentil-bed':'vegetables','pea-fan':'vegetables',broomcorn:'grain',buckwheat:'grain',
  'onion-bed':'vegetables',perilla:'herbs','fodder-clover':'fiber','indigo-bed':'fiber',
  sesame:'nuts','ramie-row':'fiber','yam-mound':'vegetables',grape:'fruit',waternut:'nuts',
  hives:'honey',leach:'flour','basket-yard':'basket','stone-lamp':'lamp',beadrack:'beads',
};
const inputs={'basket-yard':{fiber:1},'salt-store':{salt:1},'stone-lamp':{oil:1},beadrack:{shellfish:1}};
const markets=Object.fromEntries(Object.values(STALL_DESIGNS).map(s=>[s.elementKind,s.goods]));
Object.assign(markets,{'salt-stall':['salt'],'seed-stall':['grain','vegetables'],'lamp-stall':['lamp'],'bead-stall':['beads']});
export function recipe(id){
  const spec=LIVING_RECIPES[id];
  const needs=inputs[id]??(spec?Object.fromEntries(recipeInputs(spec).map(e=>[e.kind,e.amount])):{});
  const output=products[id]??spec?.output;
  if(!output)return null;
  const motion=({angle:'fish',fish:'fish',water:'clay',cook:'stir',pottery:'clay',harvest:'harvest',net:'weave'})[spec?.activity]??(Object.keys(needs).length?'weave':'harvest');
  return {needs,output,motion};
}
export function supportedGoods(ids){
  const goods=new Set();
  for(let pass=0;pass<=ids.length;pass++){
    const old=goods.size;
    for(const id of ids){
      const r=recipe(id);
      if(r&&Object.keys(r.needs).every(k=>goods.has(k)))goods.add(r.output);
    }
    if(goods.size===old)break;
  }
  return goods;
}
export function supportsMarket(id,goods){return (markets[id]??[]).some(k=>goods.has(k));}
export function serves(id){return markets[id]??[];}

// Jobs change stock only at a worker's actual destination. Each pickup removes one
// unit before the next worker can choose it, and each delivery adds exactly one.
export function villageWork(rules={}){
  const make=rules.recipe??recipe,goodsFor=rules.serves??serves;
  const stores=new Map();
  function stock(e){if(!stores.has(e.id))stores.set(e.id,{});return stores.get(e.id);}
  function need(e,good){
    if((rules.isDock?.(e)??(e.site==='dock'))&&rules.quayGoods?.includes(good))return (stock(e)[good]??0)<1;
    if(goodsFor(e.asset).includes(good))return (stock(e)[good]??0)<2;
    return (make(e.asset)?.needs[good]??0)>(stock(e)[good]??0);
  }
  const suitable=(r,s)=>Object.entries(r.needs).every(([k,n])=>(s[k]??0)>=n);
  function next(worker,lots,camp,residents=[]){
    const occupied=new Map();
    for(const person of residents){
      if(person===worker||person.offDuty||!person.dest)continue;
      occupied.set(person.dest.id,(occupied.get(person.dest.id)??0)+1);
    }
    const nearby=[...lots].sort((a,b)=>{
      const p=worker.here??camp;
      return Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z)+8*((occupied.get(a.id)??0)-(occupied.get(b.id)??0));
    });
    if(worker.cargo){
      const {good,source}=worker.cargo;
      const dest=nearby.find(e=>e.id===worker.cargo.forStall&&need(e,good))??nearby.find(e=>e.id!==source&&need(e,good))??nearby.find(e=>e.asset===(rules.warehouse??(good==='salt'?'salt-store':'communalGranary'))&&e.id!==source)??nearby.find(e=>e.id===source);
      if(dest)return {dest,action:'deliver',motion:'carry',label:'运送物资'};
    }
    const market=nearby.filter(e=>e.group==='trade');
    // A carrier replenishes the market from a producer with stock. The merchant
    // tends the counter; only a visiting buyer consumes an item there.
    if(market.length&&worker.trip%3===1){
      for(const stall of market)for(const good of goodsFor(stall.asset)){
        if((stock(stall)[good]??0)>=2)continue;
        const source=nearby.find(e=>e.group!=='trade'&&make(e.asset)?.output===good);
        if(!source)continue;
        const r=make(source.asset),inventory=stock(source);
        if(inventory[good]>0)return {dest:source,action:'pick',good,forStall:stall.id,motion:'carry',label:'领取市集货物'};
        if(suitable(r,inventory))return {dest:source,action:'make',motion:r.motion,label:r.motion==='fish'?'临溪垂钓':'采备市集物产'};
      }
    }
    if(worker.trip%3===2){
      const stall=market.find(e=>goodsFor(e.asset).some(g=>stock(e)[g]>0));
      if(stall)return {dest:stall,action:'sell',good:goodsFor(stall.asset).find(g=>stock(stall)[g]>0),motion:'trade',label:'在摊位交换物产'};
    }
    const tasks=[];
    for(const producer of nearby){
      for(const [good,count] of Object.entries(stock(producer))){
        if(producer.group!=='trade'&&count>0&&nearby.some(e=>e!==producer&&need(e,good))){
          tasks.push({dest:producer,action:'pick',good,motion:'carry',label:'领取物资'});break;
        }
      }
      const r=make(producer.asset),s=stock(producer);
      if(r&&suitable(r,s)&&(s[r.output]??0)<4)tasks.push({dest:producer,action:'make',motion:r.motion,label:r.motion==='fish'?'临溪垂钓':r.motion==='stir'?'烹煮食物':'照料与制作'});
      const selling=goodsFor(producer.asset).find(k=>s[k]>0);
      if(selling)tasks.push({dest:producer,action:'sell',good:selling,motion:'trade',label:'在摊位交换物产'});
    }
    const previous=worker.here?.id,choices=tasks.filter(t=>t.dest.id!==previous);
    const pool=choices.length?choices:tasks;
    if(pool.length)return pool[(worker.trip+worker.index)%Math.min(6,pool.length)];
    const home=worker.home??nearby.find(e=>e.group==='home')??camp;
    return {dest:home,action:'rest',motion:'rest',label:'返回住处'};
  }
  function finish(worker,job){
    const e=job.dest,s=stock(e);
    if(job.action==='make'){
      const r=make(e.asset);
      if(!r||!suitable(r,s)||(s[r.output]??0)>=4)return;
      for(const [k,n] of Object.entries(r.needs))s[k]-=n;
      s[r.output]=(s[r.output]??0)+1;
    }else if(job.action==='pick'&&!worker.cargo&&s[job.good]>0){
      s[job.good]--;worker.cargo={good:job.good,source:e.id,...(job.forStall?{forStall:job.forStall}:{})};
    }else if(job.action==='deliver'&&worker.cargo){
      const {good}=worker.cargo;s[good]=(s[good]??0)+1;worker.cargo=null;
    }else if(job.action==='sell'&&s[job.good]>0)s[job.good]--;
  }
  return {next,finish,stock};
}
