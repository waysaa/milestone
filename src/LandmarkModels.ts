import {Sculpt} from './art.ts';
import {landmarkFor} from './landmarks.ts';
import {landmarkVariantGeometry} from './LandmarkVariants.ts';
import type {WorldElement} from './world.ts';
export function landmarkGeometry(e:WorldElement){if(!landmarkFor(e))return;const variant=landmarkVariantGeometry(e);if(variant)return variant;const b=new Sculpt();if(e.landmark==='council'){
 for(const z of[-1.55,-.5,.55,1.55]){b.beam([-1.9,0,z],[0,3.3,z],.085,'#a8947f').beam([1.9,0,z],[0,3.3,z],.085,'#a8947f');}
 for(const side of[-1,1])for(let i=0;i<8;i++){const a=i/8,c=(i+1)/8,col=i%2?'#ddd0ae':'#cfc3a7',p:[number,number,number]=[side*(1-a)*2,.25+a*3.1,-1.8],q:[number,number,number]=[side*(1-c)*2,.25+c*3.1,-1.8];b.triangle(p,q,[q[0],q[1],1.8],col).triangle(p,[q[0],q[1],1.8],[p[0],p[1],1.8],col);}
 b.beam([0,3.35,-1.95],[0,3.35,2.05],.12,'#8e6454');for(const x of[-1.2,1.2])b.log('#a88c69',[x,.22,1.3],[.2,.43,.22]);b.basket(-1.3,1.7,.95);
 }else if(e.landmark==='granary'){
 for(const x of[-1.7,0,1.7])for(const z of[-1.2,1.2]){b.beam([x,0,z],[x,2.05,z],.11,'#8d8375');b.rock('#b3b8b6',[x,.73,z],[.32,.09,.3]);}b.box('#a4aaa1',[0,1.25,0],[3.9,.25,2.8]);
 for(const x of[-.95,.95]){b.box('#baa77f',[x,1.83,0],[1.55,.94,2.15]);for(const side of[-1,1]){b.triangle([x-.95,2.25,side*1.4],[x,2.95,side*1.4],[x+.95,2.25,side*1.4],'#80958d');b.triangle([x-.95,2.25,-1.4],[x,2.95,-1.4],[x,2.95,1.4],'#8b9e92').triangle([x-.95,2.25,-1.4],[x,2.95,1.4],[x-.95,2.25,1.4],'#8b9e92');b.triangle([x+.95,2.25,-1.4],[x,2.95,-1.4],[x,2.95,1.4],'#71867f').triangle([x+.95,2.25,-1.4],[x,2.95,1.4],[x+.95,2.25,1.4],'#71867f');}}
 for(let i=0;i<6;i++)b.box('#b7aa8a',[.8,i*.18,2-i*.13],[1.1,.17,.3]);b.basket(-1.55,1.65,1.1);
 }else{
 for(const x of[-1.8,0,1.8]){b.beam([x,0,0],[x,4.1,0],.18,'#9a8d75');for(const side of[-1,1])b.beam([x,3.2,0],[x+side*.5,4.35,.05],.085,'#9a8d75');}b.beam([-2,3.5,0],[2,3.5,0],.14,'#78947c');for(let i=0;i<16;i++){const a=i/16*Math.PI*2;b.rock(i%2?'#9caeb0':'#bbc3b8',[Math.cos(a)*1.75,.09,Math.sin(a)*1.4],[.22,.15,.2]);}b.rock('#90a2a6',[0,.45,.5],[.75,.57,.5]);for(const x of[-1.5,1.5])for(let i=0;i<5;i++)b.ball(i%2?'#bccd88':'#89aa7e',[x,.2+i*.17,-.15],[.43,.25,.35]);
 }return b.finish();}
