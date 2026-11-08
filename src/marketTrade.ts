import {LIVING_RECIPES} from './livingRecipes.ts';
import {MARKET_GOODS,MARKET_NAMES,marketStallById,marketsFor,type MarketStall} from './markets.ts';
import {roadRoute} from './settlement.ts';
import {fieldLayout,leaveField,occupiedField} from './fieldWork.ts';
import {isField} from './catalog.ts';
import {interactionSpace,departInteraction,waitingPlace,occupiedWorkpoint} from './interactionSpaces.ts';
import {environmentAt} from './environment.ts';
import {hash} from './random.ts';
import {GOODS_NAMES,type Goods} from './goods.ts';
import type {ResidentState} from './simulation.ts';
import type {Activity,World,WorldElement} from './world.ts';
import type {Point} from './terrain.ts';
import {MarketResidents} from './marketResidents.ts';

type TradeJob={phase:'collect'|'deliver'|'browse'|'home';stallId:string;goods:Goods;amount:number;targetId:string;sourceId:string;point:Point;facing:number;activity:Activity;until:number;arrived:boolean;homeId:string;queued?:boolean};
export type MarketRecord={at:number;text:string;from?:string;to?:string;goods?:Goods;amount?:number};
const SOURCE_JOBS:{goods:Goods;activity:Activity;kinds:string[];stall:MarketStall['kind']}[]=[
 {goods:'fruit',activity:'harvest',kinds:['berries','orchard'],stall:'food'},
 {goods:'nuts',activity:'harvest',kinds:['hazel'],stall:'food'},
 {goods:'mushrooms',activity:'harvest',kinds:['mushrooms'],stall:'food'},
 {goods:'basket',activity:'weave',kinds:['baskets'],stall:'textiles'},
 {goods:'vegetables',activity:'harvest',kinds:['vegetables','gourd','taro'],stall:'food'},
 {goods:'grain',activity:'harvest',kinds:['millet','wheat','rice'],stall:'food'},
 {goods:'pottery',activity:'pottery',kinds:['pottery','kilnHut'],stall:'pottery'},
 {goods:'cloth',activity:'weave',kinds:['loomHut','groundLoom','baskets'],stall:'textiles'},
 {goods:'tools',activity:'chop',kinds:['toolHut','stones','toolRack'],stall:'tools'}
];
for(const[kind,recipe]of Object.entries(LIVING_RECIPES))if(recipe.output&&!SOURCE_JOBS.some(j=>j.goods===recipe.output&&j.kinds.includes(kind)))SOURCE_JOBS.push({goods:recipe.output,activity:recipe.activity,kinds:[kind],stall:'food'});
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);

/** Transient work → delivery → exchange → home trips; no extra clock or fixed merchant crowd. */
export class MarketExchange{
 readonly stocks=new Map<string,Partial<Record<Goods,number>>>();readonly records:MarketRecord[]=[];
 readonly merchants:MarketResidents;onRecord?:(record:MarketRecord)=>void;
 deliveries=0;homeDeliveries=0;private jobs=new Map<string,TradeJob>();private nextStart=5;private serial=0;private world:World;
 constructor(world:World){this.world=world;this.merchants=new MarketResidents(world,r=>this.note(r));this.sync(world);}
 sync(world:World){this.world=world;this.merchants.sync(world);for(const m of marketsFor(world))for(const s of m.stalls)if(!this.stocks.has(s.id))this.stocks.set(s.id,{});}
 busy(id:string){return this.jobs.has(id)||this.merchants.owns(id);}
 private note(record:MarketRecord){this.records.unshift(record);if(this.records.length>80)this.records.pop();this.onRecord?.(record);}
 private sourceStocks?:Map<string,Partial<Record<Goods,number>>>;
 private externalUnavailable:ReadonlySet<string>=new Set();
 reserveResidents(ids:ReadonlySet<string>){this.externalUnavailable=ids;}
 bindSourceStocks(stocks:Map<string,Partial<Record<Goods,number>>>){this.sourceStocks=stocks;}
 private go(actor:ResidentState,job:TradeJob,target:WorldElement|MarketStall,activity:Activity,label:string,time:number){
  const element=this.world.elements.find(e=>e.id===target.id),field=element&&isField(element.kind)?element:undefined,space=element?interactionSpace(this.world,element):undefined,harvesting=field&&activity==='harvest'&&!this.sourceStocks,goal=harvesting?fieldLayout(field).sites[0]??field.access:space?.point??target.access,current=occupiedField(this.world.elements,actor),exit=current?leaveField(current,actor):departInteraction(this.world,actor,this.world.elements.find(e=>e.id===actor.targetId));
  actor.inside=false;actor.targetId=target.id;actor.taskLabel=label;actor.activity=actor.cargo?'carry':'walk';actor.route=[...exit,...roadRoute(this.world,exit.at(-1)!,target.access),...(harvesting?[goal]:space?.approach.slice(1)??[])];actor.mode='travel';
  job.targetId=target.id;job.point=goal;job.facing=Math.atan2(target.x-goal.x,target.z-goal.z);job.activity=activity;job.arrived=false;job.queued=false;job.until=time+5;
 }
 private start(time:number,actors:Map<string,ResidentState>){
  const env=environmentAt(this.world.environment,this.world.seed);if(env.night||env.rain>.25||env.snow)return;
  for(const market of marketsFor(this.world)){
   const residents=[...actors.values()].filter(a=>a.settlementId===market.settlementId&&!a.tripId&&!a.partnerId&&!a.cargo&&!a.inside&&!this.busy(a.id)&&!this.externalUnavailable.has(a.id)&&['work','rest'].includes(a.mode)),active=[...this.jobs.keys()].map(id=>actors.get(id)).filter(a=>a?.settlementId===market.settlementId).length;
   const localCount=[...actors.values()].filter(a=>a.homeSettlementId===market.settlementId).length;if(active>=Math.max(1,Math.floor(localCount*.22))||!residents.length)continue;
   const actor=residents[(this.serial+hash(market.id))%residents.length],person=this.world.elements.find(e=>e.id===actor.id)!;
   for(let k=0;k<SOURCE_JOBS.length;k++){
    const sourceJob=SOURCE_JOBS[(this.serial+k)%SOURCE_JOBS.length],stall=market.stalls.find(s=>MARKET_GOODS[s.kind].includes(sourceJob.goods)),sources=this.world.elements.filter(e=>e.settlementId===market.settlementId&&sourceJob.kinds.includes(e.kind)&&(!this.sourceStocks||(this.sourceStocks.get(e.id)?.[sourceJob.goods]??0)>0));if(!stall||!sources.length)continue;
    const source=sources[(hash(actor.id)+this.serial)%sources.length],job:TradeJob={phase:'collect',stallId:stall.id,goods:sourceJob.goods,amount:2,targetId:source.id,sourceId:source.id,point:source.access,facing:0,activity:sourceJob.activity,until:time+12,arrived:false,homeId:person.homeId!};
    this.jobs.set(actor.id,job);this.go(actor,job,source,this.sourceStocks?'carry':sourceJob.activity,this.sourceStocks?`领取已备好的${GOODS_NAMES[sourceJob.goods]}，准备送往集市`:`为集市${sourceJob.activity==='harvest'?'采收':'制作'}${GOODS_NAMES[sourceJob.goods]}`,time);actor.cooldown=time+30;this.serial++;break;
   }
  }
 }
 tick(time:number,dt:number,actors:Map<string,ResidentState>){
  this.merchants.tick(time,dt,actors,this.stocks,new Set([...this.jobs.keys(),...this.externalUnavailable]));
  if(time>=this.nextStart){this.nextStart=time+7;this.start(time,actors);}
  for(const [id,job]of this.jobs){
   const actor=actors.get(id);if(!actor){this.jobs.delete(id);continue;}
   const target=this.world.elements.find(e=>e.id===job.targetId),space=target?interactionSpace(this.world,target):undefined,people=[...actors.values()],blocked=!!space?.registered&&occupiedWorkpoint(people,id,job.targetId,space.point);
   if(actor.mode==='wait'&&!job.arrived){if(blocked)continue;actor.mode='travel';actor.activity=actor.cargo?'carry':'walk';}
   if(actor.mode==='travel'){
    let remaining=.72*actor.speed*dt;while(actor.route.length){if(actor.route.length===1&&blocked){if(!job.queued&&target){const wait=waitingPlace(this.world,target,actor,people.filter(p=>p.id!==id&&!p.inside));job.queued=true;if(wait&&dist(actor,wait)>.06){actor.route.unshift(wait);continue;}}actor.mode='wait';actor.activity='rest';actor.taskLabel='等邻居交接完，再领取这一批物品';break;}const p=actor.route[0],d=dist(actor,p);if(d<.015){actor.route.shift();continue;}actor.facing=Math.atan2(p.x-actor.x,p.z-actor.z);if(d<=remaining){actor.x=p.x;actor.z=p.z;remaining-=d;actor.route.shift();}else{actor.x+=(p.x-actor.x)/d*remaining;actor.z+=(p.z-actor.z)/d*remaining;break;}}
    if(!actor.route.length){if(dist(actor,job.point)>.15){this.jobs.delete(id);actor.mode='rest';actor.activity='rest';actor.nextAt=time+2;continue;}actor.mode=job.phase==='home'?'rest':job.phase==='deliver'?'wait':'work';actor.activity=job.activity;actor.facing=job.facing;job.arrived=true;job.until=time+(job.phase==='collect'?(this.sourceStocks?3:11+hash(id)%5):job.phase==='browse'?5:3);if(job.phase==='home')actor.inside=true;if(job.phase==='deliver'||job.phase==='browse')this.merchants.interact(job.targetId,actor,time,actors,'招呼邻居，一起查看交换物');}
    continue;
   }
   if(!job.arrived||time<job.until)continue;
   const stall=marketStallById(this.world,job.stallId),home=this.world.elements.find(e=>e.id===job.homeId)!;
   if(!stall){actor.inside=false;actor.mode='rest';actor.nextAt=time+1;this.jobs.delete(id);continue;}
   if(job.phase==='collect'){
    if(this.sourceStocks){const stock=this.sourceStocks.get(job.sourceId)??{},amount=Math.min(job.amount,stock[job.goods]??0);if(amount<1){job.phase='home';this.go(actor,job,home,'rest','这一批已经领完，先回家歇脚，等下一批备好',time);continue;}stock[job.goods]=(stock[job.goods]??0)-amount;job.amount=amount;}actor.cargo={kind:job.goods,amount:job.amount};job.phase='deliver';this.go(actor,job,stall,'chat',`把${GOODS_NAMES[job.goods]}送到${MARKET_NAMES[stall.kind]}`,time);
   }else if(job.phase==='deliver'){
    if(!this.merchants.interact(stall.id,actor,time,actors,'接下邻居送来的'+GOODS_NAMES[job.goods])){job.until=time+2;actor.taskLabel='等摊主来接货';continue;}
    if(actor.cargo){const stock=this.stocks.get(stall.id)!;stock[actor.cargo.kind]=(stock[actor.cargo.kind]??0)+actor.cargo.amount;this.note({at:time,text:`集市到货 · ${GOODS_NAMES[actor.cargo.kind]} +${actor.cargo.amount}`,from:job.sourceId,to:stall.id,goods:actor.cargo.kind,amount:actor.cargo.amount});delete actor.cargo;this.deliveries++;}
    const market=marketsFor(this.world).find(m=>m.stalls.some(s=>s.id===stall.id))!,browse=market.stalls[(hash(id)+this.serial)%market.stalls.length];job.phase='browse';this.go(actor,job,browse,'chat','看看邻摊，交换家里需要的东西',time);
   }else if(job.phase==='browse'){
    const at=marketStallById(this.world,job.targetId)??stall,stock=this.stocks.get(at.id)!,goods=MARKET_GOODS[at.kind].find(g=>g!==job.goods&&(stock[g]??0)>0);
    if(!this.merchants.interact(at.id,actor,time,actors,'和邻居商量交换家里需要的物品')){job.until=time+2;continue;}
    if(goods){stock[goods]=(stock[goods]??0)-1;actor.cargo={kind:goods,amount:1};this.note({at:time,text:`以物易物 · 带回${GOODS_NAMES[goods]}`,from:at.id,to:home.id,goods,amount:1});}
    job.phase='home';this.go(actor,job,home,'rest',actor.cargo?'把交换来的物品带回家':'逛完集市，回家歇脚',time);
   }else{
    if(actor.cargo){const stock=this.stocks.get(home.id)??{};stock[actor.cargo.kind]=(stock[actor.cargo.kind]??0)+actor.cargo.amount;this.stocks.set(home.id,stock);this.homeDeliveries++;delete actor.cargo;}actor.inside=false;actor.mode='rest';actor.activity='rest';actor.nextAt=time+1;actor.cooldown=time+32;this.jobs.delete(id);
   }
  }
 }
}
