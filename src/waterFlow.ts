import {toTerrain,fromTerrain,riverX,riverWidth,themeFor,isLivingTerrain,type Point} from './terrain.ts';
export function waterFlow(point:Point,seed:number){
 const native=toTerrain(point.x,point.z,seed),z=native.z,main=riverX(z,seed),branch=isLivingTerrain(seed)&&themeFor(seed)!=='valley'&&z>-62&&z< -7;
 // This is the same authored tributary used by terrain.nativeWater. Both arms
 // meet at their actual junctions, and both travel toward increasing native z.
 const phase=(z+62)/55,offset=(10+(seededBranch(seed)) *6),branchX=main+Math.sin(phase*Math.PI)*offset;
 const inBranch=branch&&Math.abs(native.x-branchX)<Math.abs(native.x-main),channel=(v:number)=>riverX(v,seed)+(inBranch?Math.sin((v+62)/55*Math.PI)*offset:0),slope=(channel(z+.1)-channel(z-.1))/.2;
 const vector=fromTerrain(slope,1,seed),length=Math.hypot(vector.x,vector.z),lake=!inBranch&&themeFor(seed)==='wetland'&&Math.abs(native.x-main)>riverWidth(z,seed)*1.05;
 return{dx:vector.x/length,dz:vector.z/length,speed:lake?.11:inBranch?.55:.72,branch:!!inBranch,lake};
}
// Same seed generator as terrain constants, without importing private state.
import {random} from './random.ts';
const seededBranch=(seed:number)=>random(seed+88)();
