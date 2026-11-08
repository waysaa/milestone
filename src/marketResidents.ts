import {marketsFor,marketStallById,MARKET_NAMES,MARKET_GOODS,type MarketStall} from './markets.ts';
import {obstaclesFor,roadRoute} from './settlement.ts';
import {segmentClear,terrainRoute} from './navigation.ts';
import {polygonDistance} from './footprints.ts';
import {waterDistance,groundHeight,type Point} from './terrain.ts';
import {environmentAt} from './environment.ts';
import {GOODS_NAMES,type Goods,type Cargo} from './goods.ts';
import {hash} from './random.ts';
import {definition} from './catalog.ts';
import {interactionSpace,departInteraction} from './interactionSpaces.ts';
import {groundPlane,fromPlane} from './pixelProjection.ts';
import type {ResidentState} from './simulation.ts';
import type {World} from './world.ts';

type Stand={point:Point;facing:number;fromAccess:Point[];visibilityScore:number};
export type MerchantDuty={residentId:string;stallId:string;settlementId:string;homeId:string;point:Point;phase:'commute'|'trade'|'home';arrived:boolean;interactions:number;customerId?:string;serviceUntil:number;sortingUntil:number;nextSortAt:number};
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const stands=new WeakMap<World,Map<string,Stand|null>>();

/** Conservative fixed-isometric occlusion estimate in world-sized screen units. Lower is clearer. */
export function marketMerchantVisibility(world:World,point:Point){
 const foot=groundPlane(point,world.seed),samples=[{x:0,y:.69,weight:5},{x:0,y:.43,weight:3},{x:-.14,y:.48,weight:1},{x:.14,y:.48,weight:1}],screens:{x:number;y:number;halfWidth:number;height:number}[]=[];
 for(const e of world.elements){const def=definition(e.kind);if(def.group!=='building'&&def.group!=='home'&&!['bamboo','orchard','willow','drying','clothesline','smokingRack'].includes(e.kind))continue;
  const p=groundPlane(e,world.seed),large=def.group==='building'||def.group==='home';screens.push({...p,halfWidth:large?Math.max(1.35,def.radius*1.35):.85,height:large?(e.kind==='shelter'&&e.variant%6===4?2.6:2.25):1.65});
 }
 for(const market of marketsFor(world))for(const stall of market.stalls)screens.push({...groundPlane(stall,world.seed),halfWidth:.92,height:1.65});
 let score=0;
 for(const object of screens){if(object.y>foot.y+.025)continue;for(const sample of samples){const dx=Math.abs(foot.x+sample.x-object.x),dy=foot.y+sample.y-object.y;if(dx<object.halfWidth+.1&&dy>-.08&&dy<object.height+.12)score+=sample.weight*(.4+.6*Math.min(1,(object.halfWidth+.1-dx)/.3));}}
 return score;
}

/** The customer keeps its saved entrance; merchants use the clearest reachable counter corner. */
export function marketMerchantStand(world:World,stall:MarketStall):Stand|undefined{
 let cache=stands.get(world);if(!cache){cache=new Map();stands.set(world,cache);}if(cache.has(stall.id))return cache.get(stall.id)??undefined;
 const obstacles=obstaclesFor(world),dx=stall.access.x-stall.x,dz=stall.access.z-stall.z,d=Math.hypot(dx,dz)||1,front={x:dx/d,z:dz/d},candidates:{point:Point;score:number;order:number}[]=[];
 // The authored counter always faces the fixed camera. Saved rotation is a
 // navigation entrance, so it must not be mistaken for the sprite's back.
 const projected=groundPlane(stall,world.seed);
 for(const x of[-1.04,1.04,-1.22,1.22])for(const y of[.04,.2,-.14]){
  let point=fromPlane(projected.x+x,projected.y+y,groundHeight(stall.x,stall.z,world.seed)+.1);
  for(let i=0;i<3;i++)point=fromPlane(projected.x+x,projected.y+y,groundHeight(point.x,point.z,world.seed)+.1);
  if(distance(point,stall.access)>.7&&distance(point,stall.access)<2.8&&waterDistance(point.x,point.z,world.seed)>.35&&!obstacles.some(o=>o.polygon?polygonDistance(point,o.polygon)<.18:distance(point,o)<o.radius+.18))candidates.push({point,score:marketMerchantVisibility(world,point),order:candidates.length-100});
 }
 const offsets:[number,number][]=[];for(const back of[.72,.9,1.12])for(const side of[.72,-.72,0,1,-1])offsets.push([-back,side]);
 for(const near of[-.45,0,.35,.6])for(const side of[.85,-.85,1.08,-1.08,1.3,-1.3])offsets.push([near,side]);
 for(const [order,[near,side]]of offsets.entries()){
  const point={x:stall.x+front.x*near+front.z*side,z:stall.z+front.z*near-front.x*side};
  if(distance(point,stall.access)<.7||distance(point,stall.access)>2.1)continue;
  if(waterDistance(point.x,point.z,world.seed)<.35||obstacles.some(o=>o.polygon?polygonDistance(point,o.polygon)<.18:distance(point,o)<o.radius+.18))continue;
  candidates.push({point,score:marketMerchantVisibility(world,point),order});
 }
 // Visibility is cheap to rank; only the first few dry candidates need a route search.
 candidates.sort((a,b)=>a.score-b.score||a.order-b.order);
 for(const {point,score}of candidates.slice(0,8)){
  if([...cache.values()].some(stand=>stand&&distance(stand.point,point)<.55))continue;
  const route=terrainRoute(world.seed,stall.access,point,'walk',obstacles,world.bridges,7000);
  if(!route)continue;const stand={point,facing:Math.atan2(stall.access.x-point.x,stall.access.z-point.z),fromAccess:route,visibilityScore:score};cache.set(stall.id,stand);return stand;
 }
 cache.set(stall.id,null);return;
}
function safeRoute(world:World,from:Point,to:Point){
 const obstacles=obstaclesFor(world),road=roadRoute(world,from,to);
 if(road.length&&distance(road.at(-1)!,to)<.05&&road.every((p,i)=>!i||segmentClear(road[i-1],p,world.seed,'walk',obstacles,world.bridges)))return road;
 return terrainRoute(world.seed,from,to,'walk',obstacles,world.bridges,14000);
}

/** Existing people own the stalls for this session. No extra resident, home or persistent job class. */
export class MarketResidents{
 readonly assignments=new Map<string,MerchantDuty>();
 private world:World;private eligibleIds?:Set<string>;private note:(record:{at:number;text:string;from?:string;to?:string})=>void;
 private displayed=new Map<string,Cargo>();private stocks=new Map<string,Partial<Record<Goods,number>>>();
 constructor(world:World,note:(record:{at:number;text:string;from?:string;to?:string})=>void){this.world=world;this.note=note;}
 sync(world:World){this.world=world;}
 configure(eligibleIds:readonly string[]){this.eligibleIds=new Set(eligibleIds);}
 owns(id:string){return[...this.assignments.values()].some(d=>d.residentId===id);}
 present(stallId:string,actors:Map<string,ResidentState>){const duty=this.assignments.get(stallId),actor=duty&&actors.get(duty.residentId);return!!(duty?.phase==='trade'&&duty.arrived&&actor&&!actor.inside&&distance(actor,duty.point)<.15);}
 private returnDisplay(duty:MerchantDuty,actor:ResidentState){const cargo=this.displayed.get(actor.id);if(!cargo)return;const stock=this.stocks.get(duty.stallId)??{};stock[cargo.kind]=(stock[cargo.kind]??0)+cargo.amount;this.stocks.set(duty.stallId,stock);delete actor.cargo;this.displayed.delete(actor.id);}
 interact(stallId:string,customer:ResidentState,time:number,actors:Map<string,ResidentState>,label='交接物品'){
  if(!this.present(stallId,actors))return false;const duty=this.assignments.get(stallId)!,merchant=actors.get(duty.residentId)!;
  if(distance(customer,merchant)>3)return false;
  this.returnDisplay(duty,merchant);
  if(duty.customerId!==customer.id||time>duty.serviceUntil)duty.interactions++;
  duty.customerId=customer.id;duty.serviceUntil=time+3;merchant.mode='chat';merchant.activity='chat';merchant.taskLabel=label;merchant.facing=Math.atan2(customer.x-merchant.x,customer.z-merchant.z);customer.facing=Math.atan2(merchant.x-customer.x,merchant.z-customer.z);return true;
 }
 private send(actor:ResidentState,duty:MerchantDuty,to:Point,phase:MerchantDuty['phase'],time:number){
 const departure=departInteraction(this.world,actor,this.world.elements.find(e=>e.id===actor.targetId)),route=safeRoute(this.world,departure.at(-1)!,to);if(!route)return false;
  const home=phase==='home'?this.world.elements.find(e=>e.id===duty.homeId):undefined;if(home)route.push(...interactionSpace(this.world,home).approach.slice(1));route.unshift(...departure.slice(0,-1));
  duty.phase=phase;duty.arrived=false;actor.inside=false;actor.seated=actor.paddling=false;delete actor.y;actor.route=route;actor.mode='travel';actor.activity='walk';actor.marketStallId=duty.stallId;actor.targetId=phase==='home'?duty.homeId:duty.stallId;actor.cooldown=time+60;actor.taskLabel=phase==='home'?'收好摊位，沿小径回家':'去集市开摊，整理交换物';return true;
 }
 private walk(actor:ResidentState,dt:number){let step=.76*actor.speed*dt;while(actor.route.length){const p=actor.route[0],d=distance(actor,p);if(d<.015){actor.route.shift();continue;}actor.facing=Math.atan2(p.x-actor.x,p.z-actor.z);if(d<=step){actor.x=p.x;actor.z=p.z;step-=d;actor.route.shift();}else{actor.x+=(p.x-actor.x)*step/d;actor.z+=(p.z-actor.z)*step/d;break;}}}
 tick(time:number,dt:number,actors:Map<string,ResidentState>,stocks:Map<string,Partial<Record<Goods,number>>>,unavailable:ReadonlySet<string>=new Set()){
  this.stocks=stocks;
  const env=environmentAt(this.world.environment,this.world.seed),open=!env.night&&env.rain<=.7&&!env.snow;
  if(open)for(const market of marketsFor(this.world)){
   const locals=[...actors.values()].filter(a=>a.homeSettlementId===market.settlementId),limit=Math.min(market.stalls.length,Math.max(0,locals.length-2));
   for(const stall of market.stalls.slice(0,limit))if(!this.assignments.has(stall.id)){
    const stand=marketMerchantStand(this.world,stall);if(!stand)continue;
    const candidates=locals.filter(a=>a.settlementId===market.settlementId&&!a.tripId&&!a.partnerId&&!a.cargo&&!a.seated&&!unavailable.has(a.id)&&!this.owns(a.id)&&(!this.eligibleIds||this.eligibleIds.has(a.id))).sort((a,b)=>distance(a,stand.point)-distance(b,stand.point)||hash(stall.id+a.id)-hash(stall.id+b.id));
    for(const actor of candidates){const person=this.world.elements.find(e=>e.id===actor.id),home=this.world.elements.find(e=>e.id===person?.homeId);if(!home)continue;
     const duty:MerchantDuty={residentId:actor.id,stallId:stall.id,settlementId:market.settlementId,homeId:home.id,point:stand.point,phase:'commute',arrived:false,interactions:0,serviceUntil:0,sortingUntil:0,nextSortAt:time+8+hash(actor.id)%11};
     if(this.send(actor,duty,stand.point,'commute',time)){this.assignments.set(stall.id,duty);break;}
    }
   }
  }
  for(const duty of this.assignments.values()){
   const actor=actors.get(duty.residentId),stall=marketStallById(this.world,duty.stallId),home=this.world.elements.find(e=>e.id===duty.homeId);if(!actor||!stall||!home)continue;
   const current=marketMerchantStand(this.world,stall);if(current&&distance(current.point,duty.point)>.05){duty.point=current.point;if(open&&duty.phase!=='home'){this.returnDisplay(duty,actor);this.send(actor,duty,duty.point,'commute',time);}}
   if(!open&&duty.phase!=='home'){this.returnDisplay(duty,actor);this.send(actor,duty,home.access,'home',time);}
   else if(open&&duty.phase==='home')this.send(actor,duty,duty.point,'commute',time);
   if(actor.mode==='travel'){this.walk(actor,dt);if(actor.route.length)continue;duty.arrived=true;
    if(duty.phase==='home'){actor.inside=true;actor.mode='rest';actor.activity='rest';actor.taskLabel='收摊后在家休息';this.note({at:time,text:'摊主收摊回家',from:stall.id,to:home.id});}
    else{duty.phase='trade';actor.mode='wait';actor.activity='chat';this.note({at:time,text:'摊主开摊 · '+MARKET_NAMES[stall.kind],from:home.id,to:stall.id});}
   }
   if(duty.phase==='home')continue;
   const partner=duty.customerId&&actors.get(duty.customerId);
   if(time<duty.serviceUntil&&partner&&distance(actor,partner)<3){actor.mode='chat';actor.activity='chat';actor.facing=Math.atan2(partner.x-actor.x,partner.z-actor.z);continue;}
   delete duty.customerId;actor.mode='wait';actor.activity='chat';actor.facing=marketMerchantStand(this.world,stall)?.facing??actor.facing;
   if(this.displayed.has(actor.id)&&time>=duty.sortingUntil)this.returnDisplay(duty,actor);
   const goods=MARKET_GOODS[stall.kind].find(g=>(stocks.get(stall.id)?.[g]??0)>0);
   if(!this.displayed.has(actor.id)&&goods&&time>=duty.nextSortAt){const stock=stocks.get(stall.id)!;stock[goods]=(stock[goods]??0)-1;actor.cargo={kind:goods,amount:1};this.displayed.set(actor.id,actor.cargo);duty.sortingUntil=time+3;duty.nextSortAt=time+18+hash(actor.id)%9;}
   if(actor.cargo){actor.activity='carry';actor.taskLabel='托起查看，再整理摊上的'+GOODS_NAMES[actor.cargo.kind];}
   else actor.taskLabel=goods?'照看'+MARKET_NAMES[stall.kind]+'，招呼往来的邻居':'整理空篮，等候邻居送货';
  }
 }
}
