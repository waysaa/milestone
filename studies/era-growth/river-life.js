import {stream,bankWidth} from './surface.js';
export const dockIds=new Set(['canoeLanding','stake-jetty','reed-pontoon','haul-ramp','mooring-piles']);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Weave a voyage between a real berth and the river current. A single landing
// supports fishing; a second one opens a delivery across or along the river.
export function voyage(plan,boat){
  const t=plan.terrain;
  let target,points=[],index=0,phase='out',rest=0,origin,cargo=false;
  function berth(d){
    return {x:d.x,z:stream(t,d.x)+d.side*Math.max(.12,bankWidth(t,d.x)-.73)};
  }
  function route(start,end){
    const p=[start],n=Math.max(5,Math.ceil(Math.abs(end.x-start.x)/1.1));
    for(let i=1;i<n;i++){
      const u=i/n,x=start.x+(end.x-start.x)*u,smooth=Math.sin(Math.PI*u);
      const lateral=(start.z-stream(t,start.x))*(1-u)+(end.z-stream(t,end.x))*u;
      p.push({x,z:stream(t,x)+lateral*(1-smooth)+smooth*.14*Math.sin(x*.34)});
    }
    p.push(end);return p;
  }
  return (o,dt,time,docks,work)=>{
    if(!docks.length)return;
    if(rest>0){rest-=dt;return;}
    if(index>=points.length){
      if(target){
        if(phase==='out'&&target.id){
          const stock=work.stock(target);if(cargo){stock.fish=(stock.fish??0)+1;cargo=false;}
        }else if(phase==='out')cargo=true;
        if(phase==='back'&&cargo){
          const stock=work.stock(origin);stock.fish=(stock.fish??0)+1;cargo=false;
        }
      }
      origin??=docks.reduce((a,b)=>distance(a,boat)<distance(b,boat)?a:b);
      if(phase==='out'&&target){
        phase='back';target=origin;
      }else{
        phase='out';
        const peers=docks.filter(d=>d.id!==origin.id);
        target=peers.length?peers[(boat.copy??1)%peers.length]:{x:origin.x+8.5};
        if(peers.length){
          const stock=work.stock(origin);if(stock.fish>0){stock.fish--;cargo=true;}
        }
      }
      const dest=target.id?berth(target):{x:target.x,z:stream(t,target.x)};
      points=route({x:o.position.x,z:o.position.z},dest);index=1;rest=target===origin?1.2:2.3;
    }
    const q=points[index];if(!q)return;
    const dx=q.x-o.position.x,dz=q.z-o.position.z,d=Math.hypot(dx,dz),u=d?Math.min(1,dt*.68/d):1;
    o.position.x+=dx*u;o.position.z+=dz*u;o.position.y=-.023+.018*Math.sin(time*1.4);
    const b=boat.bounds,offset=b[3]-b[0]>b[5]-b[2]?Math.PI/2:0;
    if(d>.0001)o.rotation.y=Math.atan2(dx,dz)+offset;
    o.rotation.z=.016*Math.sin(time*1.32);if(u===1)index++;
  };
}
