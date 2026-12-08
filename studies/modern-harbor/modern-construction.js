import {signatureTowers,regionalTowers} from './skyline-district.js';
import {lotMeshes} from './lot-meshes.js';
import * as T from 'three';
import {feederRoute,containerService} from './container-service.js';
import {CityMeshes,generator} from './mesh.js';
import {contains} from './coastal-survey.js';
import {boroughGround,gateAccess} from './borough-paving.js';
import {coastalLandscape} from './coastal-relief.js';
import {cityLandmark,landmarkBridge} from './city-landmark-models.js';
import {landmarkDesigns} from './city-landmark-plan.js';
import {towerNames} from './metropolitan-districts.js';
import {buildTower} from './tower-families.js';
import * as civic from './civic.js';
import * as district from './districts.js';
import {housingKinds,residentialDesigns} from './residential-plan.js';
import {buildResidence} from './residential-architecture.js';
import {surveyFrame,blockMeshes,transformedMeshes} from './survey.js';
import {promenadeWheel,resortShore,landingHouse,westernStreets} from './bay.js';
import {metro,artery,stops} from './transit.js';
import {containerQuay,busShelters,signalPosts,southConnections} from './south-bay.js';
import {streetlights} from './streetlights.js';
import {tree,withPlantSeed,modernFrontage} from './planting.js';
import {mewsHouse,brickCourt,oceanFlats,workshopLofts,postHall} from './city-architecture.js';
import {boulevardArcade,warehouseWedge,exchangeTower,dockWorks} from './harbor-blocks.js';
import {civicBlock,civicSites,retail} from './civic.js';
import {roads,tunnelPortals,countryside,airport,airportPavement,passengerStation,railYard,tracks,airfieldEquipment} from './mainland.js';
import {highwayHeight,highway,railway} from './regional-routes.js';
import {constructionStreets,paveStreets} from './construction-streets.js';

function building(mesh,mats,lot,entrance=mesh){
  const {block:b,dx,dz,variant:v}=lot,kind=lot.design??lot.kind;let m=b.region==='south'?blockMeshes(mesh,b.x,b.z):mesh;
  const railSide=b.region==='island'&&b.j===1;
  let x=b.x+dx,z=b.z+dz+(railSide?4.7:0),w=b.w-7,d=b.d-7;
  if(b.region==='south'&&civicSites.has(b.i+','+b.j)){civicBlock(m,mats,b);return;}
  if(residentialDesigns.has(kind)||lot.plot&&!lot.fit){
    const front=lot.front??(dx<0?3:1);
    const width=lot.w??Math.min(12.5,w/2),depth=lot.d??(railSide?d-9:d);
    const plot=lot.plot??{x,z,angle:front*Math.PI/2,width:front%2?depth:width,depth:front%2?width:depth};
    const frame=new T.Matrix4().makeRotationY(plot.angle).setPosition(plot.x,lot.plot ? .026 : .38,plot.z);
    if(b.region==='south')frame.premultiply(surveyFrame(b.x,b.z));
    let gate;
    if(residentialDesigns.has(kind))gate=buildResidence(mesh,mats,kind,v,frame,plot.width,plot.depth,b.ward,b.gathering);
    else{
      const shop=kind==='retail',scale=Math.min(1.6,plot.width/(shop?8.6:10.8),plot.depth/(shop?11:13.6));
      const depth=(shop?5.8:6.40)*scale;
      const offset=plot.depth/2-depth-.85;
      const street=transformedMeshes(entrance,frame);
      const apron=shop?Math.min(plot.depth,9.5*scale):Math.min(plot.depth,8.7*scale);
      street.box(0,.15,plot.depth/2-apron/2,plot.width-.15,.30,apron,'#c6bba8');
      const foot=frame.clone().multiply(new T.Matrix4().makeTranslation(0,0,offset));
      const local=transformedMeshes(mesh,foot.multiply(new T.Matrix4().makeScale(scale,scale,scale)));
      local.box(0,shop ? .27 : .25,0,shop?6.84:9.08,shop ? .54 : .50,shop?8.35:12.10,'#b7ad99');
      if(shop)retail(local,mats,0,0,v%9);
      else district.midrise(local,mats,0,0,9,12,lot.towerFrontage?12+v%6:8+v%10,v);
      modernFrontage(street,plot.width-.3,plot.depth-.2,.30,v,shop?'commercial':'civic');
      gate=[0,plot.depth/2];
    }
    if(gate){
      const p=new T.Vector3(gate[0],0,gate[1]).applyMatrix4(frame);
      if(lot.plot)gateAccess(entrance,b,lot,[p.x,p.z]);
      return [p.x,p.z];
    }
    return;
  }
  if(lot.plot&&lot.fit){
    const {angle,width,depth}=lot.plot,scale=Math.min(1,width/26,depth/26);
    const frame=new T.Matrix4().makeRotationY(angle).setPosition(lot.plot.x,.024,lot.plot.z);
    m=transformedMeshes(mesh,frame.multiply(new T.Matrix4().makeScale(scale,scale,scale)));
    x=z=0;w=width/scale;d=depth/scale;
    if(lot.kind!=='park'){
      const tower=b.highrise,wide=Math.min(w-.22,tower?24.0:26.0);
      const rear=-Math.min(d/2-.12,tower?11:11.8),front=d/2-.08;
      const finish=kind==='market'?'#bc9979':kind==='school'||kind==='greenhouse'?'#c4b697':kind==='amphitheater'||kind==='windFarm'||kind==='athletics'?'#a5ba78':'#c1b9ab';
      // Public paving supports the doors, stalls and ground-floor glazing.
      // Split the front stone strip cleanly from the main pad to avoid coplanar edges.
      const paving=transformedMeshes(entrance,frame);
      const split=front-1.44;
      if(split>rear+.2)paving.box(0,.225,(split+rear)/2,wide,.45,split-rear,finish);
      paving.box(0,.235,front-.72,wide,.47,1.44,'#d1c9b9');
      if(tower){
        for(const side of [-1,1]){
          m.box(side*(wide/2-1.2),.66,front-1.9,1.55,.42,2.14,'#a7a391');
          tree(m,side*(wide/2-1.2),front-1.9,.63,.86);
        }
      }
      if(!['athletics','amphitheater','solarPark','windFarm','park','musicLawn','waterGarden'].includes(kind)){
        modernFrontage(m,wide,front*2,.46,v,tower?'tower':'civic');
      }
    }
    const gate=new T.Vector3(0,0,d/2).applyMatrix4(frame);
    gateAccess(entrance,b,lot,[gate.x,gate.z]);
  }
  if(Object.hasOwn(towerNames,kind)||Object.hasOwn(signatureTowers,kind)||Object.hasOwn(regionalTowers,kind)){buildTower(m,mats,x,z,kind,v);return;}
  if(['gallery','science','library','greenhouse','school','market','hospital','solarPark','windFarm','campusHall','researchHub','amphitheater','ecoLogistics'].includes(kind)){civic[kind](m,mats,x,z,v);return;}
  if(kind==='athletics'){civic.athletics(m,x,z);return;}
  if(kind==='plaza'){civic.plaza(m,x,z);return;}
  if(kind==='postHall'){postHall(m,x,z);return;}
  switch(kind){
    case 'mewsHouse':mewsHouse(m,x,z,8,9,4.1+v%3,v);break;
    case 'tiledVilla':district.tiledVilla(m,mats,x,z,9,9,4+v%4,v);break;
    case 'midrise':district.midrise(m,mats,x,z,9,12,8+v%10,v);break;
    case 'terraceHotel':district.terraceHotel(m,mats,x,z,9.3,12,9+v%8,v);break;
    case 'skyline':district.skyline(m,mats,x,z,15,14,38+v,v%4,v);break;
    case 'exchangeTower':exchangeTower(m,mats,x,z,12,13,37+v%17);break;
    case 'gardenTower':district.gardenTower(m,mats,x,z);break;
    case 'skyGate':district.skyGate(m,mats,x,z);break;
    case 'retail':retail(m,mats,x,z,v%9);break;
    case 'brickCourt':brickCourt(m,x,z,w,d);break;
    case 'oceanFlats':oceanFlats(m,mats,x,z,w,d);break;
    case 'workshopLofts':workshopLofts(m,x,z,w,d);break;
    case 'pavilionHotel':district.pavilionHotel(m,mats,x,z);break;
    case 'boulevardArcade':boulevardArcade(m,mats,x,z,w,d,v);break;
    case 'warehouseWedge':warehouseWedge(m,mats,x,z,w,d);break;
    case 'aquaticCenter':district.aquaticCenter(m,x,z);break;
    case 'park':case 'musicLawn':case 'waterGarden':district.park(m,x,z,w,d,kind);break;
    case 'court':district.court(m,x,z);break;
    case 'dockWorks':dockWorks(m,mats,x,z+(b.j===2?3:0),20,b.j===2?10:14,b.i,b.j);break;
    // The imported landmark or wheel supplies the superstructure.
    case 'tidal':m.box(-66,.37,44,19.3,.74,16,'#d5cfb6');break;
    case 'broadcast':m.column(x,.38,z,11.7,.72,'#ccbf9d');break;
    case 'concert':case 'wheel':break;
    default:throw new Error('Unknown modern building '+kind);
  }
}

function meshBounds(source){
  const extent=new T.Box3(),box=new T.Box3();
  for(const [geometry,list] of source.batches){
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    for(const [matrix] of list)extent.union(box.copy(geometry.boundingBox).applyMatrix4(matrix));
  }
  for(const list of source.surfaces.values())for(const geometry of list){
    geometry.computeBoundingBox();extent.union(geometry.boundingBox);
  }
  return extent;
}
// Store every physical part in construction order within its usual material
// batch. Viewing another stage only changes draw counts and ranges.
function bindStages(scene,buckets,plan,objects){
  const city=new CityMeshes(),when=new WeakMap(),changes=[];
  const bounds=new Map(),targets=[];
  for(const [step,source] of buckets.entries()){
    if(!source)continue;
    if(step&&!plan.lots[step].block){
      const extent=meshBounds(source);
      if(!extent.isEmpty())bounds.set(step,extent);
    }
    for(const [from,to] of [[source.batches,city.batches],[source.surfaces,city.surfaces]]){
      for(const [key,list] of from){
        if(!to.has(key))to.set(key,[]);
        const dest=to.get(key);
        for(const item of list){when.set(item,step);dest.push(item);}
      }
      from.clear();
    }
  }
  city.finish(scene,(mesh,chunk)=>{
    objects.bind(mesh,chunk);
    const ranges=[];let count=0;
    for(const item of chunk){
      count+=mesh.isInstancedMesh?1:(item.index?.count??item.attributes.position.count);
      const step=when.get(item);
      if(ranges.at(-1)?.step===step)ranges.at(-1).count=count;
      else ranges.push({step,count});
    }
    if(mesh.isInstancedMesh)mesh.computeBoundingSphere();
    const owners=[];let end=0;
    for(const item of chunk){
      end+=mesh.isInstancedMesh?1:(item.index?.count??item.attributes.position.count);
      const step=plan.stage.get(objects.ownerOf(item));
      if(owners.length&&owners.at(-1).step===step)owners.at(-1).end=end;
      else owners.push({step,end});
    }
    mesh.userData.stepAtHit=hit=>{
      const slot=mesh.isInstancedMesh?hit.instanceId:hit.faceIndex*3;
      return owners.find(range=>range.end>slot)?.step;
    };
    targets.push(mesh);
    changes.push({mesh,ranges});
  });
  function show(step){
    for(const {mesh,ranges} of changes){
      let lo=0,hi=ranges.length;
      while(lo<hi){const mid=(lo+hi)>>>1;if(ranges[mid].step<=step)lo=mid+1;else hi=mid;}
      const count=lo?ranges[lo-1].count:0;
      mesh.visible=count>0;
      if(mesh.isInstancedMesh)mesh.count=count;
      else mesh.geometry.setDrawRange(0,count);
    }
  }
  function assembly(index){
    const group=new T.Group(),matrix=new T.Matrix4(),color=new T.Color(),disposers=[];
    for(const {mesh,ranges} of changes){
      const i=ranges.findIndex(r=>r.step===index);if(i<0)continue;
      const first=i?ranges[i-1].count:0,count=ranges[i].count-first;
      let replica;
      if(mesh.isInstancedMesh){
        replica=new T.InstancedMesh(mesh.geometry,mesh.material,count);
        for(let n=0;n<count;n++){
          mesh.getMatrixAt(first+n,matrix);replica.setMatrixAt(n,matrix);
          if(mesh.instanceColor){mesh.getColorAt(first+n,color);replica.setColorAt(n,color);}
        }
        disposers.push(()=>replica.dispose());
      }else{
        const g=new T.BufferGeometry();
        for(const [name,attr] of Object.entries(mesh.geometry.attributes))g.setAttribute(name,attr);
        g.setIndex(mesh.geometry.index);g.setDrawRange(first,count);
        replica=new T.Mesh(g,mesh.material);disposers.push(()=>g.dispose());
      }
      replica.castShadow=replica.receiveShadow=true;replica.frustumCulled=false;group.add(replica);
    }
    group.userData.dispose=()=>disposers.forEach(f=>f());return group;
  }
  return {show,bounds,targets,assembly};
}

export function constructModern(scene,mats,plan,traffic){
  const streets=constructionStreets(plan),buckets=[],at=step=>{
    if(!Number.isInteger(step))throw new Error('Missing construction step');
    return buckets[step]??=new CityMeshes();
  };
  const objects=lotMeshes();
  const stage=id=>plan.stage.get(id),part=id=>at(stage(id)),nature=at(0);
  const owned=id=>objects.packet(part(id),id);
  const drive=part;
  const random=generator(plan.seed^0x3645);
  coastalLandscape(nature,plan,random);
  countryside(nature,mats,x=>owned('farm-'+x),random,(x,z)=>contains(plan.shores[0],x,z));
  district.lakePark(nature,owned('lake-bridge'),owned('lake-pier'));
  resortShore(nature,(id,i)=>id==='boardwalk'?part('kiosk-1'):owned(id==='kayaks'?id:id+'-'+i),plan.marina);
  westernStreets(part('bridge-west'));
  for(let i=0;i<8;i++)landingHouse(owned('west-house-'+i),i);
  for(const b of plan.blocks){
    if(b.region==='port'||b.region==='south'&&civicSites.has(b.i+','+b.j))continue;
    const mesh=at(b.step),m=b.region==='south'?blockMeshes(mesh,b.x,b.z):mesh;
    if(b.field){boroughGround(mesh,b);continue;}
    // Keep the northern metro platforms clear of adjoining building forecourts.
    const railSide=b.region==='island'&&b.j===1,depth=b.d-6.8-(railSide?6:0),z=b.z+(railSide?3:0);
    m.ground(b.x,.15,z,b.w-5.6,.30,depth+.9,'#d5cbb6');
    m.ground(b.x,.34,z,b.w-6.7,.08,depth,'#a9b78b');
    if(!railSide&&!plan.landmarks?.some(l=>l.block===b))tree(m,b.x+b.w*.34,z+depth*.41,.60,.35);
  }
  const iconBounds=new Map();
  let founderGate;
  const homeGates=new Map();
  for(const [step,lot] of plan.lots.entries()){
    if(landmarkDesigns[lot.design]){
      const mesh=owned(lot.id);
      if(lot.constructionKind==='bridge')landmarkBridge(mesh,lot.worldSite.x,lot.design);
      else cityLandmark(mesh,lot,drive(lot.id));
      const bounds=meshBounds(mesh);
      if(lot.constructionKind==='bridge'){
        const {x}=lot.worldSite;
        bounds.expandByPoint(new T.Vector3(x-2.65,0,88)).expandByPoint(new T.Vector3(x+2.65,.5,152));
      }
      iconBounds.set(lot.id,bounds);
    }else if(lot.block){
      const mesh=owned(lot.id),gate=building(mesh,mats,lot,drive(lot.id));
      if(lot.block.highrise)iconBounds.set(lot.id,meshBounds(mesh));
      if(gate&&housingKinds.has(lot.kind)){
        if(!homeGates.has(lot.block))homeGates.set(lot.block,[]);
        homeGates.get(lot.block).push({step,gate});
      }
      if(step===1){
        founderGate=gate;
        const [x,z]=gate,street=lot.block.x-lot.block.w/2;
        drive(lot.id).beam(new T.Vector3(x,.40,z),new T.Vector3(street+1.12,.148,z),.075,'#c6baa0',1.15);
      }
    }
    if(lot.islet){
      const {x,z,rz}=lot.islet,mesh=owned(lot.id);
      if(lot.id.startsWith('islet-pier')){
        mesh.box(x,.20,z+rz,2.2,.45,rz*.65,'#ad9373');
        for(const side of [-1,1])mesh.column(x+side*.82,-.42,z+rz*1.23,.13,1.62,'#826f5f');
      }else if(rz>25){
        mesh.column(x,1.7,z+rz*.55,3,3.4,'#e2e0ce');mesh.oval(x,3.45,z+rz*.55,3.05,2.3,3.05,'#c8d6d4');
      }else district.tiledVilla(mesh,mats,x,z+rz*.55,4.5,4.5,3,2);
    }
    if(lot.site){
      const {x,z,yaw,side,width,depth}=lot.site,m=owned(lot.id);
      const angle=yaw-Math.PI/2+(side>0?Math.PI:0);
      const frame=new T.Matrix4().makeRotationY(angle).setPosition(x,.40,z);
      part(lot.id).box(x,.19,z,width,.39,depth,'#abb98d',angle);
      if(lot.kind==='midrise'){
        const local=transformedMeshes(m,frame);
        district.midrise(local,mats,0,0,8,6.5,6+lot.variant%3,lot.variant);
      }else buildResidence(m,mats,lot.kind,lot.variant,frame,width,depth);
    }
  }
  for(const site of plan.approaches)if(site.treeOnly)tree(nature,site.x,site.z,.63);
  paveStreets(streets,at,founderGate);
  roads(nature,path=>at(streets.regional.get(path)),x=>{
    if(highwayHeight(x)>.36)return owned(x<0?'overpass-west':'overpass-east');
    return part('station');
  },plan.routeLimit);
  artery(nature,key=>key==='island'?null:owned('bridge-'+key));
  const cycleStep=stage('pier-south');
  southConnections(nature,(type,x)=>{
    if(type==='bridge')return owned(x===-82?'bridge-south':'bridge-south-east');
    if(type==='cycle')return at(cycleStep);
    return owned(x===36?'pier-south':'pier-north');
  });
  if(plan.passages.length){
    const m=owned('islet-terminal');m.box(285,.28,-62,16,.60,3.7,'#c3ab88');
    for(const x of [280,286,292])for(const side of [-1,1])m.column(x,-.35,-62+side*1.45,.19,1.52,'#91816c');
    m.box(274.5,.14,-62,8.5,.28,3.5,'#b7ae99');
  }
  metro(part('metro'),s=>owned('metro-'+stops.indexOf(s)));
  containerQuay(owned('quay'),i=>owned('crane-'+i),true);tracks(part('station'),plan.routeLimit);passengerStation(owned('station'),mats);railYard(owned('yard'));
  if(Number.isFinite(plan.routeLimit)){
    tunnelPortals(part('station'),railway,plan.routeLimit,7);tunnelPortals(part('station'),highway,plan.routeLimit,10);
  }
  airportPavement(part('runway'));airport(owned('airport'),mats,false);airfieldEquipment(owned('fuel'));
  for(const [i,s] of traffic.busStops.entries())busShelters(owned('bus-'+i),[s]);
  const signalStep=n=>Math.max(...n.out.map(streets.edgeStep));
  traffic.signals.sort((a,b)=>signalStep(a)-signalStep(b));
  for(const node of traffic.signals)signalPosts(at(signalStep(node)),[node]);
  const wheel=new T.Group();scene.add(wheel);
  const turnWheel=plan.stage.has('wheel')?promenadeWheel(owned('wheel'),wheel):()=>{};
  const lightStreets=streetlights(nature,scene,null,{at,stage,...streets});
  objects.collect();
  const {show,bounds,targets,assembly}=bindStages(scene,buckets,plan,objects);
  if(plan.stage.has('wheel'))iconBounds.set('wheel',new T.Box3().setFromObject(wheel).expandByPoint(new T.Vector3(103,.55,76)));
  wheel.userData.stepAtHit=()=>stage('wheel');if(plan.stage.has('wheel'))targets.push(wheel);
  const feederAt=feederRoute(plan.geography.phase),handling=containerService(scene,stage,feederAt);
  targets.push(...handling.targets);
  return {objects,streets,homeGates,bounds,iconBounds,targets,assembly,signalStep,cycleStep,feederAt,animate(time,visible){turnWheel(time);handling.update(time,visible);},lightStreets,founderGate,show(step){
    show(step);wheel.visible=step>=stage('wheel');lightStreets.stage(step);
  }};
}

export function seededCity(scene,mats,plan,traffic){
  return district.withCitySeed(plan.seed,()=>withPlantSeed(plan.seed,()=>constructModern(scene,mats,plan,traffic)));
}
