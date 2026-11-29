const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);

// Keep the two ends, the bridge landings and ordinary bends on their survey.
// A seed may compress a transition so far that the centreline doubles back.
// Round that reach between the last two forward-facing pieces of road.
export function roadAlignment(path,project,lock=()=>false){
  const raw=[path[0]];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],n=Math.ceil(length(a,b)/2.5);
    for(let j=1;j<=n;j++)raw.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
  }
  const points=raw.map(p=>project(...p)),bad=new Set();
  for(let i=2;i<points.length-2;i++){
    const a=points[i-2],b=points[i],c=points[i+2],len=length(a,b)*length(b,c);
    if(len>.0001&&((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/len>.22)continue;
    for(const sign of [-1,1]){
      let reach=0;
      for(let k=i;k>0&&k<raw.length-1&&reach<23&&!lock(raw[k]);k+=sign){
        bad.add(k);reach+=length(raw[k],raw[k+sign]);
      }
    }
  }
  for(let j=1;j<raw.length-1;j++){
    if(!bad.has(j))continue;
    const left=j-1;while(bad.has(j))j++;
    const right=j,a=points[left],b=points[right],d=length(a,b);
    const control=(p,other,back)=>{
      if(!back)return p;
      const dx=p[0]-back[0],dy=p[1]-back[1],len=Math.hypot(dx,dy)||1;
      const dot=(dx*(other[0]-p[0])+dy*(other[1]-p[1]))/(len*(d||1));
      const run=Math.min(d*.3,12)*Math.max(0,dot);
      return [p[0]+dx*run/len,p[1]+dy*run/len];
    };
    const c=control(a,b,points[left-1]),e=control(b,a,points[right+1]);
    const distances=[0];for(let k=left+1;k<=right;k++)distances.push(distances.at(-1)+length(raw[k-1],raw[k]));
    for(let k=left+1;k<right;k++){
      const t=distances[k-left]/distances.at(-1),u=1-t;
      points[k]=a.map((v,n)=>u*u*u*v+3*u*u*t*c[n]+3*u*t*t*e[n]+t*t*t*b[n]);
    }
  }
  return {raw,points};
}
