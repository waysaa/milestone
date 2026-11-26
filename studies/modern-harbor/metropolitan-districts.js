import {contains} from './coastal-survey.js';
import {avenues} from './island-plan.js';

export const towerNames={skyGate:'空中连廊双塔',gardenTower:'退台花园塔',exchangeTower:'钟冠交易大厦',
  chevron:'斜撑金融塔',lens:'弧面晶冠塔',drum:'圆筒海景塔',setback:'阶梯写字楼',helix:'扭转办公塔',
  sail:'风帆大厦',needle:'尖顶电讯塔',bundle:'束筒商务楼',lantern:'悬挑灯笼塔',terraces:'叠院公寓塔'};
const styles=[
  ['沿海花园住宅',['tiledVilla','pavilionHotel','terraceHotel'],['court','greenhouse']],
  ['砖砌工坊街区',['workshopLofts','mewsHouse','brickCourt'],['market','library']],
  ['滨海商住区',['oceanFlats','terraceHotel','midrise'],['gallery','aquaticCenter']],
  ['站前商街',['boulevardArcade','midrise','warehouseWedge'],['postHall','science']],
  ['庭院社区',['brickCourt','tiledVilla','mewsHouse'],['school','park']],
];
const compact=new Set(['tiledVilla','terraceHotel','mewsHouse','midrise','retail']);
export function metroDistricts(plan,random,target){
  const {blocks,lots,geography,home,family}=plan,pick=a=>a[Math.floor(random()*a.length)];
  function draw(a,count){const pool=[...a];return Array.from({length:count},()=>pool.splice(Math.floor(random()*pool.length),1)[0]);}
  const towers=draw(Object.keys(towerNames),4+Math.floor(random()*3));
  // Share the southern edge with the existing boulevard junctions.
  const {phase}=geography;
  const xs=[...avenues,155],zs=[-91];
  for(let i=0;i<13;i++){
    xs.unshift(xs[0]-Math.round(35+4*Math.cos(i*.84+phase)));
    zs.unshift(zs[0]-Math.round(35+4*Math.sin(i*.65-phase)));
  }
  const grid=[xs,zs],candidates=new Map();
  const key=(i,j)=>i+','+j;
  const selectedStyles=draw(styles,2),wardNames=selectedStyles.map(s=>s[0]);
  const centers=family===0?[[-290+random()*100,-210],[-70,-345]]:family===1?[[42,-248],[-290,-310]]:[[-180+random()*120,-325]];
  const spine=family===0?[-335,-210]:family===1?[-52,-350]:[-160,-285];
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
    const x=(xs[i]+xs[i+1])/2,z=(zs[j]+zs[j+1])/2;
    const w=xs[i+1]-xs[i],d=zs[j+1]-zs[j];
    if(![-1,1].every(s=>[-1,1].every(t=>contains(geography.shores[0],x+s*(w/2+2),z+t*(d/2+2)))))continue;
    if(geography.shores[0].some(p=>Math.abs(p.x-x)<=w/2+2&&Math.abs(p.z-z)<=d/2+2))continue;
    // The greenway follows low land between the northern wards. Leave
    // crossings at the two collector streets and the harbor approach.
    const ravine=-260+68*Math.sin(x/118+phase);
    if(Math.abs(z-ravine)<18&&i%7!==2&&i%7!==3)continue;
    const near=Math.hypot((x-spine[0])*.83,(z-spine[1])*1.1);
    candidates.set(key(i,j),{id:'borough-'+i+'-'+j,region:'borough',i,j,x,z,w,d,score:near+random()*39});
  }
  const root=[...candidates.values()].find(b=>b.i===14&&b.j===12);
  const queue=[root],seen=new Set([root.id]),districts=[];
  const desired=165+Math.floor(random()*11);
  while(queue.length&&districts.length<desired){
    queue.sort((a,b)=>b.score-a.score);
    const b=queue.pop();districts.push(b);
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const n=candidates.get(key(b.i+di,b.j+dj));
      if(n&&!seen.has(n.id)){seen.add(n.id);queue.push(n);}
    }
  }
  const coreCenters=centers.map(c=>districts.reduce((a,b)=>Math.hypot(b.x-c[0],b.z-c[1])<Math.hypot(a.x-c[0],a.z-c[1])?b:a));
  const distance=b=>Math.min(...coreCenters.map(c=>{
    const dx=c.x-b.x,dz=c.z-b.z;
    if(family===0)return Math.hypot(dx*.70,dz+.28*dx);
    if(family===1)return Math.hypot(dx*.83,dz-.20*dx);
    return Math.hypot(dx,1.15*dz);
  }));
  const highrise=new Set([...districts].sort((a,b)=>distance(a)-distance(b)).slice(0,12+family*3));
  const single=new Set(highrise);
  const publicBlocks=draw(districts.filter(b=>!single.has(b)),13);
  publicBlocks.forEach(b=>single.add(b));
  const counts=districts.map(b=>single.has(b)?1:2);
  let remaining=target-lots.length-counts.reduce((a,b)=>a+b,0);
  const divisible=draw(districts.filter(b=>!single.has(b)),districts.length-single.size);
  for(const limit of [3,4])for(const b of divisible){
    if(remaining<=0)break;
    counts[districts.indexOf(b)]=limit;remaining--;
  }
  if(remaining!==0)throw Error('Metropolitan lots exceed surveyed frontages');
  let tower=0;
  districts.forEach((b,index)=>{
    blocks.push(b);
    const count=counts[index],style=selectedStyles[b.x<-150+74*Math.sin(phase+b.z/116)?0:1];
    for(let n=0;n<count;n++){
      const variant=Math.floor(random()*32),local=style[1];
      let kind;
      if(highrise.has(b))kind=towers[tower++%towers.length];
      else if(single.has(b))kind=pick(style[2]);
      else kind=random()<.2?'retail':pick(local);
      // Full courtyard buildings occupy a half or quarter block, with
      // architecture fitted to that surveyed lot by the renderer.
      const w=count===1?b.w-7:b.w/2-4,d=count>2?b.d/2-4:b.d-7;
      const dx=count===1?0:(n%2?1:-1)*b.w/4;
      const dz=count<=2?0:(n<2?-1:1)*b.d/4;
      const rank=27+Math.hypot(b.x-home[0],b.z-home[1])*.26+random()*39+(highrise.has(b)?24:0);
      lots.push({id:b.id+'/'+n,kind,name:towerNames[kind]??plan.label(kind,variant),block:b,dx,dz,w,d,fit:!compact.has(kind),variant,rank});
    }
  });
  return {grid,towers,wardNames,centers:coreCenters};
}
