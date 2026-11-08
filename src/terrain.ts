import {random} from './random.ts';
export const THEMES=['plain','valley','wetland'] as const;
export type TerrainTheme=typeof THEMES[number];
export type Point={x:number;z:number};
// The namespace is saved in the seed: legacy v5 seeds retain their exact surface.
export const LIVING_SEED_BASE=1_200_000_000;
export const isLivingTerrain=(seed:number)=>seed>=LIVING_SEED_BASE;
export const freshLivingSeed=(theme:TerrainTheme)=>LIVING_SEED_BASE+freshSeed(theme);
export const themeFor=(seed:number):TerrainTheme=>THEMES[((seed%3)+3)%3];
export function freshSeed(theme:TerrainTheme){return Math.floor(Math.random()*10000000)*3+THEMES.indexOf(theme);}
const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const terrainConstants=new Map<number,{angle:number;c:number;s:number;widthPhase:number;branch:number;lake:{x:number;z:number;rx:number;rz:number}}>();
function constants(seed:number){let value=terrainConstants.get(seed);if(!value){const angle=random(seed+73)()*Math.PI*2,r=random(seed+91);value={angle,c:Math.cos(angle),s:Math.sin(angle),widthPhase:random(seed+1109)(),branch:10+random(seed+88)()*6,lake:{x:riverX(-3,seed)+5+r()*2,z:-3+r()*3,rx:8+r()*3,rz:9+r()*4}};if(terrainConstants.size>512)terrainConstants.clear();terrainConstants.set(seed,value);}return value;}
export function terrainAngle(seed:number){return constants(seed).angle;}
export function toTerrain(x:number,z:number,seed:number):Point{const{c,s}=constants(seed);return{x:x*c-z*s,z:x*s+z*c};}
export function fromTerrain(x:number,z:number,seed:number):Point{const{c,s}=constants(seed);return{x:x*c+z*s,z:-x*s+z*c};}
export function riverX(z:number,seed:number){return isLivingTerrain(seed)?Math.sin(z*.044+seed*.002)*5.8+Math.sin(z*.112+seed*.004)*1.3:Math.sin(z*.065+seed*.002)*3.2+Math.sin(z*.16+seed*.004)*.8;}
export function riverWidth(z:number,seed:number){if(!isLivingTerrain(seed))return(themeFor(seed)==='plain'?1.8:1.45)*(1+Math.sin(z*.11+seed)*.16);const t=themeFor(seed),r=constants(seed).widthPhase;return(t==='valley'?1.25:t==='plain'?2.2:2.7)+(t==='valley'?1.05:2.1)*(.5+.5*Math.sin(z*.061+seed))+.25*Math.sin(z*.17+seed+r*7);}
export function lake(seed:number){return constants(seed).lake;}
function nativeWater(x:number,z:number,seed:number){let d=Math.abs(x-riverX(z,seed))-riverWidth(z,seed);if(isLivingTerrain(seed)&&themeFor(seed)!=='valley'&&z>-62&&z< -7){const u=(z+62)/55,offset=Math.sin(u*Math.PI)*constants(seed).branch,cx=riverX(z,seed)+offset;d=Math.min(d,Math.abs(x-cx)-(.65+.55*Math.sin(u*Math.PI)));}if(themeFor(seed)==='wetland'){const l=lake(seed),dx=(x-l.x)/l.rx,dz=(z-l.z)/l.rz,a=Math.atan2(dz,dx);d=Math.min(d,(Math.hypot(dx,dz)-1-.055*Math.sin(a*3+seed)) *Math.min(l.rx,l.rz));}return d;}
export function waterDistance(x:number,z:number,seed:number){const p=toTerrain(x,z,seed);return nativeWater(p.x,p.z,seed);}
export function riverPoint(z:number,seed:number){return fromTerrain(riverX(z,seed),z,seed);}
// Retained only for shore sampling. Village layout no longer uses a common bank grid.
export function shoreX(z:number,seed:number){let x=riverX(z,seed)-riverWidth(z,seed);while(nativeWater(x,z,seed)<-.02&&x>-25)x-=.12;return x;}
export function fromShore(u:number,z:number,seed:number){return fromTerrain(shoreX(z,seed)+u,z,seed);}
export function groundHeight(x:number,z:number,seed:number){
 const p=toTerrain(x,z,seed),d=nativeWater(p.x,p.z,seed);if(d<0)return -.12-Math.min(.32,-d*.12);
 const bank=smooth(0,1.1,d),theme=themeFor(seed),ridge=smooth(13,30,d);
 const hills=Math.pow(.5+.5*Math.sin(p.z*.105+seed*.3),2);const undulation=Math.sin(p.x*.15+seed)*Math.cos(p.z*.12-seed)*.025;
 const height=theme==='valley'?ridge*(1.8+hills*5.5):theme==='plain'?ridge*(.35+hills*1.2):ridge*(.6+hills*2.2);
 return -.025+bank*(.235+undulation+height);
}
export function sampleTerrain(x:number,z:number,seed:number){const height=groundHeight(x,z,seed),d=waterDistance(x,z,seed),step=.35;const dx=(groundHeight(x+step,z,seed)-groundHeight(x-step,z,seed))/(2*step),dz=(groundHeight(x,z+step,seed)-groundHeight(x,z-step,seed))/(2*step);const p=toTerrain(x,z,seed);return{height,slope:Math.hypot(dx,dz),waterDistance:d,moisture:Math.max(0,1-Math.max(0,d)/10),forest:Math.abs(p.x-riverX(p.z,seed))>13||Math.sin(p.x*.17+seed)+Math.cos(p.z*.19)<-.8};}
export function settlementCenter(seed:number){const r=random(seed+146),z=(r()-.5)*9,side=r()>.5?1:-1;return landNear(seed,fromTerrain(riverX(z,seed)+side*(riverWidth(z,seed)+6.5),z,seed),6.5);}
export function shoreline(seed:number){const out:Point[]=[];for(let z=-80;z<=80;z+=1.5)for(const side of[-1,1]){let x=riverX(z,seed)+side*riverWidth(z,seed);for(let j=0;j<130&&nativeWater(x,z,seed)<0;j++)x+=side*.12;out.push(fromTerrain(x,z,seed));}return out;}
export function landNear(seed:number,p:Point,margin=.7){if(waterDistance(p.x,p.z,seed)>=margin)return p;const n=toTerrain(p.x,p.z,seed),side=n.x>=riverX(n.z,seed)?1:-1;for(let i=0;i<100;i++){n.x+=side*.2;const q=fromTerrain(n.x,n.z,seed);if(waterDistance(q.x,q.z,seed)>=margin)return q;}return p;}
