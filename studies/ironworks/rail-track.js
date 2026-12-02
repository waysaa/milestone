import * as T from 'three';
import {stripSections,pavingCoverage} from '../creek-hamlet/source/paved-strip.js';

// Build in surveyed metres. Both running rails and the sleepers use the same
// cross-section, even where the town plan has stretched the original alignment.
export function railwayGeometry(lines,coverage=()=>pavingCoverage()){
  const surfaces=new Map(),ties=[],nearby=new Map();
  function surface(name){
    if(!surfaces.has(name))surfaces.set(name,{vertices:[],indices:[],cover:coverage(name)});
    return surfaces.get(name);
  }
  function face(part,points){
    const start=part.vertices.length/3;
    for(const p of points)part.vertices.push(...p);
    for(let i=2;i<points.length;i++)part.indices.push(start,start+i-1,start+i);
  }
  function slab(name,top,depth,sides){
    const part=surface(name);
    // Where routes merge, cut away the area already covered at this elevation.
    const visible=part.cover(top);
    for(const polygon of visible){
      face(part,polygon);
      for(let k=0;k<polygon.length;k++){
        const a=polygon[k],b=polygon[(k+1)%polygon.length];
        const exterior=sides.some(i=>{
          if(polygon===top)return i===k;
          const p=top[i],q=top[(i+1)%top.length];
          const dx=q[0]-p[0],dz=q[2]-p[2],epsilon=1e-6*Math.hypot(dx,dz);
          const cross=v=>dx*(v[2]-p[2])-dz*(v[0]-p[0]);
          return Math.abs(cross(a))<epsilon&&Math.abs(cross(b))<epsilon;
        });
        if(exterior)face(part,[b,a,[a[0],a[1]-depth,a[2]],[b[0],b[1]-depth,b[2]]]);
      }
    }
  }
  function sleeper(x,y,h,dx,dy){
    const cx=Math.floor(x/3),cy=Math.floor(y/3);
    let best,error=Infinity;
    for(let i=cx-1;i<=cx+1;i++)for(let j=cy-1;j<=cy+1;j++){
      for(const t of nearby.get(i+','+j)??[]){
        const along=(x-t.x)*t.dx+(y-t.y)*t.dy,across=-(x-t.x)*t.dy+(y-t.y)*t.dx;
        if(Math.abs(along)>.44||Math.abs(across)>2.34||Math.abs(h-t.h)>.13||Math.abs(dx*t.dx+dy*t.dy)<.82)continue;
        if(Math.abs(along)<error){error=Math.abs(along);best={t,across};}
      }
    }
    if(best){
      const {t,across}=best;t.left=Math.max(t.left,across+1.17);t.right=Math.min(t.right,across-1.17);
      return;
    }
    const t={x,y,h,dx,dy,left:1.17,right:-1.17},key=cx+','+cy;
    if(!nearby.has(key))nearby.set(key,[]);
    nearby.get(key).push(t);ties.push(t);
  }
  for(const line of lines){
    const sections=stripSections(line.points,1);
    let next=.40;
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i],[x,y,z]=a.point;
      const dx=b.point[0]-x,dy=b.point[1]-y,length=Math.hypot(dx,dy);
      function corner(s,offset,h){
        const [px,py,pz]=s.point;
        return [px+offset*(s.left[0]-px),pz+h,-py-offset*(s.left[1]-py)];
      }
      function ribbon(name,center,width,top,depth){
        const l=center+width/2,r=center-width/2;
        slab(name,[corner(a,l,top),corner(a,r,top),corner(b,r,top),corner(b,l,top)],depth,[1,3]);
      }
      const midX=x+dx/2;
      if(!(line.bridge&&midX>36&&midX<60))ribbon('ballast',0,line.bedWidth??3.16,-.37,.38);
      for(const side of [-.735,.735]){
        ribbon('oxide',side,.135,-.083,.136);
        ribbon('steel',side,.112,0,.083);
      }
      for(;next<length;next+=.82){
        const t=next/length;
        sleeper(x+dx*t,y+dy*t,z+(b.point[2]-z)*t,dx/length,dy/length);
      }
      next-=length;
    }
  }
  for(const t of ties){
    const point=(along,across)=>[t.x+t.dx*along-t.dy*across,t.h-.21,-(t.y+t.dy*along+t.dx*across)];
    slab('wood',[point(-.115,t.left),point(-.115,t.right),point(.115,t.right),point(.115,t.left)],.18,[0,1,2,3]);
  }
  const result=new Map();
  for(const [name,{vertices,indices}] of surfaces){
    const g=new T.BufferGeometry(),uv=[],colors=new Float32Array(vertices.length).fill(.9);
    for(let i=0;i<vertices.length;i+=3)uv.push(vertices[i]/3,(vertices[i+1]-vertices[i+2])/3);
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();result.set(name,g);
  }
  return result;
}
