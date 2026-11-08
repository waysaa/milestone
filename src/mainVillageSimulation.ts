import {marketsFor,marketStallById,MARKET_GOODS,MARKET_NAMES} from './markets.ts';
import {VillageSimulation,type ResidentState,type BoatState} from './simulation.ts';
import {roadRoute} from './settlement.ts';
import {samplePolyline,pathHeight} from './navigation.ts';
import {sampleWaterway} from './mainVillageWorld.ts';
import {environmentAt} from './environment.ts';
import {GOODS_NAMES,type Goods,type Cargo} from './goods.ts';
import {hash} from './random.ts';
import {polygonDistance} from './footprints.ts';
import {elementBoundary} from './world.ts';
import {isAnimal} from './catalog.ts';
import {waterDistance} from './terrain.ts';
import type {World,WorldElement,Activity} from './world.ts';
import type {Point} from './terrain.ts';

type Stock=Partial<Record<Goods,number>>;
type Op={kind:'produce';goods:Goods;amount:number}|{kind:'take';goods:Goods;amount:number;optional?:boolean}|{kind:'deliver'}|{kind:'convert';goods:Goods;amount:number}|{kind:'gather';goods:Goods;amount:number}|{kind:'eat'};
type Stage={target:string;activity:Activity;seconds:number;label:string;op?:Op};
type Job={role:number;cycle:number;stages:Stage[];stage:number;arrived:boolean;until:number;sleeping:boolean};
export type VillageRecord={at:number;text:string;from?:string;to?:string;goods?:Goods;amount?:number};
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
function along(points:Point[],distance:number){for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],d=Math.hypot(b.x-a.x,b.z-a.z);if(distance<=d||i===points.length-1){const t=Math.min(1,distance/(d||1));return{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,facing:Math.atan2(b.x-a.x,b.z-a.z)};}distance-=d;}return{...points[0],facing:0};}

/** One real resident owns each task; cargo and store quantities change only on arrival. */
export class MainVillageSimulation extends VillageSimulation{
 stocks=new Map<string,Stock>();records:VillageRecord[]=[];deliveries=0;meals=0;boatTrips=0;cycles=0;marketDeliveries=0;paused=false;
 private environmentBeforePause=true;
 togglePause(){
  if(!this.paused){this.environmentBeforePause=this.world.environment.running;this.world.environment.running=false;}
  else this.world.environment.running=this.environmentBeforePause;
  this.paused=!this.paused;
 }
 private jobs=new Map<string,Job>();private carriedFrom=new Map<string,string>();private nextChat=15;
 private fisherId='villager-6';private boatPhase:'home'|'board'|'outbound'|'fish'|'return'|'land'|'unload'='home';private boatAt=0;private boatUntil=0;private fishCargo=0;private fisherRouteReady=false;
 readonly waterway=sampleWaterway(this.world.seed);readonly fishingPath=samplePolyline(this.waterway.fishing,.25);readonly canoeId='main-fishing-canoe';
 constructor(world:World){
  super(world);this.boats.clear();const dock=this.waterway.dock;this.boats.set(this.canoeId,{id:this.canoeId,...dock.water,portId:dock.id,facing:Math.atan2(this.fishingPath[1].x-dock.water.x,this.fishingPath[1].z-dock.water.z)});
  for(const e of world.elements)this.stocks.set(e.id,{});for(const stall of marketsFor(world).flatMap(m=>m.stalls))this.stocks.set(stall.id,{});
  this.stocks.set('grain-field',{grain:5});this.stocks.set('vegetable-field',{vegetables:4});this.stocks.set('main-granary',{grain:9,vegetables:4,pottery:2,cloth:2});this.stocks.set('main-fire',{meal:6});this.stocks.set('main-dock',{fish:3});
  this.market.merchants.configure(['villager-10','villager-12','villager-14','villager-15']);
  this.market.onRecord=r=>this.record(r.text,r.from,r.to,r.goods?{kind:r.goods,amount:r.amount??1}:undefined);
  for(const [i,e]of world.elements.filter(e=>e.kind==='person').entries()){
   const a=this.actors.get(e.id)!,home=world.elements.find(h=>h.id===e.homeId)!;a.x=home.access.x;a.z=home.access.z;a.mode='rest';a.activity='rest';a.nextAt=0;a.route=[];a.inside=false;a.cooldown=10+i;
   const role=i%16,job:Job={role,cycle:0,stages:[],stage:0,arrived:false,until:i*.6,sleeping:false};job.stages=this.stagesFor(a,job);this.jobs.set(e.id,job);
   if(e.id!==this.fisherId){job.stage=i%3===0?0:1;this.enterStage(a,job);}else{a.taskLabel='整理渔具，准备出发';this.boatUntil=4;}
  }
 }
 private home(a:ResidentState){const e=this.world.elements.find(e=>e.id===a.id)!;return this.world.elements.find(h=>h.id===e.homeId)!;}
 private stage(target:string,activity:Activity,seconds:number,label:string,op?:Op):Stage{return{target,activity,seconds,label,op};}
 private stagesFor(a:ResidentState,j:Job){
  const stages=this.workStagesFor(a,j),stalls=marketsFor(this.world).flatMap(m=>m.stalls);
  if(!stalls.length||j.cycle%2===0||![0,1,5,14].includes(j.role))return stages;
  const stall=stalls[(j.role+j.cycle)%stalls.length],goods=MARKET_GOODS[stall.kind].find(g=>(this.stocks.get(stall.id)?.[g]??0)>0);
  return[...stages,this.stage(stall.id,'chat',5,'到'+MARKET_NAMES[stall.kind]+'和邻居交换物品',goods?{kind:'take',goods,amount:1,optional:true}:undefined),this.stage(this.home(a).id,'carry',3,'逛完集市，沿小径回家',goods?{kind:'deliver'}:undefined)];
 }
 private workStagesFor(a:ResidentState,j:Job){
  const home=this.home(a).id,S=this.stage.bind(this),marketStalls=marketsFor(this.world).flatMap(m=>m.stalls),market=(kind:string)=>marketStalls.find(s=>s.kind===kind)?.id,trade=j.cycle%2===1,rest=S(home,'rest',5+j.role%4,'回家歇息'),eat=S('main-fire','rest',5,'在火塘吃饭',{kind:'eat'}),store=this.world.elements.filter(e=>e.kind==='granary');const depot=store[j.cycle%store.length]?.id??'main-granary';
  const ovens=this.world.elements.filter(e=>e.kind==='earthOven'||e.kind==='kitchen'),kitchen=ovens[j.cycle%ovens.length]?.id??'main-kitchen',fields=this.world.elements.filter(e=>e.kind==='millet'),field=fields[j.cycle%fields.length]?.id??'grain-field';
  switch(j.role){
   case 0:return[rest,S(field,'harvest',22,'收割成熟谷穗',{kind:'produce',goods:'grain',amount:4}),S(field,'plant',14,'整理田畦与补种'),eat];
   case 1:return[rest,S('vegetable-field','harvest',20,'采收菜园',{kind:'produce',goods:'vegetables',amount:3}),S('vegetable-field','water',12,'照料菜苗'),eat];
   case 2:return[rest,S(field,'harvest',3,'装筐，准备送粮',{kind:'take',goods:'grain',amount:2}),S(trade&&market('food')?market('food')!:depot,'carry',3,trade?'把谷物送到食物交换摊':'将谷物送入谷仓',{kind:'deliver'}),eat];
   case 3:return[rest,S('vegetable-field','harvest',3,'装筐，准备送菜',{kind:'take',goods:'vegetables',amount:2}),S(trade&&market('food')?market('food')!:depot,'carry',3,trade?'把蔬菜送到食物交换摊':'将蔬菜送入谷仓',{kind:'deliver'}),eat];
   case 4:return[rest,S(depot,'carry',3,'从谷仓领取谷物',{kind:'take',goods:'grain',amount:1}),S('main-mill','grind',14,'用石磨研磨谷物',{kind:'convert',goods:'flour',amount:1}),S(kitchen,'bake',16,'把谷粉烤成食物',{kind:'convert',goods:'meal',amount:6}),S('main-fire','carry',2,'将热食送到火塘',{kind:'deliver'}),eat];
   case 5:{const houses=this.world.elements.filter(e=>e.kind==='shelter'),destination=houses[j.cycle%houses.length].id;return[rest,S('main-fire','carry',2,'装好食物，送往住宅',{kind:'take',goods:'meal',amount:2}),S(destination,'carry',3,'把食物送到家门口',{kind:'deliver'}),eat];}
   case 7:return[rest,S('main-dock','carry',3,'从码头接下河鱼',{kind:'take',goods:'fish',amount:2}),S('main-smoking','smoke',11,'将河鱼熏制保存'),S(depot,'carry',3,'把熏鱼送入谷仓',{kind:'deliver'}),eat];
   case 8:return[rest,S('main-water','water',5,'在河边装满水罐',{kind:'gather',goods:'water',amount:2}),S('main-kitchen','carry',3,'为灶棚送水',{kind:'deliver'}),S('main-trough','water',5,'添满牲畜饮水'),eat];
   case 9:return[rest,S('main-water','harvest',5,'采集河岸陶泥',{kind:'gather',goods:'clay',amount:2}),S('main-pottery','pottery',20,'捏制新的陶罐',{kind:'convert',goods:'pottery',amount:2}),S('main-kiln','bake',14,'在泥窑烧制陶器'),S(trade&&market('pottery')?market('pottery')!:depot,'carry',3,trade?'把烧好的陶器送到集市':'将陶器送入谷仓',{kind:'deliver'})];
   case 10:return[rest,S('main-laundry','wash',20,'在河边浣洗衣物'),S('main-clothes','hang',13,'把衣物晾在草绳上'),eat];
   case 11:return[rest,S('main-flax','harvest',7,'采集纺织纤维',{kind:'gather',goods:'fiber',amount:1}),S('main-loom','weave',22,'在织棚编成粗布',{kind:'convert',goods:'cloth',amount:1}),S(trade&&market('textiles')?market('textiles')!:depot,'carry',3,trade?'把粗布送到草织物交换摊':'把粗布送入谷仓',{kind:'deliver'}),eat];
   case 12:if(trade&&market('food'))return[rest,S('main-feeder','feed',11,'给圈里的牲畜添草'),S(market('food')!,'chat',5,'到集市换取蔬菜',{kind:'take',goods:'vegetables',amount:1}),S(home,'carry',3,'把集市换来的食物带回家',{kind:'deliver'}),eat];return[rest,S('main-feeder','feed',11,'照料圈内的牲畜'),S('main-trough','water',6,'清理饮水槽'),S('main-orchard','harvest',7,'采集村边野果'),eat];
   case 13:return[rest,S('main-tools','chop',24,'打磨和修补石器',{kind:'gather',goods:'tools',amount:1}),S(trade&&market('tools')?market('tools')!:depot,'carry',3,trade?'把修好的石器送到集市':'把修好的石器送入谷仓',{kind:'deliver'}),eat];
   case 14:return[rest,S(depot,'carry',3,'领取炊煮用的蔬菜',{kind:'take',goods:'vegetables',amount:1}),S('main-kitchen','cook',20,'用蔬菜准备热食',{kind:'convert',goods:'meal',amount:6}),S('main-fire','carry',3,'为火塘添上热食',{kind:'deliver'}),eat];
   default:return[rest,S('rice-field','plant',20,'在水田补栽秧苗'),S('rice-field','water',7,'照看水田'),S('main-fire','rest',7,'在火塘旁歇脚',{kind:'eat'})];
  }
 }
 private destination(id:string){const stall=marketStallById(this.world,id);if(stall)return stall;return id==='main-dock'?{id,...this.waterway.dock.land,access:this.waterway.dock.land}:this.world.elements.find(e=>e.id===id);}
 private enterStage(a:ResidentState,j:Job){
  const step=j.stages[j.stage],target=this.destination(step.target);if(!target){j.stage=(j.stage+1)%j.stages.length;return;}
  let goal=target.access;
  const lots=this.world.elements.filter(e=>e.kind!=='person'&&!isAnimal(e.kind)&&!['flowers','reeds'].includes(e.kind)),free=(p:Point)=>waterDistance(p.x,p.z,this.world.seed)>.25&&lots.every(e=>polygonDistance(p,elementBoundary(e))>.12)&&[...this.actors.values()].every(other=>other.id===a.id||other.inside||distance(p,other.mode==='travel'&&other.route.length?other.route.at(-1)!:other)>.37);
  if(step.target==='main-fire'&&step.activity==='rest'){
   for(let i=0;i<16;i++){const angle=(i+(hash(a.id)%16))/16*Math.PI*2,p={x:target.x+Math.cos(angle)*1.32,z:target.z+Math.sin(angle)*1.32};if(free(p)){goal=p;break;}}
  }else if(step.target!==this.home(a).id){
   const dx=target.x-target.access.x,dz=target.z-target.access.z,d=Math.hypot(dx,dz)||1;
   for(const offset of[0,.45,-.45,.85,-.85]){const p={x:target.access.x+dz/d*offset,z:target.access.z-dx/d*offset};if(free(p)){goal=p;break;}}
  }
  a.inside=false;a.targetId=target.id;a.taskLabel=step.label;a.workFacing=Math.atan2(target.x-goal.x,target.z-goal.z);a.activity=a.cargo?'carry':'walk';a.route=roadRoute(this.world,a,goal);if(step.target===this.home(a).id&&step.activity==='rest'){const dx=target.x-target.access.x,dz=target.z-target.access.z,d=Math.hypot(dx,dz)||1;a.route.push({x:target.access.x+dx/d*.55,z:target.access.z+dz/d*.55});}a.mode='travel';j.arrived=false;j.until=Infinity;
 }
 private record(text:string,from?:string,to?:string,cargo?:Cargo){this.records.unshift({at:this.time,text,from,to,goods:cargo?.kind,amount:cargo?.amount});if(this.records.length>60)this.records.pop();}
 private operate(a:ResidentState,stage:Stage){
  const op=stage.op;if(!op)return true;const id=stage.target,stock=this.stocks.get(id)??{};this.stocks.set(id,stock);
  if(marketStallById(this.world,id)&&(op.kind==='take'||op.kind==='deliver')&&!this.market.merchants.interact(id,a,this.time,this.actors,op.kind==='deliver'?'接下邻居送来的物品':'和邻居当面交换物品'))return false;
  if(op.kind==='produce'){stock[op.goods]=Math.min(14,(stock[op.goods]??0)+op.amount);this.record('田间收获 · '+GOODS_NAMES[op.goods]+' +'+op.amount,id,id,{kind:op.goods,amount:op.amount});}
  if(op.kind==='take'){const available=stock[op.goods]??0;if(available<=0)return!!op.optional;const amount=Math.min(available,op.amount);stock[op.goods]=available-amount;a.cargo={kind:op.goods,amount};this.carriedFrom.set(a.id,id);}
  if(op.kind==='gather'){a.cargo={kind:op.goods,amount:op.amount};this.carriedFrom.set(a.id,id);}
  if(op.kind==='convert'){if(!a.cargo)return false;a.cargo={kind:op.goods,amount:op.amount};if(op.goods==='meal')this.meals+=op.amount;}
  if(op.kind==='deliver'&&a.cargo){const cargo=a.cargo;stock[cargo.kind]=(stock[cargo.kind]??0)+cargo.amount;this.deliveries++;if(marketStallById(this.world,id))this.marketDeliveries++;const name=marketStallById(this.world,id)?'集市到货':id.startsWith('home')?(cargo.kind==='meal'?'送餐到家':'物品到家'):id==='main-fire'?'火塘备餐':id.includes('granary')?'物资入仓':'完成交接';this.record(name+' · '+GOODS_NAMES[cargo.kind]+' +'+cargo.amount,this.carriedFrom.get(a.id),id,cargo);delete a.cargo;this.carriedFrom.delete(a.id);}
  if(op.kind==='eat'&&(stock.meal??0)>0)stock.meal=(stock.meal??0)-1;
  return true;
 }
 private walk(a:ResidentState,dt:number){
  let step=.82*a.speed*dt;const nearby=[...this.actors.values()].some(b=>b.id!==a.id&&!b.inside&&!b.seated&&b.mode==='travel'&&distance(a,b)<.35&&hash(a.id)>hash(b.id));if(nearby)step*=.5;
  while(a.route.length){const p=a.route[0],d=distance(a,p);if(d<.025){a.route.shift();continue;}a.facing=Math.atan2(p.x-a.x,p.z-a.z);if(d<=step){a.x=p.x;a.z=p.z;step-=d;a.route.shift();}else{a.x+=(p.x-a.x)*step/d;a.z+=(p.z-a.z)*step/d;break;}}
 }
 private tickJob(a:ResidentState,j:Job,dt:number){
  if(a.partnerId){if(this.time<(a.socialUntil??0)){a.facing=Math.atan2(this.actors.get(a.partnerId)!.x-a.x,this.actors.get(a.partnerId)!.z-a.z);a.mode=this.time<(a.socialUntil??0)-2.8?'greet':'chat';return;}delete a.partnerId;delete a.socialUntil;a.mode='rest';j.until=this.time+1;}
  const env=environmentAt(this.world.environment,this.world.seed),resting=env.night||env.rain>.7||env.snow>0;
  if(resting&&!a.cargo&&!j.sleeping){j.stages=[this.stage(this.home(a).id,'rest',6,'回到家中休息')];j.stage=0;j.sleeping=true;this.enterStage(a,j);}else if(!resting&&j.sleeping){j.sleeping=false;j.stages=this.stagesFor(a,j);j.stage=0;this.enterStage(a,j);}
  if(a.mode==='travel'){this.walk(a,dt);if(!a.route.length){const step=j.stages[j.stage],stall=marketStallById(this.world,step.target);a.mode=step.activity==='rest'?'rest':stall?(a.cargo?'wait':'chat'):'work';a.activity=step.activity;a.facing=a.workFacing??a.facing;j.arrived=true;j.until=this.time+step.seconds;a.inside=step.target===this.home(a).id&&step.activity==='rest';if(stall)this.market.merchants.interact(stall.id,a,this.time,this.actors,'招呼邻居，一起查看摊上的物品');}}
  else if(j.arrived&&this.time>=j.until){if(j.sleeping){j.until=this.time+6;return;}if(!this.operate(a,j.stages[j.stage])){a.mode='wait';a.taskLabel=marketStallById(this.world,j.stages[j.stage].target)?'等摊主到位，再当面交接':'等候物资到达';j.until=this.time+2;return;}j.stage++;if(j.stage>=j.stages.length){j.stage=0;j.cycle++;this.cycles++;j.stages=this.stagesFor(a,j);}this.enterStage(a,j);}
 }
 private tickFishing(dt:number){
  const a=this.actors.get(this.fisherId);if(!a)return;const boat=this.boats.get(this.canoeId)!,dock=this.waterway.dock,env=environmentAt(this.world.environment,this.world.seed),home=this.home(a);
  if(this.boatPhase==='home'){
   a.taskLabel=env.night?'在家休息':'带上渔具前往河边';if(env.night||env.rain>.7||env.snow){if(distance(a,home.access)>.08){a.route=roadRoute(this.world,a,home.access);a.mode='travel';a.activity='walk';this.boatUntil=Infinity;}else{a.inside=true;a.mode='rest';}return;}a.inside=false;
   if(this.time<this.boatUntil){a.mode='rest';return;}if(!this.fisherRouteReady){a.route=roadRoute(this.world,a,dock.land);a.mode='travel';a.activity='walk';this.fisherRouteReady=true;}this.walk(a,dt);
   if(!a.route.length){this.boatPhase='board';this.boatAt=0;this.fisherRouteReady=false;}return;
  }
  if(this.boatPhase==='board'||this.boatPhase==='land'){
   const boarding=this.boatPhase==='board';this.boatAt=Math.min(1,this.boatAt+dt/2.4);const t=this.boatAt,from=boarding?dock.land:boat,to=boarding?boat:dock.land;a.x=from.x+(to.x-from.x)*t;a.z=from.z+(to.z-from.z)*t;a.y=boarding?pathHeight(dock.land,this.world.seed,[])*(1-t)-.065*t:-.065*(1-t)+pathHeight(dock.land,this.world.seed,[])*t;a.mode=boarding?'board':'land';a.activity='walk';a.seated=boarding?t>.65:t<.3;a.paddling=false;a.facing=Math.atan2(to.x-from.x,to.z-from.z);a.taskLabel=boarding?'登上独木舟':'靠岸卸下渔获';
   if(t===1){this.boatAt=0;if(boarding)this.boatPhase='outbound';else{this.boatPhase='unload';this.boatUntil=this.time+4;a.seated=false;delete a.y;}}return;
  }
  if(this.boatPhase==='outbound'||this.boatPhase==='return'){
   const points=this.boatPhase==='outbound'?this.fishingPath:[...this.fishingPath].reverse(),total=points.slice(1).reduce((n,p,i)=>n+distance(p,points[i]),0);this.boatAt=Math.min(total,this.boatAt+dt*.78);const p=along(points,this.boatAt);boat.x=p.x;boat.z=p.z;boat.facing=p.facing;a.x=p.x;a.z=p.z;a.facing=p.facing;a.y=-.065;a.mode='sail';a.seated=a.paddling=true;a.activity='walk';a.taskLabel=this.boatPhase==='outbound'?'沿河划向捕鱼处':'载着河鱼返回码头';
   if(this.boatAt>=total){this.boatAt=0;if(this.boatPhase==='outbound'){this.boatPhase='fish';this.boatUntil=this.time+10;}else this.boatPhase='land';}return;
  }
  if(this.boatPhase==='fish'){a.taskLabel='在河湾下网捕鱼';a.paddling=false;if(this.time>=this.boatUntil){this.fishCargo=4;boat.cargo={kind:'fish',amount:4};this.boatPhase='return';this.record('渔舟收网 · 正载鱼返港');}return;}
  if(this.boatPhase==='unload'){a.mode='work';a.activity='harvest';a.taskLabel='将河鱼卸到码头';if(this.time>=this.boatUntil){const stock=this.stocks.get('main-dock')??{};stock.fish=(stock.fish??0)+this.fishCargo;this.stocks.set('main-dock',stock);this.record('渔舟返港 · 河鱼 +'+this.fishCargo,'fishing-water','main-dock',{kind:'fish',amount:this.fishCargo});this.fishCargo=0;delete boat.cargo;this.boatTrips++;this.boatPhase='home';this.boatUntil=this.time+8;a.route=roadRoute(this.world,a,home.access);a.mode='travel';a.activity='walk';this.fisherRouteReady=false;
    // Walk home as the first leg of the next respite, before another departure.
    this.boatUntil=Infinity;
   }}
 }
 override tick(dt:number){
  if(this.paused)return;
  const delta=Math.min(dt,.08);this.time+=delta;
  this.market.merchants.tick(this.time,delta,this.actors,this.stocks);
  for(const [id,j]of this.jobs){if(id===this.fisherId||this.market.merchants.owns(id))continue;const a=this.actors.get(id);if(a)this.tickJob(a,j,delta);}
  const fisher=this.actors.get(this.fisherId);if(fisher&&this.boatPhase==='home'&&this.boatUntil===Infinity){this.walk(fisher,delta);if(!fisher.route.length){fisher.mode='rest';fisher.inside=true;delete fisher.y;this.boatUntil=this.time+8;}}else this.tickFishing(delta);
  if(this.time>=this.nextChat){this.nextChat=this.time+7;const ready=[...this.actors.values()].filter(a=>a.id!==this.fisherId&&!this.market.merchants.owns(a.id)&&!a.inside&&a.mode==='rest'&&a.cooldown<=this.time);for(const a of ready){const b=ready.find(b=>b.id>a.id&&distance(a,b)<1.6);if(b){for(const [s,other]of[[a,b],[b,a]]){s.partnerId=other.id;s.socialUntil=this.time+4.5;s.cooldown=this.time+35;s.mode='greet';}break;}}}
 }
 stock(id:string,kind:Goods){return this.stocks.get(id)?.[kind]??0;}
 get marketStocks(){return new Map(marketsFor(this.world).flatMap(m=>m.stalls).map(s=>[s.id,this.stocks.get(s.id)??{}]));}
 get report(){return{marketDeliveries:this.marketDeliveries,deliveries:this.deliveries,meals:this.meals,boatTrips:this.boatTrips,cycles:this.cycles,grain:[...this.stocks.values()].reduce((n,s)=>n+(s.grain??0),0),fish:[...this.stocks.values()].reduce((n,s)=>n+(s.fish??0),0),visible:[...this.actors.values()].filter(a=>!a.inside).length,record:this.records[0]?.text??'村民正沿小径出门，各自开始一天的工作'};}
}
