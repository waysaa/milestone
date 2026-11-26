import {CatmullRomCurve3,Vector3} from 'three';

// Each terminal grows directly from the rounded return at the end of a cape.
// Local +x runs along its waterfront and +z points from the quay out to sea.
export function coastalSoundings(shore){
  const heights=new Map();
  function trace(curve,length){
    const n=Math.ceil(length*2);let prev=curve(0);
    for(let j=1;j<=n;j++){
      const p=curve(j/n),lo=Math.floor(Math.min(prev[0],p[0])),hi=Math.floor(Math.max(prev[0],p[0]));
      for(let x=lo;x<=hi;x++)heights.set(x,Math.max(heights.get(x)??-Infinity,prev[1],p[1]));
      prev=p;
    }
  }
  for(const span of [...shore.front,...shore.returns].filter(Boolean))trace(span.point,span.length);
  for(const edge of shore.outside)trace(t=>edge(t*500),500);
  return x=>heights.get(Math.floor(x))??-Infinity;
}

function surveyApproach(edge,armLength,coast){
  let best=null,bestCost=Infinity;
  for(const t of [.5,.37,.63,.25,.75]){
    const anchor=edge.point(t),a=edge.point(t-.1),b=edge.point(t+.1);
    const along=Math.atan2(b[1]-a[1],b[0]-a[0]);
    for(const turn of [0,15,-15,30,-30,45,-45,65,-65,85,-85,110,-110]){
      const angle=along+turn*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
      for(const reach of [0,3,6,9,13,18,24,30]){
        const cost=reach+Math.abs(turn)*.17+Math.abs(t-.5)*12;
        if(cost>=bestCost)continue;
        const x=anchor[0]-s*reach,z=anchor[1]+c*reach;
        const at=(u,v)=>[x+u*c-v*s,z+u*s+v*c];
        const local=(px,pz)=>[(px-x)*c+(pz-z)*s,-(px-x)*s+(pz-z)*c];
        // Sound the complete basin, including the bowsprits and the outside
        // of the two hulls facing the neighboring mainland. Concave capes
        // sometimes need a short approach trestle or an oblique pier.
        let clear=true;
        for(let v=5;v<=armLength+12&&clear;v+=2){
          for(let u=-19;u<=19;u+=2){
            const [px,pz]=at(u,v);
            if(pz<=coast(px)+.9){clear=false;break;}
          }
        }
        if(clear){best={at,local,heading:-angle*180/Math.PI,t};bestCost=cost;}
      }
    }
  }
  if(!best)throw Error('岬角缺少可用的进港水面');
  return best;
}

export function surveyCapeDocks(shore,items,wards,trade){
  const docks=[],buildings=[],coast=coastalSoundings(shore);
  for(const naval of [false,true]){
    const ward=naval?5:0,edge=shore.returns[naval?11:0];
    const quayHeight=1.42,armLength=naval?34:24;
    const {at,local,heading,t}=surveyApproach(edge,armLength,coast);
    const name=naval?'守望岬军港':'西岬商港',rows=[],berths=[];
    const dock={name,ward,naval,at,local,heading,quayHeight,armLength,rows,berths,bounds:[-19,19,-4,10+armLength]};
    const join=shore.front[ward].point(naval?.96:.04);
    const start=naval?0:1;
    dock.access=[local(...join),...Array.from({length:6},(_,k)=>local(...edge.point(start+(t-start)*k/5))),[0,0]];
    function add(name,u,v,model,y=quayHeight,turn=0){
      const p=at(u,v),r={id:219+buildings.length,name,ward,group:naval?'舰队港务':'商港装卸',
        position:[p[0],y,p[1]],heading:heading+turn,size:[1,1,1],terminal:docks.length,
        detail:dock.name+' · '+name};
      if(typeof model==='number')r.sourceId=model;
      else if(['apron','navalPier','cargoPier','sheers','timberHall','clothLoft','victualVault','navalFlag','sparStack','baleStack','barrels','capstan','customs','cargoCrane','quayDerrick','watchPost'].includes(model))r.dockModel=model;
      else r.tradeModel=model;
      buildings.push(r);rows.push(r);return r;
    }
    dock.apron=add(naval?'舰队整备石岸':'西岬转运货台',0,0,'apron',0);
    dock.arms=[];
    for(const [i,u] of [-8.9,8.9].entries()){
      const pier=add(naval?['旗舰整备长栈','护航舰队长栈'][i]:['远洋卸货栈桥','沿岸驳货栈桥'][i],u,8,naval?'navalPier':'cargoPier',0);
      dock.arms.push(pier);
      const shipIds=naval?[[1,6],[3,4]][i]:[[17,15],[18,12]][i];
      for(const [k,id] of shipIds.entries()){
        const side=k?1:-1,r=items[id-1],gap=r.beam/2+.60;
        const v=8+armLength*(i?.53:.50)+(k?.7:-.7);
        const [px,pz]=at(u+side*(2+gap),v);
        r.position=[px,0,pz];r.heading=heading-90+(i===1?180:0);
        r.mooring={pier:pier.id,side:side*(i===1?-1:1),gap,terminal:docks.length};
        r.mooring.posts=[.21,.76].map(t=>(8+armLength*t-v)*(i===1?-1:1)).sort((a,b)=>a-b);
        berths.push(r);
      }
    }
    if(naval){
      add('舰队吊桅剪架',-8.9,11.5,'sheers');add('舰队信号桅',11.6,3.4,'navalFlag');add('海军港务瞭台',-12.2,1.2,'watchPost');
      add('淡水补给台',-8.8,3,'cistern');add('缆链整备棚',-2.3,2.9,'chainstore');
      add('舰队备桅架',4.6,3,'spar');add('旗舰起缆绞盘',-8.9,33,'capstan');
      add('护航舰领料台',8.9,16.1,'provisioning');add('舰队备用缆盘',8.9,28,162);
      add('军港航标灯',8.9,39.7,'beacon');
    }else{
      const [store,label]=trade.store;
      add(label,-5,3.2,store);add('海关验货廊',8.3,3.1,'customs');
      dock.freight=trade.freight;
      add('外贸泊位踏轮起重机',-8.9,15,'cargoCrane',quayHeight,180);
      add('内贸泊位转臂绞车',8.9,18,'quayDerrick');
      add('商栈吊盘秤',8.9,10.4,'scale',quayHeight,90);
      const [stock,stockName]=trade.stock;
      add(stockName,-8.9,23,stock);add('到港酒桶垛',8.9,24,'barrels');
      const [gear,gearName]=trade.cargo;add(gearName,1.7,5.9,gear);add('卸货栈头绞盘',-8.9,30,'capstan');
    }
    docks.push(dock);
  }
  // The sailmakers take small working craft alongside a shallow quay.
  // Its loading face parallels the shore and leaves the passenger fairway clear.
  const slip=surveyRepairQuay(wards,items,coast,docks);
  if(!slip)return {docks,basins:docks,buildings,coast};
  const {at,local,heading:angle,ward}=slip;
  const workyard={name:'帆索修缮埠',ward,at,local,heading:angle,rows:[],berths:[],bounds:[-13,13,0,12]};
  const fittings=[['行会修缮浮台',0,0,'workPontoon'],['修帆横架',-8,4.5,'tenter'],
    ['索具检修台',3.1,4.55,'ropewalk'],['备用帆布卷',-2.6,4.6,178],['浮吊交接绞盘',10.4,4.55,'capstan']];
  for(const [name,u,v,key] of fittings){
    const [x,z]=at(u,v),r={id:219+buildings.length,ward,name,group:'修船港务',terminal:2,
      position:[x,key==='workPontoon'?0:1.32,z],heading:angle,size:[1,1,1],detail:workyard.name+' · '+name};
    if(typeof key==='number')r.sourceId=key;
    else if(key==='capstan'||key==='workPontoon')r.dockModel=key;
    else r.tradeModel=key;
    buildings.push(r);workyard.rows.push(r);
  }
  for(const [id,u] of [[40,-6.5],[38,5.8]]){
    const r=items[id-1],gap=r.beam*.5+.52,[x,z]=at(u,6.32+gap);
    r.position=[x,0,z];r.heading=angle;
    r.mooring={pier:workyard.rows[0].id,side:-1,posts:[-.33*r.length,.33*r.length],gap,terminal:2};
    workyard.berths.push(r);
  }
  return {docks,workyard,basins:[...docks,workyard],buildings,coast};
}

function surveyRepairQuay(wards,items,coast,docks){
  const traffic=[];
  for(const id of [11,13,25]){
    const ship=items[id-1],convoy=items.filter(r=>r.service===id);
    const length=Math.max(...convoy.map(r=>r.length));
    for(const path of [ship.route,ship.approach]){
      const curve=new CatmullRomCurve3(path.map(([x,z])=>new Vector3(x,0,z)));
      for(const p of curve.getSpacedPoints(Math.ceil(curve.getLength()/.9))){
        if(p.z<130)traffic.push([p.x,p.z,length]);
      }
    }
  }
  for(const ward of [4,5,0]){
    const [,,wx,wy,heading]=wards[ward],c=Math.cos(heading*Math.PI/180),s=Math.sin(heading*Math.PI/180);
    for(const offset of [0,3,-3,5,-5]){
      if(ward===0&&offset<5)continue;
      const at=(u,v)=>[wx+(offset+u)*c+v*s,-wy-(offset+u)*s+v*c];
      const local=(x,z)=>[(x-wx)*c-(z+wy)*s-offset,(x-wx)*s+(z+wy)*c];
      const fits=[[40,-6.5],[38,5.8]].every(([id,u])=>{
        const ship=items[id-1],v=6.84+ship.beam*.5,[x,z]=at(u,v);
        for(const along of [-.53,0,.53])for(const across of [-.54,.54]){
          const [px,pz]=at(u+along*ship.size[0],v+across*ship.size[2]);
          if(pz<=coast(px)+.1||nearCapeDock(docks,px,pz,1.5))return false;
        }
        return traffic.every(([px,pz,len])=>Math.hypot(px-x,pz-z)>(len+ship.length)*.55+1.6);
      });
      if(fits)return {at,local,heading,ward};
    }
  }
  return null;
}

// Clear both the quay and its occupied berths when surveying shoals and anchorages.
export function nearCapeDock(docks,x,z,radius){
  return docks.some(d=>{
    const [u,v]=d.local(x,z);
    const [left,right,near,far]=d.bounds;
    return Math.hypot(Math.max(0,left-u,u-right),Math.max(0,near-v,v-far))<radius;
  });
}

// Commission one naval squadron. The dispatch boat and the escort keep station
// on the quarter of the cruiser throughout the shared departure and return.
export function chartSquadron(items,{docks,coast}){
  const passenger=items.find(r=>r.id===25);
  const ferryLimit=Math.max(...[...passenger.route,...passenger.approach].filter(p=>p[1]<240).map(p=>p[0]));
  const cx=ferryLimit+38;
  let cz=20;
  while(cz<240){
    let clear=true;
    for(let x=cx-25;x<=cx+25&&clear;x+=3){
      if(coast(x)>cz-15)clear=false;
      for(let z=cz-8;z<=cz+77&&clear;z+=4)if(nearCapeDock(docks,x,z,11))clear=false;
    }
    if(clear)break;
    cz+=3;
  }
  const route=[[0,0],[3,.08],[9,2.8],[16,11],[18,26],[20,55],[26,106],[40,219],[75,398],[132,660]];
  const approach=[[99,660],[49,398],[15,219],[-1,106],[-12,55],[-16,26],[-15,13],[-9,3],[-3,.08],[0,0]];
  const ships=items.filter(r=>r.service===2);
  for(const r of ships){
    r.route=route.map(([x,z])=>[cx+x,cz+z]);r.approach=approach.map(([x,z])=>[cx+x,cz+z]);
    r.cruise=1.15;r.away=18;r.departure=0;r.formation=r.id===2?[0,0]:[-12,r.id===5?-7.6:7.6];
    r.position=[cx,0,cz];r.heading=0;
  }
  // The eastern pilot and coastal services use a separate approach around
  // the naval roadstead, including the return branch on the seaward side.
  const pilotOffset=cx+70-items[30].route[0][0];
  for(const r of items.filter(r=>r.service===7||r.service===31)){
    for(const path of [r.route,r.approach])for(const p of path)p[0]+=pilotOffset+.27*Math.max(0,p[1]-145);
    r.position[0]+=pilotOffset;
  }
}
