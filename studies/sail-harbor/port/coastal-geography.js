import {nearCapeDock} from './cape-docks.js';
import {hash,random} from '../../../src/random.ts';

const smooth=(n)=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;

// The quay terraces meet the original mainland here. Heights are measured
// landward of that seam so the steps, houses and working berths stay level.
export function coastalGeography(source,family,seed){
  const rand=random(hash('port hinterland/'+seed));
  const rear=source.wards.flatMap((w)=>{
    const a=w[4]*Math.PI/180;
    return [-18,18].map(u=>[w[2]+u*Math.cos(a)-26*Math.sin(a),w[3]+u*Math.sin(a)+26*Math.cos(a)]);
  });
  const edge=[[-930,-44],[-540,-24],[-310,-39],[-225,-21],[-150,-36],[-116,-25],...rear,[118,-39],[153,-24],[229,-35],[317,-17],[492,-35],[930,-42]];
  function rearHeight(x){
    let lo=0,hi=edge.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(edge[m][0]<x)lo=m;else hi=m;}
    const [a,h]=edge[lo],[b,k]=edge[hi];return mix(h,k,(x-a)/(b-a));
  }
  const inland=(x,z)=>-z-rearHeight(x);
  const baseGrid=[],depths=[0,5,11,18,27,38,51,67,85,108,137,172,212,262,329,410,530,725,980];
  for(let i=1;i<edge.length;i++){
    const a=edge[i-1][0],b=edge[i][0],n=Math.max(1,Math.round((b-a)/9));
    for(let j=0;j<n;j++)baseGrid.push(mix(a,b,j/n));
  }
  baseGrid.push(edge.at(-1)[0]);
  const base=baseGrid.map(x=>depths.map(d=>{
    const y=rearHeight(x)+d;
    return 1.4+(1-Math.exp(-d/63))*(5+3.1*Math.sin(x*.032+y*.021)+2.8*Math.cos(x*.018-y*.040))+
      (1-Math.exp(-d/170))**2*(22+13*Math.cos(x*.029+y*.016)+12*Math.sin(x*.018-y*.023));
  }));
  function baseHeight(x,d){
    let lo=0,hi=baseGrid.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(baseGrid[m]<x)lo=m;else hi=m;}
    let j=0;while(j<depths.length-2&&d>depths[j+1])j++;
    const u=(x-baseGrid[lo])/(baseGrid[hi]-baseGrid[lo]),v=(d-depths[j])/(depths[j+1]-depths[j]);
    const a=base[lo],b=base[hi];
    return u>=v?(1-u)*a[j]+(u-v)*b[j]+v*b[j+1]:(1-v)*a[j]+u*b[j+1]+(v-u)*a[j+1];
  }
  const phase=rand()*6.28,hand=rand()<.5?-1:1;
  // A river can separate the shipyard, the two halves of the harbour, or
  // the eastern trades. The lighthouse and cargo receiving streets stay dry.
  const joint=[2,3,0][hash('tidal mouth/'+seed)%3];
  function jointPoint(v,j=joint){
    const ends=[source.wards[j],source.wards[j+1]].map((w,i)=>{
      const u=i?-18:18,a=w[4]*Math.PI/180;
      return [w[2]+u*Math.cos(a)-v*Math.sin(a),-w[3]-u*Math.sin(a)-v*Math.cos(a)];
    });
    return ends[0].map((n,i)=>(n+ends[1][i])/2);
  }
  const mouth=jointPoint(0),head=jointPoint(26);
  function riverX(z){return mix(mouth[0],head[0],Math.max(0,Math.min(1,(z-mouth[1])/(head[1]-mouth[1]))));}
  const width=8+rand()*11,swing=16+rand()*18,period=33+rand()*21;
  function bankOffset(x,z,side){
    if(family!==2)return 0;
    const t=Math.max(0,head[1]-z),blend=smooth(t/30);
    const bend=hand*swing*(Math.sin(t/period+.25)-Math.sin(.25))+
      3.6*(Math.cos(t*.092+phase)-Math.cos(phase));
    return side*(width+blend*(3.4*Math.sin(t*.062+phase)-width*.30))+
      bend*blend*Math.exp(-Math.abs(x-head[0])/98);
  }
  const spurs=[[-(55+20*rand()),54+rand()*12],[65+23*rand(),61+rand()*14]];
  const crest=24+rand()*6;
  let ridges=[],landMap;
  function fitUplands(map){
    landMap=map;
    if(family!==1)return;
    ridges=spurs.flatMap(([x,depth],i)=>{
      const h=crest*(i===(hand>0?1:0)?1:.73);
      const [cx,cz]=map(x,-rearHeight(x)-depth);
      return [[cx,cz,25,29,h*.73],[cx+hand*17,cz-13,34,29,h*.39],
        [cx-hand*12,cz+17,19,21,h*.24]];
    });
  }
  function relief(x,z,world){
    const d=inland(x,z);
    if(d<=0)return 0;
    if(family===1){
      const [u,v]=world??landMap(x,z);
      let h=0;
      for(const [cx,cz,rx,rz,height] of ridges){
        const dx=(u-cx+.16*(v-cz))/rx,dz=(v-cz)/rz;
        h+=height*Math.exp(-.77*(dx*dx+dz*dz));
      }
      // Broad overlapping shoulders run past the crest into the hinterland.
      // Measure the ridges in actual metres, even behind tightly pivoted capes.
      const folds=1+.047*Math.sin(u*.108+.68*Math.sin(v*.067))*Math.cos(v*.081)+.025*Math.sin(u*.157+v*.092);
      return h*folds*smooth(d/32);
    }
    const change=family===0?2.9*Math.sin(x*.041+phase)*smooth(d/18)*Math.exp(-d/100):-Math.min(4,d*.05)*Math.exp(-Math.abs(x-head[0])/40);
    return Math.max(change,.85-baseHeight(x,d));
  }
  return {family,rear,name:['沙洲群港','岩峡深港','双岸河口'][family],phase,hand,joint,mouth,head,streetLinks:Array.from({length:5},(_,j)=>jointPoint(21,j)),riverX,bankOffset,fitUplands,relief,inland,baseGrid,depths,rearHeight,baseHeight};
}

// The shoals precede the anchorage survey. Fit the dry land and its shelf
// between the swept channels of the longest ship on each service.
export function surveyIslands(geography,fairways,wards,toLocal,seed,docks){

  const rand=random(hash('outer sandbanks/'+seed)),islands=[];
  const sweeps=[];
  for(const {points,length,beam} of fairways){
    for(let k=0;k<points.length;k++){
      const p=points[k];if(p.z>165)continue;
      const a=points[Math.max(0,k-1)],b=points[Math.min(k+1,points.length-1)];
      const scale=(length*.6+.7)/Math.max(.001,Math.hypot(b.x-a.x,b.z-a.z));
      sweeps.push({x:p.x,z:p.z,hx:(b.x-a.x)*scale,hz:(b.z-a.z)*scale,margin:beam*.59+2.4});
    }
  }
  function inChannel(i){
    const radius=Math.max(i.rx,i.rz);
    if(nearCapeDock(docks,i.x,i.z,radius+1))return true;
    if(docks.some(d=>d.berths.some(r=>islandRadius(i,r.position[0],r.position[2],r.length*.53+1)<1)))return true;
    for(const p of sweeps){
      const x=p.x-i.x,z=p.z-i.z;
      if(Math.abs(x)>radius+Math.abs(p.hx)+p.margin||Math.abs(z)>radius+Math.abs(p.hz)+p.margin)continue;
      // Closest point on the swept keel in the island's ellipse coordinates.
      const u=(x*i.c+z*i.s)/i.rx,v=(-x*i.s+z*i.c)/i.rz;
      const du=(p.hx*i.c+p.hz*i.s)/i.rx,dv=(-p.hx*i.s+p.hz*i.c)/i.rz;
      const t=Math.max(-1,Math.min(1,-(u*du+v*dv)/Math.max(.0001,du*du+dv*dv)));
      if(Math.hypot(u+t*du,v+t*dv)<1+p.margin/Math.min(i.rx,i.rz))return true;
    }
    return false;
  }
  if(geography.family===1){
    const tall=rand()<.5?0:5;
    for(const w of [0,5]){
      const ward=wards[w],a=ward[4]*Math.PI/180,c=Math.cos(a),s=-Math.sin(a);
      const rx=(w===tall?20:12)+rand()*7,rz=8+rand()*5,u=(w===0?-1:1)*(18+rx*.88);
      const shape={kind:'skerry',rx,rz,c,s,phase:rand()*6.28,height:(w===tall?10:5)+rand()*5};
      for(let v=3;v<=88;v+=2){
        const i={...shape,x:ward[2]+u*c+v*s,z:-ward[3]+u*s-v*c};
        if(!inChannel(i)){islands.push(i);break;}
      }
    }
    return islands;
  }
  if(geography.family===2)return islands;
  const side=geography.hand;
  // The barrier grows on the windward side. Its hooked head shelters the
  // lower flats; an occasional bare cay marks the other side of the fairway.
  const prospects=[[side*60,36,23,13],[side*55,61,15,9],[side*76,56,13,8],[side*68,83,16,9],
    [-side*15,49,7,4],[side*84,29,9,5],[-side*50,57,5.5,3.4],[side*62,103,10,5],[-88,85,9,5],[-94,105,11,6],[-101,132,8,5],[-76,115,8,4],[-89,44,7,4],[111,116,7,4]];
  for(const [cx,cz,baseX,baseZ] of prospects){
    if(islands.length>=5)break;
    const scale=.89+.27*rand(),angle=(rand()-.5)*.82+side*.34,c=Math.cos(angle),s=Math.sin(angle);
    const targetX=cx+(rand()-.5)*10,targetZ=cz+(rand()-.5)*10;
    let best=null;
    for(const fit of [1,.78,.59]){
      const rx=baseX*scale*fit,rz=baseZ*scale*fit;
      let score=Infinity;
      for(let dz=-16;dz<=17;dz+=3)for(let dx=-18;dx<=18;dx+=3){
        const x=targetX+dx,z=targetZ+dz,penalty=dx*dx+dz*dz;
        if(penalty>=score||z<8)continue;
        const shape={x,z,rx,rz,c,s};
        if(wards.some(w=>{const [u,v]=toLocal(w,x,z);return Math.abs(u)<18+Math.max(rx,rz)&&v>-(5+Math.max(rx,rz));}))continue;
        if(islands.some(i=>Math.hypot(i.x-x,i.z-z)<Math.max(i.rx,i.rz)+Math.max(rx,rz)+1.5))continue;
        if(inChannel(shape))continue;
        best=shape;score=penalty;
      }
      if(best)break;
    }
    if(best)islands.push({...best,kind:'spit',phase:rand()*Math.PI*2,height:best.rx>12?2.3+rand()*2.9:.7+rand()*1.2});
  }
  return islands;
}
export function islandRadius(i,x,z,margin=0){
  const dx=x-i.x,dz=z-i.z;
  return Math.hypot((dx*i.c+dz*i.s)/(i.rx+margin),(-dx*i.s+dz*i.c)/(i.rz+margin));
}

export function riverBars(map,geography,seed){
  const rand=random(hash('salt marsh islands/'+seed)),bars=[];
  for(const depth of [13+rand()*7,55+rand()*14,113+rand()*22]){
    const z=geography.mouth[1]-depth;
    if(bars.length&&rand()<.42)continue;
    const at=(v,side)=>map(geography.riverX(v),v,side);
    const left=at(z,-1),right=at(z,1),before=at(z-4,1),after=at(z+4,1);
    const dx=after[0]-before[0],dz=after[1]-before[1],length=Math.hypot(dx,dz);
    bars.push({x:mix(left[0],right[0],.32+rand()*.35),z:right[1],c:dx/length,s:dz/length,
      rx:5.2+rand()*5,rz:(right[0]-left[0])*(.105+rand()*.07),height:.46+rand()*.42,phase:rand()*6.28,kind:'marsh'});
  }
  return bars;
}
