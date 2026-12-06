export const railSpan=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
export const railDirection=(a,b)=>{
  const length=railSpan(a,b);
  return [(b[0]-a[0])/length,(b[1]-a[1])/length];
};
export function railGrade(t){
  const ease=.14;
  if(t<ease)return t*t/(2*ease*(1-ease));
  if(t>1-ease)return 1-(1-t)**2/(2*ease*(1-ease));
  return (t-ease/2)/(1-ease);
}

export function railLink(a,b,from,to,reach=railSpan(a,b)*.36,arrival=reach){
  const count=Math.max(12,Math.ceil(Math.max(railSpan(a,b),reach+arrival)/1.4));
  const points=[a];
  for(let i=1;i<count;i++){
    const t=i/count,u=1-t;
    points.push([0,1].map(k=>u**3*a[k]+3*u*u*t*(a[k]+from[k]*reach)+
      3*u*t*t*(b[k]-to[k]*arrival)+t**3*b[k]));
  }
  points.push(b);
  if(a[2]===b[2])return points.map((p,i)=>i&&i<count?[...p,a[2]]:p);
  let length=0;
  const metres=points.map((p,i)=>i?(length+=railSpan(points[i-1],p)):0);
  return points.map((p,i)=>i&&i<count?[...p,a[2]+(b[2]-a[2])*railGrade(metres[i]/length)]:p);
}

// Estimate the physical radius from the circumcircle of three survey stakes.
export function railRadius(a,b,c){
  const cross=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
  return Math.abs(cross)<1e-9?Infinity:railSpan(a,b)*railSpan(b,c)*railSpan(a,c)/(2*Math.abs(cross));
}

export function connectRailways(trains,rail,process){
  const main=trains.mainline,passenger=trains.passengerLine;
  const branch=(line,i,j)=>{
    const p=line[i],out=railDirection(line[j],p);
    return {p,out};
  };
  const reverse=([x,y])=>[-x,-y];
  const rank=points=>Math.min(...points.slice(1,-1).map((p,i)=>railRadius(points[i],p,points[i+2])));
  const best=(starts,ends)=>{
    let result,score=-Infinity;
    for(const a of starts)for(const b of ends){
      const gap=railSpan(a.p,b.p);
      for(const factor of [.38,.48,.58]){
        const candidate=railLink(a.p,b.p,a.out,reverse(b.out),gap*factor);
        const radius=rank(candidate);
        const grade=Math.abs(b.p[2]-a.p[2])/gap;
        const value=radius<14?radius-100:Math.min(radius,48)-gap*.055-grade*40;
        if(value>score){score=value;result=candidate;}
      }
    }
    return result;
  };
  const crossover=railLink(main.at(-25),passenger.at(-4),
    railDirection(main.at(-26),main.at(-25)),railDirection(passenger.at(-5),passenger.at(-4)));
  const at=(line,indices,dir)=>indices.map(i=>branch(line,i,i-dir));
  const west=at(main,[0,3,7,14,21,28,35],-1),east=at(main,[main.length-36,main.length-29,main.length-22,main.length-15,main.length-8,main.length-1],1);
  const mineral=best(east,at(rail.trunk,[26,40,54,68,82].map(i=>Math.max(1,rail.trunk.length-i)),-1));
  // Approach the south yards on the same bank and line up with the first turnout.
  const southern=process.edges.find(edge=>edge.a==='a').points;
  const industrial=best(west,at(southern,[0,6,12,18].filter(i=>i+1<southern.length),-1));
  return {crossover,mineral,industrial};
}
