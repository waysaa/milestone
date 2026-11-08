import {Sculpt,type V3} from './art.ts';
import {expansionBuilding} from './expansionCatalog.ts';
import {stallKindForElement,STALL_KINDS} from './marketCatalog.ts';
import type {WorldElement} from './world.ts';
const wood='#927151',dark='#71533d',bark='#9c7356',reed='#9ba67a',clay='#af8060';
function post(b:Sculpt,x:number,z:number,h:number){b.beam([x,0,z],[x,h,z],.045,wood);}
function table(b:Sculpt,x=0,z=.25,w=1.1,h=.38){for(const dx of[-w*.4,w*.4])for(const dz of[-.15,.15])post(b,x+dx,z+dz,h);b.box(wood,[x,h,z],[w,.055,.42]);}
function canopy(b:Sculpt,width:number,depth:number,height:number,material:string,slope=.28){
 for(const x of[-width*.43,width*.43])for(const z of[-depth*.4,depth*.4])post(b,x,z,height+(z<0?slope:0));
 const a:V3=[-width/2,height+slope,-depth/2],c:V3=[width/2,height+slope,-depth/2],d:V3=[width/2,height,depth/2],e:V3=[-width/2,height,depth/2];b.triangle(a,c,d,material).triangle(a,d,e,material);
 for(let i=0;i<9;i++){const x=(i/8-.5)*width;b.beam([x,height+slope+.01,-depth*.52],[x,height+.01,depth*.52],.018,i%2?material:dark);}
}
function rack(b:Sculpt,w:number,h:number,z:number){post(b,-w/2,z,h);post(b,w/2,z,h);b.beam([-w*.56,h,z],[w*.56,h,z],.04,wood);}
function net(b:Sculpt,w:number,h:number,z:number){rack(b,w,h,z);for(let i=0;i<10;i++)b.beam([(i/9-.5)*w,.25,z],[(i/9-.5)*w,h,z],.006,'#b7ad88');for(let i=0;i<7;i++)b.beam([-w/2,.25+i*(h-.25)/6,z],[w/2,.25+i*(h-.25)/6,z],.006,'#b7ad88');}
function stoneBasin(b:Sculpt,x=0,z=.25){b.rock('#aaa88e',[x,.16,z],[.55,.16,.38]);b.rock('#75968b',[x,.3,z],[.43,.018,.28]);}
function bowls(b:Sculpt,x:number,z:number,color=wood){for(let i=0;i<3;i++)b.rock(color,[x+i*.18,.47,z],[.12,.045,.1]);}

/** Separate work structures and silhouettes for every new primitive use. */
export function expansionGeometry(e:WorldElement){
 const k=e.kind,b=new Sculpt(),stall=stallKindForElement(k);
 if(stall){const index=STALL_KINDS.indexOf(stall),w=1.25;table(b,0,.12,w,.43);if(index%4===0||index%4===3)canopy(b,1.52,.95,1.05,index%4===0?'#bea98a':reed,.16);else if(index%4===1)rack(b,1.25,1.08,-.25);
  if(['freshFish','driedFish'].includes(stall)){rack(b,1.25,.95,-.16);for(let i=0;i<4;i++)b.rock('#b6c1b8',[(i-1.5)*.28,.68,-.16],[.07,.18,.035]);}
  else if(stall==='cordage'){net(b,1.1,1.05,-.18);b.basket(.38,.22,.5);}
  else if(stall==='textiles'){for(let i=0;i<3;i++)b.box(['#b7aa88','#b29a7c','#a4ad9b'][i],[(i-1)*.28,.7,-.2],[.24,.45,.025]);}
  else if(['pottery','oil','milk','drinks','honey'].includes(stall))for(let i=0;i<4;i++)b.jar((i-1.5)*.27,.1,.6,i%2?clay:'#bea079');
  else if(stall==='stoneTools'){for(let i=0;i<4;i++){b.beam([(i-1.5)*.27,.42,.1],[(i-1.5)*.27,.9,.1],.016,wood);b.rock('#8e9b92',[(i-1.5)*.27,.88,.1],[.09,.05,.04]);}}
  else for(let i=0;i<4;i++){b.basket((i-1.5)*.3,.14,.45);b.rock(['fruit','vegetables'].includes(stall)?'#9caa5c':stall==='cheese'?'#ded0a1':'#b49a72',[(i-1.5)*.3,.5,.14],[.12,.065,.12]);}return b.finish();
 }
 if(!expansionBuilding(k))return;
 if(k==='fishingShelter'){canopy(b,1.65,1.25,1.1,bark);table(b,.3,.44,.75,.3);rack(b,.85,.75,-.35);for(let i=0;i<3;i++)b.beam([-.45+i*.2,.02,-.38],[-.1+i*.2,.95,-.38],.012,wood);b.basket(-.5,.4,.65);}
 else if(k==='netMakingHut'){net(b,1.55,1.5,0);b.beam([-.85,0,0],[0,1.7,0],.05).beam([.85,0,0],[0,1.7,0],.05);table(b,0,.5,1.1,.28);b.basket(.65,.4,.6);}
 else if(k==='fishDryingHut'){rack(b,1.25,1.55,0);for(const y of[.65,1.25]){b.beam([-.7,y,0],[.7,y,0],.03);for(let i=0;i<6;i++)b.rock(i%2?'#9fac9f':'#c1c3ad',[(i-2.5)*.22,y-.19,0],[.065,.18,.035]);}canopy(b,1.5,.65,1.67,bark,.12);}
 else if(k==='shellfishHut'){canopy(b,1.6,1.2,1.05,reed,.2);stoneBasin(b);for(let i=0;i<8;i++)b.rock('#d8d1b5',[(i%4-1.5)*.15,.02,.62+Math.floor(i/4)*.12],[.07,.025,.06]);b.basket(.65,.25,.65);}
 else if(k==='nutCrackingHut'){for(let i=0;i<8;i++){const a=i/7*Math.PI;b.beam([Math.cos(a)*.8,0,-.3],[Math.cos(a)*.3,1.25,-.3],.035);b.triangle([Math.cos(a)*.8,0,-.3],[Math.cos(a)*.3,1.25,-.3],[Math.cos(a)*.8,0,.3],bark);}b.rock('#aaa58e',[0,.22,.36],[.4,.22,.3]);b.basket(-.6,.4,.7);bowls(b,.1,.35,'#b59b65');}
 else if(k==='oilPressHut'){canopy(b,1.9,1.3,1.25,'#c0a58b',.12);post(b,-.62,0,1.2);b.beam([-.8,1.15,0],[.85,.9,0],.07,dark);b.log(wood,[.18,.35,0],[.35,.5,.35]);b.rock('#a9aa96',[.23,.73,0],[.32,.14,.27]);b.jar(.45,.5,.65);}
 else if(k==='doughHut'){canopy(b,1.8,1.4,1.25,reed,.2);table(b,0,.5,1.5);for(let i=0;i<4;i++)b.rock('#dfcfa5',[(i-1.5)*.25,.44,.5],[.13,.055,.1]);b.jar(.6,-.4,.75);b.basket(-.55,-.3,.8);}
 else if(k==='brewingHut'){canopy(b,2,1.4,1.3,'#bda58b',.16);for(let i=0;i<3;i++)b.jar((i-1)*.53,-.1,1.15,i%2?clay:'#967454');b.jar(.5,.6,.65);b.beam([-.45,.2,.45],[-.1,.98,.2],.023);}
 else if(k==='milkingHut'){canopy(b,2.1,1.5,1.2,bark,.22);for(const x of[-.85,.85])for(const y of[.35,.7])b.beam([x,y,-.6],[x,y,.6],.025);table(b,.48,.6,.43,.22);b.jar(.1,.6,.55);}
 else if(k==='cheeseHut'){canopy(b,1.8,1.45,1.25,'#7c8c5e',.12);for(let i=0;i<6;i++)b.rock('#adae98',[(i%3-1)*.6,.15+Math.floor(i/3)*.25,-.6],[.3,.14,.18]);rack(b,.8,1.1,-.1);b.rock('#d1c5a6',[0,.74,-.1],[.2,.25,.12]);table(b,.2,.5,1.2);bowls(b,-.1,.5,'#ded0a1');}
 else if(k==='salveHut'){b.ball('#87916a',[0,.37,-.25],[.83,.7,.63]);b.rock('#a1ac77',[0,.94,-.25],[.72,.22,.56]);b.box('#514a34',[-.3,.32,.33],[.27,.6,.025]);table(b,.35,.55,.75,.32);b.jar(.4,.53,.4);b.rock('#667c49',[.25,.36,.53],[.08,.035,.06]);}
 else if(k==='sandalHut'){canopy(b,1.7,1.2,1.2,'#c4ab8c',.23);table(b,0,.4,1.3,.33);for(let i=0;i<4;i++)b.rock('#ad9f6b',[(i-1.5)*.25,.39,.42],[.08,.025,.16]);b.basket(.57,-.2,.85);}
 else if(k==='bowlHut'){canopy(b,1.8,1.4,1.25,bark,.3);b.log(dark,[-.1,.24,.4],[.35,.48,.3]);bowls(b,.15,.43);b.beam([.35,.48,.25],[.65,.3,.5],.026);}
 else if(k==='axeHut'){canopy(b,1.65,1.2,1.25,'#9b7c63',.08);table(b,0,.4,1.35,.34);for(let i=0;i<3;i++){b.beam([(i-1)*.4,.39,.2],[(i-1)*.4,.4,.65],.022);b.rock('#97a194',[(i-1)*.4,.43,.24],[.11,.04,.055]);}b.log(dark,[.6,.2,-.2],[.2,.4,.2]);}
 else if(k==='bambooPipeHut'){canopy(b,2.1,1.25,1.3,reed,.14);for(const z of[-.3,.4])rack(b,1.35,.45,z);for(let i=0;i<5;i++)b.beam([(i-2)*.23,.49,-.65],[(i-2)*.23,.49,.7],.075,i%2?'#a9b47b':'#80945e');b.jar(.8,.4,.65);}
 else if(k==='barkContainerHut'){canopy(b,1.9,1.4,1.15,'#c4ad91',.28);table(b,0,.4,1.3,.3);for(let i=0;i<3;i++)b.box('#c2b08d',[(i-1)*.37,.38,.4],[.28,.12,.24]);b.rock('#b8a78b',[-.5,.02,-.3],[.3,.015,.3]);}
 else if(k==='brickDryingHut'){canopy(b,1.4,.65,.9,reed,.12);for(let i=0;i<15;i++)b.box(i%2?'#aa8263':'#bb9671',[(i%5-2)*.32,.08,.05+Math.floor(i/5)*.3],[.27,.12,.19]);b.basket(-.8,.15,.6);}
 else if(k==='daubHut'){for(let i=0;i<13;i++){const a=i/13*Math.PI*2;b.rock(clay,[Math.cos(a)*.78,.04,.1+Math.sin(a)*.6],[.2,.06,.12]);}b.rock('#977247',[0,.01,.1],[.67,.018,.5]);for(let i=0;i<12;i++)b.beam([(i%4-1.5)*.25,.03,Math.floor(i/4)*.2-.1],[(i%4-1.5)*.25+.18,.035,Math.floor(i/4)*.2+.08],.009,'#c2ae72');canopy(b,.7,.65,1.05,'#bea58b',.14);}
 else if(k==='packFrameHut'){canopy(b,1.9,1.35,1.2,bark,.22);for(let i=0;i<3;i++){const x=(i-1)*.5;for(const dx of[-.13,.13])b.beam([x+dx,0,.05],[x+dx,.9,-.08],.025);for(const y of[.2,.5,.8])b.beam([x-.16,y,0],[x+.16,y,0],.018);}table(b,0,.5,1.3,.28);}
 else if(k==='ferryShelter'){canopy(b,2.1,1.5,1.25,reed,.12);for(const x of[-.6,.6])table(b,x,.1,.45,.32);post(b,.9,.5,1.5);b.basket(-.5,.55,.7);}
 return b.finish();
}
