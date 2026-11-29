import {byId as ancientAssets,generateAncient,VERSION as ancientVersion} from './ancient-plan.js';
import {byId as medievalAssets,recipe,serves} from './medieval/catalog.js';
import {dockIds} from './river-life.js';
import {generateMedieval,VERSION as medievalVersion} from './medieval/plan.js';

export const towns={
  ancient:{id:'ancient',name:'溪湾村',label:'远古',assets:ancientAssets,version:ancientVersion,generate:generateAncient,
    opening:'营地',overview:'全村',
    work:{isDock:e=>dockIds.has(e.asset),quayGoods:['wood','grain','fiber','fish','pottery','salt']},
    model:a=>(a.collection==='new'?'./models/':'../creek-hamlet/models/')+a.model},
  medieval:{id:'medieval',name:'河港镇',label:'中世纪',assets:medievalAssets,version:medievalVersion,generate:generateMedieval,
    opening:'桥头',overview:'全镇',
    model:a=>a.id==='06-baker'?'./medieval/models/walking-baker.glb':a.id==='07-porter'?'./medieval/models/river-porter.glb':(a.collection==='burgh'?'./medieval/models/':'../creek-hamlet/medieval/models/')+a.model,
    work:{recipe,serves,warehouse:'04-warehouse',quayGoods:['grain','cloth','paper','pottery','fruit','fish']}},
};
