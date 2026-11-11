import {boardingHeight} from './waterfront.ts';
import {expansionBuilding} from './expansionCatalog.ts';
import {inPlan} from './worldPlan.ts';
import {VillageSimulation,type ResidentState} from './simulation.ts';
import {LIVING_RECIPES,recipeInputs,type FacilityRecipe} from './livingRecipes.ts';
import {definition,isAnimal,isField} from './catalog.ts';
import {elementBoundary,elementName,isCampResident,type World,type WorldElement,type Activity} from './world.ts';
import {marketsFor,MARKET_GOODS,marketStallById} from './markets.ts';
import {roadRoute} from './settlement.ts';
import {environmentAt} from './environment.ts';
import {polygonDistance} from './footprints.ts';
import {waterDistance,type Point} from './terrain.ts';
import {riverPoint,toTerrain} from './terrain.ts';
import {terrainRoute,samplePolyline} from './navigation.ts';
import {hash} from './random.ts';
import {GOODS_NAMES,type Goods} from './goods.ts';
import {fieldLayout,occupiedField,leaveField} from './fieldWork.ts';
import {interactionSpace,departInteraction,approachInteraction,communityPlaces,waitingPlace,occupiedWorkpoint} from './interactionSpaces.ts';

type Stock=Partial<Record<Goods,number>>;
type Operation={kind:'take';goods:Goods;amount:number}|{kind:'work';recipe:FacilityRecipe}|{kind:'deliver'};
type Step={target:string;at?:Point;community?:boolean;activity:Activity;seconds:number;label:string;operation?:Operation};
type LifeJob={steps:Step[];index:number;arrived:boolean;until:number;homeId:string;lastFacility?:string;cycle:number;queued?:boolean};
type FishingTrip={actorId:string;canoeId:string;dockId:string;homeId:string;phase:'dock'|'board'|'out'|'fish'|'back'|'land'|'deliver'|'rest';until:number;started:number;distance:number;out:Point[];origin:Point;storeId:string};
export type LivingRecord={at:number;text:string;from?:string;to?:string;goods?:Goods;amount?:number};
export type CommunityGathering={id:string;targetId:string;kind:'meal'|'story';participants:string[];places:Point[];phase:'arriving'|'together';started:number;until:number;food?:number};
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);

/** Facility-driven residents share the inherited journey, market and social systems. */
export class LivingVillageSimulation extends VillageSimulation{
 readonly animalLocks=new Map<string,{workerId:string;x:number;z:number}>();animalPosition?:(id:string)=>Point|undefined;
 private facilityCycles=new Map<string,number>();
 readonly stocks=new Map<string,Stock>();readonly records:LivingRecord[]=[];
 readonly gatherings=new Map<string,CommunityGathering>();private gatheringByActor=new Map<string,string>();private nextGathering=new Map<string,number>();private gatheringSerial=0;communityMeals=0;communityStories=0;
 deliveries=0;cycles=0;boatTrips=0;paused=false;private beforePause=true;private jobs=new Map<string,LifeJob>();private initialized=new Set<string>();private growthSeen=new Set<string>();private growthQueue:string[]=[];private growthInitialized=false;private fishing=new Map<string,FishingTrip>();
 constructor(world:World){super(world);this.market.bindSourceStocks(this.stocks);this.sync(world);this.market.onRecord=r=>this.note(r.text,r.from,r.to,r.goods,r.amount);}
 override sync(world:World,initial=false){
  super.sync(world,initial);if(!this.jobs)return;
  for(const e of world.elements){
   if(!this.stocks.has(e.id)){const recipe=LIVING_RECIPES[e.kind],stock:Stock={};if(recipe?.output&&!recipeInputs(recipe).length)stock[recipe.output]=2;if(['granary','communalGranary'].includes(e.kind))Object.assign(stock,{grain:5,vegetables:4,meal:2});this.stocks.set(e.id,stock);}
   if(e.kind!=='person'||this.initialized.has(e.id))continue;
   const home=world.elements.find(h=>h.id===e.homeId),a=this.actors.get(e.id);if(!a)continue;if(!home){if(isCampResident(world,e)){a.inside=false;a.mode='wait';a.activity='rest';a.taskLabel='和狗在草地歇息，等待扎营';}continue;}
   this.initialized.add(e.id);
   const camping=isCampResident(world,e);
   if(!a.tripId&&!camping){const door=interactionSpace(world,home).point;a.x=door.x;a.z=door.z;a.targetId=home.id;a.inside=true;a.mode='rest';a.activity='rest';a.nextAt=Infinity;}
   this.jobs.set(e.id,{steps:[],index:0,arrived:true,until:this.time+(hash(e.id)%13)*.65,homeId:home.id,cycle:0});
  }
  for(const canoe of world.elements.filter(e=>e.kind==='cargoCanoe'))if(!this.boats.has(canoe.id))this.boats.set(canoe.id,{id:canoe.id,x:canoe.x,z:canoe.z,facing:canoe.rotation,portId:canoe.parentId!});
  for(const canoe of world.elements.filter(e=>e.kind==='cargoCanoe')){
   if([...this.fishing.values()].some(f=>f.canoeId===canoe.id))continue;
   const dock=world.elements.find(e=>e.id===canoe.parentId),actor=[...this.actors.values()].filter(a=>world.elements.some(e=>e.id===a.id&&e.homeId)&&a.homeSettlementId===canoe.settlementId&&!a.tripId&&!this.market.busy(a.id)&&!this.fishing.has(a.id)).sort((a,b)=>hash(a.id+canoe.id)-hash(b.id+canoe.id))[0];
   if(!dock?.infrastructure||!actor)continue;
   const n=toTerrain(canoe.x,canoe.z,world.seed),path=[-8,-12,8,12,-5,5].map(offset=>terrainRoute(world.seed,canoe,riverPoint(n.z+offset,world.seed),'water')).find(route=>route&&world.bridges.every(b=>Math.hypot(route.at(-1)!.x-b.x,route.at(-1)!.z-b.z)>3)&&(!world.plan||route.every(p=>inPlan(world.plan!,p,1.5))));if(!path)continue;
   const person=world.elements.find(e=>e.id===actor.id)!,store=world.elements.find(e=>['granary','communalGranary'].includes(e.kind)&&e.settlementId===canoe.settlementId);
   const trip:FishingTrip={actorId:actor.id,canoeId:canoe.id,dockId:dock.id,homeId:person.homeId!,storeId:store?.id??person.homeId!,phase:'dock',until:0,started:this.time,distance:0,out:samplePolyline(path,.25),origin:{x:canoe.x,z:canoe.z}};
   this.fishing.set(actor.id,trip);this.boats.get(canoe.id)!.reservedBy='fishing-'+actor.id;const weather=environmentAt(world.environment,world.seed);if(weather.night||weather.rain>.7||weather.snow){trip.phase='rest';trip.until=this.time+8;actor.route=[];actor.inside=true;actor.mode='wait';actor.activity='rest';}else this.fishWalk(actor,dock.access,'沿着岸路去码头，准备出舟');
  }
  this.market.merchants.configure([...this.actors.keys()].filter(id=>!this.fishing.has(id)&&world.elements.some(e=>e.id===id&&e.homeId)));
  for(const event of world.events){if(this.growthSeen.has(event.id))continue;this.growthSeen.add(event.id);if(this.growthInitialized&&['expansion','renewal'].includes(event.kind)){this.growthQueue=this.growthQueue.filter(id=>id!==event.elementId);this.growthQueue.push(event.elementId);if(['storyCircle','ritualPole','meetingHouse'].includes(world.elements.find(e=>e.id===event.elementId)!.kind))this.growthQueue.push(event.elementId);if(this.growthQueue.length>48)this.growthQueue.shift();}}this.growthInitialized=true;
 }
 togglePause(){if(!this.paused){this.beforePause=this.world.environment.running;this.world.environment.running=false;}else this.world.environment.running=this.beforePause;this.paused=!this.paused;}
 private note(text:string,from?:string,to?:string,goods?:Goods,amount?:number){this.records.unshift({at:this.time,text,from,to,goods,amount});if(this.records.length>80)this.records.pop();}
 private fishWalk(a:ResidentState,to:Point,label:string){const target=this.world.elements.find(e=>distance(e.access,to)<.01),from=this.world.elements.find(e=>e.id===a.targetId);a.inside=false;a.seated=a.paddling=false;delete a.y;a.route=target?approachInteraction(this.world,a,target,from):roadRoute(this.world,a,to);if(target)a.targetId=target.id;a.mode='travel';a.activity=a.cargo?'carry':'walk';a.taskLabel=label;}
 private walkFish(a:ResidentState,dt:number){let remaining=.78*a.speed*dt;while(a.route.length){const p=a.route[0],d=distance(a,p);if(d<.02){a.route.shift();continue;}a.facing=Math.atan2(p.x-a.x,p.z-a.z);if(d<=remaining){a.x=p.x;a.z=p.z;remaining-=d;a.route.shift();}else{a.x+=(p.x-a.x)*remaining/d;a.z+=(p.z-a.z)*remaining/d;break;}}return a.route.length===0;}
 private tickFishing(dt:number){
  const env=environmentAt(this.world.environment,this.world.seed);
  for(const trip of this.fishing.values()){
   const a=this.actors.get(trip.actorId)!,boat=this.boats.get(trip.canoeId)!,dock=this.world.elements.find(e=>e.id===trip.dockId)!,home=this.world.elements.find(e=>e.id===trip.homeId)!;
   if(this.market.busy(a.id)||a.tripId)continue;
   if(trip.phase==='dock'){
    if(!this.walkFish(a,dt))continue;trip.phase='board';trip.started=this.time;a.mode='board';a.taskLabel='踏入同一艘独木舟，准备离岸';
   }else if(trip.phase==='board'||trip.phase==='land'){
    const boarding=trip.phase==='board',u=Math.min(1,(this.time-trip.started)/2.4),from=boarding?dock.access:boat,to=boarding?boat:dock.access;a.x=from.x+(to.x-from.x)*u;a.z=from.z+(to.z-from.z)*u;a.seated=boarding?u>.65:u<.3;a.paddling=false;a.mode=boarding?'board':'land';a.y=boardingHeight(dock.infrastructure!.deckHeight,u,boarding);a.facing=boat.facing;
    if(u>=1){if(boarding){trip.phase='out';trip.distance=0;}else{a.seated=a.paddling=false;delete a.y;a.cargo=boat.cargo;delete boat.cargo;trip.phase='deliver';const store=this.world.elements.find(e=>e.id===trip.storeId)??home;this.fishWalk(a,store.access,'把这趟河鱼沿小径送入村里');}}
   }else if(trip.phase==='out'||trip.phase==='back'){
    const points=trip.phase==='out'?trip.out:[...trip.out].reverse();trip.distance+=dt*1.05;let remaining=trip.distance,finished=false;
    for(let i=1;i<points.length;i++){const from=points[i-1],to=points[i],d=distance(from,to);if(remaining<=d||i===points.length-1){const u=Math.min(1,remaining/(d||1));boat.x=from.x+(to.x-from.x)*u;boat.z=from.z+(to.z-from.z)*u;boat.facing=Math.atan2(to.x-from.x,to.z-from.z);finished=i===points.length-1&&u>=1;break;}remaining-=d;}
    a.x=boat.x;a.z=boat.z;a.y=-.065;a.facing=boat.facing;a.seated=a.paddling=true;a.mode='sail';a.activity='fish';a.taskLabel=trip.phase==='out'?'划舟去河湾收鱼':'带着实际收获划回原来的码头';
    if(finished){if(trip.phase==='out'){trip.phase='fish';trip.until=this.time+17;a.paddling=false;}else{trip.phase='land';trip.started=this.time;}}
   }else if(trip.phase==='fish'){
    a.seated=true;a.paddling=false;a.mode='sail';a.taskLabel='在河湾停舟，收取渔获';
    if(this.time>=trip.until){boat.cargo={kind:'fish',amount:2};trip.phase='back';trip.distance=0;}
   }else if(trip.phase==='deliver'){
    if(!this.walkFish(a,dt))continue;if(a.cargo){this.put(trip.storeId,a.cargo.kind,a.cargo.amount);this.note('渔舟归来 · 河鱼送入村中',trip.dockId,trip.storeId,'fish',a.cargo.amount);delete a.cargo;this.deliveries++;this.boatTrips++;}
    trip.phase='rest';trip.until=Infinity;this.fishWalk(a,home.access,'送完河鱼，沿小径回家歇脚');
   }else{
    if(a.route.length){if(!this.walkFish(a,dt))continue;trip.until=this.time+8;}
    a.inside=true;a.mode='wait';a.activity='rest';a.taskLabel='在家歇脚，等下一趟出舟';
    if(this.time>=trip.until&&!env.night&&env.rain<.7&&!env.snow){trip.phase='dock';this.fishWalk(a,dock.access,'歇好后回码头，继续使用原来的独木舟');}
   }
  }
 }
 stock(id:string,kind:Goods){return this.stocks.get(id)?.[kind]??0;}
 private availableStock(id:string,kind:Goods){const element=this.world.elements.find(e=>e.id===id),recipe=element?LIVING_RECIPES[element.kind]:undefined,reserved=recipe?recipeInputs(recipe).find(input=>input.kind===kind)?.amount??0:0;return Math.max(0,this.stock(id,kind)-reserved);}
 private put(id:string,kind:Goods,amount:number){const stock=this.stocks.get(id)??{};stock[kind]=Math.max(0,Math.min(30,(stock[kind]??0)+amount));this.stocks.set(id,stock);}
 private homeStep(job:LifeJob,seconds=5):Step{return{target:job.homeId,activity:'rest',seconds,label:'沿小径回家，歇一会儿再出门'};}
 private startGathering(a:ResidentState,job:LifeJob){
  if(this.time<18||this.time<(this.nextGathering.get(a.homeSettlementId)??0)||[...this.gatherings.values()].some(g=>this.world.elements.find(e=>e.id===g.targetId)?.settlementId===a.homeSettlementId))return false;
  const env=environmentAt(this.world.environment,this.world.seed);if(env.night||env.rain>.25||env.snow)return false;
  const people=[a,...[...this.actors.values()].filter(p=>p.id!==a.id&&p.homeSettlementId===a.homeSettlementId&&!p.tripId&&!p.partnerId&&!p.cargo&&!this.market.busy(p.id)&&!this.fishing.has(p.id)&&!this.gatheringByActor.has(p.id)&&['rest','work'].includes(p.mode)).filter(p=>{const j=this.jobs.get(p.id);return j&&(!j.steps.length||j.steps[j.index]?.target===j.homeId&&j.steps[j.index].activity==='rest');})];
  if(people.length<2)return false;
  const targets=this.world.elements.filter(e=>e.settlementId===a.homeSettlementId&&(['storyCircle','meetingHouse'].includes(e.kind)||['fire','kitchen'].includes(e.kind)&&this.stock(e.id,'meal')>=2)),target=targets.sort((x,y)=>distance(a,x)-distance(a,y)+((hash(a.id+x.id+job.cycle)%11)-(hash(a.id+y.id+job.cycle)%11))*.4)[0];if(!target)return false;
  const kind=['fire','kitchen'].includes(target.kind)?'meal':'story',places=communityPlaces(this.world,target),count=Math.min(3,people.length,places.length,kind==='meal'?this.stock(target.id,'meal'):3);if(count<2)return false;
  const participants=people.slice(0,count),id='community-'+ ++this.gatheringSerial,gathering:CommunityGathering={id,targetId:target.id,kind,participants:participants.map(p=>p.id),places:places.slice(0,count),phase:'arriving',started:this.time,until:Infinity};this.gatherings.set(id,gathering);this.nextGathering.set(a.homeSettlementId,this.time+65);
  participants.forEach((p,i)=>{const j=this.jobs.get(p.id)!;this.gatheringByActor.set(p.id,id);j.steps=[{target:target.id,at:places[i],community:true,activity:'rest',seconds:Infinity,label:kind==='meal'?'去火塘边，和邻居分食刚煮好的饭':'到歇脚处，等邻居坐下来聊一会儿'}];j.index=0;j.arrived=false;j.until=Infinity;p.cooldown=this.time+100;if(p.id!==a.id)this.go(p,j);});
  this.market.reserveResidents(new Set(this.gatheringByActor.keys()));
  return true;
 }
 private tickGatherings(){
  for(const [id,g]of this.gatherings){
   const people=g.participants.map(id=>this.actors.get(id)!),target=this.world.elements.find(e=>e.id===g.targetId)!,ready=people.every(p=>this.jobs.get(p.id)?.arrived&&distance(p,g.places[g.participants.indexOf(p.id)])<.15);
   if(g.phase==='arriving'&&ready){if(g.kind==='meal'){const amount=Math.min(people.length,this.stock(target.id,'meal'));if(amount<people.length){g.until=this.time;g.phase='together';}else{this.put(target.id,'meal',-amount);g.food=amount;this.communityMeals++;this.note('邻居们围坐下来，分食刚煮好的热饭',target.id,target.id,'meal',amount);g.phase='together';g.until=this.time+16;}}else{this.communityStories++;this.note('忙完手里的活，邻居们坐下来聊一会儿',target.id,target.id);g.phase='together';g.until=this.time+13;}}
   if(g.phase==='together'&&this.time<g.until){people.forEach((p,i)=>{const other=people[(i+1)%people.length];p.facing=Math.atan2(other.x-p.x,other.z-p.z);const talking=(Math.floor((this.time-g.started+i*1.7)/3.2)%people.length)===i;p.mode=talking?'chat':'rest';p.activity=talking?'chat':'rest';p.taskLabel=g.kind==='meal'?'围着火塘分食热饭，听听邻居的近况':'在歇脚处听邻居讲刚才的见闻';});continue;}
   if(this.time>=g.until||this.time-g.started>85||environmentAt(this.world.environment,this.world.seed).night){
    for(const p of people){const j=this.jobs.get(p.id)!,space=interactionSpace(this.world,target),atPlace=distance(p,g.places[g.participants.indexOf(p.id)])<.2,exit=[{x:p.x,z:p.z},...space.approach.slice(0,-1).reverse()],home=this.world.elements.find(e=>e.id===j.homeId)!;j.steps=[this.homeStep(j,5)];j.index=0;j.arrived=false;j.until=Infinity;this.gatheringByActor.delete(p.id);this.go(p,j);if(atPlace)p.route=[...exit,...approachInteraction(this.world,exit.at(-1)!,home)];p.cooldown=this.time+35;}
    this.gatherings.delete(id);
    this.market.reserveResidents(new Set(this.gatheringByActor.keys()));
   }
  }
 }
 private makeCycle(a:ResidentState,job:LifeJob):Step[]{
  const home=this.world.elements.find(e=>e.id===job.homeId)!;
  const environment=environmentAt(this.world.environment,this.world.seed);if(environment.night)return[this.homeStep(job,8)];
  if(a.cargo)return[{target:home.id,activity:'carry',seconds:3,label:'把手中的物品带回家',operation:{kind:'deliver'}},this.homeStep(job)];
  if(this.startGathering(a,job))return job.steps;
  const queued=this.growthQueue.findIndex(id=>this.world.elements.some(e=>e.id===id&&e.settlementId===a.homeSettlementId));
  if(queued>=0){const id=this.growthQueue.splice(queued,1)[0],target=this.world.elements.find(e=>e.id===id)!,activity:Activity=target.cultivation?'sow':['storyCircle','ritualPole','meetingHouse'].includes(target.kind)?'celebrate':LIVING_RECIPES[target.kind]?.activity??(isAnimal(target.kind)?'feed':definition(target.kind).group==='building'?'rope':'harvest');job.lastFacility=id;if(target.infrastructure&&['logBridge','steppingStones','wetlandWalk'].includes(target.kind))return[{target:id,at:target.infrastructure.endB,activity:'rope',seconds:8,label:'走到桥的另一头，检查绑绳与桥面'},this.homeStep(job,4)];return[{target:id,activity,seconds:8,label:'照料新生长的'+definition(target.kind).label},this.homeStep(job,4)];}
  const local=this.world.elements.filter(e=>e.settlementId===a.homeSettlementId),candidates=local.filter(e=>!['storyCircle','meetingHouse'].includes(e.kind)&&LIVING_RECIPES[e.kind]&&(!environment.snow&&(environment.rain<.55||definition(e.kind).covered)||definition(e.kind).covered));
  const demand=new Map<Goods,number>();for(const e of candidates)for(const input of recipeInputs(LIVING_RECIPES[e.kind]!))if(this.stock(e.id,input.kind)<input.amount&&local.reduce((n,source)=>n+this.availableStock(source.id,input.kind),0)<input.amount)demand.set(input.kind,Math.max(demand.get(input.kind)??0,(this.facilityCycles.get(e.id)??0)===0?20:6));
  const choices=candidates.map(e=>{
   const original=LIVING_RECIPES[e.kind]!,recipe=e.kind==='earthOven'&&local.some(v=>this.stock(v.id,'dough')>0)?{...original,input:'dough' as Goods}:original,inputs=recipeInputs(recipe),sources=inputs.map(input=>{const missing=Math.max(0,input.amount-this.stock(e.id,input.kind)),source=missing?local.filter(v=>v.id!==e.id&&this.availableStock(v.id,input.kind)>=missing).sort((x,y)=>distance(x.access,e.access)-distance(y.access,e.access))[0]:undefined;return{...input,missing,source};});
   const occupied=[...this.jobs].filter(([id,j])=>id!==a.id&&j.steps.slice(j.index).some(s=>s.target===e.id&&s.operation?.kind==='work')).length+[...this.gatherings.values()].filter(g=>g.targetId===e.id).length;
   const completed=this.facilityCycles.get(e.id)??0,novelty=completed?Math.log1p(completed)*2:expansionBuilding(e.kind)?-20:-9;
   return{e,recipe,sources,score:(sources.some(v=>v.missing&&!v.source)||occupied>0?1000:0)+(job.lastFacility===e.id?4:0)+distance(a,e.access)*.42+hash(a.id+e.id+job.cycle)%101/9+novelty-(recipe.output?demand.get(recipe.output)??0:0)};
  }).sort((x,y)=>x.score-y.score);
  const selected=choices[0];if(!selected||selected.score>=900)return[this.homeStep(job,8)];
  const{e,recipe,sources}=selected,steps:Step[]=[];job.lastFacility=e.id;
  for(const input of sources)if(input.missing&&input.source){steps.push({target:input.source.id,activity:'carry',seconds:3,label:'领取'+GOODS_NAMES[input.kind],operation:{kind:'take',goods:input.kind,amount:input.missing}});steps.push({target:e.id,activity:'carry',seconds:2,label:'把'+GOODS_NAMES[input.kind]+'交到工作台',operation:{kind:'deliver'}});}
  if(isField(e.kind)){
   const sites=fieldLayout(e).sites,actions:Activity[]=job.cycle%3===0?['plant','sow','harvest']:job.cycle%3===1?['sow','plant','harvest']:['harvest','harvest','harvest'];
   sites.forEach((at,i)=>steps.push({target:e.id,at,activity:actions[Math.min(i,2)],seconds:recipe.seconds/Math.max(1,sites.length),label:i===sites.length-1?recipe.label:'沿田内的空垄换一处，照料身边的作物',operation:i===sites.length-1?{kind:'work',recipe}:undefined}));
  }else steps.push({target:e.id,activity:recipe.activity,seconds:recipe.seconds,label:recipe.label,operation:{kind:'work',recipe}});
  if(recipe.output){
   steps.push({target:e.id,activity:'carry',seconds:2,label:'装好刚备妥的'+GOODS_NAMES[recipe.output],operation:{kind:'take',goods:recipe.output,amount:Math.min(2,recipe.amount??1)}});
   const store=local.filter(v=>v.id!==e.id&&['communalGranary','granary','rootCellar'].includes(v.kind)).sort((x,y)=>distance(x.access,e.access)-distance(y.access,e.access))[0];
   const stalls=marketsFor(this.world).filter(m=>m.settlementId===a.homeSettlementId).flatMap(m=>m.stalls).filter(s=>MARKET_GOODS[s.kind].includes(recipe.output!)),market=job.cycle%3===2?stalls[hash(a.id)%Math.max(1,stalls.length)]:undefined;
   const consumer=local.filter(v=>v.id!==e.id&&recipeInputs(LIVING_RECIPES[v.kind]??{activity:'rest',seconds:0,label:''}).some(input=>input.kind===recipe.output&&this.stock(v.id,input.kind)<input.amount)).sort((x,y)=>{const remaining=(v:WorldElement)=>recipeInputs(LIVING_RECIPES[v.kind]!).filter(input=>input.kind!==recipe.output&&this.stock(v.id,input.kind)<input.amount).length;return remaining(x)-remaining(y)||(this.facilityCycles.get(x.id)??0)-(this.facilityCycles.get(y.id)??0)||distance(x.access,e.access)-distance(y.access,e.access);})[0];
   const destination=consumer??market??(recipe.output==='meal'?home:store??home);
   steps.push({target:destination.id,activity:'carry',seconds:3,label:'把'+GOODS_NAMES[recipe.output]+'送到'+(consumer?'下一道工坊':market?'交换摊':destination.id===home.id?'家门口':'储藏处'),operation:{kind:'deliver'}});
  }
  steps.push(this.homeStep(job,4+hash(a.id)%5));return steps;
 }
 private resolveTarget(id:string){return this.world.elements.find(e=>e.id===id)??marketStallById(this.world,id);}
 private go(a:ResidentState,job:LifeJob){
  const step=job.steps[job.index];for(const[id,lock]of this.animalLocks)if(lock.workerId===a.id&&step?.activity!=='milk')this.animalLocks.delete(id);const target=step&&this.resolveTarget(step.target);if(!target){job.steps=[];job.until=this.time+1;return;}
  if(step.target===job.homeId&&step.activity==='rest'){const door=interactionSpace(this.world,target as WorldElement).point;if(distance(a,door)<.18){a.inside=true;a.targetId=target.id;a.route=[];a.activity='rest';a.mode='rest';job.arrived=true;job.until=this.time+step.seconds;return;}}
  const field=this.world.elements.find(e=>e.id===target.id&&isField(e.kind)),fieldWork=field&&['plant','sow','water','harvest'].includes(step.activity),sites=field?fieldLayout(field).sites:[];
  const element=this.world.elements.find(e=>e.id===target.id);let space=element&&!fieldWork&&(!step.at||step.community)?interactionSpace(this.world,element):undefined;
  let goal=step.at??(fieldWork?sites[0]:undefined)??space?.point??target.access,milkPen:WorldElement|undefined,milkCow:Point|undefined;
  if(step.activity==='milk'){const cow=this.world.elements.filter(e=>e.kind==='cow'&&e.settlementId===a.homeSettlementId&&!this.animalLocks.has(e.id)).sort((x,y)=>distance(x,target)-distance(y,target))[0]??this.world.elements.find(e=>e.kind==='cow'&&this.animalLocks.get(e.id)?.workerId===a.id);if(cow){milkCow=this.animalPosition?.(cow.id)??cow;milkPen=this.world.elements.find(e=>e.id===cow.enclosureId);for(const angle of[0,Math.PI/2,Math.PI,-Math.PI/2]){const point={x:milkCow.x+Math.cos(angle)*.44,z:milkCow.z+Math.sin(angle)*.44};if(waterDistance(point.x,point.z,this.world.seed)>.2&&(!milkPen||polygonDistance(point,elementBoundary(milkPen))===0)){goal=point;break;}}this.animalLocks.set(cow.id,{workerId:a.id,...milkCow});space=undefined;}}
  if(step.activity==='milk'&&!milkCow){job.steps=[];job.until=this.time+3;return;}
  if(!milkCow&&!step.at&&!fieldWork&&!space?.registered&&step.target!==job.homeId&&!marketStallById(this.world,step.target)){
   const dx=target.x-goal.x,dz=target.z-goal.z,d=Math.hypot(dx,dz)||1,solids=this.world.elements.filter(e=>e.kind!=='person'&&!isAnimal(e.kind));
   for(const offset of[0,.44,-.44,.8,-.8]){const p={x:target.access.x+dz/d*offset,z:target.access.z-dx/d*offset};if(waterDistance(p.x,p.z,this.world.seed)>.25&&solids.every(e=>polygonDistance(p,elementBoundary(e))>.12)&&[...this.actors.values()].every(other=>other.id===a.id||other.inside||distance(p,other.mode==='travel'&&other.route.length?other.route.at(-1)!:other)>.35)){goal=p;break;}}
  }
  const currentField=occupiedField(this.world.elements,a),currentTarget=this.world.elements.find(e=>e.id===a.targetId),exit=currentField?leaveField(currentField,a):departInteraction(this.world,a,currentTarget),start=exit.at(-1)!;
  const cancel=()=>{for(const[id,lock]of this.animalLocks)if(lock.workerId===a.id)this.animalLocks.delete(id);job.steps=[];job.until=this.time+2;};
  const street=(to:Point)=>{const path=roadRoute(this.world,start,to);return path.length&&distance(path.at(-1)!,to)<.1?path:undefined;};
  let route:Point[];
  if(milkCow){const entrance=milkPen?.access??target.access,obstacles=this.world.elements.filter(e=>e.kind!=='person'&&!isAnimal(e.kind)&&e.id!==milkPen?.id&&e.id!==target.id).map(e=>({...e,radius:Math.max(...e.boundary.map(p=>Math.hypot(p.x,p.z))),polygon:elementBoundary(e)}));const final=terrainRoute(this.world.seed,entrance,goal,'walk',obstacles,this.world.bridges,6000);if(!final){for(const[id,lock]of this.animalLocks)if(lock.workerId===a.id)this.animalLocks.delete(id);job.steps=[];job.until=this.time+2;return;}const outside=street(entrance);if(!outside){cancel();return;}route=[...exit,...outside,...final];}
  else if(fieldWork&&field){const index=Math.max(0,sites.findIndex(p=>distance(p,goal)<.01));if(currentField?.id===field.id){let from=0;sites.forEach((p,i)=>{if(distance(a,p)<distance(a,sites[from]))from=i;});const direction=index>=from?1:-1;route=[{x:a.x,z:a.z}];for(let i=from;direction>0?i<=index:i>=index;i+=direction)route.push(sites[i]);}else{const outside=street(field.access);if(!outside){cancel();return;}route=[...exit,...outside,...sites.slice(0,index+1)];}}
  else{const outside=street(space?.registered?target.access:goal);if(!outside){cancel();return;}route=space?.registered?[...exit,...outside,...space.approach.slice(1,-1),goal]:[...exit,...outside];}
  const facingTarget=milkCow??(fieldWork?fieldLayout(field!).crops.reduce<Point>((best,p)=>distance(p,goal)<distance(best,goal)?p:best,target):space?.contact??target);
  a.inside=false;a.targetId=target.id;a.taskLabel=step.label;a.route=route;a.workFacing=Math.atan2(facingTarget.x-goal.x,facingTarget.z-goal.z);a.activity=a.cargo?'carry':'walk';a.mode='travel';a.nextAt=Infinity;job.arrived=false;job.queued=false;job.until=Infinity;
 }
 private operate(a:ResidentState,job:LifeJob){
  const step=job.steps[job.index],op=step.operation;if(!op)return true;
  if(marketStallById(this.world,step.target)&&!this.market.merchants.interact(step.target,a,this.time,this.actors,'当面接下邻居送来的物品'))return false;
  if(op.kind==='take'){
   const stock=this.stocks.get(step.target)??{},amount=Math.min(op.amount,step.target===job.lastFacility?(stock[op.goods]??0):this.availableStock(step.target,op.goods));if(amount<1){job.steps=[];job.until=this.time+2;return true;}
   stock[op.goods]=(stock[op.goods]??0)-amount;this.stocks.set(step.target,stock);a.cargo={kind:op.goods,amount};
  }else if(op.kind==='work'){
   const recipe=op.recipe;
   const inputs=recipeInputs(recipe);if(inputs.some(v=>this.stock(step.target,v.kind)<v.amount)){job.steps=[];job.until=this.time+2;return true;}
   this.facilityCycles.set(step.target,(this.facilityCycles.get(step.target)??0)+1);
   for(const input of inputs){const stock=this.stocks.get(step.target)!;stock[input.kind]=(stock[input.kind]??0)-input.amount;}
   if(recipe.output){this.put(step.target,recipe.output,recipe.amount??1);this.note(recipe.label,step.target,step.target,recipe.output,recipe.amount??1);}
   else this.note(step.label,step.target);
  }else if(a.cargo){
   const cargo=a.cargo,stall=marketStallById(this.world,step.target);
   if(stall){const stock=this.market.stocks.get(stall.id)??{};stock[cargo.kind]=(stock[cargo.kind]??0)+cargo.amount;this.market.stocks.set(stall.id,stock);}else this.put(step.target,cargo.kind,cargo.amount);
   this.note('送达'+GOODS_NAMES[cargo.kind]+' · '+(stall?'邻里交换':'沿小径交接'),a.id,step.target,cargo.kind,cargo.amount);delete a.cargo;this.deliveries++;
  }
  return true;
 }
 protected override localBusy(id:string){return this.jobs.has(id)||this.world.elements.some(e=>e.id===id&&isCampResident(this.world,e)&&!e.homeId);}
 protected override tickLocal(dt:number){
  for(const e of this.world.elements.filter(e=>isCampResident(this.world,e)&&!e.homeId)){
   const a=this.actors.get(e.id);if(!a)continue;
   a.inside=false;a.mode='wait';a.activity='rest';a.nextAt=Infinity;a.taskLabel='和狗在草地歇息，等待扎营';
   const dog=this.animalPosition?.(this.world.startingCamp!.dogId);if(dog)a.facing=Math.atan2(dog.x-a.x,dog.z-a.z);
  }
  this.tickFishing(dt);
  this.tickGatherings();
  for(const[id,job]of this.jobs){
   const a=this.actors.get(id);if(!a||this.fishing.has(id)||a.tripId||a.partnerId||this.market.busy(id)){for(const[cow,lock]of this.animalLocks)if(lock.workerId===id)this.animalLocks.delete(cow);continue;}
   const gathering=this.gatheringByActor.get(id);if(gathering&&this.gatherings.get(gathering)?.phase==='together')continue;
   const environment=environmentAt(this.world.environment,this.world.seed);
   if(environment.night&&!a.cargo&&job.steps[job.index]?.target!==job.homeId){job.steps=[this.homeStep(job,8)];job.index=0;this.go(a,job);}
   if(!job.steps.length){if(this.time<job.until)continue;job.steps=this.makeCycle(a,job);job.index=0;this.go(a,job);}
   const step=job.steps[job.index];if(!step)continue;
   if(a.targetId!==step.target){this.go(a,job);continue;}
   const target=!step.community?this.world.elements.find(e=>e.id===step.target):undefined,space=target?interactionSpace(this.world,target):undefined,people=[...this.actors.values()],blocked=!!space?.registered&&occupiedWorkpoint(people,a.id,step.target,space.point);
   if(a.mode==='wait'&&!job.arrived){if(blocked)continue;a.mode='travel';a.activity=a.cargo?'carry':'walk';a.taskLabel=step.label;}
   if(a.mode==='travel'){
    let remaining=.78*a.speed*dt;
    while(a.route.length){if(a.route.length===1&&blocked){if(!job.queued&&target){const wait=waitingPlace(this.world,target,a,people.filter(p=>p.id!==a.id&&!p.inside));job.queued=true;if(wait&&distance(a,wait)>.06){a.route.unshift(wait);continue;}}a.mode='wait';a.activity='rest';a.taskLabel='等邻居腾出操作位置，再继续手里的活';break;}const p=a.route[0],d=distance(a,p);if(d<.02){a.route.shift();continue;}a.facing=Math.atan2(p.x-a.x,p.z-a.z);if(d<=remaining){a.x=p.x;a.z=p.z;remaining-=d;a.route.shift();}else{a.x+=(p.x-a.x)/d*remaining;a.z+=(p.z-a.z)/d*remaining;break;}}
    if(a.mode==='wait')continue;
    if(a.route.length)continue;a.activity=step.activity;a.mode=step.activity==='rest'?'rest':'work';a.facing=a.workFacing??a.facing;a.inside=step.target===job.homeId&&step.activity==='rest';job.arrived=true;job.until=this.time+step.seconds;
   }
   if(job.arrived&&step.activity==='waitBoat'){
    const arriving=[...this.boats.values()].find(boat=>distance(boat,a)<3.5),visitor=[...this.actors.values()].find(p=>p.id!==a.id&&(p.mode==='land'||p.mode==='greet')&&distance(p,a)<3.5);
    if(arriving&&visitor){a.mode='greet';a.activity='chat';a.facing=Math.atan2(visitor.x-a.x,visitor.z-a.z);a.taskLabel='起身招呼刚下舟的邻居，给渡口让出通路';}else{a.mode='work';a.activity='waitBoat';a.taskLabel=step.label;}
   }
   if(!job.arrived||this.time<job.until)continue;
   if(!this.operate(a,job)){a.mode='wait';job.until=this.time+2;continue;}
   job.index++;
   if(job.index>=job.steps.length){job.steps=[];job.index=0;job.cycle++;this.cycles++;job.until=this.time+1;a.inside=step.target===job.homeId&&step.activity==='rest';a.mode='rest';a.activity='rest';a.cooldown=Math.max(a.cooldown,this.time+3);}
   else this.go(a,job);
  }
 }
 override tick(dt:number){if(!this.paused)super.tick(dt);}
 get inspection(){return{jobs:[...this.jobs].map(([id,job])=>({id,...job})),fishing:[...this.fishing.values()],gatherings:[...this.gatherings.values()]};}
 get report(){return{deliveries:this.deliveries+this.completedMarketDeliveries,cycles:this.cycles,boatTrips:this.boatTrips,record:this.records[0]?.text??'村民正从家中出门，开始各自的劳作'};}
}
