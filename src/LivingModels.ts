import {Sculpt,type V3} from './art.ts';
import type {WorldElement} from './world.ts';

export const LIVING_MODEL_KINDS=new Set(['grainMill','storyCircle','ritualPole','restMat','rootCellar','beeTree','threshingFloor','smokehouse','reedWorkshop','dyeWorkshop','fermentingJars','saltHearth','logBridge','steppingStones','wetlandWalk','canoeLanding','cargoCanoe','clayPit','stoneQuarry','woodYard','charcoalPit','ochreWorkshop']);
const wood='#80644f',bark='#795947',stone='#a1aba4',clay='#ae765e',leaf='#6e9869';
function roof(b:Sculpt,w:number,l:number,h:number,color:string){const a:V3=[-w,.65,-l],c:V3=[w,.65,-l],d:V3=[w,h,l],e:V3=[-w,h,l];b.triangle(a,c,d,color).triangle(a,d,e,color);for(const x of[-w,w])for(const z of[-l,l])b.beam([x,0,z],[x,z<0?.65:h,z],.04,wood);}
function platform(b:Sculpt,w:number,l:number,y:number){for(let i=0;i<12;i++)b.beam([-w,y,(i/11-.5)*l*2],[w,y,(i/11-.5)*l*2],.035,i%2?wood:bark);for(const x of[-w*.85,w*.85])for(const z of[-l*.85,l*.85])b.beam([x,0,z],[x,y+.12,z],.035,wood);}
export function livingPropGeometry(e:WorldElement){
 const b=new Sculpt(),k=e.kind;
 if(k==='grainMill'){
  roof(b,1,.8,1.4,'#bca98d');for(const x of[-.43,.43]){b.log(stone,[x,.2,.12],[.36,.22,.36]);b.log('#bcc0b5',[x,.36,.12],[.33,.12,.33]);b.beam([x,.4,.12],[x+.15,.8,.12],.035,wood);}b.basket(.8,.5,.8);b.jar(-.75,.4,.6);
 }else if(k==='storyCircle'){
  for(let i=0;i<7;i++){const a=(i/8+.05)*Math.PI*2,x=Math.cos(a)*.85,z=Math.sin(a)*.85;b.rock(stone,[x,.13,z],[.24,.16,.18],[0,a,0]);b.beam([x-.18*Math.sin(a),.25,z+.18*Math.cos(a)],[x+.18*Math.sin(a),.25,z-.18*Math.cos(a)],.055,wood);}
 }else if(k==='ritualPole'){
  b.beam([0,0,0],[0,1.65,0],.105,bark);for(let i=0;i<5;i++)b.rock(i%2?'#bf9972':'#735a4c',[0,.3+i*.24,.105],[.08,.04,.025]);b.beam([-.42,1.3,0],[.42,1.3,0],.03,wood);for(const x of[-.3,.3]){b.beam([x,1.3,0],[x,.8,0],.008,'#ad9d7b');b.leaf(x,.85,0,.2,'#adb6ae',.1,2);}
 }else if(k==='restMat'){
  for(let i=0;i<18;i++)b.beam([-.65,.03,(i/17-.5)*1.1],[.65,.03,(i/17-.5)*1.1],.014,i%2?'#9ca68a':'#b8baa0');b.jar(.58,.4,.65);for(let i=0;i<6;i++)b.leaf(-.5+i*.15,.035,-.48,.1,leaf,i,2);
 }else if(k==='rootCellar'){
  b.ball('#8e8669',[0,.13,-.1],[.93,.48,.83]);b.ball(leaf,[0,.28,-.15],[.79,.38,.72]);b.rock(stone,[-.35,.24,.62],[.14,.31,.15]);b.rock(stone,[.35,.24,.62],[.14,.31,.15]);b.rock(stone,[0,.54,.62],[.44,.11,.2]);b.box('#4b4a3c',[0,.22,.68],[.46,.41,.03]);b.basket(.65,.42,.7);
 }else if(k==='beeTree'){
  b.log(bark,[0,.64,0],[.22,1.28,.22]);b.beam([0,.9,0],[.5,1.45,.12],.07,wood);b.beam([0,1.1,0],[-.4,1.5,-.1],.06,wood);b.rock('#423d2d',[0,.72,.205],[.13,.2,.035]);b.ball('#caa567',[0,.7,.24],[.09,.13,.025]);for(let i=0;i<8;i++){const a=i/8*6.28;b.leaf(Math.cos(a)*.4,1.4,Math.sin(a)*.2,.3,leaf,a,2);}
 }else if(k==='threshingFloor'){
  platform(b,.8,.65,.3);for(let i=0;i<34;i++){const a=i*2.4,r=Math.sqrt(i/34)*.61;b.rock('#d5c08a',[Math.cos(a)*r,.36,Math.sin(a)*r*.8],[.1,.02,.08]);}
 }else if(k==='smokehouse'){
  for(const x of[-.65,.65])for(let i=0;i<10;i++)b.beam([x,i*.09,-.6],[x,i*.09,.6],.045,bark);roof(b,.78,.73,1.35,bark);b.log('#756c62',[.25,1.3,-.3],[.11,.35,.11]);b.beam([-.55,.75,.65],[.55,.75,.65],.025,wood);for(let i=0;i<4;i++)b.rock('#9ca59c',[(i-1.5)*.22,.55,.65],[.035,.15,.025]);
 }else if(k==='reedWorkshop'){
  platform(b,.75,.65,.1);for(let i=0;i<17;i++)b.beam([-.6+i*.07,.14,-.5],[-.6+i*.07,.14,.5],.015,i%3?leaf:'#afb69c');b.basket(.7,.5,.8);for(let i=0;i<7;i++)b.beam([-.75+i*.04,0,-.4],[-.68+i*.04,.9,-.4],.012,leaf);
 }else if(k==='dyeWorkshop'){
  for(const x of[-.45,.45]){b.jar(x,.15,1.2);b.log(x<0?'#647d9a':'#ad6d57',[x,.48,.15],[.16,.018,.16]);}b.beam([-.75,0,-.35],[-.75,1.2,-.35],.035,wood);b.beam([.75,0,-.35],[.75,1.2,-.35],.035,wood);b.beam([-.75,1.2,-.35],[.75,1.2,-.35],.03,wood);for(let i=0;i<3;i++)b.box(['#71869b','#c5baa0','#b57864'][i],[(i-1)*.4,.85,-.35],[.28,.6,.025]);
 }else if(k==='fermentingJars'){
  platform(b,.78,.45,.12);for(let i=0;i<4;i++){b.jar((i-1.5)*.36,.1,.85);b.rock('#c9bea4',[(i-1.5)*.36,.49,.1],[.11,.025,.11]);}roof(b,.85,.65,.9,leaf);
 }else if(k==='saltHearth'){
  b.ball(clay,[.45,.2,0],[.26,.35,.3]);b.rock('#474438',[.45,.15,.26],[.1,.15,.03]);for(const z of[-.4,.35]){b.rock(stone,[-.3,.09,z],[.43,.08,.27]);b.log('#c7c6b7',[-.3,.18,z],[.31,.04,.31]);for(let i=0;i<6;i++)b.rock('#e1dfcc',[-.55+i*.09,.23,z],[.05,.025,.05]);}
 }else if(k==='logBridge'||k==='steppingStones'||k==='wetlandWalk'){
  const length=e.infrastructure?Math.hypot(e.infrastructure.endA.x-e.infrastructure.endB.x,e.infrastructure.endA.z-e.infrastructure.endB.z):2.8;
  if(k==='steppingStones')for(let i=0;i<9;i++)b.rock(stone,[(i/8-.5)*length,.08,(i%2-.5)*.16],[.22,.1,.28],[0,i*.3,0]);
  else{for(let i=0;i<7;i++)b.beam([-length/2,.1,(i-3)*.11],[length/2,.1,(i-3)*.11],.04,wood);for(const x of[-length*.42,length*.42])for(const z of[-.4,.4]){b.beam([x,-.2,z],[x,k==='logBridge'?.65:.15,z],.04,bark);}if(k==='logBridge')for(const z of[-.4,.4])b.beam([-length*.42,.58,z],[length*.42,.58,z],.025,wood);}
 }else if(k==='canoeLanding'){
  platform(b,.8,.7,.15);b.beam([.8,0,.6],[.8,.7,.6],.06,bark);b.basket(-.4,-.3,.8);
 }else if(k==='cargoCanoe'){
  for(let i=0;i<14;i++){const x=(i/13-.5)*2.1,w=.32*Math.sqrt(Math.max(.02,1-(x/1.1)**2));b.beam([x,.06,-w],[x,.06,w],.03,bark);for(const side of[-1,1])b.beam([x,.06,w*side],[x,.24,w*side],.035,wood);}b.basket(-.4,0,.65);b.basket(.4,0,.65);
 }else if(k==='clayPit'){
  for(let i=0;i<13;i++){const a=i/13*6.28;b.rock(clay,[Math.cos(a)*.72,.03,Math.sin(a)*.63],[.25,.08,.2],[0,a,0]);}b.rock('#816250',[0,-.015,0],[.59,.02,.51]);b.basket(.7,.15,.8);b.basket(.55,.6,.6);
 }else if(k==='stoneQuarry'){
  b.rock(stone,[-.25,.34,-.2],[.5,.5,.4]);for(let i=0;i<7;i++){const a=i*2.4;b.rock(i%2?stone:'#b8c0b4',[Math.cos(a)*.6,.08,Math.sin(a)*.6],[.19,.13,.17],[0,a,0]);}
 }else if(k==='woodYard'){
  for(let i=0;i<9;i++)b.beam([-.7,.08+Math.floor(i/3)*.1,(i%3-.8)*.18],[.6,.09+Math.floor(i/3)*.1,(i%3-.8)*.18],.048,wood);b.beam([-.8,.05,.5],[-.1,.55,-.3],.06,bark);for(let i=0;i<6;i++)b.beam([.3,0,.2],[.6+i*.035,.65,.4+i*.04],.018,wood);
 }else if(k==='charcoalPit'){
  b.ball('#77715c',[0,.11,0],[.8,.42,.7]);for(let i=0;i<5;i++){const a=i/5*6.28;b.rock('#43453e',[Math.cos(a)*.58,.14,Math.sin(a)*.5],[.09,.1,.07]);}b.log('#645e50',[0,.53,0],[.07,.16,.07]);
 }else if(k==='ochreWorkshop'){
  b.rock('#b56f59',[-.4,.2,-.2],[.35,.3,.26]);b.rock(stone,[0,.12,.15],[.5,.13,.4]);b.rock('#bd6c50',[0,.27,.15],[.28,.02,.2]);b.rock('#9ba69b',[.05,.32,.12],[.13,.07,.1]);b.jar(.6,.3,.5);b.jar(.45,-.35,.55);
 }
 return b.finish();
}
