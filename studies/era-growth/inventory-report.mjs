import {fileURLToPath} from 'node:url';
import {budgets,eras,groupNames} from './budgets.js';
import {catalog} from './ancient-plan.js';
import {catalog as medieval} from './medieval/catalog.js';

const assets=[catalog,medieval];
export function inventory(){
  return Object.entries(budgets).map(([group,limits])=>({
    group,name:groupNames[group],eras:eras.map((era,i)=>{
      const [target,selected,instances]=limits[i],sources=assets[i].filter(a=>a.group===group);
      return {era,target,selected,instances,sources:sources.length,gap:Math.max(0,target-sources.length)};
    })
  }));
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  console.log('类别 | 远古 | 中世纪\n每格为已登记设计 / 目标款数。各代分别统计建设款式、居民及自然景观。');
  for(const {name,eras:columns} of inventory())console.log(name+' | '+columns.map(c=>c.sources+'/'+c.target).join(' | '));
}
