import {hash,random} from '../../../src/random.ts';
import sizes from './waterfront-sizes.json' with {type:'json'};
import portRegionsCatalog from './port-regions.json' with {type:'json'};

export const portTraditions=['hanse','med','georgian','spanish','canton'];
export const portRegionalModels=portRegionsCatalog;
export function portTradition(seed){
  return portTraditions[hash(seed+':port-tradition-v2')%portTraditions.length];
}

const PLAN_TO_ROLE={
  gable:'house_narrow',timber:'house_narrow',
  stepped:'house_tall',
  loggia:'arcade',arcade:'arcade',
  warehouse:'warehouse',
  court:'court',
  hall:'hall',
  shed:'shed',
  chimney:'chimney_works',
  kiln:'kiln_bake',
  cellar:'cellar_flat',flat:'cellar_flat',
  dome:'dome_academy',
  tower:'tower_clock',
  chapel:'chapel',
  beacon:'beacon',
  gate:'gate',
};

// Mix all 5 maritime architectural traditions & original varied-roof port buildings
// across every harbor streetscape so roofs never form a monotonous single-color strip.
// Leave upperStreet outdoor trade workstations on their authentic authored trade models.
export function refitPortArchitecture(survey,seed){
  survey.portTradition='mixed';
  const order=portTraditions.slice();
  // Seed-deterministic shuffle of traditions for variety across seeds
  for(let i=order.length-1;i>0;i--){
    const j=hash(seed+':port-mix:'+i)%(i+1);
    [order[i],order[j]]=[order[j],order[i]];
  }
  let idx=0,lastTrad='';
  for(const r of survey.items){
    if(!r.plan)continue;
    const h=hash(seed+':port-lot:'+r.id);
    // Keep ~20% of buildings on original varied-roof port.glb.gz designs for extra richness
    if(h%5===0&&!['dome','beacon','gate'].includes(r.plan)){idx++;continue;}
    let role=PLAN_TO_ROLE[r.plan]??'house_narrow';
    if(role==='house_narrow'&&h%3===0)role='house_tall';
    let trad=order[(idx+h)%order.length];
    if(trad===lastTrad)trad=order[(order.indexOf(trad)+1)%order.length];
    const key=trad+'_'+role;
    if(portRegionsCatalog[key]){r.portStyle=key;lastTrad=trad;}
    idx++;
  }
}

// Streets behind the six quay faces supply the same trades as their waterfront.
const workshops=[
  [['loftSchool','船模放样学舍',6,4],['sawPit','锯木床'],['mastBundle','待修桅材']],
  [['barrelVault','双拱箍桶库',6,4],['wharfPress','装箱压床'],['silkChests','验讫货箱']],
  [['starGallery','观星廊舍',5,4],['chartDesk','制图台'],['flagLocker','引航旗柜']],
  [['bakeCourt','双炉船饼坊',6,4],['waterButts','净水桶组'],['grainSacks','船粮袋垛']],
  [['sailCourt','分跨晒帆棚',6,4],['sailHorse','张帆架'],['clothBolts','帆布卷架']],
  [['lensHouse','灯镜校准室',5,4],['rangeLamp','试光灯架'],['anchorBed','锚具检修床']],
];
// Regional maritime architectural traditions: each seed adopts a distinct port identity
// so different harbors exhibit North Sea stepped brick, Mediterranean vaulted loggias, or Colonial verandas.
const regionalWorkshops={
  northSea:[
    ['dutchExchange','北海阶墙商馆'],['brickChandlery','红砖船具行'],
    ['slateSailLoft','板岩晒帆阁'],['steppedRoastery','阶墙焙饼炉坊'],
  ],
  mediterranean:[
    ['venetianLoggia','双层拱廊会馆'],['terracottaVault','红瓦筒拱库'],
    ['cupolaCustoms','铜穹海关署'],['arcadeTavern','柱廊海员旅馆'],
  ],
  colonial:[
    ['verandaHouse','宽檐木廊港馆'],['louverWarehouse','百叶通风货栈'],
    ['timberAdmiralty','木廊港务署'],['shingleInn','木瓦船长客栈'],
  ],
};
const regionKeys=Object.keys(regionalWorkshops);

// A working berth keeps its handling gear, quay and approach. Fit each new
// workshop to the existing job that serves the same trade, plus seed-driven regional facades.
export function refitWorkshops(terminals,seed=0){
  const hosts=['steamShed','fishHouse','pilotHouse','victualOven','sailHouse','flagTower'];
  const used=new Set();
  for(const [i,key] of hosts.entries()){
    const row=terminals.buildings.find(r=>r.frontModel===key&&!r.milestone&&!used.has(r.id));
    if(!row)continue;
    const [style,name]=workshops[i][0];
    const size=sizes[style];
    row.workshopScale=Math.min(1,row.size[0]/size[0],row.size[2]/size[2]);
    row.workshopStyle=style;
    row.size=size.map(value=>value*row.workshopScale);
    row.name=row.name.replace(/[^·]+$/, ' '+name);
    used.add(row.id);
  }
  const allRegional=regionKeys.flatMap(k=>regionalWorkshops[k]);
  const candidates=terminals.buildings.filter(r=>r.constructionKind==='building'&&!r.milestone&&!used.has(r.id)&&r.frontModel&&sizes[r.frontModel]);
  const pickCount=Math.min(6,candidates.length);
  for(let i=0;i<pickCount;i++){
    const row=candidates[i*2]??candidates[i];
    if(!row||used.has(row.id))continue;
    const [style,name]=allRegional[(hash(seed+':wh:'+i)+i*5)%allRegional.length];
    const size=sizes[style];
    if(!size)continue;
    row.workshopScale=Math.max(.88,Math.min(1.06,row.size[0]/size[0],row.size[2]/size[2]));
    row.workshopStyle=style;
    row.size=size.map(value=>value*row.workshopScale);
    row.name=row.name.replace(/[^·]+$/, ' '+name);
    used.add(row.id);
  }
}
export function chartWorkshops(survey,count,seed){
  const rng=random(hash(seed+'/quayside workshops')),occupied=[],rows=[],streets=[];
  const reserve=(x,z,r)=>occupied.push({x,z,r});
  for(const r of [...survey.items,...survey.upperStreet,...survey.terminals.buildings]){
    if(!r.size||r.hull||r.position[1]<0)continue;
    reserve(r.position[0],r.position[2],Math.hypot(r.size[0],r.size[2])/2+.55);
  }
  // Keep the pilot garden and signal court open, including their planted edges.
  for(const [x,z,w,d] of [[17,-47,16,9],[-43,-47,15,10]]){
    for(let i=-w;i<=w;i+=4)for(let j=-d;j<=d;j+=4){const p=survey.map(x+i,z+j);reserve(...p,2.9);}
  }
  const routes=survey.terminals.estates.map(e=>e.road);
  for(let w=0;w<6;w++){
    const t=.36+.27*rng(),phase=rng()*6;
    const road=Array.from({length:35},(_,i)=>survey.shore.upland(w,t+.052*Math.sin(i*.23+phase),i*2.6));
    streets.push({road,parcels:[],ward:w});
  }
  const segments=[...routes,...streets.map(s=>s.road)].flatMap(line=>line.slice(1).map((b,i)=>{
    const a=line[i],dx=b[0]-a[0],dz=b[1]-a[1];return {a,dx,dz,n:dx*dx+dz*dz};
  }));
  function clear(x,z,r){
    if(occupied.some(p=>Math.hypot(x-p.x,z-p.z)<p.r+r+.40))return false;
    return segments.every(({a,dx,dz,n})=>{
      const u=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/(n||1)));
      return Math.hypot(x-a[0]-dx*u,z-a[1]-dz*u)>r+1.57;
    });
  }
  for(let i=0;i<count;i++){
    let placed=false;
    for(let k=0;k<4500&&!placed;k++){
      const w=(i+(k<120?0:Math.floor(rng()*6)))%6,street=streets[w],choices=workshops[w];
      const type=k<280?i%5<2?0:1+i%2:1+i%2;
      const [key,name,width,depth]=choices[type],size=width?[width,6,depth]:sizes[key],r=Math.hypot(size[0],size[2])/2+.8;
      const j=2+Math.floor(rng()*(street.road.length-3)),a=street.road[j],b=street.road[j+1],u=rng();
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),offset=(rng()<.5?-1:1)*(r+2.2+rng()*4.5);
      const x=a[0]+dx*u+dz/len*offset,z=a[1]+dz*u-dx/len*offset;
      if(!clear(x,z,r))continue;
      if(survey.geography.family===2&&survey.shore.river.some(bank=>{
        for(let t=0;t<200;t+=2){const p=bank(t);if(Math.hypot(x-p[0],z-p[1])<r+4)return true;}
        return false;
      }))continue;
      const row={id:219+survey.terminals.buildings.length,position:[x,1.4,z],size,landward:true,frontModel:key,
        heading:Math.atan2(-dz*Math.sign(offset),dx*Math.sign(offset))*180/Math.PI,
        ward:w,name,group:'港务工场',constructionKind:type===0?'building':key==='grainSacks'||key==='mastBundle'||key==='silkChests'||key==='clothBolts'?'goods':'equipment',
        detail:survey.wards[w][0]+' · '+name};
      reserve(x,z,r);rows.push(row);street.parcels.push(row);street.end=Math.max(street.end??0,j+2);
      survey.terminals.buildings.push(row);placed=true;
    }
    if(!placed)throw Error('港务街用地不足 '+seed+'/'+i);
  }
  survey.terminals.workshopStreets=streets.map(s=>({...s,road:s.road.slice(0,s.end)})).filter(s=>s.parcels.length);
  return rows;
}
