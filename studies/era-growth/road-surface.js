import * as T from 'three';
import {edgeDistance,pointInside} from '../../src/footprints.ts';
import {ground} from './surface.js';
import {roundPath} from './streets.js';
import {bridgeStrip} from './medieval/survey.js';
import {paving} from './medieval/catalog.js';

const finishes=new Map([
  ['gravel-trail',['#baaa86',0]],['bark-trail',['#ae956e',0]],['earth',['#bfa57c',0]],
  ...paving.map(a=>[a.id,[a.color,a.id==='burgh-gravel'?.2:1]]),
  ['court',['#c1b29a',1]],['lane',['#b6a485',.16]],
]);
const pigments=new Map([...finishes].map(([id,[color,stone]])=>[id,{color:new T.Color(color),stone}]));
const smooth=(a,b,k)=>Math.min(a,b)-Math.max(0,k-Math.abs(a-b))**2/(4*k);

// Sample every pavement on the same world lattice. At a crossing one vertex carries
// both finishes, so the road, court and joining lane form one continuous surface.
export function roadSurface(plan,lots,landHeight){
  const city=plan.era==='medieval',spacing=city?.36:.19,vertices=new Map(),cells=new Map();
  const key=(i,j)=>i*65536+j;
  const features=[],cutouts=[],widthAt=new Map();
  const junction=p=>Math.round(p.x*1000)+'/'+Math.round(p.z*1000);
  const sections=lot=>lot.sections??[{points:lot.points,width:lot.width??.42}];
  for(const lot of lots.filter(e=>e.site==='road'))for(const sec of sections(lot)){
    for(const p of sec.points){
      const k=junction(p);widthAt.set(k,Math.max(widthAt.get(k)??0,sec.width));
    }
  }
  function bounds(points,r,visit){
    const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
    const hi=Math.ceil((Math.max(...xs)+r)/spacing),top=Math.ceil((Math.max(...zs)+r)/spacing);
    for(let i=Math.floor((Math.min(...xs)-r)/spacing);i<=hi;i++){
      for(let j=Math.floor((Math.min(...zs)-r)/spacing);j<=top;j++)visit(i,j,i*spacing,j*spacing);
    }
  }
  function feature(lot,style){
    const f={lot,style,...(pigments.get(style)??pigments.get('earth')),samples:new Map()};
    features.push(f);return f;
  }
  function addSample(f,i,j,d,u,v){
    if(d>spacing*1.65)return;
    const k=key(i,j),prior=f.samples.get(k);
    if(!prior||d<prior.d)f.samples.set(k,{i,j,d,u,v});
  }
  function ribbon(lot,points,width,style){
    const f=feature(lot,style),path=roundPath(points,Math.min(width,.95));
    if(path.length<2)return;
    const reach=path.slice(1).reduce((total,p,i)=>total+Math.hypot(p.x-path[i].x,p.z-path[i].z),0);
    const flare=p=>Math.min(.38,Math.max(0,(widthAt.get(junction(p))??width)-width)*.44);
    const start=flare(path[0]),end=flare(path.at(-1));
    let length=0;
    for(let n=1;n<path.length;n++){
      const a=path[n-1],b=path[n],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      if(len<.0001)continue;
      const tx=dx/len,tz=dz/len;
      bounds([a,b],width+1.15,(i,j,x,z)=>{
        const vx=x-a.x,vz=z-a.z,s=vx*tx+vz*tz,along=Math.max(0,Math.min(len,s));
        const side=vz*tx-vx*tz;
        const wobble=(city?.025:.077)*(Math.sin(x*2.6+z*1.4)+.45*Math.cos(z*3.2-x));
        const station=length+along;
        const halfWidth=width+start*(1-T.MathUtils.smoothstep(station,0,2.6))+end*(1-T.MathUtils.smoothstep(reach-station,0,2.6));
        const taper=style==='lane'?.27*station/reach:0;
        const d=Math.hypot(s-along,side)-halfWidth+taper-wobble;
        addSample(f,i,j,d,length+s,side);
      });length+=len;
    }
  }
  function court(lot){
    const poly=lot.forecourt,f=feature(lot,city?'court':'earth');
    bounds(poly,spacing*1.7,(i,j,x,z)=>{
      const p={x,z},d=Math.min(...poly.map((a,n)=>edgeDistance(p,a,poly[(n+1)%poly.length])));
      addSample(f,i,j,pointInside(p,poly)?-d:d,x,z);
    });
  }
  const laneEnds=new Map();
  for(const lot of lots)if(!plan.pavement&&lot.lane&&(!laneEnds.has(lot.lane)||laneEnds.get(lot.lane).station<lot.station))laneEnds.set(lot.lane,lot);
  for(const [id,lot] of laneEnds){
    const lane=plan.streets.find(s=>s.id===id);
    ribbon(lot,lane.points.slice(0,lot.station+1),lane.width,'burgh-gravel');
  }
  for(const lot of lots){
    if(lot.site==='road'){
      for(const sec of sections(lot))ribbon(lot,sec.points,sec.width,lot.asset);
      for(const path of lot.approaches??[])ribbon(lot,path,.84,'lane');
    }
    if(lot.forecourt)court(lot);
    if(city&&lot.site==='crossing'&&lot.points)cutouts.push(bridgeStrip(lot,1.12));
    if(lot.doorPath)ribbon(lot,lot.doorPath,city?.45:.23,city?'burgh-gravel':'earth');
    if(city&&lot.asset==='item-087'){
      const angle=lot.side===-1?lot.yaw:lot.yaw-Math.PI;
      const p=(u,v)=>({x:lot.x+Math.cos(angle)*u+Math.sin(angle)*v*lot.side,z:lot.z-Math.sin(angle)*u+Math.cos(angle)*v*lot.side});
      cutouts.push([p(-5.92,.60),p(5.92,.60),p(5.92,3.15),p(-5.92,3.15)]);
    }
  }
  for(const f of features)for(const [k,s] of f.samples){
    let v=vertices.get(k);
    if(!v){v={i:s.i,j:s.j,d:Infinity,best:Infinity,second:Infinity,weight:0,r:0,g:0,b:0,stone:0,gravel:0,bark:0,brick:0,flag:0};vertices.set(k,v);}
    const feather=city?.68:.34,w=Math.max(.002,Math.min(1,.52-s.d/(2*feather)));
    v.d=smooth(v.d,s.d,city?.58:.29);
    if(s.d<v.best){v.second=v.best;v.best=s.d;v.u=s.u;v.v=s.v;}
    else v.second=Math.min(v.second,s.d);
    v.r+=f.color.r*w;v.g+=f.color.g*w;v.b+=f.color.b*w;v.stone+=f.stone*w;v.weight+=w;
    if(['gravel-trail','burgh-gravel','burgh-cobbles','lane'].includes(f.style))v.gravel+=w;
    if(f.style==='bark-trail')v.bark+=w;
    if(f.style==='burgh-brick')v.brick+=w;
    if(['burgh-flags','court','burgh-slate'].includes(f.style))v.flag+=w;
    if(s.d<spacing)for(const di of [-1,0])for(const dj of [-1,0])cells.set(key(s.i+di,s.j+dj),[s.i+di,s.j+dj]);
  }
  for(const poly of cutouts)bounds(poly,spacing*2,(i,j,x,z)=>{
    const v=vertices.get(key(i,j));if(!v)return;
    const p={x,z},d=Math.min(...poly.map((a,n)=>edgeDistance(p,a,poly[(n+1)%poly.length])));
    v.d=Math.max(v.d,pointInside(p,poly)?d:-d);
  });
  const pos=[],colors=[],uv=[],details=[],grains=[],indices=[];
  function vertex(i,j){
    const k=key(i,j);let v=vertices.get(k);
    if(!v){v={d:spacing*2,best:Infinity,weight:1,r:.4,g:.31,b:.22,stone:0,u:0,v:0};vertices.set(k,v);}
    if(v.index!==undefined)return v.index;
    const x=i*spacing,z=j*spacing;
    v.index=pos.length/3;pos.push(x,Math.max(ground(plan.terrain,x,z),landHeight?.(x,z)??-Infinity)+.043,z);
    grains.push(...[v.gravel,v.bark,v.brick,v.flag].map(n=>(n??0)/v.weight));
    colors.push(v.r/v.weight,v.g/v.weight,v.b/v.weight);uv.push(v.u,v.v);
    details.push(v.d,v.stone/v.weight,Number.isFinite(v.second)?1-T.MathUtils.smoothstep(v.second-v.best,.42,1.1):0);
    return v.index;
  }
  for(const [i,j] of cells.values()){
    const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i,j+1),d=vertex(i+1,j+1);
    indices.push(a,c,b,b,c,d);
  }
  if(!city&&landHeight?.requiredLift){
    const lifts=new Float32Array(pos.length/3);
    for(let i=0;i<indices.length;i+=3){
      const corners=[indices[i],indices[i+1],indices[i+2]];
      const lift=landHeight.requiredLift(corners.map(n=>pos.slice(n*3,n*3+3)),.028);
      for(const n of corners)lifts[n]=Math.max(lifts[n],lift);
    }
    for(let n=0;n<lifts.length;n++)pos[n*3+1]+=lifts[n];
  }
  const geo=new T.BufferGeometry();geo.setIndex(indices);
  for(const [name,values,size] of [['position',pos,3],['color',colors,3],['uv',uv,2],['finish',details,3],['grains',grains,4]])
    geo.setAttribute(name,new T.Float32BufferAttribute(values,size));
  geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({roughness:.98,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,transparent:true,depthWrite:false});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 grains; varying vec4 aggregate; attribute vec3 finish; varying vec3 roadFinish; varying vec2 course; varying vec2 roadXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\naggregate=grains;roadFinish=finish;course=uv;roadXZ=position.xz;');
    shader.fragmentShader=`varying vec4 aggregate; varying vec3 roadFinish; varying vec2 course; varying vec2 roadXZ;
      float grain(vec2 p){return fract(sin(dot(p,vec2(37.13,91.7)))*4375.71);}
      float pavingTone(vec2 p){
        vec2 aa=max(fwidth(p),vec2(.008));
        float row=floor(p.y);p.x+=.5*mod(row,2.);
        vec2 cell=floor(p),edge=.5-abs(fract(p)-.5);
        float mortar=min(smoothstep(.018-aa.x,.047+aa.x,edge.x),smoothstep(.021-aa.y,.057+aa.y,edge.y));
        float signal=1.-smoothstep(.20,.85,max(aa.x,aa.y));
        return mix(.97,mix(.76,.90+.17*grain(cell),mortar),signal);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float edge=roadFinish.x;float aa=max(.065,fwidth(edge));
      float coverage=1.-smoothstep(-aa,aa,edge);if(coverage<.02)discard;
      diffuseColor.a*=coverage;
      vec2 scale=mix(vec2(1.95,2.95),vec2(1.12,1.78),aggregate.w);
      scale=mix(scale,vec2(2.8,5.6),aggregate.z);
      float setts=mix(pavingTone(course*scale),pavingTone(roadXZ*2.65),roadFinish.z);
      float grit=(grain(floor(roadXZ*14.))-.5)*(1.-smoothstep(.12,.75,length(fwidth(roadXZ*14.))));
      vec2 pebble=roadXZ*6.8;
      float pebbleWidth=length(fwidth(pebble));
      pebble.x+=.49*mod(floor(pebble.y),2.);
      vec2 cell=floor(pebble);
      vec2 center=fract(pebble)-.5-.23*vec2(grain(cell)-.5,grain(cell+7.)-.5);
      float mineral=(1.-smoothstep(.17,.43,length(center)))*(.25*grain(cell+2.)-.065);
      mineral*=1.-smoothstep(.25,.95,pebbleWidth);
      vec2 chip=course*vec2(4.,13.);
      float splinter=(1.-smoothstep(.26,.43,abs(fract(chip.x)-.5)))*(1.-smoothstep(.11,.28,abs(fract(chip.y)-.5)));
      splinter*=grain(floor(chip))*(1.-smoothstep(.25,.95,length(fwidth(chip))));
      diffuseColor.rgb*=mix(.98+.15*grit,setts,roadFinish.y)+aggregate.x*mineral+aggregate.y*(.04-.24*splinter);
      diffuseColor.rgb*=1.-.06*smoothstep(-.28,0.,edge);
    `);
  };
  const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;
  mesh.userData.roadAt=(x,z)=>vertices.get(key(Math.round(x/spacing),Math.round(z/spacing)))?.d??Infinity;
  for(const f of features)f.samples.clear();
  return mesh;
}
