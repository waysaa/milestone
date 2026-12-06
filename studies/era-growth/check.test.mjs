import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import test from 'node:test';
import {budgets,eras} from './budgets.js';
import {generateAncient,catalog,constructionLots,scheduleConstruction,walkingRoute,byId,footprint} from './ancient-plan.js';
import {polygonsOverlap} from '../../src/footprints.ts';
import {bankDistance} from './valley.js';
import {villageWork,supportedGoods,supportsMarket} from './work.js';
import {voyage,dockIds,launchZ} from './river-life.js';
import {checkTownPlain} from './plain-check.mjs';

test('each era has a separate mature-town budget and an indexed source for each existing model',()=>{
  for(let i=0;i<eras.length;i++){
    const totals=Object.values(budgets).map(row=>row[i]);
    assert.equal(totals.reduce((sum,b)=>sum+(b[2]??0),0),[200,300][i]);
    for(const [stock,selected,instances] of totals)assert.ok(stock>=selected&&selected<=(instances??Infinity));
    const rows=JSON.parse(readFileSync(new URL('./catalogs/'+eras[i]+'.json',import.meta.url)));
    assert.equal(rows.length,new Set(rows.map(a=>a.id)).size);
    assert.equal(rows.length,[200,202][i]);
  }
  const homes=catalog.filter(a=>a.group==='home');
  assert.equal(homes.length,31);
  for(const [group,limits] of Object.entries(budgets))assert.equal(catalog.filter(a=>a.group===group).length,limits[0][0],group);
  for(const a of catalog.filter(a=>a.model)){
    assert.ok(existsSync(new URL((a.collection==='new'?'./models/':'../creek-hamlet/models/')+a.model,import.meta.url)),a.id);
    assert.ok(a.bounds.length===6&&a.bounds[4]>a.bounds[1],a.id);
  }
});

test('ancient grass thins the existing village meadow and follows the dry terrain beyond it',async()=>{
  const {landscape}=await import('./landscape.js'),{OrthographicCamera}=await import('three');
  const plan=generateAncient(4),meadow=landscape(plan),grass=meadow.root.getObjectByName('野地亮草');
  assert.equal(grass.geometry.attributes.position.count/3,6000); // Seed 4, the original survey, at 56% blade density.
  assert.ok(grass.material.isMeshBasicMaterial&&grass.material.vertexColors);
  const outer=meadow.root.getObjectByName('村外亮草'),camera=new OrthographicCamera(-30,30,30,-30,.1,500);
  camera.up.set(0,0,-1);
  function view(x,z){
    camera.position.set(x,200,z);camera.lookAt(x,0,z);meadow.updateGrass(camera);
    return outer.children.flatMap(mesh=>{
      assert.equal(mesh.material,grass.material);
      const p=mesh.geometry.attributes.position,roots=[];
      for(let i=0;i<p.count;i+=3){
        const px=p.getX(i),pz=p.getZ(i);
        assert.ok(bankDistance(plan.terrain,px,pz)>.8999);
        if(Math.abs(x-px)<30&&Math.abs(z-pz)<30)roots.push([px,p.getY(i),pz]);
      }
      return roots;
    }).sort((a,b)=>a[0]-b[0]);
  }
  const village=view(plan.island.x,plan.island.z+35);
  assert.ok(village.length>0);
  // Even the distant corners of the rendered land can be visited; sea can fill some corners.
  let dryCorners=0;
  for(const x of [-960,960])for(const z of [-960,960]){
    if(bankDistance(plan.terrain,x,z)<100)continue;
    const blades=view(x,z);
    assert.ok(blades.length>2000&&blades.length<6500);
    dryCorners++;
  }
  assert.ok(dryCorners>=2);assert.deepEqual(view(plan.island.x,plan.island.z+35),village);
  meadow.clearRoadGrass(()=>0);
  assert.ok(outer.children.every(m=>m.geometry.index.count===0));
  view(0,150);
  assert.ok(outer.children.every(m=>m.geometry.index.count===0));
});

test('100 different valleys can grow from a single dog to 200 separate elements with all selected buildable styles',()=>{
  const draws=new Set(),rivers=new Set(),centers=new Set(),landscapes=new Set(),landmarks=new Set();
  for(let i=0;i<100;i++){
    const plan=generateAncient(i,1),lots=constructionLots(plan);
    checkTownPlain(plan,byId);
    if(i===0){
      const span=axis=>Math.max(...lots.map(e=>e[axis]))-Math.min(...lots.map(e=>e[axis]));
      const oldSurveyArea=5307.639334870167;
      assert.ok(Math.abs(span('x')*span('z')/oldSurveyArea-1)<1e-10);
    }
    landscapes.add(plan.terrain.plain.water+'/'+Boolean(plan.terrain.plain.ridge));
    const packed=JSON.stringify(plan.elements),alternate=scheduleConstruction(plan,i+747);
    assert.notDeepEqual(alternate,plan.order);
    assert.equal(JSON.stringify(plan.elements),packed);
    const visible=new Map();
    for(const lot of lots){
      assert.ok(lot.requires.every(id=>visible.has(id)));
      visible.set(lot.id,lot);
    }
    assert.deepEqual(plan.elements.map(e=>visible.get(e.id)),plan.elements);
    assert.deepEqual(constructionLots(JSON.parse(JSON.stringify(plan))),lots);
    const market=lots.filter(e=>e.group==='trade');
    assert.ok(lots.indexOf(market[0])<=25,'early market '+i);
    assert.equal(new Set(market.map(e=>e.street)).size,1,'market stalls must share a street');
    assert.ok(lots.filter(e=>e.forecourt).every(e=>e.forecourt.length===4));
    for(const e of lots.filter(e=>e.host)){
      const host=visible.get(e.host);
      assert.ok(host&&host.side===e.side&&Math.hypot(e.x-host.x,e.z-host.z)<e.radius+host.radius+4.3);
    }
    draws.add([...plan.kit.home].sort().join(':'));rivers.add(plan.terrain.phase);centers.add(lots[1].x);
    assert.equal(lots.length,200);assert.equal(new Set(lots.map(e=>e.id)).size,200);
    assert.equal(lots[0].asset,'dog');assert.equal(lots[1].group,'home');assert.equal(lots[11].asset,'logBridge');assert.ok(lots.every(e=>e.site!=='road'));
    assert.equal(plan.kit.home.length,15);
    assert.deepEqual(new Set(plan.scenery.map(e=>e.id)),new Set(plan.kit.scenery));
    assert.equal(lots.filter(e=>e.group==='landmark').length,3);
    assert.equal(lots.at(-1).asset,plan.kit.landmark[2]);
    for(const id of plan.kit.landmark)landmarks.add(id);
    for(const [group,ids] of Object.entries(plan.kit)){
      assert.equal(ids.length,budgets[group][0][1]-(group==='access'?3:0),group+' selected');
      if(group==='resident'||group==='scenery')continue;
      assert.deepEqual(new Set(lots.filter(e=>e.group===group).map(e=>e.asset)),new Set(ids),group+' seed '+i);
    }
    const occupied=lots.filter(e=>!['road','crossing','water'].includes(e.site)&&e.asset!=='dog');
    assert.ok(occupied.every(e=>plan.nodes[e.node]));
    const outlines=[];
    for(const e of occupied){
      const poly=footprint(byId.get(e.asset),e,e.scale,e.yaw);
      assert.ok(outlines.every(other=>!polygonsOverlap(poly,other,.15)),e.asset+' overlaps a neighbour');
      outlines.push(poly);
    }
    for(const [index,e] of lots.entries()){
      if(index<11)assert.equal(e.side,plan.terrain.bank);
      const d=bankDistance(plan.terrain,e.x,e.z);
      if(e.site==='water'||e.site==='crossing')assert.ok(d<0,e.asset);
      else assert.ok(d>0,e.asset);
      if(e.asset==='waterSteps')assert.ok(d<.5);
    }
    const landing=lots.findIndex(e=>e.asset==='canoeLanding'),boat=lots.findIndex(e=>e.asset==='cargoCanoe');assert.ok(landing<boat);
    const kinds=new Set();
    for(const e of lots){
      if(e.group==='trade')assert.ok(supportsMarket(e.asset,supportedGoods([...kinds])),e.asset+' has a supplier before construction');
      kinds.add(e.asset);
    }
    for(const e of [lots[1],lots[10],...occupied.filter(l=>l.side!==plan.terrain.bank).slice(-2)]){
      const camp={node:plan.campKey,front:plan.camp},idx=plan.order.indexOf(e.id),route=walkingRoute(plan,camp,e,idx);
      assert.ok(route.length>1&&route.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)));
      assert.deepEqual(route.at(-1),e.front);
      if(e.side!==plan.terrain.bank)assert.deepEqual(walkingRoute(plan,camp,e,0),[]);
    }
  }
  assert.equal(draws.size,100);assert.equal(rivers.size,100);assert.equal(centers.size,100);assert.equal(landscapes.size,6);
  assert.equal(landmarks.size,catalog.filter(a=>a.group==='landmark').length);
});
test('stock is collected at a real harvest and carried once to a fireplace with an ingredient shortage',()=>{
  const work=villageWork(),p=generateAncient(137),lots=constructionLots(p).slice(1,4),camp={id:'camp',...p.camp};
  const worker={index:0,trip:0,here:camp},veg=lots[2],fire=lots[1];
  assert.equal(work.next(worker,lots,camp).dest,veg);
  work.finish(worker,{dest:veg,action:'make'});assert.equal(work.stock(veg).vegetables,1);
  work.finish(worker,{dest:veg,action:'pick',good:'vegetables'});
  work.finish({},{dest:veg,action:'pick',good:'vegetables'});
  assert.equal(work.stock(veg).vegetables,0);
  const delivery=work.next(worker,lots,camp);assert.equal(delivery.dest,fire);work.finish(worker,delivery);work.finish(worker,delivery);
  assert.equal(work.stock(fire).vegetables,1);work.finish(worker,{action:'make',dest:fire});
  assert.equal(work.stock(fire).meal,1);assert.equal(work.stock(fire).vegetables,0);
});
test('a supplier harvests for the first stall, delivers its own cargo and a visiting buyer takes a stocked good',()=>{
  const p=generateAncient(137),lots=constructionLots(p),market=lots.find(e=>e.group==='trade');
  const opened=lots.slice(0,lots.indexOf(market)+1),work=villageWork(),worker={index:0,trip:1,here:market};
  const make=work.next(worker,opened,p.camp);
  assert.equal(make.action,'make');work.finish(worker,make);
  const collect=work.next(worker,opened,p.camp);
  assert.equal(collect.action,'pick');assert.equal(collect.forStall,market.id);work.finish(worker,collect);
  const delivery=work.next(worker,opened,p.camp);assert.equal(delivery.dest.id,market.id);
  work.finish(worker,delivery);
  const buyer={index:2,trip:2},purchase=work.next(buyer,opened,p.camp);
  assert.equal(purchase.action,'sell');assert.equal(purchase.dest.id,market.id);
  work.finish(buyer,purchase);assert.equal(work.stock(market)[purchase.good],0);
});

test('the first cargo canoe returns with fish to the built landing and follows the wet channel',()=>{
  const p=generateAncient(894),boat=p.elements.find(e=>e.asset==='cargoCanoe'),landing=p.elements.find(e=>e.asset==='canoeLanding');
  const sail=voyage(p,{...boat,bounds:byId.get(boat.asset).bounds}),work=villageWork(),o={position:{x:boat.x,y:0,z:boat.z},rotation:{y:boat.yaw}};
  let turns=0,stops=0;
  for(let n=0;n<9000;n++){
    const {x,z}=o.position,yaw=o.rotation.y;
    sail(o,.1,n*.1,[landing],work);
    const dx=o.position.x-x,dz=o.position.z-z;
    if(Math.hypot(dx,dz)>1e-5)assert.ok(dx*Math.sin(o.rotation.y)+dz*Math.cos(o.rotation.y)>.975*Math.hypot(dx,dz));
    if(Math.hypot(dx,dz)<1e-8){assert.equal(o.rotation.y,yaw);stops++;}
    else if(Math.abs(Math.sin(o.rotation.y-yaw))>.05)turns++;
    assert.ok(bankDistance(p.terrain,o.position.x,o.position.z)<0);
  }
  assert.ok(turns>0&&stops>0,'the canoe rests at the landing and rows through turns');
  assert.ok(work.stock(landing).fish>0);
});
test('a boat starts on the water after the local bank fits its neighboring buildings',()=>{
  const plan=generateAncient(4203543429),boat=plan.elements.find(e=>e.asset==='cargoCanoe');
  assert.ok(bankDistance(plan.terrain,boat.x,launchZ(plan.terrain,boat))<0);
});
test('same seed reproduces terrain, lanes, style selection and the full construction sequence',()=>{
  const p=generateAncient(894);assert.deepEqual(p,generateAncient(894));assert.deepEqual(JSON.parse(JSON.stringify(p)),p);
  assert.notEqual(byId.get(p.elements[1].asset).name,'');
});

test('the rendered bank mesh stays level under the nearest dry eaves',async()=>{
  const {landscape}=await import('./landscape.js'),{Raycaster,Vector3}=await import('three');
  const ray=new Raycaster(),down=new Vector3(0,-1,0);
  for(const [seed,asset] of [[4,'ridge-fork'],[20,'loft-eaves'],[21,'fork-pole'],[79,'winter-lodge']]){
    const plan=generateAncient(seed),{root,land}=landscape(plan);
    for(const e of plan.elements.filter(e=>e.asset===asset)){
      const edges=footprint(byId.get(asset),e,e.scale,e.yaw);
      for(const [i,a] of edges.entries()){
        const b=edges[(i+1)%edges.length];
        for(const u of [0,.5]){
          ray.set(new Vector3(a.x+u*(b.x-a.x),8,a.z+u*(b.z-a.z)),down);
          const hit=ray.intersectObject(land,false)[0];
          assert.ok(hit&&Math.abs(hit.point.y-.43)<.0001,seed+' '+e.id);
        }
      }
    }
    root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  }
});

test('ancient meadow and water continue beyond the settlement survey on every side',async()=>{
  const {landscape}=await import('./landscape.js'),{stream}=await import('./valley.js');
  const {Raycaster,Vector3}=await import('three'),ray=new Raycaster(),down=new Vector3(0,-1,0);
  for(const seed of [0,894,2701]){
    const plan=generateAncient(seed),{root,land,water}=landscape(plan);
    land.geometry.computeBoundingBox();
    // The riverbed is the lowest surface. A soil skirt would extend below it.
    assert.ok(land.geometry.boundingBox.min.y>=-.581);
    for(const point of plan.island.ring.filter((_,i)=>i%4===0)){
      const x=plan.island.x+1.6*(point.x-plan.island.x),z=plan.island.z+1.6*(point.z-plan.island.z);
      ray.set(new Vector3(x,30,z),down);
      assert.ok(ray.intersectObject(land,false).length,'ground beyond the former outline');
    }
    for(const direction of [-1,1]){
      const x=direction*110;
      ray.set(new Vector3(x,30,stream(plan.terrain,x)),down);
      assert.ok(ray.intersectObject(water,false).length,'river continues beyond the village');
    }
    root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  }
});

test('a timber raft loads at a real landing and unloads the same cargo at its peer',()=>{
  const p=generateAncient(894),boat=p.elements.find(e=>e.asset==='log-raft');
  const ports=p.elements.filter(e=>dockIds.has(e.asset)).sort((a,b)=>Math.hypot(a.x-boat.x,a.z-boat.z)-Math.hypot(b.x-boat.x,b.z-boat.z));
  const [source,sink]=ports,work=villageWork(),sail=voyage(p,{...boat,bounds:byId.get(boat.asset).bounds});
  const hold={visible:false,children:['timber','bundle','jar','catch'].map(name=>({name,visible:false}))};
  const raft={position:{x:boat.x,z:boat.z},rotation:{y:boat.yaw},userData:{freightHold:hold}};
  work.stock(source).wood=1;
  let departed=false;
  for(let n=0;n<5000&&!work.stock(sink).wood;n++){
    sail(raft,.12,n*.12,[source,sink],work);
    if(hold.visible){departed=true;assert.deepEqual(hold.children.filter(p=>p.visible).map(p=>p.name),['timber']);}
    assert.ok(bankDistance(p.terrain,raft.position.x,raft.position.z)<0);
  }
  assert.ok(departed);assert.equal(hold.visible,false);
  assert.equal(work.stock(source).wood,0);assert.equal(work.stock(sink).wood,1);
});

test('pasture gait follows actual hoof travel and a blocked horse settles at the bank',async()=>{
  const {pasture}=await import('./pasture.js');
  const {ground,stream,bankWidth}=await import('./surface.js');
  const p=generateAncient(137),x=p.camp.x;
  const z=stream(p.terrain,x)+p.terrain.bank*(bankWidth(p.terrain,x)+.40);
  const horse={id:'horse~1',asset:'horse',x,z,radius:.85,scale:1,yaw:0};
  const body={position:{x,z,y:ground(p.terrain,x,z)},rotation:{y:0}},graze=pasture(p,horse,byId);
  const open=[horse];let phase=0,travelled=0;
  for(let i=0;i<900;i++){
    const {x,z}=body.position,g=graze(body,.08,open);
    const travel=Math.hypot(body.position.x-x,body.position.z-z);
    assert.ok(Math.abs(g.phase-phase-6.8*travel)<1e-9);
    if(travel===0)assert.equal(g.weight,0);
    phase=g.phase;travelled+=travel;
  }
  assert.ok(travelled>2,'horse walks out of the narrow initial clearance');
  const pen={id:'pen',asset:'pen',x:horse.x,z:horse.z,scale:1,yaw:0,radius:12};
  const blocked=pasture(p,horse,new Map([...byId,['pen',{bounds:[-9,0,-9,9,2,9]}]]));
  const lots=[horse,pen],origin={...body.position};
  for(let i=0;i<220;i++)assert.equal(blocked(body,.1,lots).weight,0);
  assert.deepEqual(body.position,origin);
});
