import {CITY_PLACES,CITY_PLOTS} from './medievalCityLayout.ts';
import type {CityAssignment} from './medievalCityProgress.ts';
/** A stable, bounded visible repair/furnishing per paid detail. These are not
 * additional floors, invented tasks, or buildings outside the unlock schedule. */
export function cityDetails(assignments:readonly CityAssignment[]){
 const seen=new Map<string,number>();
 return assignments.filter(a=>a.category!=='building'&&a.category!=='stall').map(a=>{
  const plot=CITY_PLACES.find(p=>p.id===a.plotId)!,width=CITY_PLOTS.find(p=>p.id===a.plotId)?.width??100;
  const i=seen.get(a.plotId)??0;seen.set(a.plotId,i+1);
  // Deterministic golden-angle scatter stays within the frontage. River
  // infrastructure uses explicit dry-land addresses, never floating ornaments.
  const angle=i*2.399963229728653,radius=Math.sqrt((i+.5)/22),spread=Math.min(42,width*.19);
  const base=a.plotId==='bridge'?{x:1190,y:901}:a.plotId==='harbor'?{x:1264,y:674}:plot;
  return{id:a.id,plotId:a.plotId,category:a.category,x:base.x+Math.cos(angle)*radius*spread,y:base.y+17+Math.sin(angle)*radius*13,index:i};
 });
}
