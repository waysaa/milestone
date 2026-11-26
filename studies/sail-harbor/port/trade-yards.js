import {hash,random} from '../../../src/random.ts';

// Each neighborhood follows its own working street. Equipment, stores and
// buildings have individual addresses and are staged in the yard that uses them.
const districts=[
  {name:'船匠街',yards:['肋骨放样场','备桅场','锯木院','艇身修造院','桅杆整形场','船板加工院'],
    houses:[46,48,49,47],machines:[['stocks','肋骨胎架'],['spar','桅木支床'],['saw','架锯工棚']],stock:[161,163,164],tools:[126,127,128]},
  {name:'海贸仓街',yards:['关税验货院','箍桶场','油货压榨院','香料衡量所','酒桶修整院','出口打包场'],
    houses:[52,54,57,59],machines:[['scale','吊盘大秤'],['cooper','箍桶棚'],['press','木螺压床']],stock:[165,166,167],tools:[132,133,136]},
  {name:'海图街',yards:['天象校准院','港图绘制院','海旗学舍','历书测绘院','航线抄绘所','旗语传习场'],
    houses:[62,63,65,68],machines:[['instrument','校星铜仪'],['charts','绘图长台'],['signal','横桁旗架']],stock:[169,170,172],tools:[137,138,142]},
  {name:'远洋给养街',yards:['淡水补给院','船饼烘焙院','果蔬装箱场','净水行栈','水手面包院','海员供膳所'],
    houses:[71,73,74,78],machines:[['cistern','有盖蓄水罐'],['oven','石砌船饼炉'],['provisioning','配给棚']],stock:[175,167,166],tools:[145,143,146]},
  {name:'帆索街',yards:['长索捻制场','白帆裁缝院','染帆院','索股合捻院','风帆修补场','靛布工院'],
    houses:[82,83,85,87],machines:[['ropewalk','搓绳长床'],['tenter','张帆木架'],['vats','双联染槽']],stock:[162,178,177],tools:[150,151,153]},
  {name:'航标街',yards:['锚链整备院','灯油配给院','灯器试光场','港链巡修所','引灯油库','航标检修院'],
    houses:[95,96,98,99],machines:[['chainstore','链具棚'],['oilstore','灯油桶棚'],['beacon','试灯石台']],stock:[163,167,170],tools:[155,158,157]}
];
const mix=(a,b,t)=>a+(b-a)*t;
function distanceToLine(x,z,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
}

export function surveyTradeYards(survey,seed){
  const {geography:g,shore,wards,items}=survey,rand=random(hash('port trade land/'+seed));
  const plots=[],buildings=[],streets=[],bins=new Map();
  const project=(x,d,side)=>survey.map(x,-g.rearHeight(x)-d,side);
  function riverAt(z,side){
    let lo=0,hi=550;const river=shore.river[side<0?0:1];
    for(let i=0;i<12;i++){const m=(lo+hi)/2;if(river(m)[1]>z)lo=m;else hi=m;}
    return river((lo+hi)/2)[0];
  }
  function original(x,z,side){
    // Mainland columns are monotonic on each bank. Intersect their inland
    // strips with the world-space station, retaining the geographic bank.
    let lo=g.family===2&&side>0?g.head[0]:-570,hi=g.family===2&&side<0?g.head[0]:570;
    for(let i=0;i<17;i++){
      const sx=(lo+hi)/2,d=project(sx,0,side)[1]-z;
      if(project(sx,d,side)[0]<x)lo=sx;else hi=sx;
    }
    const sx=(lo+hi)/2,d=project(sx,0,side)[1]-z;
    return {x:sx,d,h:g.baseHeight(sx,d)+g.relief(sx,-g.rearHeight(sx)-d)};
  }
  const parks=[[-43,47,15,10],[17,47,16,9]].map(([x,y,w,h])=>{
    const corners=[-w,w].flatMap(dx=>[-h,h].map(dy=>survey.map(x+dx,-y+dy)));
    return {xmin:Math.min(...corners.map(p=>p[0])),xmax:Math.max(...corners.map(p=>p[0])),
      front:Math.max(...corners.map(p=>p[1])),back:Math.min(...corners.map(p=>p[1]))};
  });

  for(const [w,theme] of districts.entries()){
    const side=w<=g.joint?-1:1,phase=rand()*Math.PI*2,ward=wards[w],a=ward[4]*Math.PI/180;
    const rear=(v)=>[ward[2]+5.2*Math.cos(a)-v*Math.sin(a),-ward[3]-5.2*Math.sin(a)-v*Math.cos(a)];
    const start=rear(32.2),exit=rear(35.5);
    const mid=(shore.ends[w]+shore.ends[w+1])*.5,bankZ=-g.rearHeight(mid);
    const near=survey.map(mid,bankZ-5,side);
    const edge=Math.min(near[1],exit[1])-10-rand()*3;
    function streetX(z){
      const inland=g.family===2?riverAt(z,side)+side*(25+Math.abs((side<0?g.joint:g.joint+1)-w)*43):(w-2.5)*44;
      return inland+2.7*Math.sin((z-edge)*.045+phase);
    }
    const sites=[],street={name:theme.name,start,exit,ward:w,plots:sites,points:[exit],accessHeight:items.find(r=>r.ward===w&&r.plan&&r.slot===5).position[1]};streets.push(street);
    // Keep the access on the surveyed bank while passing the signal court and garden.
    street.points.push(near);
    for(let i=1;i<=32;i++){
      const t=i/32,z=mix(near[1],edge+4,t);
      let x=mix(near[0],streetX(z),t*t*(3-2*t));
      for(const p of parks){
        if(z<p.back-7||z>p.front+7)continue;
        const weight=Math.min(1,(z-p.back+7)/7,(p.front+7-z)/7);
        if(x>p.xmin-3&&x<p.xmax+3){
          const outside=near[0]<(p.xmin+p.xmax)/2?p.xmin-3:p.xmax+3;
          x=mix(x,outside,weight);
        }
      }
      if(g.family===2)x=side<0?Math.min(x,riverAt(z,-1)-4):Math.max(x,riverAt(z,1)+4);
      street.points.push([x,z]);
    }
    let previousZ=edge+4;
    function suitable(cx,cz){
      if(plots.some(p=>Math.abs(cx-p.x)<16.6&&Math.abs(cz-p.z)<17.3))return false;
      if(parks.some(p=>cx>p.xmin-8.4&&cx<p.xmax+8.4&&cz>p.back-8.6&&cz<p.front+8.6))return false;
      return [-7.8,7.8].every(dx=>[-8.2,8.2].every(dz=>{
        const land=original(cx+dx,cz+dz,side);
        return land.d>1.7&&(g.family!==2||(land.x-g.head[0])*side>1);
      }));
    }
    for(let n=0;n<3;n++){
      const offsets=[-1,1].map(sign=>[sign*(10.4+rand()*1.4),(rand()-.5)*2.3]);
      let z=previousZ-(n?19+rand()*3:4),x=streetX(z);
      while(!offsets.every(([dx,dz])=>suitable(x+dx,z+dz))){
        z-=2.3;x=streetX(z);
      }
      const steps=Math.max(3,Math.ceil((previousZ-z)/3));
      for(let i=1;i<=steps;i++){
        const pz=mix(previousZ,z,i/steps);street.points.push([streetX(pz),pz]);
      }
      previousZ=z;
      for(const [i,[dx,dz]] of offsets.entries()){
        const sign=i?1:-1,j=n*2+i,cz=z+dz,cx=x+dx;
        const level=original(cx,cz,side).h,plot={x:cx,z:cz,level,ward:w,sign,streetEnd:street.points.length,entry:[x,cz],members:[]};
        const styles=theme.machines,main=styles[j%3],other=styles[(j+1)%3];
        function add(dx,dz,source,role,heading){
          const model=typeof source==='number'?items[source-1]:null;
          const name=theme.yards[j]+' · '+role;
          const r={id:219+buildings.length,ward:w,name,group:'港口作业场',yard:plots.length,
            sourceId:model?.id,tradeModel:model?undefined:source,size:model?.size??[5.5,3.5,3.4],
            position:[cx+dx*sign,level,cz+dz],heading,detail:theme.name+' · '+theme.yards[j]};
          buildings.push(r);plot.members.push(r.id);
        }
        const house=theme.houses[(j+w)%theme.houses.length],facing=sign<0?90:-90;
        const flip=rand()<.5?1:-1;
        add(3.6,-4.18*flip,house,'作坊',facing);
        add(3.65,4.16*flip,theme.houses[(j+w+1)%theme.houses.length],'行栈',facing);
        add(-3.45,-4.04*flip,main[0],main[1],facing);
        add(-3.52,4.14*flip,other[0],other[1],facing);
        const fitting=theme.tools[j%3],stock=theme.stock[j%3];
        add(-1.9,.18,fitting,items[fitting-1].name,facing);
        add(2.4,.12,stock,items[stock-1].name,facing);
        sites.push(plot);plots.push(plot);
        for(let bx=Math.floor((cx-13)/16);bx<=Math.floor((cx+13)/16);bx++)
          for(let bz=Math.floor((cz-12)/16);bz<=Math.floor((cz+12)/16);bz++){
            const key=bx+','+bz;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(plot);
          }
      }
    }
  }
  // A service lane along the inland ends joins adjoining trades on the same
  // bank. Carry it only over dry, unoccupied ground at both ends of the lane.
  const links=[];
  for(let i=1;i<streets.length;i++){
    if(g.family===2&&i===g.joint+1)continue;
    const a=streets[i-1],b=streets[i],from=a.points.at(-1),to=b.points.at(-1);
    const sign=i<=g.joint?-1:1;
    const back=Math.min(...[...a.plots,...b.plots].map(p=>p.z))-11;
    const ps=[from,[from[0],back],[to[0],back],to];
    const clear=ps.slice(1).every((end,j)=>{
      const start=ps[j],length=Math.hypot(end[0]-start[0],end[1]-start[1]),steps=Math.ceil(length/1.7);
      for(let n=0;n<=steps;n++){
        const x=mix(start[0],end[0],n/steps),z=mix(start[1],end[1],n/steps);
        if(plots.some(p=>Math.abs(p.x-x)<8.2&&Math.abs(p.z-z)<8.8))return false;
        if(g.family===2&&(original(x,z,sign).x-g.head[0])*sign<1)return false;
      }
      return true;
    });
    if(clear)links.push({path:ps,ends:[a.plots.at(-1).members[0],b.plots.at(-1).members[0]]});
  }
  const nearby=(x,z)=>bins.get(Math.floor(x/16)+','+Math.floor(z/16))??[];
  function grading(x,z){
    let best;
    for(const plot of nearby(x,z)){
      const d=Math.max(Math.abs(x-plot.x)-7.4,Math.abs(z-plot.z)-7.8),t=Math.max(0,Math.min(1,1-d/3.5));
      const weight=t*t*(3-2*t);
      if(weight>0&&(!best||weight>best.weight))best={plot,weight};
    }
    return best;
  }
  function reserved(x,z){
    if(nearby(x,z).some(p=>Math.abs(x-p.x)<10.7&&Math.abs(z-p.z)<8.1))return true;
    return streets.some(s=>s.points.some((b,i)=>i&&distanceToLine(x,z,s.points[i-1],b)<2.6))||
      links.some(s=>s.path.some((b,i)=>i&&distanceToLine(x,z,s.path[i-1],b)<1.7));
  }
  return {buildings,plots,streets,links,grading,reserved,original};
}
