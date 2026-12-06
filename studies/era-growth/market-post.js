// Local +Z is the street facade. Keep the customer's doorstep and the route
// around the counter separate so deliveries still reach the public entrance.
export function merchantPost(lot,asset,clearance){
  const [left,,rear,right,,front]=asset.bounds;
  let x=0,z=rear-.21/lot.scale,aisles=[left-.28/lot.scale,right+.28/lot.scale];
  if(lot.asset.startsWith('burgh-market-')){
    const openTable=lot.asset.endsWith('-3');
    z=openTable?-.40:-.56;
    // These counters are two metres wide. The open table has a crate at its left end.
    aisles=openTable?[1.28]:[-1.38,1.38];
  }
  else if(lot.asset==='item-088'){x=-1.09;z=-1.48;aisles=[.45,-2.48];}
  else if(lot.asset==='garden-fruitshop'){x=1.08;z=.94;aisles=[1.70];}
  else if(asset.number===200||lot.asset==='item-045')z=-.72;
  else if(lot.asset.endsWith('-stall'))z=-.48;
  else if(!lot.asset.startsWith('stall')){
    // Enclosed shops serve through their street-facing door or hatch.
    x=lot.asset==='03-bakery'?-1.14:(left+right)*.32;
    z=lot.asset==='03-bakery'?1.79:front+.23/lot.scale;
    aisles=[x];
  }
  const toWorld=(u,v)=>({
    x:lot.x+lot.scale*(u*Math.cos(lot.yaw)+v*Math.sin(lot.yaw)),
    z:lot.z+lot.scale*(v*Math.cos(lot.yaw)-u*Math.sin(lot.yaw)),
  });
  let best=-Infinity,servicePath;
  const outdoor=lot.asset.startsWith('stall')||lot.asset.endsWith('-stall');
  function consider(path,preference=0){
    let room=Infinity,from=lot.front;
    for(const to of path){
      const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.24));
      for(let i=1;i<=n;i++)room=Math.min(room,clearance({x:from.x+(to.x-from.x)*i/n,z:from.z+(to.z-from.z)*i/n}));
      from=to;
    }
    const atCounter=clearance(path.at(-1));
    const score=(outdoor?Math.min(.32,room,atCounter*.75):Math.min(.32,room)+Math.min(.32,atCounter))+preference;
    if(score>best){best=score;servicePath=path;}
  }
  const offsets=aisles.length===2?[0,-.36,.36]:[0];
  for(const side of aisles)for(const offset of offsets){
    const stand=toWorld(x+offset,z);
    const path=aisles.length===1&&side===x?[stand]:[toWorld(side,front+.27/lot.scale),toWorld(side,z),stand];
    consider(path,-Math.abs(offset)*.001);
  }
  // At a closely packed outdoor stall, the merchant can serve from the back
  // corner. Follow the actual stall edge to avoid cutting across the counter.
  if(outdoor&&best<.15){
    for(const edge of [left,right]){
      const sign=Math.sign(edge);
      for(const gap of [.20,.32,.48,.14,.68]){
        const side=edge+sign*gap/lot.scale;
        for(const back of [z,rear,rear*.65,rear*.35]){
          const corner=toWorld(side,back);
          for(const entry of [front+.24/lot.scale,front,front+.58/lot.scale]){
            const via=toWorld(side,entry);
            consider([via,corner]);
            if(back<=rear)consider([via,corner,toWorld(edge*.78,back)]);
          }
        }
      }
    }
  }
  return {...lot,servicePath};
}
