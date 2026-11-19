import * as THREE from 'three';
import {wardLife} from './ward-life.js';
import {marketLife} from './market-life.js';
import {districtLife} from './study-life.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function readRiverTown(bytes) {
  const decoderURL = URL.createObjectURL(new Blob([window.riverDecoder], {type:'text/javascript'}));
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(() => decoderURL);
  const decoder = new DRACOLoader(manager).setDecoderConfig({type:'js'}).setWorkerLimit(2);
  try {
    return await new GLTFLoader().setDRACOLoader(decoder).parseAsync(bytes.buffer,'');
  } finally {
    decoder.dispose();
    URL.revokeObjectURL(decoderURL);
  }
}

function node(root, prefix) {
  return root.children.find(child => child.name.startsWith(prefix));
}
function route(points) {
  return new THREE.CatmullRomCurve3(points.map(([x,z]) => new THREE.Vector3(x,0,z)),true,'centripetal');
}
function moveAlong(subject,path,t,duration,rests) {
  // Rest at both destinations, then accelerate out and brake into the next stop.
  const half=duration/2, leg=Math.floor(t/half)%2, phase=t%half;
  const f=THREE.MathUtils.clamp((phase-rests)/(half-rests),0,1);
  const u=(leg+f*f*(3-2*f))/2;
  const point=path.getPointAt(u%1), heading=path.getTangentAt(u%1);
  subject.position.x=point.x;subject.position.z=point.z;
  return {heading,stride:6*f*(1-f),distance:(Math.floor(t/duration)+u)*path.getLength()};
}
export function riverLife(models,world) {
  const baker=models.get(6),porter=models.get(7),merchant=models.get(8);
  const cart=models.get(9),boat=models.get(10);
  // Begin and end each delivery at the west and east ends of the square.
  // The inside turn leaves space for the horse's head beside the tower foot.
  const cartPath=route([
    [-1.62,.79],[-1.16,.44],[.08,.13],[1.78,-.08],[3.49,-.12],[4.73,.02],
    [5.19,.30],[4.73,.64],[3.49,.96],[1.78,1.16],[.08,1.20],[-1.16,1.06]
  ]);
  const porterPath=route([[6.32,4.96],[7.25,4.52],[7.80,3.81],[8.71,3.14],[8.21,3.64],[7.56,4.35],[6.84,4.96]]);

  const hoofs=Array.from({length:4},(_,i)=>node(cart,'hoof'+i));
  const wheels=[node(cart,'wheelL'),node(cart,'wheelR')];
  const legs=[node(porter,'legL'),node(porter,'legR')];
  const peel=node(baker,'peel-and-loaf'),bake=node(baker,'work'),trade=node(merchant,'work');
  const sail=node(boat,'canvas');
  const market=marketLife(world);
  const wards=models.has(116)?wardLife(models,world):null;
  const expansion=models.has(110)?districtLife(models,world):null;
  const actors=(expansion?[6,7,8,9,10,47,49]:[6,7,8,9,10]).map(id=>({type:'river',index:id,root:models.get(id)}));
  if(wards)actors.push(...wards.actors);
  if(expansion)actors.push(...expansion.stories);
  world.traverse(root=>{
    if(!root.userData.dailyRound)return;
    const job=JSON.parse(root.userData.dailyRound);
    if(job.mode==='borough')actors.push({type:'river',index:root.userData.assetId,root});
    if(job.role==='buyer'&&job.supply===0)actors.push({type:'market',index:0,root});
    if(job.role==='buyer'&&job.supply===3)actors.push({type:'market',index:1,root});
    if(job.mode==='music'&&job.role==='fiddle')actors.push({type:'market',index:2,root});
  });
  return {actors,tick(time,delta,wet,environment){
    market(time);
    expansion?.tick(time,environment);
    const carriage=moveAlong(cart,cartPath,time+16,57,4);
    cart.rotation.y=Math.atan2(carriage.heading.z,-carriage.heading.x);
    for(const wheel of wheels)wheel.rotation.z=carriage.distance/.535;
    hoofs.forEach((leg,i)=>{leg.rotation.z=Math.sin(carriage.distance*8+(i===0||i===3?0:Math.PI))*.26*carriage.stride;});
    const carry=moveAlong(porter,porterPath,time,21,2.2);
    porter.rotation.y=Math.atan2(carry.heading.x,carry.heading.z);
    legs.forEach((leg,i)=>{leg.rotation.x=Math.sin(carry.distance*12+i*Math.PI)*.27*carry.stride;});
    const lift=Math.sin(time*1.52)*.082;
    bake.rotation.x=lift;peel.rotation.x=lift;
    trade.rotation.z=.037*Math.sin(time*1.18);
    wards?.tick(time);
    sail.rotation.y=.028*Math.sin(time*.68);
  }};
}

export function riverWeatherOptions(world,sites){
  const terrain=world.getObjectByName('Terraces_water_and_quay') ||
    world.children.find(o=>o.name.startsWith('Terraces'));
  return {sites,terrain,smoke:[[71.87,5.33,-9.82],[13.0,4.95,-47.34],[51.24,5.54,-25.70],[54.50,4.13,-26.02],[35.1,4.84,22.77],[-3.03,4.4,-2.83],[-17.10,6.31,-15.85],[42.98,4.48,-27.86],[39.75,5.62,-2.87],[27.44,5.77,-4.41],[29.35,6.51,-24.1],[9.55,1.04,13.24],[-30.18,1.04,-6.71]],lamps:[[69.2,8.48,2.73],[-4.3,1.12,-1.75],[.1,2.28,-2.9],[8.80,2.38,3.55],[-4.98,2.38,11.64],[2.87,2.38,12.52],[13.47,2.38,12.92],[9.55,.68,13.24]]};
}
