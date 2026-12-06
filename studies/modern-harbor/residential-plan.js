// Contiguous neighborhoods share a scale and landscape. Individual frontages
// draw different building plans, including places where the village stays open.
export const homeStyles = {
  village: ['orchardCottage','longhouse','barnHome','porchHouse','gablePair'],
  villas: ['poolVilla','patioVilla','butterflyVilla','hipVilla','porchHouse'],
  town: ['rowHouses','galleryFlats','gablePair','patioVilla','midrise'],
};
export const housingKinds=new Set(Object.values(homeStyles).flat());
const villageGardens=['allotment','orchard','villageGreen'];
const villaGardens=['rainGarden','pergolaCourt','orchard'];
export const gardens=[...new Set([...villageGardens,...villaGardens])];
export const residentialDesigns = new Set([...housingKinds,...gardens].filter(k=>k!=='midrise'));
export const urbanAlternatives={
  rowHouses:'gableRow',galleryFlats:'courtFlats',midrise:'lanternLofts'
};
export const regionalHouseStyles={
  nordic:{
    village:['aframeCabin','saltboxHome'],
    villas:['nordicFjordVilla','nordicPinePavilion'],
    town:['nordicTimberFlats','nordicSawtoothRow'],
  },
  mediterranean:{
    village:['courtyardFarm','medTerracottaCottage'],
    villas:['mediterraneanVilla','medArchVilla'],
    town:['medLoggiaFlats','medTerraceRow'],
  },
  japanese:{
    village:['jpCedarCottage','jpCourtyardMachiya'],
    villas:['cantileverVilla','pavilionVilla'],
    town:['jpTimberGridFlats','jpSteppedConcreteRow'],
  },
  biophilic:{
    village:['conservatoryCottage','bioGreenRoofHome'],
    villas:['steppedHillVilla','bioCanopyVilla'],
    town:['greenTerraceFlats','skybridgeFlats'],
  },
  artdeco:{
    village:['decoBrickCottage','decoBayHome'],
    villas:['decoSunburstVilla','decoBrickManor'],
    town:['artDecoCorner','mansardBrownstone'],
  },
};
export const coastalThemes=Object.keys(regionalHouseStyles);
for(const design of Object.values(urbanAlternatives))residentialDesigns.add(design);
for(const theme of Object.values(regionalHouseStyles))for(const list of Object.values(theme))for(const design of list)residentialDesigns.add(design);

export function planWards(blocks, highrise, publicBlocks, core, phase){
  const available=blocks.filter(b=>!highrise.has(b)&&!publicBlocks.includes(b));
  const at=new Map(blocks.map(b=>[[b.i,b.j].join(','),b]));
  const neighbors=b=>[[0,1],[1,0],[0,-1],[-1,0]].map(([di,dj])=>at.get([b.i+di,b.j+dj].join(',')));
  for(const b of available){
    const towardTowers=neighbors(b).flatMap((other,i)=>highrise.has(other)?[i]:[]);
    if(towardTowers.length)b.towerSides=towardTowers;
  }
  const coreDistance=b=>Math.min(...core.map(c=>Math.hypot(c.x-b.x,c.z-b.z)));
  const outskirts=available.filter(b=>coreDistance(b)>80&&(available.some(o=>o.j<=12&&coreDistance(o)>80)?b.j<=12:true));
  const direction=b=>Math.cos(phase+.62)*b.x+Math.sin(phase+.62)*b.z;
  outskirts.sort((a,b)=>direction(a)-direction(b));
  const anchors=[outskirts[Math.floor(outskirts.length*.13)],outskirts[Math.floor(outskirts.length*.87)]];
  const assignments=new Map(),centers={};
  for(const [i,ward] of ['village','villas'].entries()){
    const anchor=anchors[i];
    const score=b=>Math.hypot((b.x-anchor.x)*.93,b.z-anchor.z)+Math.max(0,94-coreDistance(b))*1.8;
    const loose=available.filter(b=>!assignments.has(b)&&!b.towerSides).sort((a,b)=>score(a)-score(b));
    const wanted=Math.round(available.length*(i===0?.28:.26)),open=new Set(loose);
    let placed=0;
    // Complete the nearest connected piece before crossing an undeveloped strip.
    // Low-density lots dropped from the CBD edge are regained at the outer edge.
    for(const start of loose){
      if(placed===wanted)break;
      if(!open.delete(start))continue;
      const queue=[start];
      centers[ward]??=start;
      while(queue.length&&placed<wanted){
        queue.sort((a,b)=>score(b)-score(a));
        const b=queue.pop();assignments.set(b,ward);placed++;
        for(const other of neighbors(b))if(open.delete(other))queue.push(other);
      }
    }
  }
  const urban=available.filter(b=>!assignments.has(b));
  for(const b of urban)assignments.set(b,'town');
  const streetScore=b=>Math.abs(coreDistance(b)-96)+.10*Math.hypot(b.x-core[0].x,b.z-core[0].z);
  centers.homes=urban.reduce((a,b)=>streetScore(a)<streetScore(b)?a:b);
  return {assignments,centers};
}

const roadClass={avenue:4,street:3,close:2};
const edgeWidth={avenue:5.2,street:3.40,close:2.60,path:1.48};
export function mainFront(block){
  if(block.squareSide!==undefined&&roadClass[block.streetSides[block.squareSide].type])return block.squareSide;
  const towerStreets=block.towerSides?.filter(i=>roadClass[block.streetSides[i].type]);
  if(towerStreets?.length)return towerStreets.reduce((a,b)=>roadClass[block.streetSides[b].type]>roadClass[block.streetSides[a].type]?b:a);
  const weight=street=>roadClass[street.type]??0;
  const fronts=[0,1,2,3].sort((a,b)=>weight(block.streetSides[b])-weight(block.streetSides[a])||
    block.streetSides[b].length-block.streetSides[a].length);
  return fronts[0];
}

// Every front-row address has direct street access. Behind it, use an actual
// side or back street if available. An inner walk serves only landlocked homes.
export function streetFrontages(block,count){
  const sides=block.streetSides,main=mainFront(block),back=(main+2)%4,left=(main+3)%4,right=(main+1)%4;
  const span=main%2?block.d:block.w,depth=main%2?block.w:block.d;
  const inset=i=>edgeWidth[sides[i].type]??1.55;
  const minU=-span/2+inset(left),maxU=span/2-inset(right);
  const minV=-depth/2+inset(back),maxV=depth/2-inset(main);
  const drive=i=>Boolean(roadClass[sides[i].type]);
  const narrowRow=count===3&&block.ward==='town'&&(maxU-minU)/3>=9;
  const frontCount=narrowRow?3:2,backCount=count-frontCount;
  const rearFaces=Array.from({length:backCount},(_,i)=>{
    if(drive(back))return back;
    if(backCount===1)return drive(left)?left:drive(right)?right:null;
    const side=i===0?left:right;
    return drive(side)?side:null;
  });
  const sharedWalk=rearFaces.some(f=>f===null);
  if(sharedWalk)block.lane=main%2?'x':'z';
  function parcel(u0,u1,v0,v1,front,onLane=false){
    const u=(u0+u1)/2,v=(v0+v1)/2,du=u1-u0,dv=v1-v0;
    const fx=[0,1,0,-1][main],fz=[1,0,-1,0][main];
    return {dx:u*fz+v*fx,dz:-u*fx+v*fz,w:main%2?dv:du,d:main%2?du:dv,front,onLane};
  }
  const plots=[],mid=(maxV+minV)/2,frontBack=backCount?mid+.14:minV;
  for(let i=0;i<frontCount;i++){
    let u0=minU+(maxU-minU)*i/frontCount,u1=minU+(maxU-minU)*(i+1)/frontCount;
    if(sharedWalk&&frontCount===2){if(i===0)u1=-1.10;else u0=1.10;}
    plots.push(parcel(u0+.06,u1-.06,frontBack,maxV,main));
  }
  for(let i=0;i<backCount;i++){
    const onLane=rearFaces[i]===null,face=rearFaces[i]??(i===0?right:left);
    let u0=minU,u1=maxU;
    if(backCount===2||onLane){
      if(i===0)u1=sharedWalk?-1.10:-.06;else u0=sharedWalk?1.10:.06;
    }
    plots.push(parcel(u0+.06,u1-.06,minV,mid-.14,face,onLane));
  }
  if(block.towerSides){
    // Both near corners still belong to the transition when the entrance is
    // on the cross street and the road facing the towers is pedestrian-only.
    for(const lot of plots){
      lot.towerFrontage=block.towerSides.some(i=>lot.front===i&&!lot.onLane||
        [lot.dz/block.d,lot.dx/block.w,-lot.dz/block.d,-lot.dx/block.w][i]>.08);
    }
  }
  return plots;
}

export function neighborhoodUse(block,plots,n,pattern,variation,retailRoll){
  const ward=block.ward,lot=plots[n];
  if(block.gathering){
    if(n===0)return 'retail';
    if(n===1)return 'villageGreen';
  }else if(n===plots.length-1){
    if(ward==='village'&&pattern%5<3)return villageGardens[(pattern+variation)%2];
    if(ward==='villas'&&pattern%5===0)return villaGardens[(pattern+variation)%villaGardens.length];
  }
  const side=lot.front,cornerSides=[(side+1)%4,(side+3)%4];
  const onCorner=cornerSides.some(i=>roadClass[block.streetSides[i].type]&&
    (i===0?lot.dz:i===1?lot.dx:i===2?-lot.dz:-lot.dx)>0);
  if(block.towerSides){
    if(!lot.towerFrontage)return (n+pattern)%2?'rowHouses':'gablePair';
    const first=plots.findIndex(l=>l.towerFrontage);
    if(n===first)return pattern%2?'galleryFlats':'midrise';
    if(!lot.onLane&&onCorner&&retailRoll<.15)return 'retail';
    return ['midrise','rowHouses','galleryFlats'][(pattern+n)%3];
  }
  if(!block.gathering&&!lot.onLane&&onCorner&&retailRoll<(ward==='town'?.35:.05))return 'retail';
  const styles=homeStyles[ward];
  return styles[(pattern+Math.floor(pattern/11)+n*2)%styles.length];
}
