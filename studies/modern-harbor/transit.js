import * as T from 'three';
import {avenues,streets,portAvenues,portStreets,boulevard,railZ} from './island-plan.js';
import {tree} from './planting.js';
import {generator,vec} from './mesh.js';

const asphalt='#667273',edge='#cfceae',paint='#f5ebc7';
const rand=generator(2841),unit=new T.BoxGeometry(1,1,1);
export const stops=[{x:-99,name:'海心中央'},{x:68,name:'湖畔社区'},{x:230,name:'东湾智造园'}];
const railY=5.0;
const approach=[[-244,0],[-217,0],[-198,3.6],[-153,3.6],[-119,0],[121,0],[143,4.1],[182,4.1],[201,0],[257,0]];
function deck(x){
  for(let i=1;i<approach.length;i++){
    const [a,ya]=approach[i-1],[b,yb]=approach[i];
    if(x>=a&&x<=b)return T.MathUtils.lerp(ya,yb,(x-a)/(b-a));
  }
  return 0;
}
function grid(m,xs,zs){
  const width=3.85;
  for(const x of xs)for(let k=1;k<zs.length;k++){
    const start=zs[k-1],end=zs[k];
    if(xs===avenues&&(x===-15||x===19)&&start===-34)continue;
    m.box(x,.079,(start+end)/2,width,.15,end-start,asphalt);
    for(let z=start+4;z<end-2.8;z+=5.1)m.box(x,.163,z,.10,.025,1.30,paint);
  }
  for(const z of zs){
    if(z===boulevard)continue;
    m.box((xs[0]+xs.at(-1))/2,.090,z,xs.at(-1)-xs[0],.16,width,asphalt);
    for(let i=1;i<xs.length;i++)for(let x=xs[i-1]+3.7;x<xs[i]-2.8;x+=5.1)m.box(x,.184,z,1.45,.025,.11,paint);
  }
  for(let i=1;i<xs.length-1;i++)for(let j=1;j<zs.length-1;j++){
    const x=xs[i],z=zs[j];if(z===boulevard)continue;
    for(const dz of [-2.72,2.72]){
      if((x===-15||x===19)&&(z===0&&dz<0||z===-34&&dz>0))continue;
      for(let dx=-1.32;dx<1.4;dx+=.66)m.box(x+dx,.191,z+dz,.32,.03,.79,paint);
    }
  }
}
function artery(m){
  for(let i=1;i<approach.length;i++){
    const [a,ya]=approach[i-1],[b,yb]=approach[i],y=(ya+yb)/2;
    const q=new T.Quaternion().setFromAxisAngle(vec(0,0,1),Math.atan2(yb-ya,b-a));
    const length=Math.hypot(b-a,yb-ya);
    for(const [h,width,color] of [[-.13,6.5,edge],[.055,6.08,asphalt],[.168,.22,'#eac779']]){
      m.instance(unit,(a+b)/2,y+h,boulevard,length,.18,width,color,0,q);
    }
    if(Math.max(ya,yb)>0)for(const side of [-1,1]){
      m.instance(unit,(a+b)/2,y+.57,boulevard+side*3.13,length,.61,.19,'#e7e1bc',0,q);
    }
  }
  for(let x=-242;x<257;x+=4.85)for(const s of [-1,1])m.box(x,deck(x)+.20,boulevard+s*1.56,2.2,.04,.11,paint);
  for(const x of [-178,152,175]){
    for(const s of [-1,1]){
      const top=vec(x,17.5,boulevard+s*2.40);
      m.beam(vec(x,-1.3,boulevard+s*3.79),top,.74,'#e9ead6',.90);
      for(const dx of [-13,-8,-4,4,8,13])m.beam(top,vec(x+dx,deck(x+dx)+.57,boulevard+s*3.04),.092,'#f4efcc');
    }
    m.box(x,15.9,boulevard,.62,.71,5.27,'#dfe8d5');
  }
  for(let x=-111;x<115;x+=17){
    m.column(x,1.9,boulevard-3.59,.09,3.75,'#8faaa2');m.box(x,3.83,boulevard-3.21,.30,.20,.95,'#f0dfa9');
    if(!avenues.some(a=>Math.abs(a-x)<4))tree(m,x,boulevard-4.9,.64);
  }
}
function station(m,x){
  for(const s of [-1,1]){
    const z=railZ+s*3.12;
    m.box(x,railY+.30,z,24,.75,2.3,'#bec7c5');m.box(x,railY+.70,z-s*.98,23.8,.08,.20,'#e5b265');
    for(const dx of [-9,-3,3,9])m.column(x+dx,railY+1.75,z+s*.58,.12,2.8,'#839a9f');
    m.box(x,railY+3.27,z,23.4,.29,3.1,'#ede7cd');m.box(x,railY+3.19,z+s*1.49,23.4,.33,.22,'#2c998b');
    m.box(x-7.5,2.7,z+s*.65,3,5.3,2.4,'#91adaf');
    for(let n=0;n<15;n++)m.box(x+12+n*.41,.19+(15-n)*.18,z+s*.05,.55,(15-n)*.36,1.4,'#b9c7c4');
  }
}
function metro(m){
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
  stops.forEach(s=>station(m,s.x));
}

export function infrastructure(m){
  grid(m,avenues,streets);grid(m,portAvenues,portStreets);artery(m);metro(m);
}
function laneRoute(nodes,reverse){
  const pts=(reverse?[...nodes].reverse():nodes).map(([x,z])=>new T.Vector2(x,z));
  const curves=new T.CurvePath(),before=[],after=[];
  pts.forEach((p,i)=>{
    before.push(p.clone().addScaledVector(pts[(i+pts.length-1)%pts.length].clone().sub(p).normalize(),2.6));
    after.push(p.clone().addScaledVector(pts[(i+1)%pts.length].clone().sub(p).normalize(),2.6));
  });
  pts.forEach((p,i)=>{
    curves.add(new T.QuadraticBezierCurve(before[i],p,after[i]));
    curves.add(new T.LineCurve(after[i],before[(i+1)%pts.length]));
  });
  const length=curves.getLength();
  return {length,sample(distance){
    const t=(distance%length)/length,p=curves.getPoint(t),tangent=curves.getPoint((t+.0001)%1).sub(p).normalize();
    return vec(p.x-.86*tangent.y,.20+(Math.abs(p.y-boulevard)<2?deck(p.x):0),p.y+.86*tangent.x);
  }};
}
const carColors=['#d06a48','#ebebe0','#a5b7c0','#426c7a','#ebd4a7','#798a9c','#caac70','#88a69a'];
const travel=[34,40],dwell=4;
export const trainCycle=2*(travel[0]+travel[1])+4*dwell;
export function trainPosition(time){
    let t=(time%trainCycle+trainCycle)%trainCycle;
    for(const [a,b,duration] of [[0,1,travel[0]],[1,2,travel[1]],[2,1,travel[1]],[1,0,travel[0]]]){
      if(t<dwell)return stops[a].x;t-=dwell;
      if(t<duration){const u=t/duration,r=.13;
        const f=u<r?u*u/(2*r):u>1-r?1-r-(1-u)*(1-u)/(2*r):u-r/2;
        return T.MathUtils.lerp(stops[a].x,stops[b].x,f/(1-r));}
      t-=duration;
    }
    return stops[0].x;
  }

export function traffic(scene){
  const vehicles=[],parts=[],dummy=new T.Object3D(),world=new T.Matrix4(),c=new T.Color();
  const cube=unit;
  function addVehicle(sample,model){
    const id=vehicles.length;vehicles.push({sample,matrix:new T.Matrix4()});
    for(const [x,y,z,w,h,d,color] of model){
      dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
      parts.push({id,m:dummy.matrix.clone(),color});
    }
  }
  function car(kind,body){
    const length=kind===2?5.4:kind===1?4.7:2.85;
    const mesh=[[0,.34,0,1.22,.58,length,body],[0,.73,-.16,1.10,.52,length*(kind?.86:.57),'#496774'],[0,1.02,-.18,1.12,.12,length*(kind?.87:.58),body]];
    if(kind===2){mesh.push([0,1.04,-.63,1.45,1.37,3.8,'#cfbca3'],[0,1.35,1.65,1.26,.45,1.15,body]);}
    for(const s of [-1,1]){mesh.push([s*.39,.36,length*.504,.29,.16,.055,'#fff2c5'],[s*.39,.38,-length*.504,.26,.17,.05,'#dc7558']);}
    return mesh;
  }
  function fleet(route,count,speed,allowTrucks=false){
    for(let i=0;i<count;i++){
      const offset=(i+.16+rand()*.34)*route.length/count;
      const kind=i%8===1&&allowTrucks?2:i%11===3?1:0;
      addVehicle(time=>{const d=offset+time*speed,p=route.sample(d),q=route.sample(d+.3);return [p,Math.atan2(q.x-p.x,q.z-p.z)];},car(kind,kind===1?'#429e9a':carColors[i%8]));
    }
  }
  const crossIsland=[[-82,boulevard],[257,boulevard],[257,-91],[202,-91],[202,boulevard],[-116,boulevard],[-116,64],[-82,64]];
  const routes=[
    [crossIsland,26,5.4,true],
    [[[-116,-91],[121,-91],[121,boulevard],[-116,boulevard]],15,4.2,false],
    [[[-82,0],[88,0],[88,64],[-82,64]],14,3.7,false],
    [[[53,-34],[121,-34],[121,88],[53,88]],10,4.1,false],
    [[[202,-113],[257,-113],[257,-37],[202,-37]],8,3.5,true]
  ];
  for(const [nodes,count,speed,trucks] of routes)for(const reverse of [false,true]){
    fleet(laneRoute(nodes,reverse),count,speed,trucks);
  }
  // Each consist occupies its own running track. Arrival and departure have zero velocity.
  for(let line=0;line<2;line++)for(let carIndex=-1;carIndex<=1;carIndex++){
    const model=[[0,.65,0,1.76,1.12,6.7,'#e7e8d8'],[0,1.18,0,1.80,.58,6.5,'#365563'],[0,1.55,0,1.68,.22,6.45,'#f2e7ce'],[0,.59,0,1.8,.19,6.63,line?'#db8a59':'#39a392']];
    for(let j=-2;j<=2;j++)model.push([0,1.18,j*1.11,1.82,.64,.14,'#dde4d6']);
    addVehicle(t=>[vec(trainPosition(t+line*trainCycle*.51+16)+carIndex*6.98,railY+.26,railZ+(line?1.18:-1.18)),Math.PI/2],model);
  }
  const instances=new T.InstancedMesh(cube,new T.MeshStandardMaterial({roughness:.56}),parts.length);
  instances.frustumCulled=false;instances.receiveShadow=true;instances.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(instances);
  parts.forEach((p,i)=>instances.setColorAt(i,c.set(p.color)));
  return time=>{
    for(const v of vehicles){const [p,a]=v.sample(time);dummy.position.copy(p);dummy.rotation.set(0,a,0);dummy.scale.setScalar(1);dummy.updateMatrix();v.matrix.copy(dummy.matrix);}
    parts.forEach((p,i)=>instances.setMatrixAt(i,world.multiplyMatrices(vehicles[p.id].matrix,p.m)));instances.instanceMatrix.needsUpdate=true;
  };
}
