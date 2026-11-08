import {expansionGeometry} from './ExpansionModels.ts';
import * as THREE from 'three';
import {Sculpt,thatch,roundThatch,type V3} from './art.ts';
import {random} from './random.ts';
import {definition} from './catalog.ts';
import type {WorldElement} from './world.ts';
import {LIVING_MODEL_KINDS,livingPropGeometry} from './LivingModels.ts';
const wood='#9b805c',darkWood='#80694f',straw='#c6b58b';
function panel(b:Sculpt,a:V3,c:V3,height:number){for(let i=0;i<9;i++){const y=(i+.5)/9*height;b.beam([a[0],a[1]+y,a[2]],[c[0],c[1]+y,c[2]],.016,i%2?'#baa77f':'#a28d69');}for(let i=0;i<7;i++){const u=i/6,x=a[0]+(c[0]-a[0])*u,z=a[2]+(c[2]-a[2])*u;b.beam([x,a[1],z],[x,a[1]+height,z],.014,wood);}}
function floor(b:Sculpt,w:number,l:number,seed:number){const r=random(seed);for(let i=0;i<7;i++){const a=r()*6.28;b.rock('#b3a481',[Math.cos(a)*w*.45,.008,Math.sin(a)*l*.45],[.14+r()*.2,.012,.13+r()*.12]);}}
function shelter(b:Sculpt,e:WorldElement){
 const kind=e.variant%6,m=e.model,r=random(e.variant+e.model*353),w=[1.52,1.6,1.5,1.7,2.05,1.65][kind]*(1+(m-1)*.08),l=[1.5,1.4,1.5,1.65,2.25,1.3][kind]*(1+(m-1)*.1),h=[1.2,1.58,1.42,.82,1.6,1.25][kind]*(1+(m-1)*.06);
 floor(b,w,l,e.variant);
 if(kind===0){
  const a:V3=[-w/2,.08,-l/2],c:V3=[w/2,.08,-l/2],d:V3=[w/2,h,l/2],f:V3=[-w/2,h,l/2];
  for(let i=0;i<16;i++){const u=i/16,v=(i+1)/16,x=(u-.5)*w,xx=(v-.5)*w,col=['#b3ae7d','#c5bb8b','#aaac77'][i%3];b.triangle([x,.1,-l*.52],[xx,.1,-l*.52],[xx,h,l*.52],col).triangle([x,.1,-l*.52],[xx,h,l*.52],[x,h,l*.52],col);}
  for(const x of[-w*.46,w*.46]){b.beam([x,0,l*.43],[x,h+.1,l*.43],.045).beam([x,0,-l*.5],[x,h+.12,l*.5],.026);}
  b.beam([-w*.55,h,l*.43],[w*.55,h,l*.43],.05);if(m!==1)panel(b,[-w*.45,.05,-l*.35],[-w*.45,.05,l*.4],h*.55);
 }else if(kind===1){
  // Sewn hide dome: lower and broader than a tipi, with an open, framed entrance.
  const segments=16,rings=4;
  for(let j=0;j<rings;j++)for(let i=0;i<segments;i++){const a=i/segments*6.28,n=(i+1)/segments*6.28;if(i>=3&&i<=5&&j<2)continue;
   const p=(angle:number,ring:number):V3=>{const t=ring/rings*Math.PI/2;return[Math.cos(angle)*Math.cos(t)*w*.52,Math.sin(t)*h,Math.sin(angle)*Math.cos(t)*l*.52];};const a1=p(a,j),a2=p(n,j),a3=p(a,j+1),a4=p(n,j+1),col=['#c2a68b','#bca084','#cab294','#b59b80'][(i+j+m)%4];b.triangle(a1,a3,a4,col).triangle(a1,a4,a2,col);
  }
  for(let i=0;i<8;i++){const a=i/8*6.28;b.beam([Math.cos(a)*w*.55,0,Math.sin(a)*l*.55],[Math.cos(a)*.15,h+.1,Math.sin(a)*.12],.023,darkWood);}
  b.beam([-.25,0,l*.45],[-.2,.65,l*.44],.035).beam([.25,0,l*.45],[.2,.65,l*.44],.035);b.rock('#594d3d',[0,.23,l*.4],[.2,.3,.025]);
 }else if(kind===2){
  b.log('#ad9b72',[0,.3,0],[w*.38,.6,l*.38]);for(let i=0;i<20;i++){const a=i/20*6.28;b.beam([Math.cos(a)*w*.385,0,Math.sin(a)*l*.385],[Math.cos(a)*w*.38,.68,Math.sin(a)*l*.38],.018,i%2?'#b6a77e':'#9d906c');}
  roundThatch(b,w*.56,h,.55,e.variant);b.box('#544c3a',[0,.25,l*.4],[.28,.48,.035]);b.beam([-.18,0,l*.42],[-.18,.53,l*.42],.03).beam([.18,0,l*.42],[.18,.53,l*.42],.03);
 }else if(kind===3){
  b.ball('#9a9875',[0,.12,-.08],[w*.54,.62,l*.5]);b.ball('#a3aa80',[-.1,.32,-.16],[w*.42,.44,l*.4]);b.rock('#ad9d7b',[0,.1,l*.37],[.41,.3,.35]);b.box('#504a39',[0,.22,l*.54],[.32,.4,.035]);
  b.beam([-.23,0,l*.57],[-.23,.46,l*.54],.05).beam([.23,0,l*.57],[.23,.46,l*.54],.05).beam([-.27,.47,l*.54],[.27,.46,l*.54],.055);
  for(let i=0;i<17;i++)b.rock(i%2?'#9aa574':'#adad81',[(r()-.5)*w*.8,.66+r()*.04,(r()-.5)*l*.55-.15],[.11,.025,.08],undefined,1);
 }else if(kind===4){
  for(const x of[-w*.39,w*.39])for(const z of[-l*.42,0,l*.42])b.beam([x,0,z],[x,h*.6,z],.045);
  thatch(b,w*1.08,l*1.08,h,.55,e.variant);
  for(const x of[-w*.39,w*.39])panel(b,[x,.02,-l*.4],[x,.02,l*.35],.55);
  panel(b,[-w*.38,.02,-l*.4],[w*.38,.02,-l*.4],.65);b.rock('#594e3a',[0,.06,l*.39],[.38,.04,.25]);
 }else{
  // Bent saplings form a half-round wind shelter, with the woven wall offset from its opening.
  for(let i=0;i<8;i++){const a=Math.PI*.05+i/7*Math.PI*.9,p:V3=[Math.cos(a)*w*.52,0,-Math.sin(a)*l*.5];b.beam(p,[p[0]*.7,h*.65,p[2]*.65],.025).beam([p[0]*.7,h*.65,p[2]*.65],[0,h,.06],.023);}
  roundThatch(b,w*.55,h,.34,e.variant);panel(b,[-w*.43,.02,-l*.25],[w*.43,.02,-l*.25],.5);b.rock('#c6b690',[0,.025,.2],[.48,.025,.31]);
 }
 b.jar(w*.47,l*.35,.65);for(let i=0;i<3;i++)b.log(i%2?wood:darkWood,[w*.48,.05+i*.055,-l*.23],[.04,.36,.04],[Math.PI/2,.1,.05]);
 if(m===2)b.basket(-w*.48,l*.2,.8);else if(m===1)b.rock('#b8b7a0',[-w*.5,.06,.3],[.15,.075,.13]);
}
function hut(b:Sculpt,e:WorldElement){
 const k=e.kind,r=random(e.variant),w=k==='meetingHouse'?2.35:k==='kitchen'?1.9:1.7,l=k==='meetingHouse'?2.6:1.65,h=k==='granary'?1.8:k==='kilnHut'?1.5:1.55;
 floor(b,w,l,e.variant);
 if(k==='granary'){
  for(const x of[-.52,.52])for(const z of[-.48,.48]){b.beam([x,0,z],[x,1.1,z],.055);b.rock('#b7b5a2',[x,.55,z],[.17,.055,.16]);}
  b.box('#ac9369',[0,.92,0],[1.23,.68,1.1]);for(let i=0;i<9;i++)b.beam([-.61,.7+i*.06,.56],[.61,.7+i*.06,.56],.013,'#c4ae83');roundThatch(b,.92,h,1.16,e.variant);b.beam([-.3,0,.9],[-.3,.7,.53],.03).beam([.1,0,.9],[.1,.7,.53],.03);for(let i=0;i<4;i++)b.beam([-.3,i*.15,.9-i*.08],[.1,i*.15,.9-i*.08],.025);
 }else if(k==='meetingHouse'){
  // A vaulted communal reed hall has a different silhouette from domestic ridge roofs.
  for(const z of[-1.1,0,1.1])for(let i=0;i<12;i++){const a=i/12*Math.PI,n=(i+1)/12*Math.PI;b.beam([Math.cos(a)*1.03,.22+Math.sin(a)*1.4,z],[Math.cos(n)*1.03,.22+Math.sin(n)*1.4,z],.028);}
  for(let i=0;i<22;i++){const a=i/22*Math.PI,n=(i+1)/22*Math.PI,p:V3=[Math.cos(a)*1.08,.2+Math.sin(a)*1.45,-1.25],q:V3=[Math.cos(n)*1.08,.2+Math.sin(n)*1.45,-1.25],c:V3=[q[0],q[1],1.25],d:V3=[p[0],p[1],1.25],color=i%3?'#baa97d':'#c5b68a';b.triangle(p,q,c,color).triangle(p,c,d,color);}
  panel(b,[-.9,0,-1.1],[.9,0,-1.1],.7);for(const x of[-.57,.57])b.rock('#b8b4a0',[x,.12,1.05],[.25,.13,.18]);
 }else{
  for(const x of[-w*.4,w*.4])for(const z of[-l*.4,l*.4])b.beam([x,0,z],[x,h*.62,z],.04);
  if(k==='hideHut'){
   const a:V3=[-.86,1.13,-.8],c:V3=[.86,1.48,-.8],d:V3=[.86,1.25,.8],f:V3=[-.86,.98,.8];b.triangle(a,c,d,'#c5ac91').triangle(a,d,f,'#bba084');for(const p of[a,c,d,f])b.beam(p,[p[0]*1.12,0,p[2]*1.12],.008,'#bca883');
  }else if(k==='kitchen')roundThatch(b,1.02,1.55,.82,e.variant);
  else if(k==='healingHut'){
   b.ball('#96a27b',[0,.4,-.23],[.83,.67,.67]);b.rock('#aab48c',[-.15,.7,-.25],[.67,.36,.56],undefined,1);thatch(b,1.1,.75,1.08,.72,e.variant,'#a9b081');
  }else if(k==='kilnHut'){
   b.triangle([-.88,1.25,-.75],[.88,1.25,-.75],[.88,.94,.8],'#c4b48b').triangle([-.88,1.25,-.75],[.88,.94,.8],[-.88,.94,.8],'#c4b48b');b.beam([-.95,1.26,-.75],[.95,1.26,-.75],.036);
  }else if(k==='toolHut')thatch(b,w,l,1.27,.7,e.variant,'#98a77b');
  else thatch(b,w,l,h,.78,e.variant,straw);
  if(k!=='kitchen'&&k!=='loomHut')panel(b,[-w*.4,0,-l*.4],[w*.4,0,-l*.4],.68);
  if(k==='kilnHut'){b.ball('#b79374',[0,.15,.2],[.47,.51,.46]);b.box('#5d4e3c',[0,.18,.58],[.25,.27,.02]);b.log('#aa8f71',[.1,.65,.05],[.1,.32,.1]);b.jar(-.55,.45,.75);b.jar(.55,.45,.6);}
  if(k==='loomHut'){frame(b,.65,.35,1.1);for(let i=0;i<12;i++)b.beam([(i-5.5)*.05,.25,.35],[(i-5.5)*.05,.95,.35],.007,i%3?'#c5b593':'#a28e72');b.basket(.6,.45,.85);}
  if(k==='kitchen'){b.jar(0,.15,1.3,'#a78065');for(let i=0;i<6;i++){const a=i/6*6.28;b.rock('#aaa991',[Math.cos(a)*.4,.08,Math.sin(a)*.4+.15],[.1,.08,.09]);}b.box('#ab906c',[-.65,.32,.42],[.35,.065,.55]);b.basket(.65,.35);}
  if(k==='toolHut'){b.rock('#a6aa98',[0,.16,.3],[.35,.2,.24]);for(let i=0;i<4;i++){b.beam([-.55+i*.3,0,-.45],[-.6+i*.3,.72,-.4],.018);b.rock('#a4a99a',[-.6+i*.3,.72,-.4],[.075,.09,.025]);}}
  if(k==='healingHut'){b.rock('#c4b590',[0,.12,.25],[.53,.09,.37]);for(let i=0;i<5;i++){b.jar(-.55+i*.25,-.35,.4);b.leaf(-.55+i*.25,.22,-.35,.1,'#8c9e72');}}
  if(k==='hideHut'){frame(b,.5,.25,.9);b.rock('#c4ad91',[0,.65,.25],[.42,.34,.026]);b.beam([-.5,.25,.55],[.5,.25,.55],.06);}
 }
 b.basket(-w*.4,l*.45,.7);
}
function frame(b:Sculpt,w:number,z:number,h:number){b.beam([-w,0,z],[-w,h,z],.03).beam([w,0,z],[w,h,z],.03).beam([-w-.08,h,z],[w+.08,h,z],.037);}
function fence(b:Sculpt,e:WorldElement){const pen=e.kind==='corral',stone=e.kind==='stoneWall',gate=e.kind==='gate';
 if(gate){for(const x of[-.48,.48])b.beam([x,0,0],[x,.8,0],.045);b.beam([-.43,.13,0],[.43,.13,0],.025).beam([-.43,.56,0],[.43,.56,0],.025).beam([-.4,.13,0],[.4,.56,0],.023);return;}
 const points=pen?e.boundary:Array.from({length:7},(_,i)=>({x:(i-3)*.27,z:Math.sin(i*.6)*.2}));
 for(let i=0;i<points.length-(pen?0:1);i++){const p=points[i],q=points[(i+1)%points.length];if(pen&&(p.z>1.25||q.z>1.25))continue;
  if(stone){for(let j=0;j<3;j++)b.rock(j%2?'#b3b7a4':'#a3aa98',[p.x,.07+j*.075,p.z],[.17,.08,.12],[0,i,.1]);}
  else{b.beam([p.x,0,p.z],[p.x,pen?.69:.4,p.z],.026);for(let j=0;j<(pen?5:3);j++)b.beam([p.x,.1+j*.105,p.z],[q.x,.1+j*.105,q.z],.012,j%2?'#b5a47d':'#a18d66');}
 }
}
export function propGeometry(e:WorldElement){
 const extra=expansionGeometry(e);if(extra)return extra;
 if(LIVING_MODEL_KINDS.has(e.kind))return livingPropGeometry(e);
 const b=new Sculpt(),r=random(e.variant+e.model*313),k=e.kind;
 if(k==='shelter'){shelter(b,e);return b.finish();}
 if(definition(k).group==='building'){hut(b,e);return b.finish();}
 if(definition(k).group==='fence'){fence(b,e);return b.finish();}
 if(k==='flume'||k==='irrigation'){
  const elevated=k==='flume',y=elevated?.4:.015;for(const side of[-1,1])b.beam([side*.13,y,-.8],[side*.13,y,.8],.04,elevated?'#b09972':'#b3a27f');b.box('#86afa7',[0,y,.03],[.21,.012,1.6]);if(elevated)for(const z of[-.6,.6])b.beam([0,0,z],[0,y,z],.035);
 }else if(k==='waterSteps'||k==='laundry'){
  for(let i=0;i<(k==='laundry'?3:5);i++)b.rock(i%2?'#b4bcb1':'#c1c3b5',[(i%2-.5)*.3,.04+(k==='waterSteps'?i*.025:0),(i-2)*.18],[k==='laundry'?.43:.32,.055,.22],[0,i*.3,0]);if(k==='laundry'){b.jar(-.5,-.2,.7);b.box('#c5bda6',[.18,.12,.1],[.35,.025,.24],[0,.3,0]);}
 }else if(k==='clothesline'){
  frame(b,.83,0,1.06);for(let i=0;i<4;i++){const x=(i-1.5)*.38,colors=['#e1d5bc','#b5bba5','#b9a590','#c6c7b4'];b.triangle([x-.13,.99,0],[x-.15,.48,.03],[x+.15,.51,.02],colors[i]).triangle([x-.13,.99,0],[x+.15,.51,.02],[x+.14,.98,0],colors[i]);}
 }else if(k==='fishingNet'){
  frame(b,.67,0,1.15);for(let i=0;i<9;i++){const x=(i-4)*.14;b.beam([x,.27,0],[x,1.08,0],.005,'#c1b694');}for(let i=0;i<6;i++)b.beam([-.58,.3+i*.14,0],[.58,.3+i*.14,0],.005,'#c1b694');b.basket(.54,.28,.7);
 }else if(k==='fishTrap'){
  for(const z of[-.3,0,.3]){const t=new THREE.TorusGeometry(.21-Math.abs(z)*.3,.012,4,10);b.add(t,'#b3a17a',[0,.15,z],[1,1,1]);t.dispose();}for(let i=0;i<10;i++){const a=i/10*6.28;b.beam([Math.cos(a)*.12,.15+Math.sin(a)*.12,-.3],[Math.cos(a)*.12,.15+Math.sin(a)*.12,.3],.009);}
 }else if(k==='fishWeir'){
  for(let i=0;i<15;i++){const x=(i-7)*.1,z=Math.abs(i-7)*.07;b.beam([x,-.18,z],[x,.36,z],.017);if(i) b.beam([x-.1,.16,Math.abs(i-8)*.07],[x,.16,z],.014);}
 }else if(k==='boatRepair'){
  for(const z of[-.55,.55]){b.beam([-.5,0,z],[.5,.32,z],.045).beam([.5,0,z],[-.5,.32,z],.045);}const g=new THREE.SphereGeometry(1,12,6,0,Math.PI*2,Math.PI/2,Math.PI/2);b.add(g,'#aa8960',[0,.47,0],[.4,.27,1.06],[0,0,Math.PI]);g.dispose();b.rock('#acb09f',[.5,.06,.5],[.12,.06,.09]);
 }else if(k==='feeder'){
  for(const x of[-.42,.42])for(const z of[-.23,.23])b.beam([x,0,z],[x,.5,z],.03);for(const z of[-.2,.2])for(let i=0;i<7;i++){const x=(i-3)*.13;b.beam([x,.1,0],[x,.5,z],.018);}b.rock('#b7b477',[0,.3,0],[.4,.13,.2],undefined,3);
 }else if(k==='trough'){
  for(const x of[-.55,.55])b.rock('#9c825e',[x,.12,0],[.08,.13,.22]);for(const z of[-.2,.2])b.beam([-.56,.12,z],[.56,.12,z],.08);b.box('#8faaa0',[0,.12,0],[.98,.012,.27]);
 }else if(k==='haystack'){
  b.rock('#c1b579',[0,.25,0],[.63,.35,.56],undefined,3);b.cone('#c9bb83',[0,.65,0],[.5,.6,.44],undefined,3);for(let i=0;i<8;i++){const a=i/8*6.28;b.beam([Math.cos(a)*.55,.05,Math.sin(a)*.5],[0,.92,0],.007,'#aaa06d');}
 }else if(k==='bedding'){
  for(let i=0;i<45;i++){const a=r()*6.28,rad=Math.sqrt(r())*.53;b.log(i%2?'#c2b68b':'#b1ab7f',[Math.cos(a)*rad,.018+r()*.025,Math.sin(a)*rad],[.008,.2+r()*.2,.008],[Math.PI/2,r()*6.28,0]);}
 }else if(k==='grindingStone'){
  b.rock('#a5ad9a',[0,.1,0],[.47,.13,.33]);b.rock('#c3c3ae',[0,.2,.03],[.27,.055,.17],[0,.3,.04]);b.basket(.43,-.22,.65);for(let i=0;i<12;i++)b.ball('#c6b887',[(r()-.5)*.35,.22,(r()-.5)*.17],[.013,.01,.013]);
 }else if(k==='mortar'){
  b.log('#aa8966',[0,.19,0],[.27,.38,.27]);b.log('#6c5841',[0,.39,0],[.19,.012,.19]);b.beam([-.06,.35,0],[.14,.95,.08],.045,'#bba580');b.basket(-.38,.2,.7);
 }else if(k==='earthOven'){
  b.ball('#bda080',[0,.12,-.04],[.59,.49,.55]);b.box('#62513c',[0,.17,.47],[.32,.3,.035]);b.log('#ab8e6a',[0,.58,-.1],[.13,.27,.13]);b.rock('#d0b48a',[.3,.06,.55],[.19,.035,.15]);
 }else if(k==='smokingRack'){
  for(const x of[-.48,.48])b.beam([x,0,0],[x,.95,0],.035);b.beam([-.55,.95,0],[.55,.95,0],.035);for(let i=0;i<5;i++){const x=(i-2)*.19;b.beam([x,.95,0],[x,.61,0],.008,'#bcae86');b.rock('#aa9f88',[x,.58,0],[.055,.15,.027]);}b.rock('#80765e',[0,.02,0],[.35,.035,.25]);
 }else if(k==='groundLoom'){
  for(const z of[-.6,.6])b.beam([-.5,.18,z],[.5,.18,z],.025);for(let i=0;i<16;i++){const x=(i-7.5)*.055;b.beam([x,.18,-.6],[x,.18,.6],.006,i%3?'#c9b78d':'#9c8c6a');}for(let i=0;i<12;i++)b.beam([-.42,.19,(i-6)*.035],[.42,.19,(i-6)*.035],.01,'#baab86');
 }else if(k==='ropeFrame'){
  frame(b,.48,0,.8);for(let i=0;i<4;i++)b.beam([-.44,.65+i*.015,0],[.44,.42+i*.015,.03],.009,'#c2af84');b.basket(0,.3,.7);
 }else if(k==='toolRack'){
  frame(b,.48,0,.64);for(let i=0;i<4;i++){const x=(i-1.5)*.23;b.beam([x,0,.12],[x+.035,.87,0],.018);b.rock('#a6ad9c',[x+.035,.83,.02],[.09,.065,.025]);}
 }else if(k==='scrapingBeam'){
  b.beam([-.55,.38,0],[.55,.38,0],.075);for(const x of[-.35,.35])b.beam([x,0,-.2],[x,.4,0],.033);b.rock('#c6ad8a',[0,.4,0],[.3,.025,.35]);b.rock('#a7af9e',[.3,.43,.1],[.06,.025,.04]);
 }else if(k==='pottery'){
  b.jar(-.27,.17,1.1);b.jar(.25,.22,.8);b.jar(.08,-.3,.65);b.rock('#af9e80',[-.32,.04,-.26],[.23,.06,.2]);
 }else if(k==='baskets'){
  b.basket(-.25,.08,1.1).basket(.27,.15,.8);for(let i=0;i<12;i++)b.beam([-.25+i*.035,.025,-.5],[-.18+i*.035,.025,-.2],.01,'#b8a57b');
 }else if(k==='drying'){
  frame(b,.7,0,1.05);for(let i=0;i<5;i++){const x=(i-2)*.25;b.beam([x,1.05,0],[x,.7,0],.008,'#c8b58b');for(let j=0;j<3;j++)b.cone(e.variant%3===1?'#b8a188':'#a9ad7a',[x+(j-1)*.04,.68,0],[.04,.25,.04],[0,0,(j-1)*.2],3);}
 }else if(k==='stones'){
  for(let i=0;i<7;i++){const a=i/7*6.28;b.rock('#b4b9a5',[Math.cos(a)*.5,.09,Math.sin(a)*.45],[.17,.12,.14],[0,a,0]);}b.rock('#a6af9b',[0,.3,0],[.21,.45,.16]);for(let i=0;i<3;i++)b.box('#7d8875',[0,.23+i*.1,.145],[.1,.013,.008],[0,0,.3]);
 }else if(k==='fallenLog'){
  b.log('#9a8261',[0,.14,0],[.16,1.4,.16],[Math.PI/2,.23,0]);b.log('#c0aa80',[.16,.14,.69],[.135,.012,.135],[Math.PI/2,.23,0]);b.beam([0,.17,-.2],[.3,.4,-.1],.04);for(let i=0;i<6;i++)b.rock('#8f9e74',[(r()-.5)*.18,.28,(r()-.5)*1.1],[.11,.02,.1],undefined,1);
 }else if(k==='hollowStump'){
  const g=new THREE.CylinderGeometry(.27,.38,.46,9,1,true);b.add(g,'#9b8468',[0,.23,0]);g.dispose();b.log('#685c47',[0,.3,0],[.24,.012,.24]);for(let i=0;i<6;i++){const a=i/6*6.28;b.beam([Math.cos(a)*.5,0,Math.sin(a)*.5],[Math.cos(a)*.25,.22,Math.sin(a)*.25],.055);}
 }else if(k==='rockShelter'){
  b.rock('#aab0a1',[-.65,.35,0],[.36,.5,.57]);b.rock('#a1a996',[.6,.28,0],[.35,.43,.55]);b.rock('#bec1ad',[0,.8,-.12],[.95,.24,.65],[0,.1,-.08]);b.rock('#9b9b7c',[0,.01,-.16],[.46,.02,.35]);
 }else if(k==='bamboo'){
  for(let i=0;i<8;i++){const x=(r()-.5)*.75,z=(r()-.5)*.6,h=.9+r()*.9;b.log('#a3b387',[x,h/2,z],[.025,h,.025]);for(let j=0;j<5;j++){b.log('#829568',[x,.15+j*.28,z],[.03,.025,.03]);if(j>1)for(let t=0;t<3;t++)b.leaf(x+.08*t,.2+j*.28,z,.13,'#8ba674',t*1.6,1);}}
 }else if(k==='fern'){
  for(let i=0;i<8;i++){const a=i/8*6.28;for(let j=0;j<5;j++){const d=j*.09,x=Math.cos(a)*d,z=Math.sin(a)*d,y=.08+Math.sin(j/5*Math.PI)*.26;b.leaf(x,y,z,.1-j*.01,'#8da77b',a+(j%2?.65:-.65),1);}}
 }else if(k==='moss'){
  for(let i=0;i<22;i++){const a=r()*6.28,d=Math.sqrt(r())*.65;b.rock(i%3?'#97a77e':'#b0b892',[Math.cos(a)*d,.013,Math.sin(a)*d],[.15,.015,.13],undefined,1);}
 }else if(k==='birdNest'){
  for(let i=0;i<5;i++){const a=i/5*6.28;b.ball('#8c9c72',[Math.cos(a)*.25,.3,Math.sin(a)*.25],[.31,.27,.28],1);}for(let i=0;i<20;i++){const a=i/20*6.28;b.beam([Math.cos(a)*.17,.54,Math.sin(a)*.17],[Math.cos(a+.45)*.18,.56,Math.sin(a+.45)*.18],.009);}for(const x of[-.05,.05])b.ball('#d8d3b7',[x,.56,0],[.035,.045,.032]);
 }else if(k==='berries'||k==='hazel'){
  for(let i=0;i<6;i++){const a=i/6*6.28;b.beam([0,0,0],[Math.cos(a)*.3,.4,Math.sin(a)*.3],.02);b.ball(i%2?'#8b9f6b':'#a3ae7b',[Math.cos(a)*.25,.35,Math.sin(a)*.25],[.31,.28,.3],1);}for(let i=0;i<20;i++){const a=r()*6.28;b.ball(k==='hazel'?'#b69e70':['#b47d73','#9682a5','#c7ad72'][e.variant%3],[Math.cos(a)*.45,.2+r()*.4,Math.sin(a)*.45],[.035,.035,.035]);}
 }else if(k==='mushrooms'){
  for(let i=0;i<13;i++){const a=r()*6.28,rad=Math.sqrt(r())*.58,x=Math.cos(a)*rad,z=Math.sin(a)*rad,h=.08+r()*.13;b.log('#dbd3b8',[x,h/2,z],[.018,h,.018]);b.ball(i%3?'#b8a68d':'#c5b7a0',[x,h,z],[.08,.035,.075]);}
 }else if(k==='reeds'){
  for(let i=0;i<24;i++){const x=(r()-.5)*.9,z=(r()-.5)*.8,h=.4+r()*.43;b.log('#a4b183',[x,h/2,z],[.008,h,.008],undefined,3);if(i%2)b.log('#998464',[x,h+.04,z],[.023,.13,.023],undefined,3);b.leaf(x+.04,h*.5,z,.13,'#9eaf7e',r()*6,3);}
 }else if(k==='flowers'){
  const col=['#e1d4b2','#b7acc9','#d3b77b','#d5b0a6','#a0b8c8'][e.variant%5];for(let i=0;i<34;i++){const a=r()*6.28,d=Math.sqrt(r())*.72,x=Math.cos(a)*d,z=Math.sin(a)*d,h=.15+r()*.2;b.log('#8d9d72',[x,h/2,z],[.007,h,.007],undefined,3);for(let j=0;j<5;j++){const a=j/5*6.28;b.ball(col,[x+Math.cos(a)*.035,h,z+Math.sin(a)*.035],[.027,.012,.022],4);}b.ball('#c9b47c',[x,h+.01,z],[.014,.012,.014],4);}
 }
 return b.finish();
}
