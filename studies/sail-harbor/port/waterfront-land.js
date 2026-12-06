import * as T from 'three';

import {groundSurvey} from '../../creek-hamlet/source/ground-survey.js';
import {pavingCoverage} from '../../creek-hamlet/source/paved-strip.js';

function landings(data,side){
  const edge=data.shore.outside[side];
  const surveyed=Array.from({length:501},(_,t)=>edge(t));
  return data.terminals.waterfronts.flatMap(front=>front.stations)
    .filter(s=>s.ward===(side?5:0)&&!s.parent)
    .map(s=>{
      const [x,z]=s.shoreAnchor??s.at(0,-s.reach);
      let best=0,near=Infinity;
      for(let t=0;t<surveyed.length;t++){
        const [u,v]=surveyed[t],d=(u-x)**2+(v-z)**2;
        if(d<near){best=t;near=d;}
      }
      return {t:best,station:s};
    }).sort((a,b)=>a.t-b.t);
}

const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
function surface(name,claim){
  const vertices=[],colors=[],tint=new T.Color();
  function triangle(a,b,c,color,shade=1){
    tint.setHex(color).multiplyScalar(shade);
    for(const p of [a,c,b]){
      vertices.push(...p);colors.push(tint.r,tint.g,tint.b);
    }
  }
  function quad(a,b,c,d,color,shade=1){
    triangle(a,b,c,color,shade);triangle(a,c,d,color,shade);
  }
  function paving(points,color,shade=1){
    for(let i=1;i+1<points.length;i++){
      for(const poly of claim([points[0],points[i],points[i+1]])){
        for(let j=1;j+1<poly.length;j++)triangle(poly[0],poly[j],poly[j+1],color,shade);
      }
    }
  }
  function mesh(terrain){
    if(terrain?.requiredLift){
      for(let i=0;i<vertices.length;i+=9){
        const tri=[
          [vertices[i],vertices[i+1],vertices[i+2]],
          [vertices[i+3],vertices[i+4],vertices[i+5]],
          [vertices[i+6],vertices[i+7],vertices[i+8]],
        ];
        const lift=terrain.requiredLift(tri,.055);
        if(lift>0){vertices[i+1]+=lift;vertices[i+4]+=lift;vertices[i+7]+=lift;}
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    const part=new T.Mesh(geo,stone);
    part.name=name;part.receiveShadow=true;part.visible=false;part.userData.groundPaving=true;
    return part;
  }
  return {quad,paving,mesh};
}

const yardColors={shipyard:0xb29c79,exchange:0xc4b299,fleet:0xaeb1a1,supply:0xbda786};
function buildLanding(edge,side,from,to,t,station,height,claim,route){
  const ground=surface(route?'港口货运通路':station.name+'岸场',claim);
  const material=yardColors[station.kind];
  function section(at){
    const [x,z]=edge(at),a=edge(Math.max(0,at-.5)),b=edge(at+.5);
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1;
    const nx=(side?dz:-dz)/len,nz=(side?-dx:dx)/len;
    const point=(d,lift=0)=>{
      const px=x+nx*d,pz=z+nz*d;
      return [px,Math.max(1.38,height(px,pz)+.105)+lift,pz];
    };
    return point;
  }
  const a=edge(Math.max(0,t-.5)),b=edge(t+.5);
  const halfLength=12/Math.max(.5,Math.hypot(a[0]-b[0],a[1]-b[1]));
  const start=Math.max(from,t-halfLength);
  const end=Math.min(to,t+halfLength);
  // The stone quay and unpaved loading courts belong to each working berth.
  // A narrower towpath continues from the original cape to the last built berth.
  const knots=[from,to,start,end];
  for(let u=from+.9;u<to;u+=.9)knots.push(u);
  knots.sort((a,b)=>a-b);
  for(let i=1;i<knots.length;i++){
    const lo=knots[i-1],hi=knots[i];
    if(hi-lo<.001)continue;
    const l=section(lo),r=section(hi),inYard=lo>=start-.001&&hi<=end+.001;
    const strip=(da,db,col,shade=1)=>ground.paving([l(da),r(da),r(db),l(db)],col,shade);
    if(route){strip(2.8,5.6,0xb4a487);continue;}
    if(!inYard)continue;
    const shade=.98+.025*Math.sin(i*2.5+station.index);
    const edgeL=l(-.85),edgeR=r(-.85),lowL=[edgeL[0],-.72,edgeL[2]],lowR=[edgeR[0],-.72,edgeR[2]];
    ground.quad(lowL,lowR,edgeR,edgeL,0x928876,shade*.92);
    strip(-.85,-.18,0xd0c1a6,shade);
    strip(-.18,2.8,0xc4b598);
    strip(5.6,6.5,material);
    ground.quad(l(-.9,-.22),r(-.9,-.22),r(-.9,-.11),l(-.9,-.11),0xc1b198,shade);
  }
  return ground.mesh(height);
}

function cartRoad(points,ground,claim){
  const road=surface('港务运料道',claim);
  const crossSection=points.map(([x,z],i)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)];
    const length=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    return [-1.55,-1.03,-.79,.79,1.03,1.55].map(offset=>{
      const px=x+(b[1]-a[1])/length*offset,pz=z-(b[0]-a[0])/length*offset;
      return [px,Math.max(1.38,ground(px,pz)+.105),pz];
    });
  });
  for(let i=1;i<crossSection.length;i++)for(let j=1;j<crossSection[i].length;j++){
    const a=crossSection[i-1],b=crossSection[i];
    road.paving([a[j-1],b[j-1],b[j],a[j]],j===2||j===4?0xa89576:0xc2b193);
  }
  return road.mesh(ground);
}

// Solid, level pads have masonry sides on the downhill edge. Broad sheets
// draped across hilly ground left grass poking through the loading courts.
function foundation(row,ground,claim){
  const pad=surface(row.name+'基座',claim),[x,,z]=row.position,[w,,d]=row.size;
  const a=row.heading*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const point=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
  const halfW=w/2+.7,halfD=d/2+.8,cut=Math.min(1.0,halfW*.23,halfD*.23);
  const perimeter=[[-halfW+cut,-halfD],[halfW-cut,-halfD],[halfW,-halfD+cut],[halfW,halfD-cut],
    [halfW-cut,halfD],[-halfW+cut,halfD],[-halfW,halfD-cut],[-halfW,-halfD+cut]];
  const rim=[];
  for(let i=0;i<perimeter.length;i++){
    const [u,v]=perimeter[i],[du,dv]=perimeter[(i+1)%perimeter.length],count=Math.ceil(Math.hypot(du-u,dv-v)/1.6);
    for(let j=0;j<count;j++)rim.push(point(u+(du-u)*j/count,v+(dv-v)*j/count));
  }
  let top=Math.max(1.41,ground(x,z)+.16);
  for(const [px,pz] of rim)top=Math.max(top,ground(px,pz)+.16);
  for(let i=0;i<rim.length;i++){
    const [ax,az]=rim[i],[bx,bz]=rim[(i+1)%rim.length];
    const lowA=[ax,Math.max(-.6,ground(ax,az)-.16),az],lowB=[bx,Math.max(-.6,ground(bx,bz)-.16),bz];
    const a=[ax,top,az],b=[bx,top,bz],center=[x,top,z];
    pad.quad(lowA,lowB,b,a,0x91816c,i%3===0?.94:1);
    pad.paving([center,a,b],0xc6b79b);
  }
  return {mesh:pad.mesh(),top,id:row.id};
}

export function dressWaterfrontLand(model,data,steps=new Map()){
  if(!data.terminals.waterfronts)return {height:()=>1.4,update(){}};
  const sides=[landings(data,0),landings(data,1)];
  const grounds=data.terminals.buildings.filter(row=>row.landward);
  // The central town and the water between the capes never receive a yard
  // foundation. Index only the parcels and the corridors that sample relief.
  const patches=grounds.map(({position:[x,,z],size:[w,,d]})=>[x,z,Math.hypot(w,d)/2+4]);
  for(const [side,landings] of sides.entries()){
    const edge=data.shore.outside[side],end=landings.at(-1)?.t??0;
    for(let t=0;t<=end+15;t+=2)patches.push([...edge(t),12]);
    for(const {station} of landings){
      for(let d=0;d<=38;d+=4)patches.push([...station.at(0,-station.reach-d),5]);
    }
  }
  for(const e of [...data.terminals.estates??[],...data.terminals.workshopStreets??[]])for(const p of e.road)patches.push([...p,5]);
  const terrain=groundSurvey(['Mainland','Tidal_foreground'].map(name=>model.getObjectByName(name)?.geometry),patches);
  const levels=new Map(),pads=[],roads=[],jobs=[],claim=pavingCoverage(.20);
  const opens=id=>steps.get(id)??Infinity;
  function road(points,serves){
    const lane={serves};roads.push(lane);
    jobs.push({step:Math.min(...serves.map(opens)),draw(){
      lane.mesh=cartRoad(points,terrain,claim);model.add(lane.mesh);
    }});
  }
  const sites=sides.map((line,side)=>{
    const segments=new Array(line.length);
    let routeOpen=Infinity;
    for(let i=line.length-1;i>=0;i--){
      const {t,station}=line[i],deck=station.deck.id,step=opens(deck);
      const start=i?(t+line[i-1].t)/2:0,end=i+1<line.length?(t+line[i+1].t)/2:t+11.5;
      const segment=segments[i]={deck};
      routeOpen=Math.min(routeOpen,step);
      const edge=data.shore.outside[side];
      for(const [name,stage] of [['route',routeOpen],['yard',step]]){
        jobs.push({step:stage,draw(){
          segment[name]=buildLanding(edge,side,start,end,t,station,terrain,claim,name==='route');
          model.add(segment[name]);
        }});
      }
    }
    return segments;
  });
  for(const e of [...data.terminals.estates??[],...data.terminals.workshopStreets??[]])road(e.road,e.parcels.map(row=>row.id));
  for(const side of sides)for(const {station} of side){
    const tenants=data.terminals.waterfronts.flatMap(f=>f.stations).filter(s=>s.coastalRoot===station);
    const warehouses=tenants.map(s=>s.main);
    const maxDepth=Math.max(...warehouses.map(r=>-station.local(r.position[0],r.position[2])[1]-station.reach));
    const points=Array.from({length:Math.ceil(maxDepth/1.4)+1},(_,i)=>station.at(0,-station.reach-4.4-i*1.4));
    road(points,warehouses.map(r=>r.id));
  }
  for(const row of grounds)jobs.push({step:opens(row.id),draw(){
    const pad=foundation(row,terrain,claim);
    pads.push(pad);model.add(pad.mesh);levels.set(row.position[0]+','+row.position[2],pad.top);
  }});
  // Assign shared ground to the first visible road, yard or foundation.
  // Later projects can extend it without laying a second wearing surface.
  for(const job of jobs.sort((a,b)=>a.step-b.step))job.draw();
  return {
    height:(x,z)=>levels.get(x+','+z)??Math.max(1.38,terrain(x,z)+.105),
    update(visible){
      for(const {mesh,id} of pads)mesh.visible=visible.has(id);
      for(const {mesh,serves} of roads)mesh.visible=serves.some(id=>visible.has(id));
      for(const side of sites){
        let linked=false;
        for(let i=side.length-1;i>=0;i--){
          const s=side[i];s.yard.visible=visible.has(s.deck);
          linked ||= s.yard.visible;
          s.route.visible=linked;
        }
      }
    },
  };
}
