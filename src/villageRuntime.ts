import {inPlan} from './worldPlan.ts';
import {marketsFor} from './markets.ts';
import {ANIMAL_RADII} from './animalMetrics.ts';
import {VillageSimulation} from './simulation.ts';
import {MainVillageSimulation} from './mainVillageSimulation.ts';
import {LivingVillageSimulation} from './livingSimulation.ts';
import {isMainVillage} from './mainVillageWorld.ts';
import {environmentAt,environmentSpeed,lifeSpeed,separateTimeSpeeds} from './environment.ts';
import {elementBoundary,elementRadius,type World} from './world.ts';
import {isAnimal,isWild} from './catalog.ts';
import {pointInside} from './footprints.ts';
import {obstaclesFor} from './settlement.ts';
import {segmentClear} from './navigation.ts';
import {waterDistance} from './terrain.ts';
import {random} from './random.ts';
import {animalProfile,animalWalkingChance,quietAnimalBehavior,nextQuietAnimalBehavior,type AnimalBehavior} from './animalBehavior.ts';
export type AnimalState={id:string;x:number;z:number;facing:number;next:number;target:{x:number;z:number};walking:boolean;step:number;time:number;behavior?:AnimalBehavior;actionTime?:number;distance?:number;gait?:number};
let serial=0;
// Only mounted worlds tick. Retain transient deliveries and camera positions when
// switching renderers or revisiting worlds within this browser session.
const retainedRuntimes=new Map<string,VillageRuntime>();
export function retainedRuntimeFor(world:World){
 const key=`${world.id}:${world.seed}:${world.createdAt}`;
 let runtime=retainedRuntimes.get(key);
 if(!runtime){
  for(const old of retainedRuntimes.keys())if(old.startsWith(`${world.id}:`))retainedRuntimes.delete(old);
  runtime=new VillageRuntime(world);retainedRuntimes.set(key,runtime);
 }
 return runtime;
}
/** Owns live state independently of either renderer. No renderer creates a second clock. */
export class VillageRuntime{
 lastTickCostMs=0;
 readonly id='village-runtime-'+ ++serial;readonly simulation:VillageSimulation;
 animals=new Map<string,AnimalState>();birthTimes=new Map<string,number>();private known=new Set<string>();world:World;environmentTime=0;view?:{context:string;x:number;y:number;zoom?:number};private animalTime=0;private lastEvent?:string;private pendingSeconds=0;
 constructor(world:World){this.world=world;this.simulation=world.profile==='living'?new LivingVillageSimulation(world):isMainVillage(world)?new MainVillageSimulation(world):new VillageSimulation(world);this.sync(world);this.birthTimes.clear();this.lastEvent=world.events.at(-1)?.id;if(this.simulation instanceof LivingVillageSimulation)this.simulation.animalPosition=id=>this.animals.get(id);}
 /** Fire, smoke, water, wind and other visible motion share the residents' clock. */
 get animationTime(){return this.simulation.time;}
 sync(world:World){const latest=world.events.at(-1);if(latest&&latest.id!==this.lastEvent){for(const id of latest.elementIds)this.birthTimes.set(id,this.simulation.time-(['expansion','renewal'].includes(latest.kind)?.62:0));this.lastEvent=latest.id;}for(const e of [...world.elements,...marketsFor(world).flatMap(m=>m.stalls)])if(!this.known.has(e.id)){this.known.add(e.id);this.birthTimes.set(e.id,this.simulation.time);}this.world=world;this.simulation.sync(world);for(const e of world.elements.filter(e=>isAnimal(e.kind)))if(!this.animals.has(e.id))this.animals.set(e.id,{id:e.id,x:e.x,z:e.z,facing:e.rotation,next:0,target:{x:e.x,z:e.z},walking:false,step:0,time:0});}
 tick(seconds:number){
  if((this.simulation instanceof MainVillageSimulation||this.simulation instanceof LivingVillageSimulation)&&this.simulation.paused){this.pendingSeconds=0;return;}
  separateTimeSpeeds(this.world.environment);
  this.pendingSeconds+=Number.isFinite(seconds)?Math.max(0,seconds):0;
  // Preserve foreground elapsed time even at 20x and on a slow frame. A bounded
  // amount of work per call retains any backlog instead of silently losing time.
  const life=lifeSpeed(this.world.environment),environment=environmentSpeed(this.world.environment);
  for(let steps=0;this.pendingSeconds>1e-8&&steps<250;steps++){const dt=Math.min(.08/Math.max(life,environment),this.pendingSeconds);this.environmentTime+=dt*environment;if(this.world.profile==='living'&&this.world.environment.running)this.world.environment.elapsed+=dt*environment;this.step(dt*life);this.pendingSeconds-=dt;}
 }
 clearBacklog(){this.pendingSeconds=0;}
 private step(dt:number){
  this.simulation.tick(dt);this.animalTime+=dt;
  const env=environmentAt(this.world.environment,this.world.seed);
  for(const e of this.world.elements.filter(e=>isAnimal(e.kind))){
   const state=this.animals.get(e.id)!;state.time=this.animalTime;state.actionTime=(state.actionTime??0)+dt;const parent=this.world.elements.find(v=>v.id===(e.enclosureId??e.parentId)),pen=parent?.kind==='corral'&&pointInside(e,elementBoundary(parent))?parent:undefined;
   if(this.animalTime>state.next){const r=random(e.variant+state.step++*173);state.walking=!['lower','feed','raise'].includes(state.behavior??'')&&r()<animalWalkingChance(e.kind,env.hour,env.rain);state.target={x:state.x,z:state.z};state.actionTime=0;
    const quiet=['lower','feed','raise'].includes(state.behavior??'')?nextQuietAnimalBehavior(state.behavior!,e.variant+state.step):quietAnimalBehavior(e.kind,e.variant,state.step,env.hour);
    state.behavior=state.walking?'walk':quiet.behavior;state.next=this.animalTime+(state.walking?6+r()*8:quiet.seconds);
    if(state.walking){const origin=pen??e,angle=r()*Math.PI*2,radius=pen?Math.max(.1,1.5-(ANIMAL_RADII[e.kind]??elementRadius(e))):isWild(e.kind)?2.4:1.1,target={x:origin.x+Math.cos(angle)*radius,z:origin.z+Math.sin(angle)*radius},obstacles=obstaclesFor(this.world).filter(o=>!parent||Math.hypot(o.x-parent.x,o.z-parent.z)>.05);
     if((!this.world.plan||inPlan(this.world.plan,target,ANIMAL_RADII[e.kind]??elementRadius(e)))&&waterDistance(target.x,target.z,this.world.seed)>.4&&(!pen||pointInside(target,elementBoundary(pen)))&&segmentClear(state,target,this.world.seed,'walk',obstacles,this.world.bridges))state.target=target;else{state.walking=false;state.behavior=quiet.behavior;state.next=this.animalTime+quiet.seconds;}
    }
   }
   const lock=this.simulation instanceof LivingVillageSimulation?this.simulation.animalLocks.get(e.id):undefined;if(lock){state.walking=false;state.behavior='idle';state.actionTime=0;state.target={x:state.x,z:state.z};state.next=this.animalTime+2;continue;}
   if(state.walking){const dx=state.target.x-state.x,dz=state.target.z-state.z,d=Math.hypot(dx,dz),profile=animalProfile(e.kind),step=Math.min(d,dt*profile.speed);if(d<.015){state.walking=false;state.behavior='idle';state.next=this.animalTime+.8;state.actionTime=0;}else{state.x+=dx/d*step;state.z+=dz/d*step;state.distance=(state.distance??0)+step;state.gait=(state.distance/profile.stride)%1;state.facing=Math.atan2(dx,dz);}}
  }
 }
}
