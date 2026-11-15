/** Ambient life on the independent illustrated city's authored streets.
 * Not a simulation of the ancient world's production or delivery navigation.
 * Coordinates and depth are in the renderer's 1440 x 1000 design space.
 */
export type CityTrafficPoint={x:number;y:number};
export type CityTrafficRoute={
 id:string;kind:'walk'|'cart';points:readonly CityTrafficPoint[];
 /** Real constructed element IDs. Every prerequisite must exist. */
 requires?:readonly string[];
 /** Explicit authorization for a route with no construction prerequisites. */
 enabled?:boolean;
};
export type CityTrafficPlan={routes:readonly CityTrafficRoute[]};
export type CityTrafficProgress={builtIds:ReadonlySet<string>;hidden?:boolean};
export type CityTrafficActor={id:string;routeId:string;kind:'walk'|'cart';x:number;y:number;depth:number;heading:number;variant:number;phase:number};
type RouteMetric={length:number;segments:{a:CityTrafficPoint;b:CityTrafficPoint;start:number;length:number}[]};
const metrics=new WeakMap<CityTrafficRoute,RouteMetric>();
function metric(route:CityTrafficRoute){
 let value=metrics.get(route);if(value)return value;
 value={length:0,segments:[]};
 for(let i=1;i<route.points.length;i++){
  const a=route.points[i-1],b=route.points[i];
  if(![a.x,a.y,b.x,b.y].every(Number.isFinite))continue;
  const length=Math.hypot(b.x-a.x,b.y-a.y);if(length<.001)continue;
  value.segments.push({a,b,start:value.length,length});value.length+=length;
 }
 metrics.set(route,value);return value;
}
function hash(value:string){let h=2166136261;for(const c of value)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
/** Pure repeatable sampling. Pass the existing life clock (seconds), frozen by
 * the caller during pause/background. No RAF, wall clock, save writes or old
 * terrain/nav dependencies. Treat route arrays as immutable after authoring.
 */
export function sampleCityTraffic(lifeSeconds:number,plan:CityTrafficPlan,progress:CityTrafficProgress):CityTrafficActor[]{
 if(progress.hidden)return[];
 const time=Number.isFinite(lifeSeconds)?Math.max(0,lifeSeconds):0;
 const enabled=plan.routes.filter(r=>r.enabled!==false&&(r.requires?.length?r.requires.every(id=>progress.builtIds.has(id)):r.enabled===true)&&metric(r).length>0);
 const result:CityTrafficActor[]=[];
 for(const kind of ['walk','cart'] as const){
  const routes=enabled.filter(r=>r.kind===kind);if(!routes.length)continue;
  // Population is bounded independently of saved world size and route count.
  const count=kind==='cart'?Math.min(2,routes.length):Math.min(12,routes.length*3);
  for(let i=0;i<count;i++){
   const route=routes[i%routes.length],m=metric(route),seed=hash(route.id+':'+i),speed=kind==='cart'?13:8+(seed%5);
   const cycle=m.length*2,travel=((time*speed+(seed%10000)/10000*cycle)%cycle+cycle)%cycle;
   const forward=travel<m.length,distance=forward?travel:cycle-travel;
   const s=m.segments.find(s=>distance<=s.start+s.length)??m.segments[m.segments.length-1];
   const t=Math.max(0,Math.min(1,(distance-s.start)/s.length)),x=s.a.x+(s.b.x-s.a.x)*t,y=s.a.y+(s.b.y-s.a.y)*t;
   result.push({id:`city-${kind}-${route.id}-${i}`,routeId:route.id,kind,x,y,depth:y,heading:Math.atan2((s.b.y-s.a.y)*(forward?1:-1),(s.b.x-s.a.x)*(forward?1:-1)),variant:seed%6,phase:(time*speed/14)%1});
  }
 }
 return result;
}
