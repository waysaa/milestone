import sizes from './waterfront-sizes.json' with {type:'json'};

// Each entry is a single working building or installation. Its bays, hoists
// and stores share a foundation and face the transfer road.
const trades={
  shipyard:[
    ['桅木干燥大棚',[['sparLoft',0,0,1.85,1.45,1.55],['mastBundle',0,4.4,1.5,1,1]]],
    ['成材绞运架',[['sparGantry',0,0,1.35,1.45,1.25],['warpDrum',0,2.6]]],
    ['通长制索工场',[['ropeGallery',0,-2.6,2.25,1.4,1.1],['ropeTubs',-3.8,1.7],['chainTable',.3,1.85],['warpDrum',4.1,1.55]]],
    ['桅杆检尺楼',[['flagTower',0,0,.83,1.28,.9],['measure',1.4,3.1]]],
  ],
  exchange:[
    ['阶地验货大栈',[['clothArcade',-3.55,0,1.05,1.6,1.5],['sealHall',3.6,0,1,1.6,1.5],['weighHouse',2.2,4.65]]],
    ['转运压包车间',[['wharfPress',-.95,0,1.4,1.45,1.4],['linenBales',2,.5]]],
    ['海关转运货廊',[['printHall',-3.7,-1.5,1.08,1.4,1.45],['silkLoft',3.5,-1.45],['clothBolts',1,2.95,1.7,1.25,1.25]]],
    ['海关钟旗楼',[['dispatchHall',0,0,.95,1.32,1.08],['weighHouse',.8,3.55]]],
  ],
  fleet:[
    ['舰帆裁缝大厅',[['sailHouse',0,-1.5,2,1.55,1.57],['sailHorse',-2.7,3.4,1.25,1.1,1.12],['flagLocker',2.35,3.25]]],
    ['锚链收发场',[['chainCapstan',-.75,0,1.32,1.27,1.27],['anchorBed',2.1,1.1]]],
    ['远航给养总栈',[['victualOven',-3.75,-1.5],['saltHall',3.35,-1.3,1.15,1.55,1.36],['waterButts',-2,2.9,1.35,1.18,1.35]]],
    ['舰队传令旗台',[['flagTower',0,0,1.1,1.48,1.08],['signalTree',2.85,2.3,.9,.93,.9]]],
  ],
};

function estateSize(parts){
  let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity,height=0;
  for(const [key,x,z,sx=1,sy=1,sz=1] of parts){
    const [w,h,d]=sizes[key];
    left=Math.min(left,x-w*sx/2);right=Math.max(right,x+w*sx/2);
    back=Math.min(back,z-d*sz/2);front=Math.max(front,z+d*sz/2);height=Math.max(height,h*sy);
  }
  return [right-left,height,front-back];
}

export function chartPortYards(terminals,seed,shore){
  const front=terminals.waterfronts.find(f=>f.primary),station=front.stations[0];
  const centralWard=front.key==='fleet'?3:2;
  const center=depth=>shore.upland(centralWard,.46+.08*((seed%17)/16),depth);
  const centerStreet=Array.from({length:22},(_,i)=>center(i*2.4));
  const bayStreet=Array.from({length:23},(_,i)=>station.at(0,-station.reach-3-i*2.2));
  const makeEstate=(name,position,road,designs,host,ward)=>{
    const [x,z]=position,gate=road[0],back=road.at(-1);
    const dx=back[0]-gate[0],dz=back[1]-gate[1],length=Math.hypot(dx,dz);
    const nx=-dz/length,nz=dx/length,heading=Math.atan2(-nz,nx)*180/Math.PI;
    const parcels=[];
    for(const [i,[label,parts]] of designs.entries()){
      const [u,v]=i===0?[-9,0]:[6.1,6.8];
      const px=x+u*nx+v*dx/length,pz=z+u*nz+v*dz/length;
      const row={id:219+terminals.buildings.length,name:label,frontModel:parts[0][0],yardParts:parts,
        position:[px,1.4,pz],heading,landward:true,size:estateSize(parts),ward,
        terminal:host.index,group:host.main.group,waterfront:host.kind,detail:name,
        constructionKind:i===0?'building':name==='中央转运街'?'landmark':'equipment',
        requires:[host.main.id],milestone:true};
      host.rows.push(row);host.landRows.push(row);terminals.buildings.push(row);parcels.push(row);
    }
    const cart={id:219+terminals.buildings.length,name:name==='中央转运街'?'进港转运货车':'湾头备料货车',
      frontModel:'handcart',size:sizes.handcart,constructionKind:'vehicle',position:[back[0],1.4,back[1]],
      heading,ward,terminal:host.index,group:host.main.group,waterfront:host.kind,detail:name,
      requires:[parcels[0].id],milestone:false};
    host.rows.push(cart);terminals.buildings.push(cart);
    return {road,parcels,cart,cargo:{shipyard:'plankStack',exchange:'linenBales',fleet:'waterButts'}[front.key]};
  };
  const designs=trades[front.key];
  terminals.estates=[makeEstate('湾头作业场',bayStreet.at(-3),bayStreet,designs.slice(0,2),front.stations[1],station.ward),
    makeEstate('中央转运街',centerStreet.at(-3),centerStreet,designs.slice(2),front.stations[3],centralWard)];
}
