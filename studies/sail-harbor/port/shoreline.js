// Average the surveyed coastline over a fixed distance along the shore. On a
// straight working face this returns the original line exactly. At a corner
// the two tangents meet continuously, independently of tessellation density.
function arcLengthCurve(points){
  const lengths=[0],areas=[[0,0]];
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
    lengths.push(lengths[j-1]+d);
    areas.push(a.map((v,k)=>areas[j-1][k]+d*(v+b[k])*.5));
  }
  function integral(s){
    let lo=0,hi=lengths.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(lengths[m]<s)lo=m;else hi=m;}
    const t=s-lengths[lo],span=lengths[hi]-lengths[lo],a=points[lo],b=points[hi];
    return a.map((v,k)=>areas[lo][k]+t*(v+.5*t*(b[k]-v)/span));
  }
  function point(s){
    const radius=6.4;
    const a=integral(s-radius),b=integral(s+radius);
    return [(b[0]-a[0])/(2*radius),(b[1]-a[1])/(2*radius)];
  }
  return {lengths,point};
}

const clamp=t=>Math.max(0,Math.min(1,t));
const lerp=(a,b,t)=>a+(b-a)*t;
export function surveyShoreline({wards,geography:g,map:baseMap,version=1,seed=0,primary}){
  const faces=wards.map(w=>{
    const a=w[4]*Math.PI/180,dx=Math.cos(a),dz=-Math.sin(a);
    const at=u=>[w[2]+u*dx,-w[3]+u*dz];
    return {dx,dz,start:at(-18),left:at(-13),right:at(13),end:at(18)};
  });
  for(let i=0;i<faces.length-1;i++){
    if(g.family===2&&i===g.joint)continue;
    const a=faces[i],b=faces[i+1],x=b.start[0]-a.end[0],z=b.start[1]-a.end[1];
    const t=(x*b.dz-z*b.dx)/(a.dx*b.dz-a.dz*b.dx);
    const join=Math.abs(t)<3?[a.end[0]+a.dx*t,a.end[1]+a.dz*t]:[a.end[0]+x/2,a.end[1]+z/2];
    a.end=join;b.start=join;
  }
  const ends=[g.rear[0][0],...Array.from({length:5},(_,i)=>(g.rear[i*2+1][0]+g.rear[i*2+2][0])/2),g.rear.at(-1)[0]];
  // The working coast wraps inland behind each cape. The deep head of the
  // primary tidal basin receives the fleet or the civil yards. Keep the
  // entrance shoulders and the original six quay faces where they were.
  const fleet=primary==='casks',trade=primary==='bales';
  const coves=[0,1].map(side=>{
    const phase=(Math.imul(seed^(side?0x9281:0x4cb7),2654435761)>>>0)/4294967296;
    const main=Boolean(side)===fleet;
    const depth=(main?(trade?78:91):49)+phase*12;
    const head=(main?(trade?54:63):44)+phase*8;
    const back=head+(main?(trade?35:22):17),end=back+(main?55:42);
    const sign=side===0?-1:1,edge=ends[side===0?0:6];
    const anchors=[0,head,back,end].map(t=>{
      const x=edge+sign*t;
      return baseMap(x,-g.rearHeight(x),sign);
    });
    const [start,inner,outer,last]=anchors.map(p=>sign*p[0]);
    return {depth,start,inner,outer,last,seaLevel:anchors[1][1]};
  });
  function map(x,z,side){
    const p=baseMap(x,z,side);
    if(version<2)return p;
    const west=p[0]<0,along=west?-p[0]:p[0];
    const {depth,start,inner,outer,last,seaLevel}=coves[west?0:1];
    if(along<=start||along>=last)return p;
    const t=along<inner?(along-start)/(inner-start):along>outer?(last-along)/(last-outer):1;
    const cut=depth*t*t*(3-2*t);
    const inland=Math.max(0,seaLevel-p[1]);
    // Follow the shore into the uplands without turning the mainland strips
    // back on themselves. Soundings, terrain, trees and quays share this map.
    p[1]-=cut*Math.exp(-inland/(depth*1.8+46));
    return p;
  }
  const outside=[],river=[],returns=[],front=[];
  let start=0;
  for(const end of g.family===2?[g.joint,5]:[5]){
    const nodes=[],ranges=[];
    function add(p){
      const q=nodes.at(-1);
      if(!q||Math.hypot(p[0]-q[0],p[1]-q[1])>.00001)nodes.push(p);
      return nodes.length-1;
    }
    function sidePath(w,side,reverse){
      const outer=w+side<0||w+side>5,edge=ends[w+(side>0?1:0)],rearZ=-g.rearHeight(edge);
      const keys=outer?g.baseGrid.filter(x=>side*(x-edge)>=0).map(x=>side*(x-edge)):
        Array.from({length:151},(_,k)=>k*4);
      keys.push(0);keys.sort((a,b)=>a-b);
      const localSide=outer?side:-side;
      const samples=[...new Set(keys)].map(t=>{
        const x=outer?edge+side*t:edge,z=outer?-g.rearHeight(x):rearZ-t;
        return {t,p:map(x,z,localSide)};
      });
      const entries=(reverse?samples.slice().reverse():samples).map(({t,p})=>[t,add(p)]).sort((a,b)=>a[0]-b[0]);
      ranges.push({entries,target:outer?outside:river,index:localSide<0?0:1});
      return entries[0][1];
    }
    const begin=sidePath(start,-1,true),firstFront=add(faces[start].start);
    returns[start*2]=[begin,firstFront];
    for(let i=start;i<=end;i++){
      const f=faces[i];
      front[i]=[f.start,f.left,f.right,f.end].map(add);
    }
    const lastFront=nodes.length-1,lastBack=sidePath(end,1,false);
    returns[end*2+1]=[lastFront,lastBack];
    const {lengths,point}=arcLengthCurve(nodes);
    function span([a,b]){
      const from=lengths[a],to=lengths[b];
      return {point:t=>point(lerp(from,to,clamp(t))),length:Math.abs(to-from)};
    }
    for(let i=start;i<=end;i++){
      // End connectors absorb the extra width at an inward bend. Bollards,
      // gangways and cargo laid out along the working face stay at their stations.
      const [a,b,c,d]=front[i].map(index=>lengths[index]);
      front[i]={length:d-a,point(t){
        const u=clamp(t)*36-18;
        if(u< -13)return point(lerp(a,b,(u+18)/5));
        if(u>13)return point(lerp(c,d,(u-13)/5));
        return point(lerp(b,c,(u+13)/26));
      }};
    }
    returns[start*2]=span(returns[start*2]);returns[end*2+1]=span(returns[end*2+1]);
    for(const {target,index,entries} of ranges){
      target[index]=t=>{
        let a=0,b=entries.length-1;
        while(b-a>1){const m=(a+b)>>1;if(entries[m][0]<t)a=m;else b=m;}
        const [x,i]=entries[a],[y,j]=entries[b];
        return point(lerp(lengths[i],lengths[j],clamp((t-x)/(y-x))));
      };
    }
    start=end+1;
  }
  // Shift a narrow landward strip with the edge. The seam at the back
  // of each quay, reflected water and both river banks use this same curve.
  function land(x,z,side){
    const p=map(x,z,side),depth=g.inland(x,z);
    for(const sign of [-1,1]){
      const edge=ends[sign<0?0:6],distance=(x-edge)*sign;
      if(distance<=-8||Math.abs(depth)>=12)continue;
      const ex=edge+sign*Math.max(0,distance),raw=map(ex,-g.rearHeight(ex),sign),q=outside[sign<0?0:1](Math.max(0,distance));
      const weight=clamp(1+distance/8)*clamp(1-Math.abs(depth)/12);
      p[0]+=(q[0]-raw[0])*weight;p[1]+=(q[1]-raw[1])*weight;
    }
    if(g.family===2&&Math.abs(x-g.head[0])<8){
      const sign=side??(x<g.riverX(z)?-1:1),edge=g.head[0],rearZ=-g.rearHeight(edge);
      const at=Math.max(0,rearZ-z),raw=map(edge,rearZ-at,sign),q=river[sign<0?0:1](at);
      const weight=clamp(1-Math.abs(x-edge)/8)*clamp(1+(rearZ-z)/10)*clamp((600-at)/20);
      p[0]+=(q[0]-raw[0])*weight;p[1]+=(q[1]-raw[1])*weight;
    }
    return p;
  }
  function upland(ward,fraction,depth){
    const x=lerp(ends[ward],ends[ward+1],fraction);
    return land(x,-g.rearHeight(x)-depth,ward<=g.joint?-1:1);
  }
  return {front,returns,ends,land,outside,river,upland};
}

export function sampleShore(span,pitch=1){
  const n=Math.max(2,Math.ceil(span.length/pitch));
  return Array.from({length:n+1},(_,j)=>span.point(j/n));
}
