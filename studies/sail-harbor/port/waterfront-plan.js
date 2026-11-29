import {CatmullRomCurve3, Vector3} from 'three';
import {hash, random, shuffled} from '../../../src/random.ts';
import sizes from './waterfront-sizes.json' with {type:'json'};
import {chartPortYards} from './waterfront-yards.js';
import {approachSections} from './quay-approach.js';
import {nearCapeDock} from './cape-docks.js';

// Four stretches of waterfront, each comprised of separate working berths.
// The three cargoes also select the buildings, lifting equipment and shipboard load.
const fronts = {
  exchange: {
    name:'外贸转运岸',side:0, group:'商港转运', deck:'exchangeQuay', deckName:'保税石驳岸',
    trades:{
      spars:[['长材锯解场','sawHall','架锯吊棚'],['木排交易埠','logHouse','通风木材行栈'],['北洋桅木埠','sparLoft','通长龙门选桅廊'],['木板收发埠','bondHall','海关封验仓']],
      bales:[['印花布行','printHall','印花长案工场'],['靛布交易埠','dyeHouse','露井染坊'],['丝缎转关埠','silkLoft','挑梁丝绸栈'],['帆布出口埠','clothHouse','坡顶验布行'],['呢绒验税埠','sealHall','呢绒封验石楼'],['远洋布驳埠','clothArcade','彩布拱廊']],
      casks:[['水手口粮埠','biscuitHall','船饼拱炉房'],['盐鱼交收场','fishHouse','鱼干风棚'],['舰队酒埠','bondHall','海关封验仓'],['食油转运场','oilHall','陶罐油栈']],
    },
    machines:[['wheelScale','踏轮升货架'],['wharfPress','木螺杆压床'],['weighHouse','悬盘检衡台'],['tollBooth','封签交收亭']],
    tools:[['handcart','秤货双轮车'],['measure','量材架尺'],['pallet','打包绑扎台'],['cleatRack','绞索柱群']],
    vessel:['cargoLighter','宽舱转运驳'],
  },
  shipyard: {
    name:'海湾修造坞',side:0,group:'船坞修造',deck:'slipQuay',deckName:'修船桩基坞坪',
    yards:[['肋骨放样坞','mouldLoft','高窗船样阁'],['艉部整修坞','sternShop','舰艉雕作间'],['桅杆组装坞','sparGantry','桅杆吊装门架'],['船板热弯坞','steamShed','弯板蒸木棚'],['整艘坞修场','keelHall','龙骨起拔门架'],['帆舰合拢坞','ribShop','大船肋材棚']],
    machines:[['keelCradle','半成船肋胎架'],['pitchOven','沥青熬制炉'],['sawPit','船板地坑锯'],['mastTripod','小艇起重三脚架']],
    tools:[['trestle','船肋曲样床'],['chainTable','滑车穿索台'],['adzeBench','凿桨工作台'],['timberJack','龙骨支顶架']],
    vessel:['repairHoy','搭架修缮艇'],
  },
  fleet: {
    name:'舰队整备岸',side:1,group:'舰队港务',deck:'fleetQuay',deckName:'舰队石砌长埠',
    yards:[['司旗队泊地','flagTower','舰队信号楼'],['舰队索具埠','ropeGallery','索具晾挂廊'],['备帆整装埠','sailHouse','双坡舰帆库'],['护航值更埠','guardHall','拱门值更所'],['远洋巡航埠','dispatchHall','舰队航令楼'],['主力帆舰泊地','marinerHall','水手整备廊']],
    machines:[['mastSheer','高桅人字吊'],['chainCapstan','双轴起锚机'],['signalTree','多桁舰队旗杆'],['sailHorse','挂帆检验架']],
    tools:[['chartDesk','防雨罗盘台'],['ropeTubs','浸索槽'],['anchorBed','备用锚床'],['flagLocker','信旗领取架']],
    vessel:['dispatchCutter','双桅联络艇'],
  },
  supply: {
    name:'外港补给埠',side:1,group:'船队补给',deck:'supplyQuay',deckName:'给养潮汐栈',
    yards:[['淡水趸埠','pumpTower','高架淡水塔'],['船饼给养埠','victualOven','双烟筒船饼房'],['鱼盐补给港','saltHall','通风腌藏房'],['领航锚地','pilotHouse','领航瞭望所']],
    machines:[['chainPump','链斗提水机'],['cooperFrame','箍桶立架'],['slingFrame','吊桶分装架'],['beaconCage','透光引航灯笼']],
    tools:[['waterTrough','船用注水槽'],['fishFlake','鱼干晒架'],['saltBins','盐粮分仓柜'],['cresset','夜泊火盆标']],
    vessel:['waterTender','弧篷给养船'],
  },
};

const loads={
  spars:[['mastBundle','桅杆捆架'],['plankStack','分尺船板'],['logRaft','待运木排']],
  bales:[['linenBales','压扎亚麻包'],['clothBolts','装运色布卷'],['silkChests','封记丝绸箱']],
  casks:[['waterButts','备运水桶'],['jarCrates','陶罐货架'],['grainSacks','帆布粮袋']],
};
const dayMarks=[['daymark','镂空航标'],['bellFrame','雾钟架'],['rangeLamp','归航对标灯'],['tideGauge','潮窗水尺']];

// Fixed dimensions come from the authored meshes, including sail yards and
// bowsprits. Add the surveyed trestle separately to each quay's bounding box.
function quaySize(key,access){
  const [x,y,z,u,v,w]=sizes[key],min=[x,z],max=[u,w];
  for(const {left,right} of approachSections(key,access))for(const [px,pz] of [left,right]){
    min[0]=Math.min(min[0],px);max[0]=Math.max(max[0],px);
    min[1]=Math.min(min[1],pz);max[1]=Math.max(max[1],pz);
  }
  return [max[0]-min[0],Math.max(v,1.56)-Math.min(y,key==='fleetQuay'?-.935:-.7),max[1]-min[1]];
}

function trafficFence(items){
  const stations=new Map();
  for(const ship of items.filter(r=>r.route)){
    if(stations.has(ship.service))continue;
    const sisters=items.filter(r=>r.service===ship.service),lead=items.find(r=>r.id===ship.service);
    const clearance=Math.max(...sisters.map(r=>r.length*.61+Math.hypot(...(r.formation??[0,0]))))+1.8;
    const points=[];
    for(const path of [lead.route,lead.approach]){
      const curve=new CatmullRomCurve3(path.map(([x,z])=>new Vector3(x,0,z)),false,'centripetal');
      points.push(...curve.getSpacedPoints(Math.ceil(curve.getLength()/2)).filter(p=>p.z<210));
    }
    stations.set(ship.service,{points,clearance});
  }
  return [...stations.values()];
}

function surveyStation(edge,t,side,coast,traffic,used,projection){
  const a=edge(t-4),b=edge(t+4),center=edge(t);
  const heading=Math.atan2((b[1]-a[1])*(side?1:-1),(b[0]-a[0])*(side?1:-1));
  const c=Math.cos(heading),s=Math.sin(heading);
  for(const reach of [projection,projection+3,projection+7,projection+11]){
    const x=center[0]-s*reach,z=center[1]+c*reach;
    const at=(u,v)=>[x+c*u-s*v,z+s*u+c*v];
    const local=(px,pz)=>[(px-x)*c+(pz-z)*s,-(px-x)*s+(pz-z)*c];
    const bounds=[-10.1,11.1,-6,14];
    let clear=true;
    for(let i=0;i<=11&&clear;i++){
      const u=bounds[0]+i*(bounds[1]-bounds[0])/11;
      for(let j=0;j<=10&&clear;j++){
        const v=bounds[2]+j*(bounds[3]-bounds[2])/10;
        const [px,pz]=at(u,v);
        if(pz<coast(px)+.3||nearCapeDock(used,px,pz,1.6))clear=false;
      }
    }
    if(!clear)continue;
    if(traffic.some(({points,clearance})=>points.some(p=>{
      if(Math.abs(p.x-x)>24+clearance||Math.abs(p.z-z)>24+clearance)return false;
      const [u,v]=local(p.x,p.z);
      return Math.hypot(Math.max(0,-10-u,u-10),Math.max(0,-6-v,v-14))<clearance;
    })))continue;
    return {at,local,heading:-heading*180/Math.PI,reach,bounds,berths:[]};
  }
  return null;
}

export function chartWaterfronts(shore,items,terminals,trade,seed,islands){
  // Fix the natural coast and existing fleet first. A newly charted pier
  // cannot erase a skerry or push the first generation of ships out to sea.
  terminals.basins=[...terminals.basins];
  function obstruction(x,z,c,s,halfLength,halfBeam){
    return {local:(px,pz)=>[(px-x)*c+(pz-z)*s,-(px-x)*s+(pz-z)*c],
      bounds:[-halfLength,halfLength,-halfBeam,halfBeam]};
  }
  const occupied=[...terminals.basins,...islands.map(i=>obstruction(i.x,i.z,i.c,i.s,i.rx+1,i.rz+1))];
  for(const r of items.filter(r=>r.hull&&!r.route&&!r.mooring)){
    const a=-r.heading*Math.PI/180;
    occupied.push(obstruction(r.position[0],r.position[2],Math.cos(a),Math.sin(a),r.length*.60+1,r.beam*.58+1));
  }
  const traffic=trafficFence(items);
  const marks=shuffled(dayMarks,hash(seed+'/harbor marks')),frontsBuilt=[];
  const order=[['exchange','shipyard'],['fleet','supply']].flatMap((pair,index)=>
    shuffled(pair,hash(seed+'/outer cape/'+index)));
  const cargo=trade.freight;
  const primary={spars:'shipyard',bales:'exchange',casks:'fleet'}[cargo];
  const quotas={spars:{shipyard:6,exchange:4,fleet:3,supply:3},bales:{exchange:6,fleet:4,shipyard:3,supply:3},casks:{fleet:6,supply:4,shipyard:3,exchange:3}}[cargo];
  for(const kind of order){
    const design=fronts[kind],side=design.side,ward=side?5:0;
    const rand=random(hash(seed+'/waterfront/'+kind)),edge=shore.outside[side];
    const yards=shuffled(design.trades?.[cargo]??design.yards,hash(seed+'/specialists/'+kind)).slice(0,quotas[kind]);
    const front={key:kind,name:design.name,stations:[],primary:kind===primary};
    // Head-of-bay wharves face back out to sea. The outer flank of a steep
    // cove would send their piers sideways, leaving the basin itself empty.
    const headTrader=side===(primary==='fleet'?1:0)?primary:(side?'supply':'shipyard');
    const stationsAt=Array.from({length:32},(_,n)=>20+2.8*n);
    const head=stationsAt.reduce((best,t)=>{
      const score=k=>edge(k)[1]+Math.abs(edge(k+2)[1]-edge(k-2)[1])*.48;
      return score(t)<score(best)?t:best;
    });
    const targetAt=kind===headTrader?head:17;
    frontsBuilt.push(front);
    for(const [j,[address,main,building]] of yards.entries()){
      const reach=7.1+rand()*3.6;
      let station;
      if(j){
        // Survey a basin in depth, then its flanking arm. Try alternative
        // branches when the primary approach, a natural spit or an anchored
        // hull occupies the preferred station.
        const root=front.stations[0],toward=side?1:-1;
        const outlines={
          exchange:[[0,0],[-8,29],[7,57],[23,27],[30,57],[17,85]],
          shipyard:[[0,0],[13,27],[-9,52],[-16,26],[13,54],[-1,81]],
          fleet:[[0,0],[0,29],[-3,58],[1,88],[24,57],[25,88]],
          supply:[[0,0],[9,28],[0,56],[-22,28]],
        };
        const [u,v]=outlines[kind][j],home=root.at(0,0);
        const goal=[home[0]+u*toward,home[1]+v*1.24];
        const choices=[];
        for(const origin of front.stations){
          const [ox,oz]=origin.at(0,0);
          for(const offset of [-25,-12,0,12,25]){
            for(const yaw of [0,-.32,.32]){
              const aim=[ox+offset-26*Math.sin(yaw),oz+7+26*Math.cos(yaw)];
              const distance=Math.hypot(aim[0]-goal[0],aim[1]-goal[1]);
              choices.push({origin,offset,yaw,score:distance+.20*Math.abs(offset)+Math.abs(yaw)*3});
            }
          }
        }
        choices.sort((a,b)=>a.score-b.score);
        for(const {origin,offset,yaw} of choices){
          const [ox,oz]=origin.at(0,0);
          const extension=u=>[ox+offset+(side?u:-u)*Math.cos(yaw),oz+7+(side?u:-u)*Math.sin(yaw)];
          const candidate=surveyStation(extension,0,side,terminals.coast,traffic,occupied,23.4);
          if(!candidate)continue;
          const others=occupied.filter(d=>d!==origin);
          const preferred=origin.local(...candidate.at(0,0))[0]<0?-1:1;
          for(const sign of [preferred,-preferred]){
            const start=origin.at(sign*9.40,5.5);
            // Pass outside the parent's bowsprit if a second arm branches
            // off its starboard corner. Port and starboard arms can diverge.
            const lane=sign<0?-9.4:13.6;
            const near=origin.at(lane,5.5),swing=origin.at(lane,15.6);
            const enter=candidate.at(sign*8.45,-4.8);
            const joins=sign<0?[enter,swing,start]:[enter,swing,near,start];
            let connected=true;
            for(let k=1;k<joins.length&&connected;k++){
              const a=joins[k-1],b=joins[k],steps=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1]));
              for(let j=0;j<=steps&&connected;j++){
                const f=j/Math.max(1,steps),x=a[0]+(b[0]-a[0])*f,z=a[1]+(b[1]-a[1])*f;
                if(z<terminals.coast(x)||nearCapeDock(others,x,z,kind==='fleet'?3.0:2.1)||
                  traffic.some(line=>line.points.some(p=>Math.abs(p.x-x)<line.clearance+2.5&&Math.hypot(p.x-x,p.z-z)<line.clearance+2.5)))connected=false;
              }
            }
            if(!connected)continue;
            candidate.access=joins.map(([x,z])=>candidate.local(x,z));
            station=candidate;station.parent=origin;break;
          }
          if(station)break;
        }
      }
      if(!station){
        for(let distance=0;distance<490&&!station;distance+=3.5){
          const offsets=distance===0?[0]:[-distance,distance];
          for(const off of offsets){
            const t=targetAt+off;
            if(t<5||t>490)continue;
            station=surveyStation(edge,t,side,terminals.coast,traffic,occupied,reach);
            if(station)break;
          }
        }
        if(!station)throw Error('无法测得邻岸工位 '+address+' / '+seed);
        station.access=[[-5.8,-4.8],[-5.8,-station.reach-4.2]];
      }
      Object.assign(station,{name:address,ward,kind,rows:[],index:terminals.basins.length,front});
      front.stations.push(station);terminals.basins.push(station);occupied.push(station);
      for(let i=1;i<station.access.length;i++){
        const a=station.at(...station.access[i-1]),b=station.at(...station.access[i]);
        const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
        if(length<.01)continue;
        occupied.push(obstruction((a[0]+b[0])/2,(a[1]+b[1])/2,(b[0]-a[0])/length,(b[1]-a[1])/length,
          length*.5,kind==='fleet'?2.625:kind==='exchange'?1.86:1.34));
      }
      const root=station.parent?.coastalRoot??station;
      station.coastalRoot=root;
      station.branch=station.parent?station.parent.branch+1:0;
      station.berthIndex=root.tenants??0;root.tenants=station.berthIndex+1;
      station.shoreAnchor=root.at(0,-root.reach);
      station.landSite=root.at(0,-root.reach-10.6);
      station.landRows=[];
      const jobs=station.rows;
      const deckHeight=1.38;
      function add(pair,type,u,v,y=deckHeight,turn=0){
        const [model,title]=pair,[x,z]=station.at(u,v);
        const row={id:219+terminals.buildings.length,frontModel:model,constructionKind:type,
          name:address+' · '+title,ward,terminal:station.index,waterfront:kind,group:design.group,
          position:[x,y,z],heading:station.heading+turn,size:type==='dock'?quaySize(model,station.access):sizes[model],detail:design.name+' · '+address,
          requires:jobs.length?[jobs[0].id]:[]};
        terminals.buildings.push(row);jobs.push(row);return row;
      }
      function ashore(row,u,v){
        const [x,z]=root.at(u,-root.reach-v);
        row.position=[x,1.8,z];row.heading=root.heading;row.landward=true;station.landRows.push(row);return row;
      }
      const depotSide=rand()<.5?-1:1;
      station.deck=add([design.deck,design.deckName],'dock',0,0,0);
      station.deck.access=station.access;
      if(station.parent)station.deck.requires.push(station.parent.deck.id);
      station.main=add([main,building],'building',-4.8*depotSide,-2.1);
      const campus=[[-4.75,8.3],[4.65,8.3],[-4.75,17.9],[4.65,19.0],[-4.75,24.7],[4.65,25.9]][station.berthIndex];
      ashore(station.main,...campus);
      const machineOrder=shuffled(design.machines,hash(seed+'/machines/'+address));
      const tools=shuffled(design.tools,hash(seed+'/tools/'+address));
      const cargoFamily=kind==='shipyard'?'spars':kind==='supply'?'casks':cargo;
      const stocks=loads[cargoFamily];
      const stock=add(stocks[j%3],'goods',5.3*depotSide,-2.5);
      const machinery=add(machineOrder[0],'equipment',-.15,-2.5),bench=add(tools[0],'equipment',-8.25,1.35);
      if(!station.parent){
        ashore(stock,5.0,13.9);ashore(machinery,-5.0,12.5);ashore(bench,6.1,4.6);
      }
      add(stocks[(j+1)%3],'goods',8.15,1.44,deckHeight,90);
      const crane=add([['yardHoist','平衡臂卸货吊'],['rigSheer','竖桅剪架'],['fleetDavit','帆桁吊具'],['bucketHoist','吊桶辘轳']][['exchange','shipyard','fleet','supply'].indexOf(kind)],'equipment',1.9,4.3);
      const slipFrames=[['ashFrames','合拢中的船肋骨架'],['plankedHull','蒙板中的深舱船体'],['careeningHull','侧倾检底船体']];
      add(kind==='shipyard'?slipFrames[j%3]:machineOrder[1],'equipment',-4.75,kind==='shipyard'?1.56:2.25);
      add(tools[1],'equipment',5.35,1.63);
      add(['warpDrum','移船绞缆鼓'],'equipment',-8.1,4.8);
      add(marks[j%marks.length],'equipment',8.65,5.1);
      add(stocks[(j+2)%3],'goods',kind==='shipyard'?-8.40:-4.45,kind==='shipyard'?-2:4.85);
      const commissioned=kind===primary&&j%2===0;
      const large={exchange:['indiaman','高艉远洋布商船'],shipyard:['mastFluyt','双桅木材运输船'],fleet:['escortGalleon','三桅远洋护航舰']}[kind];
      const craft=add(commissioned?large:design.vessel,'vessel',1.9,commissioned?9.72:9.25,.12);
      craft.length=craft.size[0];craft.beam=craft.size[2];station.berths.push(craft);
      craft.requires.push(crane.id);
      const painter=add(['landingStairs','靠艇登船梯'],'equipment',-1.3,5.40);
      painter.requires.push(craft.id);
      add(['buoy','进泊浮筒标'],'equipment',-7.9,11.8,.02);
      if(rand()<.67)add(['handPump','甲板抽水唧筒'],'equipment',5.3,4.75);
      Object.assign(station,{crane,craft,stock,freight:cargoFamily});
      station.main.milestone=j===0;
      if(j===2&&(kind==='shipyard'||kind==='exchange'))craft.milestone=true;
    }
  }
  terminals.waterfronts=frontsBuilt;
  chartPortYards(terminals,seed,shore);
}

export function waterfrontConstruction(lots,terminals,seed){
  if(!terminals.waterfronts)return lots;
  const queue=[];
  const fronts=shuffled(terminals.waterfronts,hash(seed+'/port growth'));
  // Commission consecutive berths as working units. Overlap work on one berth
  // per cape before surveying the next pair; the launch at the end stays last.
  for(let wave=0;wave<Math.max(...fronts.map(f=>f.stations.length));wave++){
    for(let pass=0;pass<3;pass++){
      for(const front of fronts){
        const station=front.stations[wave];
        if(!station)continue;
        const from=[0,4,9][pass],to=[4,9,station.rows.length][pass];
        for(const r of station.rows.slice(from,to))queue.push({name:r.name,members:[r.id],ward:r.ward,
          x:r.position[0],z:r.position[2],constructionKind:r.constructionKind,milestone:r.milestone===true});
      }
    }
  }
  const result=lots.slice(0,12),remaining=lots.slice(12,-1);
  let index=0;
  for(const [n,original] of remaining.entries()){
    result.push(original);
    const end=Math.floor((n+1)/remaining.length*queue.length);
    while(index<end)result.push(queue[index++]);
  }
  return [...result,lots.at(-1)];
}
