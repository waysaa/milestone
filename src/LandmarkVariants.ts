import {Sculpt,thatch,roundThatch,type V3} from './art.ts';
import type {WorldElement} from './world.ts';
import {landmarkFor} from './landmarks.ts';

/** Fifteen primitive structures for the retained 3D comparison. Their saved
 * design IDs are shared with the complete Pixel images and resident activity. */
export function landmarkVariantGeometry(e:WorldElement){
 const design=landmarkFor(e);if(design?.atlas!=='landmarkVariants')return;
 const b=new Sculpt(),wood='#927b59',stone='#a0aca5',reed='#8b9c70',hide='#d6cbb1';
 const posts=(w:number,d:number,h:number)=>{for(const x of[-w,w])for(const z of[-d,d])b.beam([x,0,z],[x,h,z],.075,wood);};
 const bench=(x:number,z:number,angle=0)=>b.log('#ad9671',[x,.22,z],[.17,1.05,.17],[Math.PI/2,0,angle]);
 const stoneRing=(radius:number,count=12)=>{for(let i=0;i<count;i++){const a=i/count*Math.PI*2;b.rock(stone,[Math.cos(a)*radius,.13,Math.sin(a)*radius],[.23,.17,.2],[0,a,0]);}};
 const cloth=(a:V3,c:V3,d:V3,f:V3,color:string)=>b.triangle(a,c,d,color).triangle(a,d,f,color);
 if(design.id==='reed-hall'){
  posts(1.5,.9,1.45);thatch(b,3.5,2.35,2.05,1.45,e.variant,reed);thatch(b,1.3,1.8,1.65,1.1,e.variant+1,'#abb086');
  for(const x of[-1,0,1])bench(x,.75);b.box('#a89772',[0,.025,.25],[1.4,.05,.8]);b.jar(1.1,.9,.8);
 }else if(design.id==='round-house'){
  roundThatch(b,1.65,2,1.1,e.variant);for(let i=4;i<23;i++){const a=i/24*Math.PI*2;b.beam([Math.cos(a)*1.5,0,Math.sin(a)*1.5],[Math.cos(a)*1.48,1.15,Math.sin(a)*1.48],.11,'#a48d71');}bench(-.9,.55);bench(.7,.7);
 }else if(design.id==='hide-canopy'){
  posts(1.55,.9,1.05);b.beam([0,0,-1],[0,2,-1],.07,wood).beam([0,0,1],[0,2,1],.07,wood);
  for(const side of[-1,1])cloth([0,2,-1.2],[side*1.8,1.05,-1.2],[side*1.7,1.05,1.2],[0,2,1.2],hide);stoneRing(.65,8);bench(-1.2,.6);
 }else if(design.id==='stone-court'){
  for(let tier=0;tier<3;tier++)for(let i=0;i<8;i++){const a=.3+i/7*Math.PI*.8,r=1.1+tier*.35;b.rock(i%2?stone:'#b8bca8',[Math.cos(a)*r,.16+tier*.19,Math.sin(a)*r],[.4,.22,.34],[0,a,0]);}
  posts(.65,.4,1.3);cloth([-.9,1.45,-.65],[.9,1.55,-.65],[.9,1.35,.65],[-.9,1.25,.65],'#a89b77');
 }else if(design.id==='branch-arbor'||design.id==='grove-arch'){
  const arbor=design.id==='branch-arbor';for(const z of arbor?[-.8,.7]:[0])for(const side of[-1,1]){
   let prev:V3=[side*1.3,0,z];for(let i=1;i<=6;i++){const a=i/6*Math.PI/2,next:V3=[side*Math.cos(a)*1.3,Math.sin(a)*1.95,z];b.beam(prev,next,arbor?.045:.09,wood);if(i>2)b.ball(i%2?reed:'#a8b87c',next,[.28,.12,.25],1);prev=next;}}
  if(arbor){b.beam([0,1.95,-.9],[0,1.95,.9],.04,wood);bench(-.7,.5);bench(.7,.5);}else{b.rock(stone,[0,.15,.45],[.5,.17,.35]);b.rock(stone,[-1.2,.12,.2],[.35,.2,.35]);}
 }else if(design.id==='basket-store'){
  posts(1.3,.8,1.9);b.box('#a99777',[0,.65,0],[2.9,.16,1.9]);thatch(b,3.3,2.3,2.2,1.8,e.variant,reed);
  for(const x of[-.9,0,.9]){b.log('#bba16a',[x,1.1,0],[.38,.8,.38]);for(let i=0;i<5;i++)b.log(i%2?'#9e875c':'#c3ad77',[x,.8+i*.14,0],[.4,.04,.4]);b.cone('#a99164',[x,1.55,0],[.45,.2,.45]);}b.box(wood,[0,.18,1.1],[.8,.3,.35]);
 }else if(design.id==='clay-silos'){
  for(const [x,z,h]of[[-.95,0,1.35],[.6,-.4,1.65],[.65,.9,1.05]]){b.log('#b99470',[x,h/2,z],[.65,h,.65]);b.cone('#b2ae7e',[x,h+.24,z],[.75,.5,.75]);b.box('#826c53',[x,.55,z+.62],[.27,.24,.05]);}b.basket(-.9,1.1,1.2);
 }else if(design.id==='reed-barn'){
  posts(1.5,.9,1.35);thatch(b,3.6,2.4,1.95,1.25,e.variant,reed);b.box('#b5a878',[-1.4,.65,0],[.1,1.25,1.8]);b.box('#a69f72',[0,.65,-.8],[2.8,1.25,.1]);b.basket(-.6,.2,1.8).basket(.65,.1,1.6);b.beam([1.6,0,.8],[2,1,.7],.045,wood);
 }else if(design.id==='root-vault'){
  for(const x of[-1.25,1.25])for(let i=0;i<4;i++)b.rock(i%2?stone:'#829a84',[x,.12+i*.25,-.1],[.55,.24,.85]);b.rock('#8b9b72',[0,1.25,-.35],[1.7,.5,1.1],[0,0,0],1);
  b.beam([-.6,0,.7],[-.6,1,.7],.1,wood).beam([.6,0,.7],[.6,1,.7],.1,wood).beam([-.7,1,.7],[.7,1,.7],.12,wood);b.basket(-1,.95,1.1).basket(1,.95,1.15);
 }else if(design.id==='harvest-house'){
  posts(1.5,.8,1.4);cloth([-1.7,1.6,-1],[1.7,1.5,-1],[1.6,1.35,.4],[-1.7,1.45,.4],hide);cloth([.4,1.5,.1],[1.7,1.4,.1],[1.7,1.2,1.1],[.4,1.3,1.1],'#a6745e');b.rock(stone,[-.5,.42,.3],[.8,.4,.6]);b.rock('#b4b9a8',[-.4,.8,.3],[.3,.15,.25]);b.basket(-1.4,.9,1.6).basket(.7,.5,1.7);
 }else if(design.id==='standing-stones'){
  for(const x of[-.85,.85])b.rock(stone,[x,.85,0],[.4,.9,.4]);b.rock('#b6bcae',[0,1.7,0],[1.25,.22,.48]);for(const x of[-.7,0,.7])b.rock(stone,[x,.1,.8],[.25,.1,.2]);
 }else if(design.id==='ancestor-cairn'){
  for(let tier=0;tier<4;tier++)for(let i=0;i<8-tier;i++){const a=i/(8-tier)*Math.PI*2,r=1.1-tier*.25;b.rock(i%2?stone:'#bac0b4',[Math.cos(a)*r,.15+tier*.26,Math.sin(a)*r],[.4,.2,.35],[0,a,0]);}b.beam([1.25,0,-.2],[1.25,1.35,-.2],.09,wood);b.jar(-.5,1.1,.8).jar(.3,1.1,.65);
 }else if(design.id==='reed-circle'){
  for(let i=0;i<11;i++){const a=.1+i/10*Math.PI*1.45,x=Math.cos(a)*1.4,z=Math.sin(a)*1.4;b.beam([x,0,z],[x,1.15,z],.04,wood).box('#a7ac7a',[x,.57,z],[.32,1.04,.08],[0,-a,0]);}b.rock(stone,[0,.15,.35],[.55,.18,.4]);b.jar(0,.4,.65);for(const x of[-1.1,1.1])b.box(x<0?hide:'#7eaaa0',[x,1.3,.3],[.24,.45,.035]);
 }else if(design.id==='ceremonial-hearth'){
  for(const p of[[-1.3,-.8],[1.3,-.8],[0,1.1]])b.beam([p[0],0,p[1]],[p[0],1.5,p[1]],.09,wood);thatch(b,3.2,2.1,1.95,1.45,e.variant,'#a97c65');stoneRing(.85);bench(-1,.6);bench(1,.6);
 }
 return b.finish();
}
