import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {budgets} from '../budgets.js';
import {catalog,byId,recipe,serves,DOG,BRIDGE,HALL,DOCK,idFor} from './catalog.js';
import {generateMedieval,surveyBorough,scheduleConstruction} from './plan.js';
import {constructionLots} from '../construction.js';
import {extendBorough} from './expansion.js';
import {roadSurface} from '../road-surface.js';
import {roundPath} from '../streets.js';
import {footprint} from '../footprint.js';
import {polygonsOverlap,polygonDistance,polygonArea} from '../../../src/footprints.ts';
import {insideIsland,walkingRoute} from '../streets.js';
import {bankDistance,ground} from './river.js';
import {bridgeStrip,halfBridgeLane} from './survey.js';
import {withinOverview,surveyOverview} from './framing.js';
import {horseDelivery,portService} from './life.js';
import {villageWork} from '../work.js';
import {towns} from '../eras.js';
import {checkTownPlain} from '../plain-check.mjs';

test('the twelve medieval pools meet their own source quotas with loadable GLBs and surveyed paving',()=>{
  const original=catalog.filter(a=>!a.harborOnly);
  assert.equal(original.length,399);assert.equal(byId.size,catalog.length+60);
  assert.equal(catalog.filter(a=>a.harborOnly).length,8);
  for(const [group,limits] of Object.entries(budgets))assert.equal(original.filter(e=>e.group===group).length,limits[1][0]);
  for(const a of catalog.filter(e=>e.model)){
    const url=new URL(towns.medieval.model(a),new URL('../',import.meta.url));assert.ok(existsSync(url),url.pathname);
    assert.ok(a.bounds.length===6&&a.bounds[4]>a.bounds[1],a.id);
  }
});

// Convex envelope of occupied fixed plots, in square world metres. Roads, boats,
// moving objects and the surrounding unbuilt landscape do not count as town area.
function builtArea(lots){
  const points=lots.filter(e=>e.site==='land'&&!['animal','transport','access'].includes(e.group))
    .flatMap(e=>footprint(byId.get(e.asset),e,e.scale,e.yaw)).sort((a,b)=>a.x-b.x||a.z-b.z);
  const half=sorted=>{
    const side=[];
    for(const p of sorted){
      while(side.length>1){
        const b=side.at(-1),a=side.at(-2);
        if((b.x-a.x)*(p.z-a.z)>(b.z-a.z)*(p.x-a.x))break;
        side.pop();
      }
      side.push(p);
    }
    return side.slice(0,-1);
  };
  return polygonArea([...half(points),...half(points.reverse())]);
}

test('100 charters reproduce a buildable town, three open landmark approaches, and an independent road to each bank',t=>{
  const areas=[];
  const draws=new Set(),shapes=new Set(),lanes=new Set(),landscapes=new Set(),landmarks=new Set();
  for(const seed of [137,894,2701,0xffffffff,...Array.from({length:96},(_,i)=>Math.imul(i,2654435761)>>>0)]){
    const p=generateMedieval(seed,1),lots=constructionLots(p),visible=new Set(),polys=[];
    checkTownPlain(p,byId);
    const survey=surveyBorough(seed),original=survey.elements,area=builtArea(lots)/builtArea(original);
    areas.push(area);
    const frame=surveyOverview({...p,elements:original});
    assert.deepEqual(p.overview,frame);
    const fits=withinOverview(frame),deck=bridgeStrip(original.find(e=>e.site==='crossing'),1.75);
    const originalIds=new Set(original.map(e=>e.id));
    for(const e of p.elements.filter(e=>!originalIds.has(e.id))){
      const a=byId.get(e.asset);
      assert.ok(!polygonsOverlap(footprint(a,e,e.scale,e.yaw),deck,.10),seed+' garden in bridge approach');
      assert.ok(footprint(a,e,e.scale,e.yaw).every(q=>fits(q,p.terrain.quayRise)&&fits(q,p.terrain.quayRise+a.bounds[4]*e.scale)));
    }
    assert.ok(area>1.16,seed+' town land expansion '+area);
    landscapes.add(p.terrain.plain.water+'/'+Boolean(p.terrain.plain.ridge));
    const goods=new Set(),camp={node:p.campKey,front:p.camp};
    assert.equal(lots.length,300);assert.equal(new Set(p.order).size,300);
    assert.equal(lots[0].asset,DOG);assert.equal(lots[1].group,'home');assert.equal(lots[11].asset,BRIDGE);assert.ok(lots.every(e=>e.site!=='road'));
    assert.ok(lots.slice(0,11).every(e=>e.side===-1));
    assert.equal(lots.filter(e=>e.forecourt).length,3);
    assert.equal(lots.at(-1).asset,p.kit.landmark[2]);
    for(const id of p.kit.landmark)landmarks.add(id);
    assert.equal(lots.find(e=>e.asset===HALL).forecourt.length,4);
    for(const [group,ids] of Object.entries(p.kit)){
      const ways=original.filter(e=>e.site==='road');
      const roadStyles=new Set(ways.map(e=>e.asset)).size;
      assert.equal(new Set(ids).size,budgets[group][1][1]-(group==='access'?roadStyles:0),group);
      if(group==='scenery'){assert.deepEqual(new Set(p.scenery.map(e=>e.id)),new Set(ids));continue;}
      if(group==='resident')continue;
      const groupLots=lots.filter(e=>e.group===group);
      const difference=group==='access'?-ways.length:group==='garden'?Math.floor(ways.length/2):group==='furniture'?Math.ceil(ways.length/2):0;
      assert.equal(groupLots.length,budgets[group][1][2]+difference,group);
      assert.deepEqual(new Set(groupLots.map(e=>e.asset)),new Set(ids));
    }
    for(const e of lots){
      assert.ok(e.requires.every(id=>visible.has(id)),e.id);
      assert.ok(p.nodes[e.node]);
      const r=recipe(e.asset);
      if(r)assert.ok(Object.keys(r.needs).every(g=>goods.has(g)),e.id);
      if(e.group==='trade'&&!r)assert.ok(serves(e.asset).some(g=>goods.has(g)),e.id);
      if(r)goods.add(r.output);
      visible.add(e.id);
      if(e.site==='road'){
        assert.ok(e.sections.length>0&&e.sections.every(s=>s.points.every(q=>insideIsland(p.island,q.x,q.z,s.width))));
      }else if(e.site==='water'||e.site==='crossing'){
        assert.ok(bankDistance(p.terrain,e.x,e.z)<0);
      }else{
        const shape=footprint(byId.get(e.asset),e,e.scale,e.yaw);
        const hit=polys.find(([other])=>polygonsOverlap(other,shape,.02));
        assert.ok(!hit,seed+' '+e.id+' collides with '+hit?.[1]);polys.push([shape,e.id]);
      }
    }
    const other=lots.find(e=>e.side===1&&e.group==='home')??lots.find(e=>e.side===1&&e.site==='land');
    const gate=lots.find(e=>e.asset==='02-gatehouse'),bridge=lots[11];
    if([1,3].includes(p.terrain.reach))assert.ok(Math.hypot(gate.x-bridge.x,gate.z-bridge.z)>20);
    if([1,2].includes(p.terrain.reach))assert.ok(!lots.some(e=>e.site==='dock'||e.site==='water'));
    assert.deepEqual(walkingRoute(p,camp,other,10),[]);
    assert.deepEqual(walkingRoute(p,camp,other,p.order.indexOf(other.id)).at(-1),other.front);
    const saved=JSON.stringify(p.elements);
    assert.notDeepEqual(scheduleConstruction(p,seed+1),p.order);
    assert.equal(JSON.stringify(p.elements),saved);
    draws.add([...p.kit.home].sort().join());shapes.add(p.layout);lanes.add(p.streets.filter(s=>s.id.startsWith('ward-lane-')).length);
  }
  areas.sort((a,b)=>a-b);
  t.diagnostic('Built-area ratio min / median / max: '+[areas[0],(areas[49]+areas[50])/2,areas.at(-1)].map(r=>r.toFixed(3)).join(' / '));
  assert.ok(areas[49]>1.38);
  assert.equal(landmarks.size,catalog.filter(a=>a.group==='landmark').length);
  assert.equal(shapes.size,4);assert.ok(lanes.size>=3);assert.equal(draws.size,100);assert.equal(landscapes.size,6);
  const p=generateMedieval(894);assert.deepEqual(p,generateMedieval(894));assert.deepEqual(p,JSON.parse(JSON.stringify(p)));
});

test('old charter blueprints reproduce the archived order, roads, geometry and planting',()=>{
  const hashes=new Map([
    [137,'f0f3e68d9101f922cb3b634db72f4312dc125edb85f71ecd4f6dbe4b00e8a48a'],
    [894,'4eff386c1e7aa32cff47f52042733138ace56bad2763a856acf0aa05bd5dee55'],
    [2701,'01524628ae3ab43a805a860ce3b06e1ddd824579f79f471e2d6a476323d0abfc'],
    [2,'eb8586f2247e774d43e62346b6ad8959db3b3859d48b81a990a55e248a89911c'],
  ]);
  for(const [seed,expected] of hashes){
    const charter=towns.medieval.generate(seed,1);
    assert.equal(createHash('sha256').update(JSON.stringify(charter)).digest('hex'),expected);
  }
});

test('working waterfronts occupy real shore and backland and open each door on its construction step',t=>{
  const traditions=new Set(),combinations=new Set(),banks=new Set();
  for(const seed of [137,894,2701,2,2140813768,4077198353,84895852,1549107668,...Array.from({length:24},(_,i)=>Math.imul(i,2654435761)>>>0)]){
    const p=towns.medieval.generate(seed),lots=constructionLots(p),w=p.harborWorks,site=lots.filter(e=>e.harborYard);
    const frame=withinOverview(p.overview),seen=new Set();
    assert.equal(lots.length,300);assert.equal(new Set(p.order).size,300);assert.equal(site.length,10);
    assert.equal(lots[0].asset,DOG);assert.equal(lots[1].group,'home');
    assert.equal(lots[11].asset,BRIDGE);assert.equal(lots.at(-1).asset,p.kit.landmark[2]);
    assert.equal(lots.filter(e=>e.group==='home').length,58);
    assert.deepEqual(new Set(w.lots),new Set(site.map(e=>e.id)));
    assert.ok(ground(p.terrain,w.quay.x,w.quay.z)<.014);
    traditions.add(w.name);banks.add(w.side);combinations.add(site.map(e=>e.harborRole).sort().join());
    for(const e of lots){assert.ok(e.requires.every(key=>seen.has(key)),seed+' '+e.id);seen.add(e.id);}
    const fixed=lots.filter(e=>e.site==='land'||e.site==='shore'||e.site==='dock').map(e=>[e,footprint(byId.get(e.asset),e,e.scale,e.yaw)]);
    const slip=site.find(e=>e.harborRole==='slip'),saw=site.find(e=>e.harborRole==='timber');
    assert.equal(recipe(saw.asset).output,'timber');assert.equal(site.filter(e=>byId.get(e.asset).harborOnly).length,6);
    for(const e of site){
      const a=byId.get(e.asset),shape=footprint(a,e,e.scale,e.yaw),d=bankDistance(p.terrain,e.x,e.z);
      assert.ok(shape.every(q=>bankDistance(p.terrain,q.x,q.z)>.59&&frame(q,p.terrain.quayRise+a.bounds[4])));
      assert.ok(fixed.every(([other,poly])=>e===other||!polygonsOverlap(shape,poly,.02)),seed+' '+e.id);
      if(['repair','rope','spar','timber'].includes(e.harborRole))assert.ok(d>=20&&d<=39,seed+' '+e.id+' '+d);
      if(e===slip){
        const x=e.x+Math.sin(e.yaw)*a.bounds[5],z=e.z+Math.cos(e.yaw)*a.bounds[5];
        assert.ok(bankDistance(p.terrain,x,z)<1.76);
        const first=e.launchWay[0],wet=e.launchWay.slice(-4);
        assert.ok(Math.hypot(first.x-x,first.z-z)<.02);
        assert.ok(wet.every(q=>q.y<.014&&ground(p.terrain,q.x,q.z)<.014));
        assert.ok(Math.hypot(wet[0].x-wet.at(-1).x,wet[0].z-wet.at(-1).z)>1);
      }
      const stage=p.order.indexOf(e.id),route=walkingRoute(p,{node:p.campKey,front:p.camp},e,stage);
      assert.deepEqual(route.at(-1),e.front,seed+' '+e.id+' stage '+stage);
      assert.ok(!e.requires.includes(undefined));
    }
  }
  assert.equal(traditions.size,4);assert.equal(combinations.size,4);assert.equal(banks.size,2);
  t.diagnostic('Four shipyard rosters and both working banks verified.');
});

test('a grain cart loads at the farm and unloads at the actual mill, and a barge trades only at built berths',()=>{
  const p=generateMedieval(137),lots=constructionLots(p);
  const find=n=>lots.find(e=>e.asset===idFor(n)),cart=find(9),farm=find(79),mill=find(28),barge=find(10);
  const work=villageWork(towns.medieval.work),o={position:{x:cart.x,y:0,z:cart.z},rotation:{y:cart.yaw},userData:{},traverse(){}};
  work.stock(farm).grain=1;
  const deliver=horseDelivery(p,cart);
  for(let n=0;n<6000&&!work.stock(mill).grain;n++)deliver(o,.12,lots,199,work,(x,z)=>ground(p.terrain,x,z));
  assert.equal(work.stock(farm).grain,0);assert.equal(work.stock(mill).grain,1);
  const dock=lots.find(e=>e.asset===DOCK),peer=lots.find(e=>e.asset==='burgh-access-1-1');
  assert.equal(dock.side,-peer.side);
  const ship={position:{x:dock.x,y:0,z:barge.z},rotation:{y:0},userData:{}};
  const sail=portService(p,barge,byId.get(barge.asset));work.stock(dock).cloth=1;
  for(let n=0;n<3600;n++)sail(ship,.10,n*.1,[dock],work);
  assert.equal(work.stock(dock).cloth,1);assert.equal(work.stock(peer).cloth,undefined);
  for(let n=0;n<3600&&!work.stock(peer).cloth;n++){
    sail(ship,.10,n*.1,[dock,peer],work);assert.ok(bankDistance(p.terrain,ship.position.x,ship.position.z)<0);
  }
  assert.equal(work.stock(dock).cloth,0);assert.equal(work.stock(peer).cloth,1);
});

test('laden grain carts clear buildings and stay on the deck when traversing the banks',()=>{
  for(const seed of [137,894,2,2701]){
    const p=generateMedieval(seed),lots=constructionLots(p);
    const find=n=>lots.find(e=>e.asset===idFor(n));
    const cart=find(9),farm=find(79),mill=find(28)??find(113),bridge=find(5);
    const cartBox=byId.get(cart.asset).bounds;
    const halfWidth=Math.max(Math.abs(cartBox[2]),Math.abs(cartBox[5]))*cart.scale;
    const halfDeck=halfBridgeLane*bridge.scale;
    const obstacles=lots.filter(e=>e.site==='land'&&!['transport','animal'].includes(e.group)&&e.asset!=='02-gatehouse')
      .map(e=>footprint(byId.get(e.asset),e,e.scale,e.yaw));
    for(const [from,to] of [[cart,farm],[farm,mill]]){
      const path=walkingRoute(p,{...from,front:from.approach},{...to,front:to.approach},299);
      assert.ok(path.length>1);
      for(let j=1;j<path.length;j++){
        const a=path[j-1],b=path[j],count=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.38);
        for(let n=0;n<=count;n++){
          const t=count?n/count:0,q={x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)};
          assert.ok(obstacles.every(poly=>polygonDistance(q,poly)>halfWidth),seed+' cart clearance');
          if(bankDistance(p.terrain,q.x,q.z)<0){
            assert.ok(Math.abs(q.x-bridge.x)+halfWidth<halfDeck&&Math.abs(q.z-bridge.z)<=bridge.span/2);
          }
        }
      }
    }
  }
});

test('medieval land and water continue beyond the camera in all four town types',async()=>{
  const {countryside}=await import('./countryside.js');
  for(const [i,seed] of [137,894,2,2701].entries()){
    const p=generateMedieval(seed);assert.equal(p.terrain.reach,i);
    const scene=countryside(p);scene.land.geometry.computeBoundingBox();scene.water.geometry.computeBoundingBox();
    const area=scene.land.geometry.boundingBox;
    assert.ok(area.min.x < -900 && area.max.x > 900 && area.min.z < -900 && area.max.z > 900);
    assert.ok(scene.water.geometry.boundingBox.max.x>900);
    assert.ok(p.exits.length);
    for(const path of p.exits){
      const length=path.slice(1).reduce((sum,q,i)=>sum+Math.hypot(q.x-path[i].x,q.z-path[i].z),0);
      assert.ok(length>120,'regional roads should continue out into the country, including along a coast');
      assert.ok(path.every(q=>bankDistance(p.terrain,q.x,q.z)>.55),'dry route for the carts');
    }
    scene.updateLots([]);scene.updateLots(p.elements);
    scene.root.traverse(o=>{o.material?.dispose();o.geometry?.dispose();});
  }
});

test('extending a 200-lot survey preserves every existing lot, ledger ID and stage',()=>{
  const prior=surveyBorough(137),before=JSON.stringify(prior),extended=extendBorough(prior);
  assert.equal(JSON.stringify(prior),before);
  assert.deepEqual(extended.elements.slice(0,200),prior.elements);
  assert.deepEqual(extended.order.slice(0,200),prior.order);
  assert.deepEqual(extended,extendBorough(JSON.parse(before)));
  assert.equal(extendBorough(extended),extended);
  const groups=Object.groupBy(extended.elements.slice(200),e=>e.group);
  assert.deepEqual(Object.fromEntries(Object.entries(groups).map(([g,lots])=>[g,lots.length])),
    {garden:32+Math.floor(prior.elements.filter(e=>e.site==='road').length/2),furniture:18+Math.ceil(prior.elements.filter(e=>e.site==='road').length/2),home:14,trade:12,industry:10,civic:8,access:6});
  assert.ok(extended.elements.some(e=>byId.get(e.asset).ornamental));
  for(const e of extended.elements.filter(e=>byId.get(e.asset).ornamental))assert.equal(recipe(e.asset),null);
  const newTown=generateMedieval(137);
  assert.ok(constructionLots(newTown).slice(0,200).some(e=>e.asset.startsWith('garden-')));
});

test('a junction occupies one surface at every build stage and both travel directions round the same corner',()=>{
  const terrain=surveyBorough(137).terrain,z=-15;
  const points=[{x:0,z},{x:2,z},{x:2,z:z+3}];
  const forward=roundPath(points,.72),back=roundPath([...points].reverse(),.72).reverse();
  assert.equal(forward.length,back.length);
  for(const [i,p] of forward.entries())assert.ok(Math.hypot(p.x-back[i].x,p.z-back[i].z)<1e-6);
  const main={id:'main',site:'road',asset:'burgh-setts',points:[{x:-4,z},{x:5,z}],width:1.1};
  const alley={id:'alley',site:'road',asset:'burgh-brick',points:[{x:0,z},{x:0,z:z+5}],width:.7};
  for(const lots of [[main],[main,alley]]){
    const mesh=roadSurface({era:'medieval',terrain},lots),pos=mesh.geometry.attributes.position;
    const coordinates=new Set();
    for(let i=0;i<pos.count;i++)coordinates.add(pos.getX(i)+'/'+pos.getZ(i));
    assert.equal(coordinates.size,pos.count);
    assert.equal(mesh.userData.roadAt(0,z+3)<.03,lots.length===2);
    assert.ok(mesh.userData.roadAt(-2,z)<.03);
    assert.ok(mesh.geometry.attributes.finish.array.every(Number.isFinite));
    mesh.geometry.dispose();mesh.material.dispose();
  }
});

test('the mill and weaving wagons show the goods they actually deliver',()=>{
  for(const [seed,good] of [[0,'flour'],[4,'fiber']]){
    const p=generateMedieval(seed),lots=constructionLots(p),cart=lots.find(e=>byId.get(e.asset).freight===good);
    const sourceNumbers=good==='flour'?[28,113]:[73],sinkNumber=good==='flour'?3:22;
    const source=lots.find(e=>sourceNumbers.includes(byId.get(e.asset).number)),sink=lots.find(e=>byId.get(e.asset).number===sinkNumber);
    const work=villageWork(towns.medieval.work),load={name:'delivery-load',visible:true};
    const wagon={position:{x:cart.x,y:0,z:cart.z},rotation:{y:cart.yaw},userData:{},traverse(fn){fn(load);}};
    const deliver=horseDelivery(p,cart);
    work.stock(source)[good]=1;
    const run=(visible,step)=>deliver(wagon,.12,visible,step,work,(x,z)=>ground(p.terrain,x,z));
    for(let n=0;n<500;n++)run([cart,source],299);
    assert.equal(work.stock(source)[good],1);assert.equal(load.visible,false);
    let loaded=false;
    for(let n=0;n<7000&&!work.stock(sink)[good];n++){
      run(lots,299);
      if(load.visible){loaded=true;assert.equal(wagon.userData.freight,good);}
    }
    assert.ok(loaded);assert.equal(load.visible,false);
    assert.equal(work.stock(sink)[good],1);assert.equal(work.stock(source)[good],0);
  }
});
