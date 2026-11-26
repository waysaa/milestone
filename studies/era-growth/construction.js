const cache=new WeakMap();
export function constructionLots(plan){
  if(cache.get(plan)?.order!==plan.order){
    const lots=new Map(plan.elements.map(e=>[e.id,e]));
    cache.set(plan,{order:plan.order,lots:plan.order.map(id=>lots.get(id))});
  }
  return cache.get(plan).lots;
}
