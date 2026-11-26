import * as T from 'three';
import {avenues,streets,portAvenues,portStreets,boulevard,railZ} from './island-plan.js';
import {tree} from './planting.js';
import {southConnections,sidewalks,southernStreets} from './south-bay.js';
import {vec} from './mesh.js';

const asphalt='#546267',edge='#cfceae',paint='#f5ebc7';
const unit=new T.BoxGeometry(1,1,1);
export const stops=[{x:-99,name:'海心中央'},{x:68,name:'湖畔社区'},{x:230,name:'东湾智造园'}];
const railY=5.0;
const approach=[[-244,0],[-217,0],[-198,3.6],[-153,3.6],[-121,0],[-116,0],[121,0],[125,0],[143,4.1],[182,4.1],[198,0],[202,0],[259.2,0]];
export function deck(x){
  for(let i=1;i<approach.length;i++){
    const [a,ya]=approach[i-1],[b,yb]=approach[i];
    if(x>=a&&x<=b)return T.MathUtils.lerp(ya,yb,(x-a)/(b-a));
  }
  return 0;
}
function grid(m,xs,zs){
  const width=3.85;
  for(const x of xs)for(const z of zs){
    // Fill the inside sweep of a turning vehicle where two rectangular streets meet.
    m.box(x,z===boulevard?.068:.081,z,4.85,.13,z===boulevard?6.28:4.85,asphalt);
  }
  for(const x of xs)for(let k=1;k<zs.length;k++){
    const start=zs[k-1],end=zs[k];
    if(zs===streets&&(x===-15||x===19)&&start===-34)continue;
    const near=start+(start===boulevard?3.04:width/2),far=end-(end===boulevard?3.04:width/2);
    m.box(x,.09,(near+far)/2,width,.16,far-near,asphalt);
    for(let z=start+4;z<end-2.8;z+=5.1)m.box(x,.199,z,.10,.025,1.30,paint);
  }
  for(const z of zs){
    if(z===boulevard)continue;
    m.box((xs[0]+xs.at(-1))/2,.090,z,xs.at(-1)-xs[0]+width,.16,width,asphalt);
    for(let i=1;i<xs.length;i++)for(let x=xs[i-1]+3.7;x<xs[i]-2.8;x+=5.1)m.box(x,.184,z,1.45,.025,.11,paint);
  }
  for(let i=1;i<xs.length-1;i++)for(let j=1;j<zs.length-1;j++){
    const x=xs[i],z=zs[j];if(z===boulevard)continue;
    for(const dx of [-2.72,2.72]){
      for(let dz=-1.32;dz<1.4;dz+=.66)m.box(x+dx,.195,z+dz,.79,.03,.32,paint);
    }
    for(const dz of [-2.72,2.72]){
      if((x===-15||x===19)&&(z===0&&dz<0||z===-34&&dz>0))continue;
      for(let dx=-1.32;dx<1.4;dx+=.66)m.box(x+dx,.191,z+dz,.32,.03,.79,paint);
    }
  }
}
export function artery(mesh,section=()=>mesh){
  const part=x=>section(x< -116?"west":x>121&&x<202?"east":"island");
  for(let i=1;i<approach.length;i++){
    const [a,ya]=approach[i-1],[b,yb]=approach[i],y=(ya+yb)/2;
    const m=part((a+b)/2);if(!m)continue;
    const q=new T.Quaternion().setFromAxisAngle(vec(0,0,1),Math.atan2(yb-ya,b-a));
    const length=Math.hypot(b-a,yb-ya);
    for(const [h,width,color] of [[-.13,6.5,edge],[.055,6.08,asphalt],[.168,.22,'#eac779']]){
      m.instance(unit,(a+b)/2,y+h,boulevard,length,.18,width,color,0,q);
    }
    if(Math.max(ya,yb)>0)for(const side of [-1,1]){
      m.instance(unit,(a+b)/2,y+.57,boulevard+side*3.13,length,.61,.19,'#e7e1bc',0,q);
    }
  }
  for(let x=-242;x<257;x+=4.85)for(const s of [-1,1])part(x)?.box(x,deck(x)+.20,boulevard+s*1.56,2.2,.04,.11,paint);
  for(const x of [-178,152,175]){
    const m=part(x);
    for(const s of [-1,1]){
      const top=vec(x,17.5,boulevard+s*2.40);
      m.beam(vec(x,-1.3,boulevard+s*3.79),top,.74,'#e9ead6',.90);
      for(const dx of [-13,-8,-4,4,8,13])m.beam(top,vec(x+dx,deck(x+dx)+.57,boulevard+s*3.04),.092,'#f4efcc');
    }
    m.box(x,15.9,boulevard,.62,.71,5.27,'#dfe8d5');
  }
  for(let x=-111;x<115;x+=17){
    if(part(x)&&!avenues.some(a=>Math.abs(a-x)<4))tree(part(x),x,boulevard-4.9,.64);
  }
}
function station(m,x){
  for(const s of [-1,1]){
    const z=railZ+s*3.12;
    m.box(x,railY+.30,z,24,.75,2.3,'#bec7c5');m.box(x,railY+.70,z-s*.98,23.8,.08,.20,'#e5b265');
    for(const dx of [-9,-3,3,9])m.column(x+dx,railY+1.75,z+s*.58,.12,2.8,'#839a9f');
    m.box(x,railY+3.27,z,23.4,.29,3.1,'#ede7cd');m.box(x,railY+3.19,z+s*1.49,23.4,.33,.22,'#2c998b');
    m.box(x-7.5,2.7,z+s*.65,3,5.3,2.4,'#91adaf');
    for(let n=0;n<15;n++)m.box(x+10.9-n*.41,.19+(15-n)*.18,z+s*.05,.55,(15-n)*.36,1.4,'#b9c7c4');
  }
}
export function metro(m,platform=()=>m){
  const left=-117,right=251,center=(left+right)/2,length=right-left;
  m.box(center,railY-.50,railZ,length,.80,4.2,'#d3ded0');
  m.box(center,railY-.10,railZ,length,.19,3.96,'#8e9e96');
  for(const dz of [-2.02,2.02])m.box(center,railY+.06,railZ+dz,length,.46,.19,'#ede9cf');
  for(let x=left;x<right;x+=1.25)m.box(x,railY+.045,railZ,.23,.11,3.65,'#94988c');
  for(const dz of [-1.65,-.70,.70,1.65])m.box(center,railY+.145,railZ+dz,length,.15,.11,'#d5ded4');
  for(let x=left+3;x<right;x+=11){
    if([...avenues,...portAvenues].some(c=>Math.abs(c-x)<2.8))continue;
    m.box(x,1.3,railZ,1.07,railY+1.6,1.27,'#b7c7bb');m.box(x,railY-1.02,railZ,1.25,.60,3.85,'#d5dfd1');
  }
  stops.forEach(s=>station(platform(s),s.x));
}

export function infrastructure(m){
  for(const [xs,zs] of [[avenues,streets],[portAvenues,portStreets]]){
    grid(m,xs,zs);sidewalks(m,xs,zs);
  }
  southernStreets(m);artery(m);metro(m);southConnections(m);
}
const travel=[34,40],dwell=4;
export const trainCycle=2*(travel[0]+travel[1])+4*dwell;
export function metroPose(time){
  let t=T.MathUtils.euclideanModulo(time,trainCycle);
  for(const [a,b,duration] of [[0,1,travel[0]],[1,2,travel[1]],[2,1,travel[1]],[1,0,travel[0]]]){
    const direction=Math.sign(b-a);
    if(t<dwell)return {x:stops[a].x,direction};
    t-=dwell;
    if(t<duration){
      const u=t/duration,r=.13;
      const f=u<r?u*u/(2*r):u>1-r?1-r-(1-u)*(1-u)/(2*r):u-r/2;
      return {x:T.MathUtils.lerp(stops[a].x,stops[b].x,f/(1-r)),direction};
    }
    t-=duration;
  }
  return {x:stops[0].x,direction:1};
}
export const trainPosition=time=>metroPose(time).x;
