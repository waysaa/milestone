import {mappedParcel,overlaps} from './factory-estates.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {industrialConstruction,industrialPlanVersion,surveyIndustry} from './industrial-plan.js';
import {createHash} from 'node:crypto';
import {railwayGeometry} from './rail-track.js';
import {stripSections} from '../creek-hamlet/source/paved-strip.js';
import region from './region.json' with {type:'json'};

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function topFaces(geometry){
  const cells=new Map(),pos=geometry.attributes.position,index=geometry.index.array;
  for(let i=0;i<index.length;i+=3){
    const [a,b,c]=[index[i],index[i+1],index[i+2]].map(j=>[pos.getX(j),-pos.getZ(j)]);
    const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    if(det<1e-8)continue;
    const xs=[a[0],b[0],c[0]].map(x=>Math.floor(x/4)),ys=[a[1],b[1],c[1]].map(y=>Math.floor(y/4));
    for(let x=Math.min(...xs);x<=Math.max(...xs);x++)for(let y=Math.min(...ys);y<=Math.max(...ys);y++){
      const k=x+','+y;if(!cells.has(k))cells.set(k,[]);cells.get(k).push([a,b,c,det]);
    }
  }
  return (x,y)=>(cells.get(Math.floor(x/4)+','+Math.floor(y/4))??[]).filter(([a,b,c,d])=>{
    const u=((x-a[0])*(c[1]-a[1])-(y-a[1])*(c[0]-a[0]))/d;
    const v=((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/d;
    return u>1e-8&&v>1e-8&&u+v<1-1e-8;
  }).length;
}
function trackDistance(p,line){
  let best=Infinity;
  for(let i=1;i<line.points.length;i++){
    const a=line.points[i-1],b=line.points[i],dx=b[0]-a[0],dy=b[1]-a[1];
    const t=Math.min(1,Math.max(0,((p.x-a[0])*dx+(p.y-a[1])*dy)/(dx*dx+dy*dy)));
    best=Math.min(best,Math.hypot(p.x-a[0]-t*dx,p.y-a[1]-t*dy));
  }
  return best;
}
test('the surveyed railway keeps its gauge through switches and end loops, with one exposed rail head and ballast surface',()=>{
  for(const [seed,version] of [[1,2],[45,2],[63,2],[2,2],[2415085369,2],[3098215336,2],[137,1]]){
    const plan=surveyIndustry(seed,version),lines=plan.trains.lines;
    for(const [x,y] of region.rail.points){
      const [wx,wy,lift]=plan.rail.bedSurvey(x,y);
      assert.ok(Number.isFinite(lift)&&trackDistance({x:wx,y:wy},{points:plan.rail.trunk})<.001,'embankment left the mineral track');
    }
    const westRoad=region.edges.find(edge=>edge.a==='westend'&&edge.b==='fork').points;
    for(let i=1;i<westRoad.length;i++){
      const a=westRoad[i-1],b=westRoad[i],steps=Math.ceil(distance(a,b)/.5);
      for(let j=0;j<=steps;j++){
        const [x,y]=plan.map(a[0]+(b[0]-a[0])*j/steps,a[1]+(b[1]-a[1])*j/steps);
        for(const loop of [lines[1],lines[4]])assert.ok(trackDistance({x,y},loop)>6,'western road clips a return track');
      }
    }
    const sets=[lines,[{points:plan.rail.trunk,bedWidth:3.4},...[...plan.rail.extensions,...plan.rail.turns].map(points=>({points}))]];
    if(plan.process)sets.push([...plan.process.edges,...plan.process.sidings.map(points=>({points}))]);
    for(const set of sets){
      const parts=railwayGeometry(set),rails=topFaces(parts.get('steel')),bed=topFaces(parts.get('ballast'));
      if(set===lines){
        const ties=topFaces(parts.get('wood'));
        // Across the uninterrupted curved part of each loop, check both ends
        // of every sleeper and the open space before the next sleeper.
        for(const loop of [lines[1],lines[2],lines[4],lines[5]]){
          let start=0,next=.4;
          for(let i=1;i<=40;i++){
            const a=loop.points[i-1],b=loop.points[i],length=distance(a,b);
            const dx=(b[0]-a[0])/length,dy=(b[1]-a[1])/length;
            for(;next<start+length;next+=.82){
              if(i<5)continue;
              const x=a[0]+(next-start)*dx,y=a[1]+(next-start)*dy;
              for(const side of [-1.1,1.1]){
                assert.equal(ties(x-dy*side+.01*dx,y+dx*side+.01*dy),1,'sleeper skew');
              }
              assert.equal(ties(x+.38*dx,y+.38*dy),0,'sleeper spacing');
            }
            start+=length;
          }
        }
      }
      for(const line of set){
        const sections=stripSections(line.points,.735);
        for(let i=1;i<sections.length;i++){
          const a=sections[i-1],b=sections[i],t=.41323;
          for(const side of ['left','right']){
            const x=a[side][0]+t*(b[side][0]-a[side][0]),y=a[side][1]+t*(b[side][1]-a[side][1]);
            assert.equal(rails(x,y),1,'running surface '+[seed,x,y]);
          }
          const x=a.point[0]+t*(b.point[0]-a.point[0]),y=a.point[1]+t*(b.point[1]-a.point[1])+.013;
          if(!line.bridge||x<35.5||x>60.5)assert.equal(bed(x,y),1,'ballast '+[seed,x,y]);
        }
      }
      for(const g of parts.values())g.dispose();
    }
    for(const [name,first] of [['main',0],['passenger',3]]){
      const route=lines.slice(first,first+3);
      for(const loop of route.slice(1)){
        assert.ok(distance(loop.points[0],loop.points.at(-1))<1e-6);
        assert.ok(Math.abs(distance(loop.points[0],loop.points[1])-20)<.001);
        assert.ok(Math.abs(distance(loop.points[1],loop.points[33])-19)<.01);
      }
      for(let t=0;t<480;t+=.91)for(const behind of [0,8.45,23]){
        const p=plan.trains[name](t,behind);
        assert.ok(route.some(line=>trackDistance(p,line)<.001),name+' left the rails');
      }
    }
  }
});

test('station canopies, street frontages and homes have separate footprints after the seed survey',()=>{
  const seeds=new Set([0,0xffffffff,1,63,45,2,...Array.from({length:100},(_,i)=>Math.imul(i,0x9e3779b9)>>>0)]);
  for(const seed of seeds)for(const version of [1,2]){
    const plan=surveyIndustry(seed,version);
    const buildings=plan.items.filter(item=>['住宅','商铺','城镇'].includes(item.group)||['central_station','platform_shed'].includes(item.key));
    const plots=[];
    for(const item of buildings)for(const place of item.places){
      const box=mappedParcel(item.key,place,plan.pose);
      for(const other of plots)assert.ok(!overlaps(box,other.box,.01),[version,seed,item.key,other.key].join('/'));
      plots.push({key:item.key,box});
    }
  }
});

test('homes, shops and factories clear the final surveyed tracks, with stable construction steps',async()=>{
  const {railwayClearance,tracksideBuilding,buildingVolume}=await import('./rail-clearance.js');
  for(const seed of [63,2,2979798718])for(const version of [1,2,3]){
    const plan=surveyIndustry(seed,version),clearance=railwayClearance(plan);
    for(const item of plan.items.filter(tracksideBuilding))item.places.forEach((p,i)=>{
      assert.ok(!clearance.intersects(buildingVolume(item,p,plan.pose)),seed+'/'+version+' '+item.key+'/'+i);
    });
    if(version===3){
      const id='company_flats/5',item=plan.items.find(i=>i.key==='company_flats');
      const before=[...plan.originalPlots.get(id),...item.places[5].slice(2)];
      assert.ok(clearance.intersects(buildingVolume(item,before,plan.pose)));
      assert.ok(plan.localRoads.find(road=>road.id===id)?.points.length>=2);
    }
  }
});

test('locomotive-hauled trains use the original end loops throughout a full timetable on the current town layout',async()=>{
  const {railwayClearance,tracksideBuilding,buildingVolume}=await import('./rail-clearance.js');
  const cities=[
    [1,'c747d0485d7810b62d982994b1ad0cb704fd357e7040399a15a716c420d9bcbd'],
    [63,'89298ed15ceedc37c92acf6ff530fed4d7cd95fa423fb1bf7565871ecdb73659'],
    [45,'fca0653083f8186377b289df7d1c7c34f484e3e1815003aa9ab29ae5b19da1c0'],
    [2,'ee5289e6df3915664b94ea18c045b339dcfdfed0afc740313994e4c7a108fc7b']
  ];
  for(const [seed,before] of cities){
    const p=surveyIndustry(seed,industrialPlanVersion),original=surveyIndustry(seed,6);
    const lots=industrialConstruction(p).lots.map(lot=>[lot.id,lot.name]);
    assert.equal(createHash('sha256').update(JSON.stringify(lots)).digest('hex'),before);
    assert.deepEqual(p.trains.lines,original.trains.lines);
    assert.deepEqual(p.rail.points,original.rail.points);
    assert.deepEqual(p.rail.turns,original.rail.turns);
    assert.deepEqual(p.process.edges,original.process.edges);
    const clearance=railwayClearance(p);
    for(const item of p.items.filter(tracksideBuilding))for(const place of item.places){
      assert.ok(!clearance.intersects(buildingVolume(item,place,p.pose)),seed+' '+item.key);
    }
    for(const [pose,period,lines,tail] of [
      [p.trains.main,p.trains.mainPeriod,p.trains.lines.slice(0,3),36.65],
      [p.trains.passenger,p.trains.schedule.duration,p.trains.lines.slice(3,6),17.7],
      [p.rail.mineralPose,p.rail.period,[p.rail,...p.rail.turns.map(points=>({points}))],24.81]
    ]){
      for(let t=0;t<period;t+=.83){
        const head=pose(t),next=pose(t+.04),dx=next.x-head.x,dy=next.y-head.y;
        const movement=Math.hypot(dx,dy);
        if(movement>1e-6)assert.ok(dx*Math.cos(head.angle)+dy*Math.sin(head.angle)>.9*movement);
        for(const part of [head,pose(t,tail)])assert.ok(lines.some(line=>trackDistance(part,line)<1e-5));
      }
      for(const offset of [0,tail]){
        const a=pose(0,offset),b=pose(period,offset);
        assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-6);
        assert.ok(Math.cos(a.angle-b.angle)>.99999);
      }
    }
  }
});
