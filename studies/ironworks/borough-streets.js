import {stripSections,pavingCoverage} from '../creek-hamlet/source/paved-strip.js';

// Sweep the wearing course in finished metres. Projecting the two banks of a
// road separately can interchange its edges on an expanded or compressed bend.
export function boroughPaving(plan,construction){
  const sections=[];
  function line(raw,width,stage,height,regional=false,survey,surface='asphalt'){
    const points=[],levels=[];
    for(let i=1;i<raw.length;i++){
      const a=raw[i-1],b=raw[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3));
      for(let j=0;j<=n;j++){
        if(i>1&&!j)continue;
        const u=j/n,x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u;
        const p=survey?survey[i-1].map((v,k)=>v+(survey[i][k]-v)*u):plan.map(x,y);
        if(points.length&&Math.hypot(p[0]-points.at(-1)[0],p[1]-points.at(-1)[1])<.002)continue;
        points.push(p);
        const bridge=regional&&(Math.abs(x-68)<13&&Math.abs(y-80)<4?'north-bridge':Math.abs(x-48)<13&&Math.abs(y+152)<4?'estuary-bridge':null);
        const opens=regional?Math.min(stage??Infinity,construction.nearest(x,y)):stage??construction.nearest(x,y);
        levels.push(bridge?construction.stage.get(bridge):opens);
      }
    }
    const cuts=stripSections(points,width/2);
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i];
      sections.push({step:levels[i],height,surface,quad:[a.left,a.right,b.right,b.left]});
    }
  }
  const serviceStages=new Map();
  for(const [key,service] of plan.transit.motors){
    const via=service.line.via;
    for(let i=1;i<via.length;i++){
      const id=[via[i-1],via[i]].sort().join('/');
      serviceStages.set(id,Math.min(serviceStages.get(id)??Infinity,construction.stage.get(key+'/0')));
    }
  }
  for(const edge of plan.roads){
    const opens=serviceStages.get([edge.a,edge.b].sort().join('/'));
    const trunk=edge.a==='junction'||edge.b==='junction'||edge.a==='works'||edge.b==='works';
    if(!edge.main)line(edge.raw,trunk?7.5:6.55,opens,.144,true,edge.points);
    else if(edge.b==='junction')line([[135,-48],edge.raw.at(-1)],10.96,null,.144);
  }
  const opening=construction.stage.get('road_bridge/0');
  for(const [a,b,w] of [
    [[-134.5,-48],[35.5,-48],10.98],[[60.5,-48],[138,-48],10.98],
    [[-101.05,-72.8],[33.45,-72.8],5.6],[[84.3,-72.4],[108.3,-72.4],5.6],
    [[-95.5,-38.7],[-54.5,-38.7],5.8],[[79.5,-39.3],[106.5,-39.3],4.1],
    ...[-98,30,100].map(x=>[[x,-76.5],[x,-48],5.6])
  ])line([a,b],w,opening,.15);
  for(const street of plan.localRoads){
    line(street.raw,street.width,construction.stage.get(street.id),.132,false,street.points,'pave');
  }
  return sections;
}

// Earlier completed surfaces retain the junction. Triangles, including sharp
// switchbacks, stay convex during clipping and face the sky after projection.
export function pavedFaces(sections,packetKey=s=>s.step){
  const claim=pavingCoverage(),packets=new Map();
  for(const section of sections.sort((a,b)=>a.step-b.step)){
    const {height,quad}=section,key=packetKey(section);
    let out=packets.get(key);if(!out)packets.set(key,out=[]);
    const q=quad.map(([x,y])=>[x,height,-y]);
    for(const tri of [[q[0],q[1],q[2]],[q[0],q[2],q[3]]]){
      for(const poly of claim(tri)){
        for(let j=1;j+1<poly.length;j++){
          const a=poly[0],b=poly[j],c=poly[j+1];
          const area=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
          if(Math.abs(area)>1e-6)out.push(...a,...(area>0?b:c),...(area>0?c:b));
        }
      }
    }
  }
  return packets;
}
