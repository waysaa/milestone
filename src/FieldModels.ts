import {Sculpt} from './art.ts';
import {pointInside} from './footprints.ts';
import {random} from './random.ts';
import {groundHeight} from './terrain.ts';
import type {WorldElement} from './world.ts';
export function fieldGeometry(e:WorldElement,seed:number){
 const b=new Sculpt(),r=random(e.variant+593),wet=['rice','lotus'].includes(e.kind),poly=e.boundary,base=groundHeight(e.x,e.z,seed),c=Math.cos(e.rotation),s=Math.sin(e.rotation);
 const y=(x:number,z:number)=>groundHeight(e.x+x*c+z*s,e.z-x*s+z*c,seed)-base+.006;
 b.surface(poly.map(p=>[p.x,y(p.x,p.z),p.z]),wet?'#82aaa0':e.kind==='herbs'?'#a59878':'#a18c6b');
 // A feathered, broken verge: soil, grass and stones blend into the surrounding land.
 poly.forEach((p,i)=>{const q=poly[(i+1)%poly.length];if(wet){b.beam([p.x,y(p.x,p.z)+.035,p.z],[q.x,y(q.x,q.z)+.035,q.z],.045,'#b2a47c');}else if(i%3===0){b.rock('#ad9d7a',[p.x,y(p.x,p.z),p.z],[.17,.016,.11]);}if(i%4===0)b.rock('#b7b6a0',[p.x*1.03,y(p.x,p.z)+.015,p.z*1.03],[.055,.035,.06]);});
 if(e.kind==='gourd'){
  const trellisStart=b.parts.length;let fit=1;const corners=[[-.69,-.64],[0,-.64],[.69,-.64],[.69,0],[.69,.64],[0,.64],[-.69,.64],[-.69,0]];while(fit>.2&&!corners.every(([x,z])=>pointInside({x:x*fit,z:z*fit},poly)))fit*=.9;
  for(const z of[-.5,.5]){b.beam([-.65,0,z],[-.45,1.2,z],.025).beam([.65,0,z],[.45,1.2,z],.025).beam([-.5,1.2,z],[.5,1.2,z],.03);}
  for(let i=0;i<6;i++){const x=(i-2.5)*.16;b.beam([x,1.15,-.6],[x,1.15,.6],.013);for(let j=0;j<3;j++){const z=(j-1)*.4;b.leaf(x,1.19,z,.16,'#849e5d',r()*6);if((i+j)%3===0){b.ball('#b3af70',[x,.85,z],[.065,.16,.07]);b.ball('#b5ad6e',[x,.72,z],[.1,.1,.1]);}}}for(const g of b.parts.slice(trellisStart)){g.scale(fit,1,fit);const p=g.getAttribute('position');for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+y(p.getX(i),p.getZ(i)));}return b.finish();
 }
 const extent=Math.max(...poly.map(p=>Math.hypot(p.x,p.z))),spacing=['rice','millet','wheat','flax','hemp'].includes(e.kind)?.19:.29;
 for(let row=-extent;row<=extent;row+=spacing){for(let col=-extent;col<=extent;col+=spacing){
  const bend=(e.shape==='contour'||e.shape==='ribbon'?.17*Math.sin(col*1.3):0),x=col+(r()-.5)*(e.kind==='vegetables'?.19:.06),z=row+bend+(r()-.5)*(e.kind==='vegetables'?.15:.04);
  if(!pointInside({x:x*1.1,z:z*1.1},poly)||r()<.06||(e.variant%7===0&&col>extent*.45&&row>0))continue;
  const h=y(x,z),v=e.kind;
  if(v==='rice'||v==='millet'||v==='wheat'){
   for(let j=0;j<2;j++){const xx=x+j*.035,height=(v==='millet'?.46:v==='wheat'?.48:.36)*(.85+r()*.3),green=v==='rice'?'#90a95f':v==='millet'?'#a7ac68':'#b6b275';
    b.log(green,[xx,h+height/2,z],[.008,height,.008],[0,0,(r()-.5)*.16],3);
    b.leaf(xx-.03,h+height*.45,z,.1,green,.8,3);
    if(v==='millet')b.ball('#c4b176',[xx+.025,h+height,z],[.032,.085,.026],3);
    else if(v==='wheat'){for(let k=0;k<4;k++)b.rock('#d2bd84',[xx+(k%2?-.016:.016),h+height+k*.021,z],[.022,.026,.014],[0,0,k%2?.4:-.4],3);}
    else{b.rock('#b6be74',[xx+.015,h+height,z],[.018,.05,.018],[0,0,-.3],3);}
   }
  }else if(v==='flax'||v==='herbs'){
   const height=.22+r()*.16;b.log('#8d9f74',[x,h+height/2,z],[.009,height,.009],undefined,3);for(let k=0;k<3;k++)b.leaf(x,h+height*.35+k*.06,z,.065,'#91a47c',k*2,3);
   for(let k=0;k<5;k++){const a=k/5*6.28;b.ball(v==='flax'?'#b0bad0':'#c9b8c6',[x+Math.cos(a)*.035,h+height,z+Math.sin(a)*.035],[.03,.014,.025],4);}
  }else if(v==='hemp'){
   b.log('#8d9a67',[x,h+.24,z],[.009,.48,.009],undefined,3);for(let j=0;j<3;j++)for(let k=0;k<5;k++)b.leaf(x+Math.cos(k*1.25)*.045,h+.12+j*.12,z+Math.sin(k*1.25)*.045,.1,'#819861',k*1.25,3);
  }else if(v==='taro'){
   for(let k=0;k<3;k++){const a=k*2.1,xx=x+Math.cos(a)*.08,zz=z+Math.sin(a)*.08;b.log('#8f9f73',[xx,h+.14,zz],[.012,.28,.012],undefined,3);b.rock('#7d9e71',[xx,h+.3,zz],[.13,.045,.16],[.2,a,.3],3);}
  }else if(v==='lotus'){
   b.log('#8aa783',[x,h+.025,z],[.12,.008,.12],undefined,3);if(r()<.23){for(let k=0;k<6;k++)b.rock('#d0afa8',[x+Math.cos(k)*.035,h+.12,z+Math.sin(k)*.035],[.04,.075,.025],[0,k,.3],4);}
  }else{
   const type=e.variant%4;if(type===2){b.ball('#c99c57',[x,h+.09,z],[.115,.09,.1]);b.leaf(x+.08,h+.1,z,.14,'#7f995e',r()*6);}
   else if(type===1){for(let k=0;k<4;k++)b.leaf(x,h+.06+k*.025,z,.12-k*.015,k%2?'#9aad77':'#809960',k*1.7);}
   else if(type===3){b.beam([x,h,z],[x,h+.4,z],.009);for(let k=0;k<4;k++)b.leaf(x+(k%2?-.04:.04),h+.1+k*.08,z,.09,'#849e69',k*2);}
   else{b.ball('#d4bf9b',[x,h+.035,z],[.04,.05,.04]);for(let k=0;k<4;k++)b.rock('#7f9b66',[x+(k-1.5)*.024,h+.14,z],[.025,.1,.025],[0,k,(k-1.5)*.3],3);}
  }
 }}return b.finish();
}
