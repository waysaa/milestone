// Survey coordinates are addresses. Their physical positions follow the headlands
// and the approach from the old city; both the road and frontage use this survey.
const divisions=4;
export const streetTypes={
  avenue:{width:7.2,walk:1.25,color:'#687579',lane:1.63,speed:1.14},
  street:{width:4.45,walk:.81,color:'#858b87',lane:1.08,speed:.73},
  close:{width:3.35,walk:.52,color:'#ad9e89',lane:.39,speed:.48},
  path:{width:1.65,walk:.22,color:'#c0b392',lane:0,speed:0},
};
// Two straight surveys meet across the park belt. Shoreward streets use the
// bearing of a long chord of the coast; the inland survey shares the old port
// grid. The transition is a straight connector between the two survey lines.
export function coastalSurvey({north},shorewardLine,inlandLine,xs){
  const hingeX=(xs[0]+xs.at(-1))/2,hingeZ=(inlandLine+shorewardLine)/2;
  const angle=Math.max(-.23,Math.min(.23,Math.atan2(north(hingeX+130)-north(hingeX-130),260)));
  const cos=Math.cos(angle),sin=Math.sin(angle);
  // A wide approach fan must still have the depth for houses at BOTH ends.
  // Move the whole coastal survey toward the shore before reserving dry sites.
  const rise=(xs.at(-1)-xs[0])/2*Math.abs(sin)+(1-cos)*(hingeZ-shorewardLine);
  const setback=Math.max(0,rise-(inlandLine-shorewardLine)*.27);
  function terrace(x,z){
    return [hingeX+(x-hingeX)*cos-(z-hingeZ)*sin,hingeZ+(x-hingeX)*sin+(z-hingeZ)*cos-setback];
  }
  return (x,z)=>{
    if(z>=inlandLine)return [x,z];
    if(z<=shorewardLine)return terrace(x,z);
    const [sx,sz]=terrace(x,shorewardLine),t=(inlandLine-z)/(inlandLine-shorewardLine);
    return [x+(sx-x)*t,inlandLine+(sz-inlandLine)*t];
  };
}
export function surveyBlock(b,project){
  const field=[];
  for(let j=0;j<=divisions;j++)for(let i=0;i<=divisions;i++){
    field.push(project(b.x+b.w*(i/divisions-.5),b.z+b.d*(j/divisions-.5)));
  }
  return field;
}
export function onBlock(b,x,z){
  const u=((x-b.x)/b.w+.5)*divisions,v=((z-b.z)/b.d+.5)*divisions;
  const i=Math.max(0,Math.min(divisions-1,Math.floor(u))),j=Math.max(0,Math.min(divisions-1,Math.floor(v)));
  const a=b.field[j*(divisions+1)+i],c=b.field[(j+1)*(divisions+1)+i];
  const e=b.field[j*(divisions+1)+i+1],f=b.field[(j+1)*(divisions+1)+i+1];
  const s=u-i,t=v-j;
  return [0,1].map(k=>(a[k]+(e[k]-a[k])*s)*(1-t)+(c[k]+(f[k]-c[k])*s)*t);
}

export function lanePoints(b){
  const alongX=b.lane==='x',span=(alongX?b.w:b.d)/2;
  const start=b.streetSides[alongX?3:2].type?-span:-span*.67;
  const end=b.streetSides[alongX?1:0].type?span:span*.67;
  return Array.from({length:9},(_,i)=>{
    const d=start+(end-start)*i/8;
    return onBlock(b,b.x+(alongX?d:0),b.z+(alongX?0:d));
  });
}

const hash=(i,j,seed)=>{
  let n=Math.imul(i+137,1597334677)^Math.imul(j+47,3812015801)^seed;
  n=Math.imul(n^(n>>>16),2246822507);return (n^(n>>>13))>>>0;
};
export const streetKey=(x,z,xx,zz)=>[x,z,xx,zz].join(',');
// Give the main street explicit destinations. The turn cost keeps it on one
// bearing for several blocks and allows a change at a junction or a park edge.
function connectCenters(start,finish,type){
  if(finish.includes(start))return;
  const queue=[{node:start,cost:0,axis:null}],best=new Map();
  while(queue.length){
    queue.sort((a,b)=>b.cost-a.cost);
    const state=queue.pop();
    if(finish.includes(state.node)){
      for(let at=state;at.link;at=at.previous){
        if(!at.link.street.seam&&(type==='avenue'||!at.link.street.type))at.link.street.type=type;
      }
      return;
    }
    for(const link of state.node.links){
      const node=link.a===state.node?link.b:link.a,axis=link.a.i===link.b.i?'z':'x';
      const cost=state.cost+link.street.length*(link.street.type ? .72 : 1)+(state.axis&&state.axis!==axis?72:0);
      const key=node.i+','+node.j+'/'+axis;
      if((best.get(key)??Infinity)<=cost)continue;
      best.set(key,cost);queue.push({node,axis,cost,link,previous:state});
    }
  }
}

export function planBoroughStreets(blocks,grid,phase,centers,neighborhoods,extraStops=[]){
  const [xs,zs]=grid,seed=Math.floor(phase*100000),links=new Map(),nodes=new Map();
  function node(i,j){
    const key=i+','+j;
    if(!nodes.has(key))nodes.set(key,{i,j,x:xs[i],z:zs[j],links:[],distance:Infinity});
    return nodes.get(key);
  }
  function side(i,j,horizontal,b){
    const a=node(i,j),end=node(i+(horizontal?1:0),j+(horizontal?0:1));
    const key=streetKey(a.x,a.z,end.x,end.z);
    if(!links.has(key)){
      const seam=horizontal&&a.z===-91&&a.x>=-116&&end.x<=121;
      const points=Array.from({length:divisions+1},(_,k)=>onBlock(b,a.x+(end.x-a.x)*k/divisions,a.z+(end.z-a.z)*k/divisions));
      const street={key,ax:a.x,az:a.z,bx:end.x,bz:end.z,...surveyLine(points),seam,
        type:seam?'street':null};
      const link={street,a,b:end,blocks:[]};links.set(key,link);a.links.push(link);end.links.push(link);
    }
    const link=links.get(key);link.blocks.push(b);return link;
  }
  const sides=new Map();
  for(const b of blocks)sides.set(b,[side(b.i,b.j+1,true,b),side(b.i+1,b.j,false,b),side(b.i,b.j,true,b),side(b.i,b.j,false,b)]);
  const entryNodes=[...nodes.values()].filter(n=>n.z===-91&&n.x>=-116&&n.x<=121);
  const closest=(options,x,z)=>options.reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<=Math.hypot(b.x-x,b.z-z)?a:b);
  function corner(block,toward){
    const options=[...new Set(sides.get(block).flatMap(l=>[l.a,l.b]))];
    return closest(options,toward.x,toward.z);
  }
  if(neighborhoods.village.squareSide!==undefined)sides.get(neighborhoods.village)[neighborhoods.village.squareSide].street.type='street';
  const entry=closest(entryNodes,centers[0].x,-91);
  const hub=corner(centers[0],entry);
  connectCenters(entry,[hub],'avenue');
  for(const other of centers.slice(1))connectCenters(hub,[corner(other,centers[0])],'avenue');
  for(const stop of extraStops)if(stop)connectCenters(entry,[corner(stop,entry)],'avenue');
  for(const [key,type] of [['village','avenue'],['villas','street']]){
    const district=neighborhoods[key],core=closest(centers,district.x,district.z);
    const stop=key==='village'?(blocks.find(b=>b.civic==='market'&&Math.abs(b.i-district.i)+Math.abs(b.j-district.j)===1)??district):district;
    const shared=stop!==district?sides.get(stop).find(l=>l.blocks.includes(district)):null;
    connectCenters(corner(core,entry),shared?[shared.a,shared.b]:[corner(stop,core)],type);
    // Deliver traffic to the square at its first corner. Its shopfronts share
    // a quieter street and do not need a second arterial around the market.
    if(shared&&!shared.street.seam)shared.street.type='street';
  }

  // Two rows of back gardens can share a block. Streetfronts at the coast
  // run along its survey, while villa terraces and urban streets face their
  // own local axis. Cross streets join these longer runs at staggered T's.
  for(const link of links.values()){
    const {street,a,b}=link;
    if(street.type||link.blocks.length<2)continue;
    const horizontal=a.j===b.j;
    const frontages=link.blocks.map(block=>{
      const alongX=block.ward!=='villas';
      const band=alongX?a.j:a.i,column=alongX?a.i:a.j;
      const shift=alongX?seed%2:(seed>>>1)%2;
      if(alongX===horizontal)return (band+shift)%2===0;
      const spacing=block.highrise||block.ward==='town'?3:5;
      return (column+Math.floor((band+shift)/2)*2+seed%spacing)%spacing===0;
    });
    if(frontages.some(Boolean))street.type='street';
  }
  const queue=[];
  for(const n of nodes.values())if(n.z===-91&&n.x>=-116&&n.x<=121){n.distance=0;queue.push(n);}
  while(queue.length){
    queue.sort((a,b)=>b.distance-a.distance);
    const n=queue.pop();
    for(const link of n.links){
      const next=link.a===n?link.b:link.a;
      const dist=n.distance+link.street.length*(link.street.type ? .16 : 1);
      if(dist>=next.distance)continue;
      next.distance=dist;next.parent=link;queue.push(next);
    }
  }
  function connect(n){
    while(n.parent&&!n.connected){
      n.connected=true;const link=n.parent;
      link.street.type??='street';n=link.a===n?link.b:link.a;
    }
  }
  for(const {a,b,street} of links.values())if(street.type){connect(a);connect(b);}
  for(const [b,edges] of sides){
    if(!edges.some(e=>e.street.type)){
      const best=edges.reduce((a,e)=>Math.min(e.a.distance,e.b.distance)<Math.min(a.a.distance,a.b.distance)?e:a);
      best.street.type='street';connect(best.a.distance<best.b.distance?best.a:best.b);
    }
  }
  // Remove a surplus spur when every property on it already has another
  // frontage. Keep the market approach and any road serving a real address.
  function motorDegree(node){return node.links.filter(l=>l.street.type).length;}
  let removed=true;
  while(removed){
    removed=false;
    for(const link of links.values()){
      if(link.street.type!=='street'||link.street.seam||link.blocks.some(b=>b.gathering||b.civic))continue;
      if(motorDegree(link.a)!==1&&motorDegree(link.b)!==1)continue;
      if(link.blocks.every(b=>sides.get(b).some(l=>l!==link&&l.street.type))){
        link.street.type=null;removed=true;
      }
    }
  }
  // A terminal approach serves only its front doors. Reserve the through-road
  // profile for streets with onward connections at both ends.
  for(const {street,a,b} of links.values()){
    if(street.type&&!street.seam&&[a,b].some(n=>n.z!==-91&&n.links.filter(e=>e.street.type).length===1))street.type='close';
  }
  const linkedCourts=new Set();
  for(const {street,a,b} of links.values()){
    const court=[a,b].find(n=>!linkedCourts.has(n)&&n.links.filter(l=>l.street.type&&l.street.type!=='path').length===1);
    if(!street.type&&a.links.some(e=>e.street.type&&e.street.type!=='path')&&b.links.some(e=>e.street.type&&e.street.type!=='path')
      &&(court||hash(a.i,a.j+(street.ax===street.bx?101:0),seed)%6===0)){
      street.type='path';if(court)linkedCourts.add(court);
    }
  }
  for(const n of nodes.values())roundBend(n);
  const planted=new Set();
  for(const [b,edges] of sides){
    b.streetSides=edges.map(e=>e.street);b.plantedSides=[];
    for(const [i,s] of b.streetSides.entries()){
      if(!s.type&&!planted.has(s)&&hash(s.ax,s.az+(s.ax===s.bx?37:0),seed)%3!==0){
        b.plantedSides.push(i);planted.add(s);
      }
    }
  }
  return [...links.values()].map(l=>l.street).filter(s=>s.type);
}
export function surveyLine(points){
  const measure=[0],normals=[];
  for(let i=0;i<points.length;i++){
    if(i>0)measure.push(measure[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
    const a=points[Math.max(i-1,0)],b=points[Math.min(i+1,points.length-1)];
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);normals.push([(a[1]-b[1])/len,(b[0]-a[0])/len]);
  }
  return {points,measure,normals,length:measure.at(-1)};
}
export function streetSample(s,d,offset=0){
  const distance=Math.max(0,Math.min(s.length,d));
  let k=1;while(k<s.measure.length-1&&s.measure[k]<distance)k++;
  const a=s.points[k-1],b=s.points[k],t=(distance-s.measure[k-1])/(s.measure[k]-s.measure[k-1]);
  const x=a[0]+t*(b[0]-a[0]),z=a[1]+t*(b[1]-a[1]);
  if(!offset)return [x,z];
  const u=s.normals[k-1],v=s.normals[k],nx=u[0]+t*(v[0]-u[0]),nz=u[1]+t*(v[1]-u[1]);
  const w=offset/Math.hypot(nx,nz);return [x+w*nx,z+w*nz];
}

// A through road turns continuously around a headland. All joining streets,
// sidewalks and traffic share the point halfway through the bend.
function roundBend(node){
  if(node.z===-91)return;
  const active=node.links.filter(e=>e.street.type),motor=active.filter(e=>e.street.type!=='path');
  const arms=motor.length===2?motor:motor.filter(e=>e.street.type==='avenue');
  if(arms.length!==2)return;
  function line(link){
    return link.a===node?link.street.points:[...link.street.points].reverse();
  }
  const [left,right]=arms.map(link=>surveyLine(line(link)));
  const pivot=left.points[0],radius=Math.min(8,left.length*.22,right.length*.22);
  const a=streetSample(left,radius),b=streetSample(right,radius);
  const dot=((a[0]-pivot[0])*(b[0]-pivot[0])+(a[1]-pivot[1])*(b[1]-pivot[1]))/(radius*radius);
  if(dot<-.86)return;
  const point=t=>[0,1].map(k=>(1-t)**2*a[k]+2*(1-t)*t*pivot[k]+t*t*b[k]);
  for(const link of active){
    const index=arms.indexOf(link),out=surveyLine(line(link));
    const curve=index<0?[point(.5),...out.points.slice(1)]:
      [...[0,1,2,3,4].map(i=>point(.5+(index===0?-1:1)*i/8)),...out.points.filter((_,i)=>out.measure[i]>radius+.01)];
    Object.assign(link.street,surveyLine(link.a===node?curve:curve.reverse()));
  }
}

// Keep masonry rigid while fitting each surveyed house and garden between
// its neighbors. The last few metres from the gate meet the actual path.
export function surveyFrontage(b,lot){
  const front=lot.front??b.streetSides.findIndex(s=>s.type&&s.type!=='path');
  const x=b.x+lot.dx,z=b.z+lot.dz,hx=lot.w/2,hz=lot.d/2;
  const [cx,cz]=onBlock(b,x,z),corners=[[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]];
  const face=[[0,hz],[hx,0],[0,-hz],[-hx,0]][front];
  const fx=[0,1,0,-1][front],fz=[1,0,-1,0][front],rx=fz,rz=-fx;
  const a=onBlock(b,x+face[0]-rx,z+face[1]-rz),e=onBlock(b,x+face[0]+rx,z+face[1]+rz);
  const angle=Math.atan2(a[1]-e[1],e[0]-a[0]),cos=Math.cos(angle),sin=Math.sin(angle);
  let width=front%2?lot.d:lot.w,depth=front%2?lot.w:lot.d;
  const extent=(u,v)=>Math.hypot(u[0]-v[0],u[1]-v[1]);
  width*=extent(a,e)/2;
  depth*=extent(onBlock(b,x+fx,z+fz),onBlock(b,x-fx,z-fz))/2;
  // A deep garden may taper behind the house. Fitting its full diagonal
  // as a rigid rectangle would shrink both the building and its front door.
  const left=onBlock(b,x-hx,z),right=onBlock(b,x+hx,z),back=onBlock(b,x,z-hz),forward=onBlock(b,x,z+hz);
  const skew=((right[0]-left[0])*(forward[0]-back[0])+(right[1]-left[1])*(forward[1]-back[1]))/
    (extent(left,right)*extent(back,forward));
  if(!lot.fit&&Math.abs(skew)>.19){
    width=Math.min(width,depth*1.55);depth=Math.min(depth,width*1.55);
  }
  const limits=[];
  function bound(a,e,inset){
    const len=extent(a,e);
    let nx=(a[1]-e[1])/len,nz=(e[0]-a[0])/len;
    if((cx-a[0])*nx+(cz-a[1])*nz<0){nx=-nx;nz=-nz;}
    const distance=(cx-a[0])*nx+(cz-a[1])*nz-inset;
    const support=Math.abs(nx*cos-nz*sin)*width/2+Math.abs(nx*sin+nz*cos)*depth/2;
    limits.push({nx,nz,distance,support});
  }
  for(let i=0;i<4;i++){
    const c=corners[i],d=corners[(i+1)%4];
    const start=onBlock(b,x+c[0],z+c[1]),mid=onBlock(b,x+(c[0]+d[0])/2,z+(c[1]+d[1])/2),end=onBlock(b,x+d[0],z+d[1]);
    bound(start,mid,.08);bound(mid,end,.08);
  }
  for(const s of b.streetSides){
    if(!s.type)continue;
    const profile=streetTypes[s.type],near=nearestOnStreet(s,cx,cz);
    const p=s.points[near.segment],q=s.points[near.segment+1];
    bound(p,q,profile.width/2+profile.walk+.10);
  }
  // Erode the curved lot by its building envelope. Allow the centre to move
  // away from the wide street on the outside of a bend.
  let low=0,high=1.12,offset=[0,0];
  for(let trial=0;trial<8;trial++){
    const scale=(low+high)/2;
    let polygon=[[-32,-32],[32,-32],[32,32],[-32,32]];
    for(const {nx,nz,distance,support} of limits){
      const next=[];
      for(let i=0;i<polygon.length;i++){
        const a=polygon[i],b=polygon[(i+1)%polygon.length];
        const da=a[0]*nx+a[1]*nz+distance-support*scale;
        const db=b[0]*nx+b[1]*nz+distance-support*scale;
        if(da>=0)next.push(a);
        if((da>=0)!==(db>=0)){
          const t=da/(da-db);next.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
        }
      }
      polygon=next;if(!polygon.length)break;
    }
    if(polygon.length){
      low=scale;
      offset=[0,1].map(k=>polygon.reduce((sum,p)=>sum+p[k],0)/polygon.length);
    }else high=scale;
  }
  return {x:cx+offset[0],z:cz+offset[1],angle,width:width*low,depth:depth*low};
}
export function nearestOnStreet(s,x,z){
  let best;
  for(let i=1;i<s.points.length;i++){
    const [ax,az]=s.points[i-1],[bx,bz]=s.points[i],dx=bx-ax,dz=bz-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    const px=ax+t*dx,pz=az+t*dz,dist=Math.hypot(px-x,pz-z);
    if(!best||dist<best.dist)best={x:px,z:pz,dist,segment:i-1};
  }
  return best;
}
